import type {Inspection, MediaSource} from './quality.js';
import {lookup,listenUntil,errorMessage,canvasContext} from './dom.js';
import { inspect,isVideo,openMedia,releaseMedia,seek,sizeOf } from './quality.js';
import { takeEditFile } from './submissions.js';

const controls=[['Brightness',-35,35],['Contrast',-45,45],['Saturation',-100,70],['Warmth',-40,40]];
const defaultValues=[0,0,0,0];
const looks = {
  natural:['Clean and natural',[0,6,1,0],'Keep skin and neutral objects believable. Preserve texture before increasing contrast.'],
  warm:['Warm and intimate',[0,5,4,14],'Start with gentle warmth for an intimate scene. Compare a neutral object and reduce warmth if skin or whites turn orange.'],
  cool:['Cool and quiet',[0,6,-12,-13],'Cooler neutrals and quieter colors can support rain, dusk or distance. Keep a small warm accent if it helps the subject stand out.'],
  mono:['Black and white',[0,15,-100,0],'Let light direction and shape carry the image. Confirm the subject and background still separate without color.'],
} satisfies Record<string,[string,number[],string]>;
export function editLab(){
  return `<div class="page-heading"><div><h1>Edit Lab</h1><p>Compare a starting look with your original. Adjust it until the edit supports what you want the viewer to feel.</p></div></div>
  <div id="edit-lab" class="edit-workspace">
      <section class="panel edit-preview-panel">
        <h2>Before and after</h2>
        <div class="upload-actions"><label class="button small" for="edit-file">Open photo or video</label><input class="file-input" type="file" id="edit-file" accept="image/*,video/*">
          <button class="button small quiet" type="button" data-demo="photo">Try a sample photo</button>
          <button class="button small quiet" type="button" data-demo="video">Try a sample clip</button></div>
        <div class="sample-pair"><figure><div class="edit-visual" id="original"></div><figcaption>Original</figcaption></figure>
          <figure><div class="edit-visual"><canvas id="preview" aria-label="Edited preview"></canvas></div><figcaption>Edited preview</figcaption></figure></div>
        <p class="minor status" id="edit-status" role="status"></p>
        <fieldset id="trim" class="section-gap" hidden><legend class="form-label">Trim preview</legend><div class="trim-fields">
        <label>Start (seconds)<input type="number" id="trim-start" min="0" step="0.1"></label>
        <label>End (seconds)<input type="number" id="trim-end" min="0" step="0.1"></label>
        <button class="button small" id="play-trim">Play this selection</button></div></fieldset>
      </section>
    <aside class="panel edit-look-panel"><h2>Choose a look</h2>
      <div class="field"><label class="form-label" for="edit-goal">Intended mood</label><select id="edit-goal"><option value="auto">Suggest a look from the file</option>
        ${Object.entries(looks).map(([id,[label]])=>`<option value="${id}">${label}</option>`).join('')}</select></div>
      <p id="edit-suggestion" class="minor" aria-live="polite"></p>
      <div class="button-row section-gap"><button id="edit-apply" class="button primary small" disabled>Apply recommended edit</button>
      <button id="edit-reset" class="button small quiet" disabled>Reset</button></div>
      <div class="edit-controls">${controls.map(([label,min,max],i)=>`<label class="slider-label" for="grade-${i}"><span>${label} <output id="value-${i}">0</output></span>
        <input type="range" id="grade-${i}" value="0" min="${min}" max="${max}"></label>`).join('')}
      <label class="form-label" for="ratio">Centered crop ratio</label><select id="ratio"><option value="original">Original</option><option value="1">1:1 Square</option>
       <option value=".5625">9:16 Vertical</option><option value="1.7777778">16:9 Landscape</option><option value=".8">4:5 Portrait</option></select></div>
      <div class="button-row section-gap"><button class="button small" id="export" disabled>Download edited JPEG</button></div>
      <p class="minor status" id="export-note">JPEG export keeps up to 1,600 pixels on the long edge.</p></aside>
    <section class="panel edit-guide-panel"><h2>Editing guide</h2><ol class="editing-guide">
      <li><strong>Correct.</strong> Choose your crop and fix brightness first. Pick an important highlight and shadow to protect.</li>
      <li><strong>Compare.</strong> Apply two looks. Look at skin, colors you expect to be neutral, and how strongly the subject stands out.</li>
      <li><strong>Finish.</strong> Match neighboring shots. For a video, preview your trim, copy your recipe to your timeline editor, and check the exported file.</li></ol>
      <label class="form-label" for="edit-recipe">Your edit recipe</label><textarea id="edit-recipe" rows="4" readonly></textarea>
    </section>
  </div>`;
}

function draw(media: MediaSource, canvas: HTMLCanvasElement, values: number[], ratio: string, limit: number){
  const [w,h]=sizeOf(media);
  const r=ratio==='original'?w/h:Number(ratio);
  const sw=Math.min(w,h*r), sh=sw/r;
  const scale=Math.min(1,limit/Math.max(sw,sh));
  const width=Math.max(1,Math.round(sw*scale)),height=Math.max(1,Math.round(sh*scale));
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const ctx=canvasContext(canvas,{willReadFrequently:true});
  ctx.drawImage(media,(w-sw)/2,(h-sh)/2,sw,sh,0,0,width,height);
  const frame=ctx.getImageData(0,0,width,height);
  const pixels=frame.data;
  const [brightness,contrast,saturation,warmth]=values;
  const gain=2**(brightness/38);
  const contrastGain=1+contrast/100, colorGain=1+saturation/100;
  let shadows=0, highlights=0;
  for(let i=0;i<pixels.length;i+=4){
    const red=(pixels[i]*gain-128)*contrastGain+128+.76*warmth;
    const green=(pixels[i+1]*gain-128)*contrastGain+128+.08*warmth;
    const blue=(pixels[i+2]*gain-128)*contrastGain+128-.86*warmth;
    const y=.2126*red+.7152*green+.0722*blue;
    pixels[i]=y+(red-y)*colorGain;pixels[i+1]=y+(green-y)*colorGain;pixels[i+2]=y+(blue-y)*colorGain;
    const visible=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
    shadows+=Number(visible<8);highlights+=Number(visible>248);
  }
  ctx.putImageData(frame,0,0);
  return [Math.round(100*shadows/(width*height)),Math.round(100*highlights/(width*height))];
}
export function bindEditLab(root: HTMLElement,signal: AbortSignal){
  const $=lookup(root);
  const on=listenUntil(signal);
  const canvas=$('preview'), original=$('original'), ratio=$('ratio'), goal=$('edit-goal');
  const suggestion=$('edit-suggestion'), start=$('trim-start'), end=$('trim-end');
  const apply=$('edit-apply'), reset=$('edit-reset'), save=$('export'), status=$('edit-status');
  let media: MediaSource | undefined, analysis: Inspection | undefined;
  let fileUrl: string | undefined, imageUrl: string | undefined;
  let trimEnd: number | undefined, animation=0, video=false, rev=0, title='', last=0;
  let values=[...defaultValues];
  function recommended(){
    const frame=analysis?.frames[Math.floor(analysis.frames.length/2)];
    let choice=goal.value as keyof typeof looks | 'auto';
    if(choice==='auto'){
      if(frame && frame.warmBias > .075 && frame.mean > .33)choice='warm';
      else if(frame && frame.warmBias < -.055 && frame.mean < .50)choice='cool';
      else choice='natural';
    }
    const [name,look,reason]=looks[choice], tuned=[...look];
    let note='';
    if(frame && frame.scores.bright>=.72){
      tuned[0]=-11;tuned[1]=Math.min(tuned[1],3);
      note='Try less brightness first. Detail already clipped in the source cannot be recovered by darkening it. ';
    }else if(frame && frame.scores.dark>=.72&&frame.mean<.31&&choice!=='cool'){
      tuned[0]=11;
      note='Try a small brightness lift and check whether important shadow detail becomes easier to read. ';
    }else if(frame && frame.scores.soft>=.72){
      note='Check focus before grading. If the subject is soft, a new take may improve it more than a look. ';
    }
    suggestion.textContent='Start with '+name.toLowerCase()+'. '+note+reason;
    return tuned;
  }
  function recipe(){
    if(!media)return;
    const crop=ratio.selectedOptions[0].textContent;
    const settings=values.map((value,i)=>controls[i][0]+' '+(value>0?'+':'')+value).join(' · ');
    const times=video&&!$('trim').hidden?`\nTrim ${start.value}–${end.value} s. Use the capture frame rate when exporting.`:'';
    $('edit-recipe').value=title+'\n'+crop+' · '+settings+times;
  }
  function paint(){
    if(!media||signal.aborted)return;
    const [shadow,highlight]=draw(media,canvas,values,ratio.value,560);
    const text=`${shadow}% near black · ${highlight}% near white. Check whether these areas contain detail you need.`;
    if(status.textContent!==text)status.textContent=text;
  }
  function sync(){
    values.forEach((v,i)=>{$(`grade-${i}` as const).value=String(v);$(`value-${i}` as const).value=String(v);});
    paint();recipe();
  }
  function tick(now: number){
    if(!(media instanceof HTMLVideoElement)||media.paused||signal.aborted)return;
    if(trimEnd!==undefined&&media.currentTime>=trimEnd){
      const stop=trimEnd;
      trimEnd=undefined;
      media.pause();
      media.currentTime=stop;
      return;
    }
    if(now-last>65){paint();last=now;}
    animation=requestAnimationFrame(tick);
  }
  function closeMedia(){
    cancelAnimationFrame(animation);
    releaseMedia(media);
    media=undefined;
    if(fileUrl)URL.revokeObjectURL(fileUrl);
    fileUrl=undefined;
  }
  async function open(url: string, motion: boolean, name: string, local=false){
    const version=++rev;
    closeMedia();
    if(local)fileUrl=url;
    media=undefined;
    analysis=undefined;
    original.replaceChildren();
    canvas.width=canvas.height=1;
    $('trim').hidden=true;
    trimEnd=undefined;
    $('edit-recipe').value='';
    apply.disabled=reset.disabled=save.disabled=true;
    status.textContent='Loading media…';
    suggestion.textContent='Checking this file for a starting grade…';
    try{
      const candidate=await openMedia(url,motion);
      if(version!==rev||signal.aborted){releaseMedia(candidate);return;}
      media=candidate;video=motion;title=name;values=[...defaultValues];ratio.value='original';
      original.replaceChildren(media);
      if(media instanceof HTMLVideoElement){
        media.controls=true;media.muted=false;
        if(Number.isFinite(media.duration)){
          $('trim').hidden=false;
          start.value='0';end.value=media.duration.toFixed(1);
          start.max=end.max=String(media.duration);
        }
        on(media,'play',()=>{cancelAnimationFrame(animation);animation=requestAnimationFrame(tick);});
        on(media,'seeked',paint);
        on(media,'pause',paint);
      }else media.alt='Unedited source photo';
      apply.disabled=reset.disabled=false;
      save.hidden=save.disabled=video;
      $('export-note').textContent=video?'Preview your color, crop and trim here. Export your video in a timeline editor using the recipe.':'JPEG export keeps up to 1,600 pixels on the long edge.';
      sync();
      const report=await inspect(url,motion).catch(()=>undefined);
      if(version===rev&&!signal.aborted){analysis=report;recommended();}
    }catch(error){
      if(version===rev&&!signal.aborted){status.textContent=errorMessage(error);suggestion.textContent='Open a supported file to continue.';}
    }
  }
  const fromFile=(file?: File)=>{
    if(!file)return;
    if(!file.size||file.size>150000000){status.textContent='Choose a nonempty photo or clip up to 150 MB.';return;}
    open(URL.createObjectURL(file),isVideo(file),file.name,true);
  };
  const picker=$('edit-file');
  on(picker,'change',()=>{fromFile(picker.files?.[0]);picker.value='';});
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-demo]'))on(button,'click',()=>{
    if(button.dataset.demo==='video')open('./media/coverage-b.mp4',true,'Three-shot illustrated clip');
    else open('./media/portrait.webp',false,'Window-lit portrait study');
  });
  on(goal,'change',recommended);
  on(apply,'click',()=>{values=recommended();sync();});
  on(reset,'click',()=>{values=[...defaultValues];ratio.value='original';sync();});
  on(ratio,'change',sync);
  on(start,'input',recipe);on(end,'input',recipe);
  controls.forEach((_,i)=>on($(`grade-${i}` as const),'input',()=>{values[i]=Number($(`grade-${i}` as const).value);sync();}));
  on($('play-trim'),'click',async()=>{
    const player=media;
    if(!(player instanceof HTMLVideoElement))return;
    const first=Math.max(0,Number(start.value)), last=Math.min(player.duration,Number(end.value));
    if(last-first<.15){status.textContent='Choose an end time at least 0.15 seconds after the start.';return;}
    try{
      player.pause();
      await seek(player,first);
      if(player!==media||signal.aborted)return;
      trimEnd=last;recipe();await player.play();
    }catch{status.textContent='Could not play the trimmed selection.';}
  });
  on(save,'click',()=>{
    if(!media||video)return;
    const output=document.createElement('canvas');
    draw(media,output,values,ratio.value,1600);
    output.toBlob(blob=>{
      if(!blob||signal.aborted)return;
      if(imageUrl)URL.revokeObjectURL(imageUrl);
      imageUrl=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=imageUrl;link.download='fieldnotes-edited.jpg';link.click();
      status.textContent='Edited JPEG is ready.';
    },'image/jpeg',.94);
  });
  signal.addEventListener('abort',()=>{
    closeMedia();
    if(imageUrl)URL.revokeObjectURL(imageUrl);
  },{once:true});
  const file=takeEditFile();
  if(file)fromFile(file);
  else open('./media/portrait.webp',false,'Window-lit portrait study');
}
