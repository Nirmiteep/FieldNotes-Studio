import {canvasContext} from './dom.js';
import type {Listen, Lookup} from './dom.js';
export type CaptureMode = 'photo' | 'video';
type CameraControl = {
  id: 'zoom' | 'exposure';
  key: 'zoom' | 'exposureCompensation';
  natural: number;
  min: number;
  max: number;
  step: number;
  cameraLabel: string;
  digitalLabel: string;
};
type Slider = CameraControl & {native: boolean; initial: number; value: number; applied: number};
interface CameraSession {
  track: MediaStreamTrack;
  constraints: MediaTrackConstraints;
  canvasVideo: boolean;
  pending: Promise<void>;
  sliders: Slider[];
  queued?: boolean;
  error?: string;
}

const controls: CameraControl[] = [
  {id:'zoom', key:'zoom', natural:1, min:1, max:3, step:.1, cameraLabel:'Camera zoom', digitalLabel:'Digital zoom'},
  {id:'exposure', key:'exposureCompensation', natural:0, min:-1, max:1, step:.1, cameraLabel:'Exposure compensation', digitalLabel:'Digital brightness'}
];

const bounded = (value: number,min: number,max: number) => Math.min(max,Math.max(min,value));
const supportsCanvasVideo = () => typeof HTMLCanvasElement.prototype.captureStream==='function';

function describe(control: Slider) {
  const value = Number(control.value.toFixed(2));
  if (control.id==='zoom') return value+'×';
  if (!control.native) return Number((2**value).toFixed(2))+'× brightness';
  return (value>0?'+':'')+value+' EV';
}

function paint(preview: HTMLVideoElement, canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, zoom: number, gain: number) {
  const width=preview.videoWidth, height=preview.videoHeight;
  if (!width || !height) return;
  const ratio=canvas.width/canvas.height;
  const cropWidth=Math.min(width,height*ratio)/zoom;
  const cropHeight=cropWidth/ratio;
  const frame: [HTMLVideoElement, number, number, number, number, number, number, number, number]=[preview,(width-cropWidth)/2,(height-cropHeight)/2,cropWidth,cropHeight,0,0,canvas.width,canvas.height];
  context.drawImage(...frame);
  // Multiplication and additive compositing also work on browsers without canvas filters.
  if (gain<1) {
    const level=Math.round(255*gain);
    context.globalCompositeOperation='multiply';
    context.fillStyle=`rgb(${level},${level},${level})`;
    context.fillRect(0,0,canvas.width,canvas.height);
  } else if (gain>1) {
    context.globalCompositeOperation='lighter';
    context.globalAlpha=gain-1;
    context.drawImage(...frame);
    context.globalAlpha=1;
  }
  context.globalCompositeOperation='source-over';
}

export function bindAdjustments($: Lookup, on: Listen, preview: HTMLVideoElement) {
  const frame=$('camera-frame'), panel=$('camera-settings'), note=$('settings-note');
  let camera: CameraSession | undefined;
  let mode: CaptureMode='photo';

  function hasDigitalSettings(current: CameraSession | undefined) {
    return current?.sliders.some(control=>!control.native);
  }
  function digitalEnabled(current: CameraSession | undefined) {
    return mode==='photo' || current?.canvasVideo;
  }
  function softwareValues() {
    if (!camera || !digitalEnabled(camera)) return {zoom:1,gain:1};
    const [zoom,exposure]=camera.sliders;
    return {zoom:zoom.native?1:zoom.value,gain:exposure.native?1:2**exposure.value};
  }
  function updatePreview() {
    const {zoom,gain}=softwareValues();
    frame.style.setProperty('--camera-zoom',String(zoom));
    frame.style.setProperty('--camera-gain',String(gain));
    if (preview.videoWidth && preview.videoHeight) {
      frame.style.setProperty('--camera-aspect',String(preview.videoWidth/preview.videoHeight));
    }
  }
  function render() {
    panel.hidden=!camera;
    if (!camera) {updatePreview();return;}
    for (const slider of camera.sliders) {
      const input=$(`camera-${slider.id}` as const);
      $('camera-'+slider.id+'-label').textContent=slider.native?slider.cameraLabel:slider.digitalLabel;
      input.min=String(slider.min);
      input.max=String(slider.max);
      input.step=String(slider.step);
      input.value=String(slider.value);
      input.disabled=!slider.native && !digitalEnabled(camera);
      $(`camera-${slider.id}-value` as const).value=input.disabled?'Unavailable':describe(slider);
    }
    note.textContent=camera.error || (hasDigitalSettings(camera)
      ? digitalEnabled(camera)
        ? 'Digital zoom crops the frame. Digital brightness changes the saved image or clip without changing sensor exposure.'
        : 'This browser cannot apply digital settings to recorded video. Camera controls are available when supported.'
      : 'Camera settings apply to the live preview and to your capture.');
    updatePreview();
  }
  function queueNative() {
    const current=camera;
    if (!current || current.queued || !current.sliders.some(slider=>slider.native)) return;
    current.queued=true;
    current.pending=current.pending.then(async()=>{
      current.queued=false;
      if (current!==camera) return;
      const native=current.sliders.filter(slider=>slider.native);
      const requested=Object.fromEntries(native.map(slider=>[slider.key,slider.value]));
      try {
        const prior=current.constraints;
        await current.track.applyConstraints({...prior,advanced:[...(prior.advanced||[]),requested]});
        if (camera!==current || current.queued) return;
        const actual=current.track.getSettings?.() || {};
        for (const slider of native) {
          if (Number.isFinite(actual[slider.key]) && Math.abs(actual[slider.key]!-requested[slider.key])>Math.max(slider.step*.55,.02)) {
            throw new Error('Setting was not applied');
          }
        }
      } catch {
        if (camera!==current || current.queued) return;
        const actual=current.track.getSettings?.() || {};
        for (const slider of native) {
          const value=actual[slider.key];
          slider.value=typeof value==='number' && Number.isFinite(value)?bounded(value,slider.min,slider.max):slider.applied;
        }
        current.error='The camera could not apply that setting. Try a smaller adjustment.';
        render();
        return;
      }
      for (const slider of native) slider.applied=requested[slider.key];
    });
  }
  function useTrack(track: MediaStreamTrack) {
    const capabilities=track.getCapabilities?.() || {};
    const settings=track.getSettings?.() || {};
    camera={
      track, constraints:track.getConstraints?.() || {}, canvasVideo:supportsCanvasVideo(), pending:Promise.resolve(),
      sliders:controls.map(control=>{
        const range=capabilities[control.key];
        const low=range?.min, high=range?.max;
        const native=typeof low==='number' && Number.isFinite(low)
          && typeof high==='number' && Number.isFinite(high) && high>low
          && typeof track.applyConstraints==='function';
        const min=native?low:control.min;
        const max=native?high:control.max;
        const nativeStep=range?.step;
        const step=native && typeof nativeStep==='number' && Number.isFinite(nativeStep) && nativeStep>0?nativeStep:control.step;
        const currentValue=settings[control.key];
        const initial=native && typeof currentValue==='number' && Number.isFinite(currentValue)?currentValue:control.natural;
        const value=bounded(initial,min,max);
        return {...control,min,max,step,native,value,initial:value,applied:value};
      })
    };
    render();
  }

  for (const [index,control] of controls.entries()) on($('camera-'+control.id),'input',()=>{
    if (!camera) return;
    const slider=camera.sliders[index];
    slider.value=Number($(`camera-${control.id}` as const).value);
    camera.error='';
    render();
    if (slider.native) queueNative();
  });
  on($('reset-camera-settings'),'click',()=>{
    if (!camera) return;
    for (const slider of camera.sliders) slider.value=slider.initial;
    camera.error='';
    render();
    queueNative();
  });
  on(preview,'resize',updatePreview);

  function draw(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
    const {zoom,gain}=softwareValues();
    paint(preview,canvas,context,zoom,gain);
  }

  function photo(canvas: HTMLCanvasElement) {
    canvas.width=preview.videoWidth;
    canvas.height=preview.videoHeight;
    draw(canvas,canvasContext(canvas,{alpha:false}));
  }

  function processedVideo() {
    if (!camera?.canvasVideo || !hasDigitalSettings(camera)) return null;
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,1920/Math.max(preview.videoWidth,preview.videoHeight));
    canvas.width=Math.max(1,Math.round(preview.videoWidth*scale));
    canvas.height=Math.max(1,Math.round(preview.videoHeight*scale));
    const context=canvasContext(canvas,{alpha:false});
    draw(canvas,context);
    const fps=bounded(camera.track.getSettings?.().frameRate||30,1,30);
    const stream=canvas.captureStream(fps);
    const [track]=stream.getVideoTracks();
    if (!track) throw new Error('Camera processing stream unavailable');
    // Draw even when the preview is scrolled offscreen or the scene is still.
    const timer=setInterval(()=>draw(canvas,context),1000/fps);
    return {track, stop(){
      clearInterval(timer);
      track.stop();
    }};
  }

  return {
    useTrack, photo, processedVideo,
    setMode(next: CaptureMode){mode=next;render();},
    ready:()=>camera?.pending,
    stop(){camera=undefined;render();},
    disableVideoProcessing(){
      if (!camera) return;
      camera.canvasVideo=false;
      camera.error='This browser could not record with digital adjustments. You can start another clip with any available camera controls.';
      render();
    }
  };
}
