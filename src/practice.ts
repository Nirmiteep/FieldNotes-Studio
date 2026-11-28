import {lookup,listenUntil} from './dom.js';
import {readLocal,writeLocal} from './field-data.js';

const tracks = [
  ['exposure','Exposure triangle','Understand what changes brightness, motion and depth.'],
  ['composition','Composition & framing','Direct attention with placement, visual paths and perspective.'],
  ['light','Light & color','Read light in the field, then make deliberate color choices.']
];

type PracticeTrack = 'exposure' | 'composition' | 'light';
type PracticeLesson = [string, PracticeTrack, string, string, string, string, string[], number, string];

const modules: PracticeLesson[] = [
  ['aperture','exposure','Aperture and depth','A lower f-number means a wider opening. It admits more light and can make the depth of field shallower. Distance and focal length also affect blur.',
    'Place an object near the phone with a distant background. Take one photo from close up and one from farther back, then compare background detail.',
    'Which change usually makes depth of field shallower?',['Using a wider opening','Raising ISO','Shortening exposure time'],0,'A wider opening gives a shallower depth of field when other variables stay fixed. On your A17, use camera-to-subject distance as a practical control.'],
  ['shutter','exposure','Shutter and motion','Shutter time is how long light accumulates. A shorter time can freeze a moving subject. A longer time accumulates movement as trails.',
    'Photograph a hand moving past a bright window and then in a dim room. Brace the phone and compare motion blur in both.',
    'What action most directly freezes a moving subject?',['Lowering ISO','Using a shorter shutter time','Turning on stabilization'],1,'Stabilization helps camera shake. A short shutter time reduces subject movement during the exposure.'],
  ['iso','exposure','ISO and noise','ISO changes gain or how the captured signal is rendered. It can brighten the output but does not make the sensor collect more photons.',
    'Capture a still object in subdued light and then add light. Compare fine texture at full size.',
    'How do you improve a noisy low-light photo when your subject is still?',['Digitally zoom in','Add light or brace the phone for a longer exposure','Increase saturation'],1,'More light or a longer usable exposure gives the sensor more signal. Raising ISO alone does not add scene light.'],
  ['tradeoffs','exposure','Trade one stop','One stop doubles or halves exposure or output brightness, depending on the parameter. From 1/125 s to 1/250 s gives roughly one stop less light.',
    'Find a bright scene. Tap the important subject, take a baseline, then lower brightness and compare highlight texture.',
    'To hold similar rendered brightness after 1/125 s changes to 1/250 s, which ISO change can compensate?',['400 to 200','400 to 800','400 stays unchanged'],1,'Doubling ISO can restore similar rendered brightness, though the faster shutter gathers less light and may affect noise.'],
  ['thirds','composition','Rule of thirds','Thirds place visual anchors near grid lines or intersections. Use them as a starting point to allocate subject and negative space.',
    'Frame one subject in the center, then near a third. Write which framing best serves your intent and why.',
    'When is a central composition a better option?',['When the scene is symmetrical or direct','Only when autofocus fails','Never'],0,'Centered placement can support symmetry, stillness or a direct gaze. Choose the framing that fits the intent.'],
  ['leading-lines','composition','Leading lines','Lines guide the eye through a frame. Their direction matters more than simply including a road, railing, or shadow.',
    'Find a walkway. Shoot from two distances and a low angle. Pick the frame where the line directs attention toward your subject.',
    'What makes a straight railing a strong leading line?',['Its end guides the eye toward something meaningful','It is always horizontal','It touches every edge'],0,'Check where the eye goes after following the railing. It can guide attention toward the subject or pull it away.'],
  ['symmetry','composition','Symmetry and balance','Symmetry gives both sides similar structure. Small differences in color, size or brightness can carry a lot of visual weight.',
    'Stand directly in front of a symmetrical building or doorway. Create one balanced frame and one deliberate break in the pattern.',
    'What is the first correction when symmetrical edges converge differently?',['Raise ISO','Center the phone and keep it level with the subject','Increase contrast'],1,'Change the camera position, height and tilt before correcting perspective in an editor.'],
  ['framing','composition','Frames and perspective','A foreground frame links the viewer to a subject and sets depth. Move the camera to change perspective and relationships.',
    'Use a window or doorway as a foreground frame. Walk closer and farther while keeping the same subject visible.',
    'What changes perspective when you photograph a person against a distant building?',['Only cropping later','Increasing saturation','Moving the camera relative to the subject'],2,'Changing camera position changes the relative sizes and angles of objects at different distances.'],
  ['light-direction','light','Read light direction','Front light flattens visible shape. Side light reveals texture and volume. Backlight can create separation or a silhouette.',
    'Put an object beside a window. Take front, side and backlit frames and compare the shapes of the shadows.',
    'Which light direction tends to emphasize texture?',['Front','Side','Room lights off'],1,'Side light creates small shadows across raised details. Compare it with front light to see the texture change.'],
  ['harsh-light','light','Control harsh shadows','Shadow edges become harder as the light source becomes smaller from the subject’s point of view. Open shade or a larger source softens them.',
    'Photograph an object in direct sun and in open shade. Keep framing fixed. Note shadow edges and blown highlights.',
    'Which change usually softens unflattering noon shadows?',['Move into open shade','Use digital zoom','Raise contrast'],0,'Open shade often makes the visible sky a larger, softer source.'],
  ['twilight','light','Golden and blue hour','Low sun creates long shadows and can warm direct light. Blue hour is a short twilight period with cooler ambient light and useful contrasts with practical lights.',
    'Save a nearby pin in Shoot Planner. Photograph the same view at a golden-hour window and a blue-hour window.',
    'When should you arrive for a short light window?',['After it ends','At its midpoint','Before it starts, with framing already planned'],2,'Weather, terrain and buildings can shift the useful window. Arrive early enough to set up and compare.'],
  ['color','light','Color balance and grading','Set white balance for a believable neutral baseline, then use a grade to support mood. Complementary colors can give a small accent emphasis.',
    'Edit one photo in Edit Lab. Export a natural version and a mood version, then explain which colors serve your subject.',
    'What is a good first check when skin looks too orange?',['Maximize saturation','Compare a neutral surface and reduce the warm cast','Sharpen the whole photo'],1,'A neutral reference helps judge a cast before making a creative color choice.']
];
const paths={exposure:'camera-test',composition:'photo-study',light:'before-after'};
const mini=(key: PracticeTrack)=>key==='exposure'
  ? `<div class="experiment-settings">
      <label>Aperture<select id="practice-aperture"><option value="1.8">f/1.8</option><option value="2.8" selected>f/2.8</option><option value="4">f/4</option><option value="5.6">f/5.6</option><option value="8">f/8</option></select></label>
      <label>Shutter<select id="practice-shutter"><option value="30">1/30 s</option><option value="60">1/60 s</option><option value="125" selected>1/125 s</option><option value="250">1/250 s</option><option value="500">1/500 s</option></select></label>
      <label>ISO<select id="practice-iso"><option>100</option><option selected>200</option><option>400</option><option>800</option><option>1600</option></select></label></div>
      <div class="experiment-frame exposure-frame"><img src="./media/portrait.webp" alt="A potter beside a window"><div class="moving-test" aria-hidden="true"></div></div>
      <p class="minor" id="experiment-result" aria-live="polite"></p><p class="minor">This is a visual simulation. Your A17’s built-in lens has a fixed aperture.</p>`
  : key==='composition'
    ? `<div class="experiment-settings"><label>Composition guide<select id="practice-grid"><option value="thirds">Rule of thirds</option><option value="symmetry">Symmetry</option><option value="lines">Leading lines</option><option value="clean">Clean frame</option></select></label>
      <label>Reframe left or right<input type="range" id="practice-frame" min="0" max="100" value="50"></label></div>
      <div class="experiment-frame"><img id="practice-crop" src="./media/stairs.webp" alt="Stone staircase with a person standing near the top"><div id="practice-overlay" class="frame-guide thirds" aria-hidden="true"></div></div>
      <p class="minor" id="experiment-result">Move the frame and see where the subject lands. Real perspective changes require moving the camera.</p>`
    : `<div class="experiment-settings"><label>Light example<select id="practice-light"><option value="side">Warm side light</option><option value="shade">Cool shade</option><option value="harsh">Harsh contrast</option></select></label>
      <label>Image warmth<input type="range" id="practice-warm" min="-10" max="18" value="0"></label></div>
      <div class="experiment-frame"><img id="practice-color" src="./media/cup.webp" alt="Orange cup in side light"></div>
      <p class="minor" id="experiment-result">Trace the edge of the shadow. Observe shape and color separately.</p>`;

export function practicePage(id: string) {
  const active=modules.find(module=>module[0]===id);
  const progress=readLocal<Record<string, boolean>>('practice-v1',{});
  if (!active) return `<div class="page-heading"><div><h1>First Principles</h1><p>Learn a concept in a few minutes, test it visually, then take it into the field.</p></div><span class="pill success">${modules.filter(module=>progress[module[0]]).length} / ${modules.length} quizzes passed</span></div>
    <div class="grid-cards">${tracks.map(([key,label,summary])=>`<section class="panel track-panel"><h2>${label}</h2><p class="minor">${summary}</p>${modules.filter(v=>v[1]===key).map(([slug,,title])=>`<a class="list-link" href="#practice/${slug}"><strong>${title}</strong><span class="minor">${progress[slug]?'Passed':'Practice'}</span></a>`).join('')}</section>`).join('')}</div>`;
  const [slug,key,title,principle,mission,question,answers]=active;
  return `<a class="text-link back" href="#practice">First Principles</a><div class="page-heading"><div><h1>${title}</h1><p>${principle}</p></div></div>
    <div class="detail-grid"><section class="panel"><h2>Try it</h2>${mini(key)}</section><div class="detail-side">
      <section class="panel" id="practice-quiz"><h2>Quick check</h2><p>${question}</p><div class="quiz-answers">${answers.map((answer,index)=>`<button type="button" class="button quiet" data-answer="${index}">${answer}</button>`).join('')}</div><p class="minor" id="practice-result" role="status">${progress[slug]?'Passed. You can practice again.':''}</p></section>
      <section class="panel"><h2>Field mission</h2><p>${mission}</p><div class="button-row section-gap"><a class="button small" href="#planner">Plan the shoot</a><a class="button small quiet" href="#assignment/${paths[key]}">Related assignment</a><a class="button primary small" href="#photo-lab/${slug}">Review a mission photo</a></div></section>
    </div></div>`;
}

export const missionTitle=(id: string)=>modules.find(item=>item[0]===id)?.[2];
export function bindPractice(root: HTMLElement,id: string,signal: AbortSignal) {
  const module=modules.find(item=>item[0]===id);
  if (!module) return;
  const $=lookup(root);
  const on=listenUntil(signal);
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-answer]')) on(button,'click',()=>{
    const correct=Number(button.dataset.answer)===module[7];
    const persisted=!correct || writeLocal('practice-v1',{...readLocal<Record<string, boolean>>('practice-v1',{}),[module[0]]:true});
    $('practice-result').textContent=(correct?'Correct. ':'Try again. ')+module[8]+(persisted?'':' Browser storage is unavailable.');
    for (const option of root.querySelectorAll<HTMLButtonElement>('[data-answer]')) option.setAttribute('aria-pressed',String(option===button));
  });
  function measure() {
    const aperture=Number($('practice-aperture').value), shutter=Number($('practice-shutter').value), iso=Number($('practice-iso').value);
    const gain=(2.8/aperture)**2*(125/shutter)*(iso/200);
    const frame=root.querySelector<HTMLElement>('.exposure-frame');
    if (!frame) return;
    frame.style.setProperty('--gain',String(Math.min(3,Math.max(.15,gain))));
    frame.style.setProperty('--motion',Math.min(13,160/shutter)+'px');
    frame.style.setProperty('--depth',Math.max(0,5-aperture)+'px');
    const ev=Math.log2(gain);
    $('experiment-result').textContent=`${ev>=0?'+':''}${ev.toFixed(1)} stops vs. f/2.8 · 1/125 s · ISO 200. The moving bar shows relative blur.`+(iso>=800?' High ISO can make noise more visible.':'');
  }
  function reframe() {
    $('practice-overlay').className='frame-guide '+$('practice-grid').value;
    $('practice-crop').style.objectPosition=$('practice-frame').value+'% center';
  }
  function relight() {
    const looks={side:['','Warm side light reveals form and texture.'],shade:['saturate(.72) brightness(.83)','Shade reduces the harshness of direct shadows and can shift color cooler.'],harsh:['contrast(1.65) brightness(1.1)','Strong contrast can hide shadow texture and clip bright areas.']};
    const selection=$('practice-light').value;
    const [filter,description]=looks[selection as keyof typeof looks] ?? looks.side;
    const warm=Number($('practice-warm').value);
    $('practice-color').style.filter=filter+' '+(warm>=0?'sepia('+warm/40+')':'hue-rotate('+Math.abs(warm)*3+'deg)');
    $('experiment-result').textContent=description+' This illustration uses grading to demonstrate the tonal difference.';
  }
  const fn=module[1]==='exposure'?measure:module[1]==='composition'?reframe:relight;
  for(const input of root.querySelectorAll('.experiment-settings input,.experiment-settings select'))on(input,'input',fn);
  fn();
}
