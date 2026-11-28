import type {Critique, GearRow, PortfolioPhoto} from './field-data.js';
import type {Inspection} from './quality.js';

type CritiqueDraft = Pick<PortfolioPhoto, 'id' | 'file' | 'gear' | 'report' | 'savedAt'> & {demo: boolean};
type GalleryCard = PortfolioPhoto | {id: string; src: string; title: string; note: string};
import {lookup,listenUntil,errorMessage,canvasContext} from './dom.js';
import {inspect,isImage,openMedia,releaseMedia} from './quality.js';
import {element,portfolioPhotos,readLocal,savePortfolioPhoto,weeklyChallenge,writeLocal} from './field-data.js';
import {missionTitle} from './practice.js';

let exifLibrary: Promise<ExifReader> | undefined;
let transferredPhoto: File | undefined;
export function sendPhotoToLab(file: File) { transferredPhoto=file; }
function getExif() {
  exifLibrary ??= import('./vendor/exifr.js').then(()=>{
    if (!globalThis.exifr?.parse) throw new Error('EXIF reader unavailable');
    return globalThis.exifr;
  }).catch(error=>{exifLibrary=undefined;throw error;});
  return exifLibrary;
}
const trimNumber=(value?: number)=>typeof value==='number' && Number.isFinite(value)?Number(value.toPrecision(4)):null;
export async function photoMetadata(file: File): Promise<GearRow[]> {
  const api=await getExif();
  const data=await api.parse(file,{gps:false,xmp:false,iptc:false,icc:false}) || {};
  const focal=trimNumber(data.FocalLength), equiv=trimNumber(data.FocalLengthIn35mmFormat), aperture=trimNumber(data.FNumber);
  const seconds=trimNumber(data.ExposureTime), reciprocal=1/(data.ExposureTime ?? NaN), iso=data.ISO||data.ISOSpeedRatings||data.PhotographicSensitivity;
  const body=[data.Make,data.Model].filter((name): name is string => Boolean(name));
  const camera=body.at(-1)?.toLowerCase().startsWith(body[0]?.toLowerCase() ?? '') ? body.at(-1) : body.join(' ');
  return [
    ['Camera body',camera],
    ['Lens',data.LensModel],
    ['Focal length',focal ? focal+' mm'+(equiv?' · '+equiv+' mm equivalent':'') : null],
    ['Aperture',aperture ? 'f/'+aperture : null],
    ['Shutter speed',seconds ? (seconds<1&&Math.abs(reciprocal-Math.round(reciprocal))<.02?'1/'+Math.round(reciprocal)+' s':seconds+' s') : null],
    ['ISO',iso ? String(iso) : null]
  ];
}

function imageSignals(media: HTMLImageElement) {
  const canvas=document.createElement('canvas');
  const scale=144/Math.max(media.naturalWidth,media.naturalHeight);
  const width=canvas.width=Math.max(4,Math.round(media.naturalWidth*scale));
  const height=canvas.height=Math.max(4,Math.round(media.naturalHeight*scale));
  const context=canvasContext(canvas,{willReadFrequently:true});
  context.drawImage(media,0,0,width,height);
  const rgba=context.getImageData(0,0,width,height).data;
  const light = new Float32Array(width*height);
  let highlights=0, shadows=0, intense=0, neutral=0, color=0, colorAbs=0;
  for (let i=0;i<light.length;i++) {
    const [r,g,b]=rgba.subarray(i*4,i*4+3);
    const y=light[i]=.2126*r+.7152*g+.0722*b;
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    shadows+=Number(y<13);highlights+=Number(y>246);intense+=Number(chroma>150);
    if (y>65&&y<220&&chroma<50) {neutral++;color+=r-b;colorAbs+=Math.abs(r-b);}
  }
  let total=0,border=0,xSum=0,ySum=0;
  for(let y=1;y<height;y++)for(let x=1;x<width;x++){
    const index=y*width+x;
    const edge=Math.max(0,(Math.abs(light[index]-light[index-1])+Math.abs(light[index]-light[index-width]))/2-10);
    const normalizedX=x/width,normalizedY=y/height;
    total+=edge;xSum+=edge*normalizedX;ySum+=edge*normalizedY;
    if(normalizedX<.13||normalizedX>.87||normalizedY<.13||normalizedY>.87)border+=edge;
  }
  return {highlights:highlights/light.length,shadows:shadows/light.length,intense:intense/light.length,
    border:total?border/total:0, activity:total/light.length,x:total?xSum/total:.5,y:total?ySum/total:.5,
    bias:neutral?color/neutral:0, pattern:colorAbs?Math.abs(color)/colorAbs:0, neutral:neutral/light.length};
}

export function gradePhoto(signals: ReturnType<typeof imageSignals>, analysis: Inspection, intent: string): Critique {
  const scores=analysis.frames[0].scores;
  const percent=(x: number)=>Math.round(x*100)+'%';
  const limit=(value: number)=>Math.max(0,Math.min(25,Math.round(value)));
  const edgeRisk=signals.border>.46&&signals.activity>.75;
  const sparse=signals.activity<1;
  const center=Math.hypot(signals.x-.5,signals.y-.5);
  const lightingRisk=signals.highlights>.08 || scores.bright>.72;
  const darkRisk=signals.shadows>.32 || scores.dark>.72;
  const cast=signals.neutral>.12&&Math.abs(signals.bias)>18&&signals.pattern>.75;
  const noisyColor=signals.intense>.24;
  const soft=scores.soft>.72;
  const small=Math.max(analysis.width,analysis.height)<900;
  const shades=intent==='low-key'||intent==='mono';
  const composition=limit(24-(edgeRisk?6:0)-(sparse?4:0)-(center>.3?3:0));
  const lighting=limit(24-(lightingRisk&&intent!=='high-key'?7:0)-(darkRisk&&!shades?6:0));
  const balance=limit(24-(cast&&intent==='natural'?7:0)-(noisyColor?4:0));
  const technique=limit(24-(soft?8:0)-(small?5:0));
  const categories: Critique['categories']=[
    ['Composition',composition,edgeRisk
      ?'A large share of strong edges lies near the border. Check the corners, then compare a tighter frame or a small change in camera position.'
      :sparse?'The frame has few high-contrast edges. Check that the intended point of attention still reads at thumbnail size.'
        :'The strongest edges are distributed away from the outer frame. Try one alternate placement to test whether the subject reads faster.'],
    ['Lighting',lighting,lightingRisk
      ?`${percent(signals.highlights)} of sampled pixels are near white. Inspect a meaningful bright area for lost texture. On the next capture, lower exposure slightly and compare.`
      :darkRisk?`${percent(signals.shadows)} of sampled pixels are near black. If those shadows hold important information, add reflected light or lighten the midtones.`
        :'The pixel sample shows no strong clipping warning. Compare where the light lands with what you most want the viewer to notice.'],
    ['Color balance',balance,cast
      ?`Muted midtones lean ${signals.bias>0?'warm':'cool'}. Check a surface you expect to be neutral. Keep the cast if it serves the mood.`
      :noisyColor?'A large area is strongly saturated. Compare a slightly lower-saturation edit and see if a smaller accent carries the image better.'
        :'The muted sample has no clear warm or cool cast. Compare skin or a neutral surface in Edit Lab before making a creative grade.'],
    ['Technical execution',technique,soft
      ?'The technical model sees possible softness. Inspect the intended subject at full size, then compare a braced take or a different focus point.'
      :small?`The source is ${analysis.width} × ${analysis.height}. Check the original file before judging sharpness or printing.`
        :`${analysis.width} × ${analysis.height}. The model sees no strong softness signal. Check the subject at 100% before selecting the keeper.`]
  ];
  return {score:categories.reduce((sum,row)=>sum+row[1],0),categories};
}
const studyAssets={cup:'Side light on a cup',stairs:'Lines and a point of attention',portrait:'Warm environmental portrait',night:'A pool of light at night'};
function listMetadata(rows: GearRow[]) {
  const list=element('dl','','gear-grid');
  for (const [label,value] of rows) list.append(element('dt',label),element('dd',value||'Not recorded'));
  return list;
}

export function photoLabPage(id: string) {
  const weekly=id==='weekly';
  const mission=weekly?weeklyChallenge().title:missionTitle(id);
  return `<div class="page-heading"><div><h1>Photo Lab</h1><p>Review a photo, read its original camera settings, and keep your best work.</p></div></div>
    <div class="detail-grid"><section class="panel"><h2>${mission?'Review for '+mission:'Review a photo'}</h2>
      <div class="upload-actions">
        <label class="button primary media-picker"><input id="critique-file" type="file" accept="image/*"><span>Open photo</span></label>
        <button id="critique-demo" class="button quiet" type="button">Try a sample</button>
      </div>
      <div class="lab-photo" id="critique-preview" hidden></div>
      <label class="form-label field" for="critique-intent">Editing intent</label><select id="critique-intent"><option value="natural">Natural color</option><option value="low-key">Low-key or silhouette</option><option value="high-key">Bright high-key</option><option value="mono">Black and white</option></select>
      <button class="button small section-gap" id="critique-run" type="button" disabled>Run photo critique</button>
      <p class="minor" id="critique-status" role="status">Photos are analyzed in your browser.</p>
      <div class="section-gap" id="critique-result" aria-live="polite"></div>
    </section><div class="detail-side">
      <section class="panel"><h2>EXIF & gear</h2><p class="minor">Values come from embedded metadata. A social media export or edited copy may have removed them.</p><div id="gear-result"></div></section>
      <section class="panel" id="photo-save-panel" hidden><h2>Keep this photo</h2>
        <label class="form-label field" for="photo-title">Title</label><input type="text" id="photo-title" maxlength="80">
        <label class="form-label field" for="photo-note">What you tried or changed</label><textarea id="photo-note" maxlength="600" rows="3"></textarea>
        <label class="check"><input type="checkbox" id="photo-weekly" ${weekly?'checked':''}><span>Enter this week’s private challenge</span></label>
        <div class="button-row"><button class="button small primary" id="photo-save" type="button">Save to portfolio</button><a class="text-link" href="#showroom">Open Showroom</a></div>
        <p class="minor" id="photo-saved" role="status"></p></section>
    </div></div>`;
}

export function bindPhotoLab(root: HTMLElement,id: string,signal: AbortSignal) {
  const $=lookup(root);
  const on=listenUntil(signal);
  let current: CritiqueDraft | undefined, url: string | undefined, selection=0;
  signal.addEventListener('abort',()=>{if(url)URL.revokeObjectURL(url);},{once:true});
  function showReport(report: Critique){
    const out=$('critique-result');
    out.replaceChildren(element('h2',`Practice score ${report.score} / 100`),element('p','Equal weight across four criteria. The estimate combines a technical model with pixel-based checks. It cannot infer your subject, story or artistic intent.','minor'));
    for(const [title,score,comment] of report.categories){
      const card=element('article','','critique-card');
      card.append(element('strong',title+' · '+score+' / 25'),element('p',comment));
      out.append(card);
    }
  }
  async function load(file: File, demo=false){
    if (!file || !isImage(file) || file.size>30000000 || !file.size){
      $('critique-status').textContent='Choose a photo under 30 MB. JPEG and PNG work across most browsers.';
      return;
    }
    if (url) URL.revokeObjectURL(url);
    const photo: CritiqueDraft=current={file,demo,id:crypto.randomUUID(),gear:[],savedAt:Date.now()};
    const previewUrl=url=URL.createObjectURL(file);
    $('critique-preview').replaceChildren();
    $('critique-preview').hidden=true;
    $('critique-run').disabled=true;
    $('critique-result').replaceChildren();
    $('photo-save-panel').hidden=true;
    $('photo-saved').textContent='';
    $('gear-result').textContent='Reading metadata…';
    $('critique-status').textContent='Opening photo…';
    const gear=photoMetadata(file).catch<GearRow[]>(()=>[['Camera body'],['Lens'],['Focal length'],['Aperture'],['Shutter speed'],['ISO']]);
    try{
      const img=await openMedia(previewUrl,false);
      if(signal.aborted || current!==photo){releaseMedia(img);return;}
      img.alt='Photo for critique';
      $('critique-preview').replaceChildren(img);
      $('critique-preview').hidden=false;
      $('critique-run').disabled=false;
      $('critique-status').textContent=img.naturalWidth+' × '+img.naturalHeight+' · Ready for critique';
      $('photo-save-panel').hidden=demo;
      $('photo-title').value=missionTitle(id) || file.name.replace(/\.[^.]+$/,'').slice(0,80);
      photo.gear=await gear;
      if(current===photo && !signal.aborted)$('gear-result').replaceChildren(listMetadata(photo.gear));
    }catch(error){
      if(current===photo && !signal.aborted){
        $('critique-status').textContent=errorMessage(error);
        photo.gear=await gear;
        if(current===photo && !signal.aborted)$('gear-result').replaceChildren(listMetadata(photo.gear));
      }
    }
  }
  const picker=$('critique-file');
  on(picker,'change',()=>{
    const file=picker.files?.[0];
    if(file){selection++;load(file);}
    picker.value='';
  });
  on($('critique-demo'),'click',async()=>{
    const selected=++selection;
    const source=await fetch('./media/portrait.webp').catch(()=>null);
    const image=source?.ok?await source.blob().catch(()=>null):null;
    if(signal.aborted||selected!==selection)return;
    if(image)load(new File([image],'Window-light portrait.webp',{type:'image/webp'}),true);
    else $('critique-status').textContent='The sample could not load. You can open your own photo.';
  });
  on($('critique-run'),'click',async()=>{
    const photo=current, source=url, img=$('critique-preview').querySelector('img'), intent=$('critique-intent').value;
    if(!photo||!source||!img)return;
    $('critique-run').disabled=true;
    $('critique-status').textContent='Analyzing tonal range, edge placement and detail…';
    try{
      const analysis=await inspect(source,false);
      if(signal.aborted||photo!==current)return;
      photo.report=gradePhoto(imageSignals(img),analysis,intent);
      showReport(photo.report);
      $('critique-status').textContent='Review ready. Compare the comments with your intended shot.';
    }catch(error){if(!signal.aborted&&photo===current)$('critique-status').textContent=errorMessage(error);}
    finally{if(!signal.aborted&&photo===current)$('critique-run').disabled=false;}
  });
  on($('photo-save'),'click',async()=>{
    const photo=current,title=$('photo-title').value.trim();
    if(!photo||photo.demo)return;
    if(!title){$('photo-saved').textContent='Enter a title first.';$('photo-title').focus();return;}
    $('photo-save').disabled=true;
    try{
      const {demo,...saved}=photo;
      await savePortfolioPhoto({...saved,title,note:$('photo-note').value.trim(),mission:id!=='weekly'?missionTitle(id):undefined,week:$('photo-weekly').checked?weeklyChallenge().key:undefined});
      if(current===photo&&!signal.aborted)$('photo-saved').textContent='Saved to your portfolio on this device.';
    }catch{if(!signal.aborted)$('photo-saved').textContent='Could not save. Browser storage may be full or unavailable.';}
    finally{if(!signal.aborted)$('photo-save').disabled=false;}
  });
  if (transferredPhoto) {
    const file=transferredPhoto;
    transferredPhoto=undefined;
    load(file);
  }
}

export function showroomPage() {
  const weekly=weeklyChallenge();
  return `<div class="page-heading"><div><h1>Showroom</h1><p>Review a study, keep your portfolio in view, and compare your weekly practice.</p></div><a class="button primary small" href="#photo-lab">Add a photo</a></div>
    <div class="detail-grid"><section class="panel" id="showroom-gallery">
      <div class="section-title"><h2>Gallery</h2><span class="pill" id="showroom-count">Loading</span></div>
      <p class="minor">Swipe for the next photo or use the buttons. Ratings are private practice notes.</p>
      <figure id="showroom-slide" class="showroom-slide"></figure>
      <div class="button-row"><button class="button small" type="button" id="showroom-prev">Previous</button><button class="button small" type="button" id="showroom-next">Next</button></div>
      <div class="quiz-answers ratings-row" id="showroom-rate" aria-label="Practice rating"></div><p class="minor" id="showroom-rating" role="status"></p>
    </section><div class="detail-side"><section class="panel"><h2>Weekly challenge</h2><p class="minor">Week of ${weekly.key}</p><h3 class="section-gap">${weekly.title}</h3><p>${weekly.brief}</p>
      <div class="button-row section-gap"><a class="button small" href="#practice/${weekly.lesson}">Practice lesson</a><a class="button primary small" href="#photo-lab/weekly">Enter a photo</a></div>
      <h3 class="section-gap">Your entries this week</h3><div id="weekly-entries"></div></section>
      <section class="panel"><h2>Portfolio</h2><p class="minor">Your photos are saved on this device.</p><div id="portfolio-entries"></div><a class="text-link" href="#portfolio">Portfolio milestones</a></section>
      <section class="panel"><h2>Photography groups</h2><p class="minor">These groups live outside your private Fieldnotes gallery.</p><ul class="showroom-list">
        <li><a class="text-link" href="https://www.meetup.com/topics/foto/in/" target="_blank" rel="noopener">Find photography groups in India</a></li>
        <li><a class="text-link" href="https://www.flickr.com/groups/mobilephotography/" target="_blank" rel="noopener">Flickr mobile photography group</a></li>
        <li><a class="text-link" href="https://commons.wikimedia.org/wiki/Commons:Photo_challenge" target="_blank" rel="noopener">Wikimedia photo challenges</a></li>
      </ul></section>
    </div></div>`;
}
export async function bindShowroom(root: HTMLElement,signal: AbortSignal) {
  const $=lookup(root);
  const on=listenUntil(signal);
  let photos: PortfolioPhoto[]=[];
  try{photos=await portfolioPhotos();}catch{$('portfolio-entries').textContent='Browser media storage is unavailable.';}
  if(signal.aborted)return;
  const weekly=weeklyChallenge();
  const examples=Object.entries(studyAssets).map(([id,title])=>({id:'study-'+id,title,src:'./media/'+id+'.webp',note:'Fieldnotes illustration. Compare the framing and light before rating.'}));
  const classic={id:'study-lange',title:'Migrant Mother',src:'./media/lange.webp',note:'Dorothea Lange · Library of Congress. Study the hands and the relationship between the three heads.'};
  const cards: GalleryCard[]=[...photos,classic,...examples];
  let index=0, start: {x:number;y:number} | undefined, source: string | undefined;
  function pointTo(id: string){
    const next=cards.findIndex(card=>card.id===id);
    if(next>=0){index=next;draw();}
  }
  function cardLinks(container: HTMLElement, entries: PortfolioPhoto[], empty: string) {
    if(!entries.length){container.textContent=empty;return;}
    const list=element('ul','','showroom-list');
    for(const entry of entries){
      const item=element('li');
      const button=element('button',entry.title,'text-link bare-button');
      button.type='button';
      on(button,'click',()=>pointTo(entry.id));
      item.append(button,element('span',entry.report?' · '+entry.report.score+'/100':'','minor'));
      list.append(item);
    }
    container.replaceChildren(list);
  }
  cardLinks($('weekly-entries'),photos.filter(photo=>photo.week===weekly.key).sort((a,b)=>(b.report?.score??-1)-(a.report?.score??-1)),'No entries this week.');
  cardLinks($('portfolio-entries'),photos,'Save a photo from Photo Lab to start.');
  function draw(){
    if(source)URL.revokeObjectURL(source);
    source=undefined;
    const photo=cards[index];
    const figure=$('showroom-slide');
    const image=element('img');
    image.alt=photo.title;
    image.src='file' in photo ? (source=URL.createObjectURL(photo.file)) : photo.src;
    const caption=element('figcaption');
    caption.append(element('strong',photo.title),element('p',photo.note||'Your portfolio photo','minor'));
    if('mission' in photo && photo.mission)caption.append(element('p','Field mission · '+photo.mission,'minor'));
    if('report' in photo && photo.report)caption.append(element('p','AI-assisted practice score · '+photo.report.score+'/100','minor'));
    const gear=element('details');
    gear.append(element('summary','EXIF & gear'));
    if('gear' in photo && photo.gear.some(row=>row[1]))gear.append(listMetadata(photo.gear));
    else gear.append(element('p','No embedded gear metadata is available.','minor'));
    figure.replaceChildren(image,caption,gear);
    $('showroom-count').textContent=(index+1)+' / '+cards.length;
    const current=readLocal<Record<string,number>>('showroom-ratings',{ })[photo.id];
    $('showroom-rating').textContent=current?'Your rating · '+current+'/5':'Rate the frame from 1 to 5.';
    for(const button of $('showroom-rate').children)button.setAttribute('aria-pressed',String(current===Number(button.getAttribute('data-stars'))));
  }
  for(let stars=1;stars<=5;stars++){
    const button=element('button',String(stars),'button small quiet');
    button.type='button';button.dataset.stars=String(stars);button.setAttribute('aria-label','Rate '+stars+' out of 5');
    on(button,'click',()=>{
      const ratings={...readLocal<Record<string,number>>('showroom-ratings',{}),[cards[index].id]:stars};
      if(writeLocal('showroom-ratings',ratings))draw();
      else $('showroom-rating').textContent='Browser storage is unavailable.';
    });
    $('showroom-rate').append(button);
  }
  function advance(delta: number){index=(index+delta+cards.length)%cards.length;draw();}
  on($('showroom-prev'),'click',()=>advance(-1));
  on($('showroom-next'),'click',()=>advance(1));
  const slide=$('showroom-slide');
  on(slide,'pointerdown',event=>{ if(event.target instanceof HTMLImageElement){start={x:event.clientX,y:event.clientY};event.target.setPointerCapture(event.pointerId);} });
  on(slide,'pointerup',event=>{
    if(!start)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;
    start=undefined;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))advance(dx<0?1:-1);
  });
  on(slide,'pointercancel',()=>{start=undefined;});
  signal.addEventListener('abort',()=>{if(source)URL.revokeObjectURL(source);},{once:true});
  draw();
}
