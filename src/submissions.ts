import {element} from './field-data.js';
import type {Defect, Inspection} from './quality.js';

interface StagedFile {
  id: string;
  file: File;
  video: boolean;
  result?: Inspection;
}
interface StoredSubmission {
  files: StagedFile[];
  savedAt: number;
}
import {lookup,listenUntil,errorMessage} from './dom.js';
import {isImage,isVideo,inspect} from './quality.js';
import {sendPhotoToLab} from './photo-lab.js';
import {bindCamera} from './camera.js';

const el=element;
let editFile: File | undefined;
export function takeEditFile(){
  const file=editFile;
  editFile=undefined;
  return file;
}

export function submissionPanel(){
  return `<section class="panel section-gap" id="submission"><div class="section-title"><h2>Submit your work</h2><span class="pill" id="submit-status">Loading</span></div>
    <p>Attach your photos or clips from the brief. Open a file to preview it, run a technical review, or take it into Edit Lab.</p>
    <div class="upload-actions capture-actions">
      <button class="button primary" id="take-live-photo" type="button" aria-controls="capture">Take photo</button>
      <button class="button" id="record-live-video" type="button" aria-controls="capture">Record video</button>
      <label class="button quiet media-picker"><input type="file" id="media-files" accept="image/*,video/*" multiple><span>Choose files</span></label>
    </div>
    <a class="text-link" id="standalone-capture" target="_blank" rel="noopener" hidden>Open assignment in your browser</a>
    <details id="capture"><summary id="capture-title">Live camera preview</summary><div class="capture-body">
      <div class="camera-frame" id="camera-frame" hidden><video id="live-preview" autoplay muted playsinline aria-label="Live camera preview"></video></div>
      <fieldset class="camera-settings" id="camera-settings" hidden>
        <legend>Camera settings</legend>
        <div class="camera-sliders">
          <div><label for="camera-zoom"><span id="camera-zoom-label">Zoom</span><output for="camera-zoom" id="camera-zoom-value">1×</output></label><input type="range" id="camera-zoom"></div>
          <div><label for="camera-exposure"><span id="camera-exposure-label">Exposure</span><output for="camera-exposure" id="camera-exposure-value">0 EV</output></label><input type="range" id="camera-exposure"></div>
        </div>
        <p class="minor" id="settings-note"></p>
        <button class="button small quiet" id="reset-camera-settings" type="button">Reset settings</button>
      </fieldset>
      <div class="button-row">
        <button class="button small primary" id="photo" type="button" hidden disabled>Capture photo</button>
        <label class="check" id="audio-option" hidden><input id="audio" type="checkbox"><span>Include microphone audio</span></label>
        <button class="button small primary" id="record" type="button" hidden disabled>Start recording</button>
        <button class="button small quiet" id="close-camera" type="button" hidden>Close preview</button>
      </div>
      <p id="camera-message" class="minor" role="status">Choose Take photo or Record video to open your camera.</p>
    </div></details>
    <details id="capture-fallback"><summary>Phone camera and file picker</summary>
      <p class="minor">Use these if the preview is unavailable, or capture with your phone’s Camera app and choose the saved file.</p>
      <div class="upload-actions">
        <label class="button small media-picker"><input type="file" id="native-photo" accept="image/*" capture="environment"><span>Phone photo picker</span></label>
        <label class="button small media-picker"><input type="file" id="native-video" accept="video/*" capture="environment"><span>Phone video picker</span></label>
      </div>
    </details>
    <div id="submission-files" class="submission-files"></div>
    <p id="submit-message" class="minor status" role="status"></p>
    <div class="button-row section-gap"><button class="button primary" id="save-submission" disabled>Save submission</button></div>
    <p class="minor status">Saved in this browser. Up to 8 files, 150 MB each and 400 MB total. The AI review runs on this device.</p></section>`;
}
let opening: Promise<IDBDatabase> | undefined;
function database(){
  opening??=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('fieldnotes-media',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('submissions');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('Media storage is blocked by another tab.'));
  }).catch(error=>{opening=undefined;throw error;});
  return opening;
}
async function storage(id: string, value?: StoredSubmission): Promise<StoredSubmission | undefined>{
  const db=await database();
  return new Promise((resolve,reject)=>{
    const transaction=db.transaction('submissions',value?'readwrite':'readonly');
    const store=transaction.objectStore('submissions');
    const req=value?store.put(value,id):store.get(id);
    transaction.oncomplete=()=>resolve(req.result);
    transaction.onerror=()=>reject(transaction.error);
    transaction.onabort=()=>reject(transaction.error);
  });
}
function feedback(result: Inspection, video: boolean){
  const section=el('section','','feedback');
  section.append(el('h3','AI technical review'),el('p',video
    ?`${result.frames.length} frames sampled across ${result.duration.toFixed(1)} s · ${result.width} × ${result.height}`
    :`${result.width} × ${result.height} photo`,'minor'));
  const checks: [Defect, string, string][]=[
    ['soft','Focus and detail','Potential softness. Inspect the subject at full size and compare a braced take or a different focus point.'],
    ['dark','Shadow detail','Important detail may be too dark. Try extra light or a small exposure lift if the darkness is unintended.'],
    ['bright','Highlight detail','Bright detail may be clipped. Inspect the brightest meaningful area and consider lowering exposure on the next take.'],
  ];
  const list=el('dl','','review-findings');
  for(const [id,title,note] of checks){
    const high=result.frames.reduce((best,f)=>f.scores[id]>best.scores[id]?f:best);
    const flagged=high.scores[id]>=.72;
    list.append(el('dt',title),el('dd',flagged?note+(video?` Check near ${high.time.toFixed(1)} s.`:''):'No strong issue in this sample.'));
  }
  section.append(list,el('p','The model was trained on controlled photo defects. Use your eye and the course rubric to judge composition, story, motion and audio.','minor'));
  return section;
}
export function bindSubmission(root: HTMLElement,id: string,signal: AbortSignal){
  const $=lookup(root);
  const on=listenUntil(signal);
  const status=$('submit-status'), message=$('submit-message'), save=$('save-submission'), list=$('submission-files');
  let staged: StagedFile[]=[];
  let saved=false, loading=true, saving=false, revision=0, committed=0;
  const urls=new Map<string,string>();
  const queuedFiles: File[]=[];
  function refresh(){
    const dirty=revision!==committed;
    status.textContent=loading?'Loading':dirty?'Unsaved changes':saved?'Submitted':'No submission';
    status.classList.toggle('success',saved&&!dirty);
    save.disabled=loading||saving||!dirty||!staged.length;
  }
  function url(item: StagedFile){
    const existing=urls.get(item.id);
    if (existing) return existing;
    const created=URL.createObjectURL(item.file);
    urls.set(item.id,created);
    return created;
  }
  function show(){
    list.replaceChildren();
    for(const item of staged){
      const card=el('article','','submitted-file');
      const preview=el('details');
      const controls=el('div','','button-row');
      const review=el('button','Run AI review','button small');
      const edit=el('a','Open in Edit Lab','button small quiet');
      const remove=el('button','Remove from draft','button small quiet');
      const result=el('div');result.setAttribute('aria-live','polite');
      preview.append(el('summary',item.file.name));
      controls.append(review,edit);
      if (!item.video) {
        const lab=el('a','Photo critique & EXIF','button small quiet');
        lab.href='#photo-lab';
        on(lab,'click',()=>sendPhotoToLab(item.file));
        controls.append(lab);
      }
      controls.append(remove);
      card.append(preview,controls,result);
      list.append(card);
      if(item.result)result.append(feedback(item.result,item.video));
      on(preview,'toggle',()=>{
        if(!preview.open||preview.children.length>1)return;
        const media=document.createElement(item.video?'video':'img');
        if(media instanceof HTMLVideoElement){media.controls=true;media.playsInline=true;media.preload='metadata';}
        else media.alt=item.file.name;
        on(media,'error',()=>media.replaceWith(el('p','Preview unavailable in this browser.','minor')));
        media.src=url(item);preview.append(media);
      });
      on(review,'click',async()=>{
        review.disabled=true;
        result.textContent=item.video?'Analyzing sample frames…':'Checking exposure and detail…';
        try{
          const outcome=await inspect(url(item),item.video);
          if(signal.aborted||!staged.includes(item))return;
          item.result=outcome;
          revision++;
          if(card.isConnected)result.replaceChildren(feedback(outcome,item.video));
          else show();
          refresh();
        }catch(error){if(!signal.aborted)result.textContent=errorMessage(error);}
        finally{review.disabled=false;}
      });
      edit.href='#edit-lab';
      on(edit,'click',()=>{editFile=item.file;});
      on(remove,'click',()=>{
        if(saving)return;
        staged=staged.filter(file=>file!==item);
        const itemUrl=urls.get(item.id);
        if(itemUrl)URL.revokeObjectURL(itemUrl);
        urls.delete(item.id);revision++;
        message.textContent=staged.length?'Save to keep these changes.':'Choose a replacement file to update your submission.';
        show();refresh();
      });
    }
  }
  function add(files: File[]){
    if (loading || saving) {
      queuedFiles.push(...files);
      message.textContent='Media received. It will be added after the current save or load completes.';
      return;
    }
    let total=staged.reduce((bytes,item)=>bytes+item.file.size,0), count=0;
    const rejected: string[]=[];
    for(const file of files){
      const video=isVideo(file);
      if(!file.size||file.size>150000000||total+file.size>400000000||staged.length>=8||(!video&&!isImage(file))){
        rejected.push(file.name);continue;
      }
      staged.push({id:crypto.randomUUID(),file,video});
      count++;total+=file.size;
    }
    if(count){revision++;show();refresh();}
    if (count) list.scrollIntoView({block:'nearest'});
    message.textContent=rejected.length?'Could not add '+rejected.join(', ')+'. Check the file formats and limits.':count+' file(s) added to the draft.';
  }
  for(const input of root.querySelectorAll<HTMLInputElement>('input[type=file]'))on(input,'change',()=>{add(Array.from(input.files ?? []));input.value='';});
  function flushQueued(){
    if (queuedFiles.length && !signal.aborted) add(queuedFiles.splice(0));
  }
  on(save,'click',async()=>{
    saving=true;refresh();
    const checkpoint=revision;
    try{
      await storage(id,{files:staged,savedAt:Date.now()});
      saved=true;committed=checkpoint;message.textContent='Submission saved on this device.';
    }catch{message.textContent='Saving failed. Browser storage may be full or unavailable.';}
    finally{saving=false;refresh();flushQueued();}
  });
  storage(id).then(data=>{
    if(data&&!signal.aborted){staged=data.files;saved=true;show();}
  }).catch(()=>{message.textContent='Saved media could not be opened. You can still review work in this session.';})
    .finally(()=>{loading=false;refresh();flushQueued();});
  signal.addEventListener('abort',()=>{for(const item of urls.values())URL.revokeObjectURL(item);},{once:true});
  bindCamera($,on,add,signal);
}
