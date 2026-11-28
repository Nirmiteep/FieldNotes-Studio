import {canvasContext} from './dom.js';

export type MediaSource = HTMLImageElement | HTMLVideoElement;
export type Defect = 'soft' | 'dark' | 'bright';
type Detector = {weights: number[]; bias: number};
type QualityModel = {mean: number[]; scale: number[]; detectors: Record<Defect, Detector>};
export interface Inspection {
  width: number;
  height: number;
  duration: number;
  frames: {time: number; mean: number; warmBias: number; scores: Record<Defect, number>}[];
}

let modelRequest: Promise<QualityModel> | undefined;
export const sizeOf = (media: MediaSource): [number, number] => media instanceof HTMLVideoElement
  ? [media.videoWidth, media.videoHeight] : [media.naturalWidth, media.naturalHeight];
export const isVideo = (file: File) => file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|3gp|3gpp)$/i.test(file.name);
export const isImage = (file: File) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|heif|heic)$/i.test(file.name);

export function waitFor(element: EventTarget, event: string) {
  return new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(failed,10000);
    function cleanup(){
      clearTimeout(timer);
      element.removeEventListener(event,done);
      element.removeEventListener('error',failed);
    }
    function done(){cleanup();resolve();}
    function failed(){cleanup();reject(new Error('This browser could not read the media. Try JPEG, PNG, WebP, MP4 or WebM.'));}
    element.addEventListener(event,done,{once:true});
    element.addEventListener('error',failed,{once:true});
  });
}
export function openMedia(url: string, video: false): Promise<HTMLImageElement>;
export function openMedia(url: string, video: true): Promise<HTMLVideoElement>;
export function openMedia(url: string, video: boolean): Promise<MediaSource>;
export async function openMedia(url: string, video: boolean) {
  const item=document.createElement(video?'video':'img');
  if (item instanceof HTMLVideoElement) {
    item.muted=true;
    item.playsInline=true;
    item.preload='auto';
  }
  const ready=waitFor(item,video?'loadeddata':'load');
  item.src=url;
  await ready;
  return item;
}
export async function seek(media: HTMLVideoElement, time: number){
  if(Math.abs(media.currentTime-time)<.02)return;
  const ready=waitFor(media,'seeked');
  media.currentTime=time;
  await ready;
}
export function releaseMedia(media: MediaSource | undefined){
  if(!media)return;
  if(media instanceof HTMLVideoElement)media.pause();
  media.removeAttribute('src');
  if(media instanceof HTMLVideoElement)media.load();
}

function frameFeatures(media: MediaSource){
  const [w,h]=sizeOf(media);
  const canvas=document.createElement('canvas');
  const scale=160/Math.max(w,h);
  const width=canvas.width=Math.max(3,Math.round(w*scale));
  const height=canvas.height=Math.max(3,Math.round(h*scale));
  const context=canvasContext(canvas,{willReadFrequently:true});
  context.drawImage(media,0,0,width,height);
  const {data}=context.getImageData(0,0,width,height);
  const count=width*height;
  const luma=new Float32Array(count);
  const hist=new Uint32Array(256);
  let sum=0,squares=0,dark=0,bright=0,rg=0,bg=0;
  for(let i=0;i<count;i++){
    const r=data[i*4]/255,g=data[i*4+1]/255,b=data[i*4+2]/255;
    const y=.2126*r+.7152*g+.0722*b;
    luma[i]=y;
    hist[Math.min(255,Math.floor(y*256))]++;
    sum+=y;squares+=y*y;dark+=Number(y<.07);bright+=Number(y>.96);rg+=r-g;bg+=b-g;
  }
  const quantile=(fraction: number)=>{
    let accumulated=0;
    for(const [i,value] of hist.entries()){
      accumulated+=value;
      if(accumulated>=fraction*count)return i/255;
    }
    return 1;
  };
  let g=0,c=0,strong=0;
  for(let y=1;y<height-1;y++){
    for(let x=1;x<width-1;x++){
      const i=y*width+x,center=luma[i];
      const gradient=(Math.abs(center-luma[i-1])+Math.abs(center-luma[i-width]))/2;
      g+=gradient;
      strong+=Number(gradient>.055);
      c+=Math.abs(4*center-luma[i-1]-luma[i+1]-luma[i-width]-luma[i+width]);
    }
  }
  const interior=(width-2)*(height-2);
  const mean=sum/count;
  return [mean,Math.sqrt(Math.max(0,squares/count-mean*mean)),dark/count,bright/count,
    quantile(.1),quantile(.5),quantile(.9),rg/count,bg/count,g/interior,strong/interior,c/interior,
    (c/interior)/Math.max(.001,g/interior)];
}
function predict(values: number[], model: QualityModel): Record<Defect, number> {
  const normalized=values.map((v,i)=>(v-model.mean[i])/model.scale[i]);
  const probability = ({weights, bias}: Detector) =>
    1 / (1 + Math.exp(-weights.reduce((z,w,i)=>z+w*normalized[i],bias)));
  return {
    soft: probability(model.detectors.soft),
    dark: probability(model.detectors.dark),
    bright: probability(model.detectors.bright),
  };
}
export async function inspect(url: string, video: boolean): Promise<Inspection>{
  modelRequest??=fetch('./media/quality-model.json').then(response=>{
    if(!response.ok)throw new Error('Unable to load the technical review model.');
    return response.json();
  }).catch(error=>{modelRequest=undefined;throw error;});
  const model=await modelRequest;
  const media=await openMedia(url,video);
  try {
    const [width,height]=sizeOf(media);
    const duration=media instanceof HTMLVideoElement && Number.isFinite(media.duration)?media.duration:0;
    const times=duration>.5?[.09,.29,.5,.71,.91].map(f=>f*duration):[0];
    const frames: Inspection['frames']=[];
    for(const time of times){
      if(media instanceof HTMLVideoElement)await seek(media,time);
      const values=frameFeatures(media);
      frames.push({time,mean:values[0],warmBias:values[7]-values[8],scores:predict(values,model)});
    }
    return {width,height,duration,frames};
  }finally{releaseMedia(media);}
}
