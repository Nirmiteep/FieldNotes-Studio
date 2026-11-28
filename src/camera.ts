import type {Listen, Lookup} from './dom.js';
import type {CaptureMode} from './camera-adjustments.js';
import {waitFor} from './quality.js';
import {bindAdjustments} from './camera-adjustments.js';

export const embedded = () => window.self !== window.top;
const stopTracks = (stream?: MediaStream) => stream?.getTracks().forEach(track=>track.stop());

function policyBlocksCamera() {
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  return policy?.allowsFeature?.('camera') === false;
}

function cameraError(error: unknown) {
  switch (error instanceof Error ? error.name : undefined) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return embedded()
        ? 'Camera access is blocked in this view. Open the assignment in your phone browser or use the phone camera picker below.'
        : 'Camera permission was denied. Allow Camera for this site in your browser, or use the phone camera picker below.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'This browser could not find a camera. Use the phone camera picker or choose a saved file.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'The camera could not start. Close other apps using it or use the phone camera picker.';
    default:
      return 'The live camera could not start. Try the phone camera picker below.';
  }
}

async function requestCamera() {
  const devices = navigator.mediaDevices;
  try {
    return await devices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  } catch (error) {
    if (!(error instanceof Error) || !['OverconstrainedError','ConstraintNotSatisfiedError','TypeError'].includes(error.name)) throw error;
    return devices.getUserMedia({video:true,audio:false});
  }
}

export function bindCamera($: Lookup, on: Listen, add: (files: File[]) => void, signal: AbortSignal) {
  const panel=$('capture'), preview=$('live-preview'), message=$('camera-message');
  const take=$('take-live-photo'), video=$('record-live-video'), audio=$('audio');
  const photo=$('photo'), record=$('record'), close=$('close-camera');
  const fallback=$('capture-fallback'), browserLink=$('standalone-capture');
  const adjustments=bindAdjustments($,on,preview);
  let stream: MediaStream | undefined;
  let microphone: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let processing: ReturnType<typeof adjustments.processedVideo> | undefined;
  let recordingTimer: number | undefined, requestTimer: number | undefined;
  let generation=0, opening=false, recordingBusy=false;
  let mode: CaptureMode='photo';

  if (embedded()) {
    browserLink.href=location.origin+location.pathname+location.hash;
    browserLink.hidden=false;
  }

  function showMode() {
    const filming=mode==='video';
    adjustments.setMode(mode);
    $('capture-title').textContent=filming?'Live video camera':'Live photo camera';
    $('audio-option').hidden=record.hidden=!filming;
    photo.hidden=filming;
    photo.disabled=!preview.videoWidth;
    record.disabled=!preview.videoWidth || !window.MediaRecorder || recordingBusy;
  }

  function stop() {
    generation++;
    opening=recordingBusy=false;
    clearTimeout(requestTimer);
    clearInterval(recordingTimer);
    if (recorder?.state==='recording') recorder.stop();
    recorder=undefined;
    processing?.stop();
    processing=undefined;
    adjustments.stop();
    stopTracks(microphone);
    stopTracks(stream);
    microphone=stream=undefined;
    preview.pause();
    preview.srcObject=null;
    $('camera-frame').hidden=close.hidden=true;
    photo.hidden=record.hidden=$('audio-option').hidden=true;
    take.disabled=video.disabled=audio.disabled=false;
    $('capture-title').textContent='Live camera preview';
    record.textContent='Start recording';
    close.textContent='Close preview';
  }

  async function openCamera(nextMode: CaptureMode) {
    mode=nextMode;
    panel.open=true;
    showMode();
    panel.scrollIntoView({block:'nearest'});
    if (opening) return;
    if (stream) {
      message.textContent=mode==='photo'?'Frame your shot, then tap Capture photo.':'Frame your shot, then tap Start recording.';
      return;
    }
    if (policyBlocksCamera() || !window.isSecureContext || typeof navigator.mediaDevices?.getUserMedia!=='function') {
      fallback.open=true;
      message.textContent=embedded()
        ? 'Live camera is unavailable inside this preview. Open the assignment in Chrome or Safari, or use the phone camera picker below.'
        : 'This browser cannot open a live preview. Try the phone camera picker below.';
      $(mode==='photo'?'native-photo':'native-video').click();
      return;
    }
    const session=++generation;
    opening=true;
    close.hidden=false;
    close.textContent='Cancel';
    message.textContent='Waiting for camera permission. Tap Allow if asked.';
    requestTimer=setTimeout(()=>{
      if(opening && generation===session)message.textContent='Still waiting for camera access. You can cancel and use the phone camera picker.';
    },12000);
    try {
      const candidate=await requestCamera();
      if (signal.aborted || !panel.open || generation!==session) {
        stopTracks(candidate);
        return;
      }
      stream=candidate;
      preview.muted=true;
      preview.srcObject=candidate;
      $('camera-frame').hidden=false;
      const ready=preview.readyState>=2 ? Promise.resolve() : waitFor(preview,'loadeddata');
      await Promise.all([preview.play(),ready]);
      if (generation!==session || signal.aborted) return;
      if (!preview.videoWidth) throw new Error('No camera frame');
      close.textContent='Close preview';
      adjustments.useTrack(candidate.getVideoTracks()[0]);
      showMode();
      if (mode==='video' && !window.MediaRecorder) {
        fallback.open=true;
        message.textContent='Camera is on. This browser needs the phone video picker below to record.';
      } else {
        message.textContent=mode==='photo'
          ? 'Frame your shot, then tap Capture photo.'
          : 'Frame your shot, then tap Start recording. Clips can run for up to 60 seconds.';
      }
      for (const track of candidate.getVideoTracks()) on(track,'ended',()=>{
        if (generation!==session) return;
        stop();
        message.textContent='The camera stopped. Open it again or use the phone camera picker.';
      });
    } catch (error) {
      if (generation!==session || signal.aborted) return;
      stop();
      fallback.open=true;
      message.textContent=cameraError(error);
    } finally {
      if (generation===session) {
        opening=false;
        clearTimeout(requestTimer);
      }
    }
  }
  on(take,'click',()=>openCamera('photo'));
  on(video,'click',()=>openCamera('video'));

  on(photo,'click',async()=>{
    if (!preview.videoWidth) return;
    const session=generation;
    await adjustments.ready();
    if (generation!==session || signal.aborted) return;
    const canvas=document.createElement('canvas');
    adjustments.photo(canvas);
    canvas.toBlob(blob=>{
      if (!blob || signal.aborted) return;
      if (generation===session) {
        stop();
        panel.open=false;
      }
      add([new File([blob],`field-photo-${Date.now()}.jpg`,{type:'image/jpeg'})]);
    },'image/jpeg',.92);
  });

  function unlockRecording() {
    processing?.stop();
    processing=undefined;
    stopTracks(microphone);
    microphone=undefined;
    recordingBusy=false;
    take.disabled=video.disabled=audio.disabled=false;
    record.textContent='Start recording';
    showMode();
  }
  on(record,'click',async()=>{
    if (recorder?.state==='recording') {
      record.disabled=true;
      recorder.stop();
      return;
    }
    if (!stream || recordingBusy) return;
    const session=generation;
    const chunks: Blob[]=[];
    let silent=false;
    recordingBusy=true;
    record.disabled=take.disabled=video.disabled=audio.disabled=true;
    if (audio.checked) {
      message.textContent='Waiting for microphone permission…';
      try {
        const mic=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
        if (signal.aborted || generation!==session) { stopTracks(mic); return; }
        microphone=mic;
      } catch {
        if (signal.aborted || generation!==session) return;
        silent=true;
      }
    }
    await adjustments.ready();
    if (signal.aborted || generation!==session) return;
    let processingAttempted=false;
    try {
      processingAttempted=true;
      processing=adjustments.processedVideo();
      processingAttempted=!!processing;
      const audioTracks=microphone?.getAudioTracks()||[];
      const videoTrack=processing?.track || stream.getVideoTracks()[0];
      const liveSource=new MediaStream([videoTrack,...audioTracks]);
      const types=liveSource.getAudioTracks().length
        ? ['video/mp4','video/webm;codecs=vp8,opus','video/webm']
        : ['video/mp4','video/webm;codecs=vp8','video/webm'];
      const mime=types.find(type=>MediaRecorder.isTypeSupported?.(type));
      const capture=new MediaRecorder(liveSource,mime?{mimeType:mime,videoBitsPerSecond:4000000}:undefined);
      recorder=capture;
      capture.ondataavailable=event=>{if(event.data.size) chunks.push(event.data);};
      capture.onerror=()=>{
        if (session!==generation) return;
        clearInterval(recordingTimer);
        capture.onstop=null;
        unlockRecording();
        if (processingAttempted) adjustments.disableVideoProcessing();
        fallback.open=true;
        message.textContent='Live recording failed. Try again or use the phone video picker.';
      };
      capture.onstop=()=>{
        if (signal.aborted || session!==generation) return;
        clearInterval(recordingTimer);
        const type=capture.mimeType||chunks[0]?.type||'video/webm';
        if (chunks.length) {
          stop();
          panel.open=false;
          add([new File(chunks,`field-video-${Date.now()}.${type.includes('mp4')?'mp4':'webm'}`,{type})]);
        } else {
          unlockRecording();
          message.textContent='No clip was captured. Try recording again.';
        }
      };
      capture.start(1000);
      const started=Date.now();
      const label=silent?'Recording without microphone audio':'Recording';
      record.textContent='Stop recording';
      record.disabled=false;
      message.textContent=label+' · 0 / 60 seconds';
      recordingTimer=setInterval(()=>{
        const seconds=Math.floor((Date.now()-started)/1000);
        if (seconds>=60 && capture.state==='recording') {
          record.disabled=true;
          capture.stop();
        } else message.textContent=`${label} · ${seconds} / 60 seconds`;
      },250);
    } catch {
      unlockRecording();
      if (processingAttempted) adjustments.disableVideoProcessing();
      fallback.open=true;
      message.textContent='Could not start live recording. Try again or use the phone video picker.';
    }
  });
  on(close,'click',()=>{
    const recording=recorder?.state==='recording';
    stop();
    panel.open=false;
    message.textContent=recording?'Recording discarded. Use Stop recording to keep a clip.':'Preview closed.';
  });
  on(panel,'toggle',()=>{if(!panel.open)stop();});
  on(window,'pagehide',stop);
  signal.addEventListener('abort',stop,{once:true});
}
