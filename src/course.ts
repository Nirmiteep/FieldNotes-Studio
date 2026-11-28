export const tracks = [
  {id:'mobile', name:'Mobile Camera', icon:'phone', color:'lime', description:'Get deliberate control of your Galaxy A17.'},
  {id:'photo', name:'Photography', icon:'camera', color:'peach', description:'Learn to see light, frame subjects, and build a series.'},
  {id:'film', name:'Cinematography', icon:'film', color:'lavender', description:'Shoot purposeful motion and edit a visual story.'},
  {id:'edit', name:'Editing', icon:'sliders', color:'blue', description:'Refine photos and video into consistent finished work.'},
];

export const levels = ['Beginner', 'Foundation', 'Intermediate', 'Advanced'];

export const lessons = [
  {
    id:'camera-setup', track:'mobile', level:0, minutes:12, title:'Set up your Galaxy A17', skill:'Set up the camera and check focus at full size',
    intro:'Set up the stock Camera app so you can respond to a scene quickly and identify what caused a soft image.',
    concepts:[
      ['Start from a clean baseline', 'Wipe the rear lens with a clean microfiber cloth. Use the rear main view marked 1× in Photo mode. Leave flash off in steady light and enable grid lines in Camera settings if the option is available.'],
      ['Control what the camera prioritizes', 'Tap your subject to set focus and metering. If a brightness slider appears, adjust it while watching the brightest meaningful detail. Holding the focus point may lock focus and exposure on supported modes. If it does not, retap after reframing.'],
      ['Review like a photographer', 'Open Gallery and zoom into the intended focus area. A sharp background and soft subject usually indicate misplaced focus. Smearing across the frame often points to camera movement.']
    ],
    drill:'Put a cup near a window. Take one shot with focus on the cup and one with focus on the background. Repeat braced against a wall and compare all four at full size.',
    check:'You can point to the focus plane in each frame and explain which change improved sharpness.',
    assignment:'camera-test',
    source:['Samsung Galaxy A17 5G camera specs and downloads', 'https://www.samsung.com/in/smartphones/galaxy-a/galaxy-a17-5g-gray-256gb-sm-a176bzanins/']
  },
  {
    id:'frame-subject', track:'photo', level:0, minutes:15, title:'Frame a clear subject', skill:'Simplify a frame and use negative space deliberately',
    intro:'Composition guides the viewer toward one subject. Moving your feet can change that relationship more than zooming.',
    concepts:[
      ['Find a visual anchor', 'Pick one thing the viewer should notice first. Use size, light or contrast to separate it. Check all four edges for clipped objects or distractions.'],
      ['Use the grid as a reference', 'Try centering a symmetrical scene, then move your subject away from the center. Leave more room in the direction a person is looking or moving when it makes the frame feel natural.'],
      ['Change perspective physically', 'Photograph from eye level, then lower the phone or move sideways. A nearby object looks larger relative to the background as you move closer.']
    ],
    drill:'Make six frames of one object. Change position, camera height and negative space independently, then pick two strongest compositions.',
    check:'You can explain what the viewer sees first and how the background supports the subject.',
    assignment:'photo-study'
  },
  {
    id:'steady-video', track:'film', level:0, minutes:16, title:'Record a steady, usable clip', skill:'Record stable clips with consistent framing and clean sound',
    intro:'A stable frame and controlled sound give you usable material before you attempt a moving shot.',
    concepts:[
      ['Choose the delivery frame first', 'Use landscape for a widescreen film or hold the phone vertically for a Reel or Short. On the documented Galaxy A17 5G, regular recording is FHD 1080p at 30 fps. Start with FHD/30 if your Camera app shows it.'],
      ['Support the phone', 'Use two hands, tuck elbows toward your ribs and exhale gently. A shelf, wall or stable improvised support works for static frames. Leave two seconds at both ends for editing.'],
      ['Record a sound reference', 'Turn away from wind, move closer to the sound source and keep fingers clear of the microphone openings. Play the clip back with headphones when available.']
    ],
    drill:'Record three five-second clips of a simple action from a fixed angle, changing only how you support the phone. Review the frame edges and sound.',
    check:'Your best clip holds a level horizon and has enough clean footage on either side of the action.',
    assignment:'coverage'
  },
  {
    id:'first-edit', track:'edit', level:0, minutes:16, title:'Make a clean first edit', skill:'Crop and correct a photo while preserving the original',
    intro:'Use Samsung Gallery’s editor, or another editor you already have, to give a photo a clear subject and balanced tones.',
    concepts:[
      ['Start with framing', 'Straighten the horizon, then crop to simplify the edges. Look for important details that are too close to the trim. Choose the output ratio early if the image has a destination.'],
      ['Correct the big tonal problems first', 'Raise brightness slightly if the subject is dim. Pull down highlights when detail is still present and open shadows only as far as noise permits.'],
      ['Preserve a comparison', 'Duplicate the photo before editing if your version does not provide a Save copy option. Compare the result at normal viewing size and enlarged to catch halos or noisy shadows.']
    ],
    drill:'Produce a straightened and tone-corrected copy of one image. Write what you adjusted, why you adjusted it, and where you stopped.',
    check:'The edit supports the subject and still holds convincing detail in the brightest and darkest important areas.',
    assignment:'before-after'
  },
  {
    id:'light-study', track:'photo', level:1, minutes:18, title:'Read direction and quality of light', skill:'Predict how light direction changes texture and shape',
    intro:'The position and apparent size of a light source control shadow direction, edge softness and the feeling of depth.',
    concepts:[
      ['Compare three directions', 'Front light reduces visible shape. Side light reveals form and texture. Backlight can separate outlines or create a silhouette, depending on what you expose for.'],
      ['Make the source appear larger', 'Bring a subject closer to a large window or use a sheer curtain to soften direct sun. A white sheet of paper across from the window can bounce light into the dark side.'],
      ['Check the important tone', 'Decide whether skin, texture or silhouette matters most. Adjust brightness for that area and look for highlights that have lost all visible texture.']
    ],
    drill:'Shoot one subject with window light in front, at the side and behind. Repeat the side-lit frame with a white-paper reflector.',
    check:'Label each frame with light direction and describe the effect on texture and shadow edges.',
    assignment:'photo-study'
  },
  {
    id:'lenses', track:'mobile', level:1, minutes:17, title:'Choose a lens and shooting distance', skill:'Choose the right lens and recognize digital zoom trade-offs',
    intro:'The main, ultrawide and macro options solve different framing problems. Test what each does on your phone in good light.',
    concepts:[
      ['Build around the main lens', 'Use 1× for everyday work and start there in low light. On the documented A17 5G the rear setup includes a 50 MP main camera with OIS, a 5 MP ultrawide and a macro camera. OIS reduces camera shake but cannot freeze a moving subject.'],
      ['Use ultrawide with intent', 'Make room for architecture or an immersive foreground. Keep important faces away from edges and compare with a 1× shot taken after stepping back.'],
      ['Know where zoom comes from', 'Zoom beyond the available optical views crops and enlarges detail. Try a closer position before relying on zoom. If Macro is offered in the mode menu, try it in bright light and move slowly to find the sharp plane.']
    ],
    drill:'Take a 1× frame, an ultrawide frame if available, and a digitally zoomed frame from the same spot. Then move closer and shoot at 1×.',
    check:'Compare the enlarged results and explain which choice preserves detail and which changes the subject–background relationship.',
    assignment:'camera-test'
  },
  {
    id:'shot-coverage', track:'film', level:1, minutes:20, title:'Collect shots that cut together', skill:'Plan wide, medium and detail coverage for one action',
    intro:'Coverage gives the editor choices. A small sequence becomes readable when each shot adds a new piece of information.',
    concepts:[
      ['Assign each frame a job', 'Use a wide shot for place, a medium for the action, and a close-up for a decisive detail. Add a reaction or result if it advances the story.'],
      ['Keep screen direction consistent', 'Imagine a line along the subject’s movement or between interacting people. Keep the camera on one side for consistent left–right direction unless you re-establish the geography.'],
      ['Repeat overlapping action', 'Capture the same action across two angles with a second or two of overlap. Match hand positions and props between takes.']
    ],
    drill:'Shoot a wide, medium and close-up of pouring a drink. Record the pour from both medium and close views, and capture a few seconds of the room.',
    check:'You can order the shots without a jump in object placement or direction of movement.',
    assignment:'coverage'
  },
  {
    id:'color-basics', track:'edit', level:1, minutes:19, title:'Balance tone and color', skill:'Correct a color cast and match two related frames',
    intro:'A coherent set starts with stable brightness and color. Use an object you remember as neutral to judge color shifts before grading.',
    concepts:[
      ['Set a reference frame', 'Choose a representative image. Adjust brightness and contrast modestly, preserving texture. Keep the original open for comparison.'],
      ['Correct the cast', 'Use warmth or temperature to shift blue–yellow, and tint if your editor offers green–magenta correction. Check white or gray surfaces and believable skin.'],
      ['Adapt the correction to each image', 'Match subject brightness, white balance and shadow density across the set. Reusing the same slider values can give different results when lighting changed.']
    ],
    drill:'Edit two images from the same scene, with one captured closer to a warm lamp. Make their shared subject look consistent.',
    check:'The images agree in warmth and contrast when viewed in sequence, with important highlights intact.',
    assignment:'before-after'
  },
  {
    id:'tough-light', track:'mobile', level:2, minutes:22, title:'Handle low light and moving subjects', skill:'Diagnose blur, noise and clipping in difficult conditions',
    intro:'A phone must trade exposure time, sensitivity and processing as conditions change. Test which compromise a real scene can tolerate.',
    concepts:[
      ['Separate shake from motion blur', 'Brace the phone for still subjects. If the subject moves, add light or choose the brightest part of the scene. Stabilization corrects phone movement. Subject motion requires a short enough exposure.'],
      ['Use Night mode selectively', 'If your software offers it, compare a braced Night mode frame with a regular Photo frame. Multi-frame processing can brighten still scenes and can create ghosting when things move.'],
      ['Avoid committing to optional controls', 'If a Pro mode shows ISO or shutter, compare a faster shutter with a slower one and study noise versus blur. Use standard Photo mode and vary the available light if manual controls are absent.']
    ],
    drill:'Shoot a still object and a moving hand in the same dim room. Compare braced and handheld frames, then add window or lamp light to the moving-hand shot.',
    check:'Classify the failure in each weak frame and name a change you could make at capture.',
    assignment:'night-motion'
  },
  {
    id:'portrait', track:'photo', level:2, minutes:24, title:'Direct an environmental portrait', skill:'Direct a portrait using light, distance and background',
    intro:'Use the environment to give your subject context. Establish comfort and agreement on where the images will be used.',
    concepts:[
      ['Choose a supporting setting', 'Pick one location detail worth showing. Move your subject away from the background when possible, and keep clutter away from head and hands.'],
      ['Control skin and expression', 'Start near soft side light. Ask for a simple action rather than a fixed smile. Focus on the nearer eye and check each frame at full size. A timer and a stable support make this possible as a self-portrait.'],
      ['Watch perspective and processing', 'Back up if a close phone exaggerates features. If using Portrait mode, inspect hair, hands and glasses for abrupt blur edges. Save a regular Photo frame as a comparison.']
    ],
    drill:'Shoot a wide environmental portrait, a medium portrait and a hands or location detail. Repeat your strongest image after changing the background or light.',
    check:'The portrait makes the subject’s activity or personality legible and holds sharp focus where intended.',
    assignment:'photo-series'
  },
  {
    id:'purposeful-motion', track:'film', level:2, minutes:25, title:'Move the camera with purpose', skill:'Choose camera movement that reveals a detail or advances a story',
    intro:'A camera move should reveal information, change emotional distance or follow a meaningful action.',
    concepts:[
      ['Start and end on purpose', 'Compose both endpoints before moving. Hold each endpoint briefly so the editor can cut on a still image.'],
      ['Match the move to the story', 'A push-in increases attention. A lateral reveal uncovers information behind a foreground object. A static shot lets the action supply energy on its own.'],
      ['Manage wobble and focus', 'Use short, slow movements with soft knees and both hands. Repeat the move if exposure or focus hunts. Try a smaller travel distance and review each take at full size.']
    ],
    drill:'Film the same reveal three ways: static, a lateral move and a push-in. Keep the resulting information as similar as possible.',
    check:'Choose one version and describe what becomes clear because of the movement or hold.',
    assignment:'microfilm'
  },
  {
    id:'editing-rhythm', track:'edit', level:2, minutes:24, title:'Cut for rhythm and clarity', skill:'Cut on action and build a consistent audio bed',
    intro:'Trim footage around useful actions and let the sound help the viewer follow the sequence.',
    concepts:[
      ['Start with a rough assembly', 'Place shots in story order, then trim to the moments that carry information. Play it without sound to catch missing visual context. Use a timeline editor already available to you.'],
      ['Hide a cut inside motion', 'Cut from a wide to a close view during the same action and align its phase across both clips. Remove repeated dead time unless it is intentional.'],
      ['Smooth the audio and check export', 'Lay room tone under abrupt cuts where your editor permits it. Keep dialogue clearly above music. Watch the exported file from start to finish at normal volume.']
    ],
    drill:'Make two cuts of the same five shots: one calm, one brisk. Use at least one cut on action and test playback with headphones.',
    check:'Your preferred cut communicates the action with clean transitions and a pace you can justify.',
    assignment:'final-edit'
  },
  {
    id:'capture-workflow', track:'mobile', level:3, minutes:25, title:'Build a repeatable capture workflow', skill:'Plan, capture and verify consistent files across a shoot',
    intro:'Plan around lighting, delivery and storage so you can reproduce the same look across a set or sequence.',
    concepts:[
      ['Start with the deliverables', 'Decide still versus motion, aspect ratio and required coverage. Check storage and battery. Use a short test to verify the actual output before shooting the full set.'],
      ['Keep continuity visible', 'Use the same primary lens, aspect ratio and video setting across matching shots. Take lighting and framing reference frames when changing the setup. If locking exposure is unavailable, keep the lighting and framing stable and compare playback.'],
      ['Track and protect your selects', 'Group takes by shoot, note your strong takes while recording and keep an original copy before editing. Review focus, highlight texture, frame edges and audio right away.']
    ],
    drill:'Plan a one-location shoot with six stills and three video clips. Use a consistent setting and record one continuity reference shot.',
    check:'Your folder, selects and notes let you identify and reproduce the setup on your next shoot.',
    assignment:'night-motion'
  },
  {
    id:'visual-series', track:'photo', level:3, minutes:30, title:'Sequence a visual series', skill:'Curate and sequence a coherent photographic story',
    intro:'A portfolio series needs a point of view and enough variety that each frame contributes something different.',
    concepts:[
      ['Write a one-sentence intent', 'Name your subject, place and tension or mood. Sketch a sequence that includes an establishing frame, action, detail and a closing image.'],
      ['Select by function', 'Compare images as thumbnails to catch repetition. Review strong candidates at full size for focus before deciding which survives. A weaker solo image can earn its place if it connects two ideas clearly.'],
      ['Match the presentation', 'Use consistent treatment and deliberate crop ratios. Put the frames in order, add short captions where helpful, and ask someone to describe the series before you explain it.']
    ],
    drill:'Shoot at least twelve frames around one topic. Edit down to five and write one sentence describing why each frame is in that position.',
    check:'A viewer can describe the topic and progression after seeing the sequence once.',
    assignment:'photo-series'
  },
  {
    id:'film-plan', track:'film', level:3, minutes:30, title:'Plan a 30–60 second microfilm', skill:'Storyboard and shoot a complete short with continuity',
    intro:'A sharply defined beginning, change and ending can fit into half a minute when the shot list is deliberate.',
    concepts:[
      ['Give the action a turn', 'Write a one-sentence setup and change. Plan a clear establishing image, one turning moment and a closing image. Decide delivery orientation before framing.'],
      ['Make a lean storyboard', 'Sketch six to eight beats, labeling framing, sound and action. Record room tone, detail inserts and a backup angle so gaps have an editorial solution.'],
      ['Run a continuity pass', 'Track light direction, props, screen direction and wardrobe between shots. Check focus and audio before leaving the location.']
    ],
    drill:'Storyboard and shoot a short about one ordinary action that changes meaning. Keep the subject and idea readable on a phone screen.',
    check:'Your rough assembly has a clear change and an ending understandable without exposition.',
    assignment:'microfilm'
  },
  {
    id:'final-grade', track:'edit', level:3, minutes:28, title:'Apply a consistent look and export', skill:'Grade, export and quality-check a finished deliverable',
    intro:'A finished grade supports mood across the whole deliverable. Evaluate the exported result under the conditions where it will be viewed.',
    concepts:[
      ['Correct before grading', 'Match exposure, color balance and contrast between shots before adding a look. Keep an anchor image or clip visible to compare texture, blacks and skin.'],
      ['Make the look repeatable', 'Limit your adjustments to a few purposeful choices. Apply similar moves across the series, then adapt them to individual shots. Inspect dark and bright frames for clipping or harsh color.'],
      ['Check the actual export', 'Match your intended aspect ratio. For FHD footage at 30 fps, start with a 1080p/30 export if offered. Watch the file on your phone and check title position, volume, orientation and image edges.']
    ],
    drill:'Export the microfilm or prepare a matched five-image set. View the exported result fullscreen and record one issue you corrected after the first pass.',
    check:'Your master and delivery copy are identifiable, and the final deliverable passes a playback and consistency check.',
    assignment:'final-edit'
  },
];

export const assignments = [
  {id:'camera-test', track:'mobile', level:0, title:'The camera baseline', time:'25–35 min',
    description:'Build a small comparison set so you know what your A17 can do before a real shoot.',
    output:'Six comparison photos and a short note on what led to the sharpest result.',
    tasks:['Make two tap-focus frames with the subject and background each in focus.', 'Make braced and handheld frames in the same light.', 'Compare 1× with another lens or a zoomed framing.', 'Review at full size and log one reliable starting setup.']},
  {id:'photo-study', track:'photo', level:0, title:'One subject, six frames', time:'35–45 min',
    description:'Photograph a familiar object through changes in composition, perspective and light.',
    output:'Six frames, two selects and a short explanation of why each select works.',
    tasks:['Choose one subject and shoot from three positions.', 'Try centered and off-center compositions.', 'Change light direction for at least one pair.', 'Pick two frames and describe subject separation and shadow quality.']},
  {id:'coverage', track:'film', level:1, title:'A three-shot sequence', time:'35–50 min',
    description:'Film a simple action in wide, medium and detail views with enough overlap to edit.',
    output:'Three selected clips and a rough sequence of 10–20 seconds.',
    tasks:['Decide vertical or horizontal framing and capture three shot sizes.', 'Match movement direction and leave editing handles.', 'Record room tone and listen to the clips.', 'Assemble the sequence and check for continuity.']},
  {id:'before-after', track:'edit', level:1, title:'From capture to finished frame', time:'25–40 min',
    description:'Develop a restrained edit and use it as a reference for a second frame.',
    output:'Two original–edit pairs with notes on crop, tone and color.',
    tasks:['Preserve the original images.', 'Straighten or crop for stronger framing.', 'Correct brightness and white balance, then match the second image.', 'Compare both edits at full size and save the finished copies.']},
  {id:'night-motion', track:'mobile', level:2, title:'Low-light and motion lab', time:'40–55 min',
    description:'Find how light and support affect a still subject and a moving subject.',
    output:'Four labeled comparisons and a capture plan for the next difficult scene.',
    tasks:['Photograph a still subject in dim light with and without support.', 'Photograph a moving subject in dim light and in stronger light.', 'Label the blur, noise or clipped areas visible at full size.', 'Write one reliable setup for a still shot and one for a moving shot.']},
  {id:'photo-series', track:'photo', level:3, title:'A five-frame photo essay', time:'60–90 min',
    description:'Use a person, place or routine to make a short story in five still images.',
    output:'Five edited images in order and a one-sentence story statement.',
    tasks:['Write the idea and shoot at least twelve candidates.', 'Capture a location frame, key action, detail and ending.', 'Select five distinct images and match their color and tone.', 'Order the series and record what each frame contributes.']},
  {id:'microfilm', track:'film', level:3, title:'Shoot a microfilm', time:'75–120 min',
    description:'Tell a complete story in 30–60 seconds using a single location and available light.',
    output:'A six-to-eight-beat storyboard, selected takes and a 30–60 second rough cut.',
    tasks:['Write the setup, change and ending, then storyboard the beats.', 'Shoot wide, medium, detail and any movement with a clear purpose.', 'Check continuity, framing, sound and room tone.', 'Assemble and watch the rough cut at normal speed.']},
  {id:'final-edit', track:'edit', level:3, title:'Finish and export', time:'45–75 min',
    description:'Turn your rough cut into a delivery-ready microfilm.',
    output:'A master edit and checked 30–60 second export.',
    tasks:['Trim the sequence for clarity and refine the audio balance.', 'Match brightness and color across shots.', 'Export in the chosen ratio and verify the file on the phone.', 'Record one problem found in playback and how you fixed it.']},
];

export const milestones = [
  {id:'first-selects', title:'First photo selects', icon:'image', description:'Keep your two strongest studies and the notes that explain your choices.', output:'2 edited photos with rationale', requires:['camera-test','photo-study']},
  {id:'short-sequence', title:'A complete scene', icon:'film', description:'Keep a sequence that reads clearly across three shot sizes.', output:'10–20 second sequence', requires:['coverage']},
  {id:'photo-essay', title:'Portfolio photo essay', icon:'layers', description:'Present five images that hold together as a single photographic story.', output:'5 sequenced photos and a story statement', requires:['photo-series','before-after']},
  {id:'finished-film', title:'Finished microfilm', icon:'award', description:'Save your delivery-ready short alongside a brief description of your decisions.', output:'30–60 second film and production notes', requires:['microfilm','final-edit']},
];

export const criteria = [
  {id:'composition', title:'Composition', description:'Subject clarity, framing and visual hierarchy.', action:'Look at the frame edges, then remove a distraction or move the subject to make the focal point clearer.'},
  {id:'light', title:'Light & exposure', description:'Intentional lighting with readable important tones.', action:'Reshoot from a different light angle or adjust exposure to preserve the most important area.'},
  {id:'capture', title:'Technical capture', description:'Intentional focus, stable footage and clear audio where relevant.', action:'Review at full size and test a more stable setup, a better focus point or cleaner sound.'},
  {id:'story', title:'Story & intent', description:'A clear mood or idea supported by each visual choice.', action:'State your intent in one sentence and revise a frame or cut that distracts from it.'},
  {id:'finish', title:'Editing & finish', description:'Coherent color, crop or pacing and a clean export.', action:'Compare the finished file with the original and correct the most visible inconsistency.'},
];

export const scale = [
  {value:1, name:'Needs work', anchor:'A visible issue makes your intent hard to read.'},
  {value:2, name:'Developing', anchor:'The intent is visible, with several issues that weaken it.'},
  {value:3, name:'Competent', anchor:'The intent is clear and the main technique is controlled.'},
  {value:4, name:'Strong', anchor:'Choices are deliberate and minor issues rarely distract.'},
  {value:5, name:'Portfolio-ready', anchor:'Choices consistently support the intent and hold up on close review.'}
];
