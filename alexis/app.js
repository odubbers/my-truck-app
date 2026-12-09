/* My Truck — entirely client-side play experience. The truck controls are simulations. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ROOT = './generated/';
  // Garage: two studio angles; every state is the same shot with only that part changed (Tesla style).
  const frames = ['garage/front.webp', 'garage/rear.webp'];
  const labels = ['FRONT', 'REAR'];
  let lightFlash = false;
  function garageImage() {
    const lit = garage.lights || lightFlash;
    if (spin === 0) return garage.doors ? 'garage/front-doors.webp' : lit ? 'garage/front-lights.webp' : 'garage/front.webp';
    return garage.tailgate ? 'garage/rear-tailgate.webp' : lit ? 'garage/rear-lights.webp' : 'garage/rear.webp';
  }
  const people = {
    addy: { short: 'Addy', name: 'Addelyn Wood', initial: 'A', number: 'WL-ADDY-01', age: '5' },
    lexie: { short: 'Alexis', name: 'Alexis Wood', initial: 'A', number: 'WL-LEX-02', age: '5' }
  };
  // Per-girl pages (addelyn/, alexis/) set <html data-driver="addy|lexie">: that page is hers alone, no switching.
  const FIXED = people[document.documentElement.dataset.driver] ? document.documentElement.dataset.driver : null;
  // Truck day: the countdown reaches zero when Friday, December 11, 2026 begins in Williams Lake (Pacific time).
  const DELIVERY = new Date('2026-12-11T00:00:00-08:00');
  const lessons = [
    { title: 'Turn it on', icon: '⏻', info: 'Wake up your truck!', hint: 'Press the red power button.', target: 'drive', event: 'engine' },
    { title: 'Pick a gear', icon: '⇅', info: 'D means go forward.', hint: 'Push the shifter UP to D.', target: 'drive', event: 'shift' },
    { title: 'Go!', icon: '◉', info: 'Time to roll!', hint: 'Press and hold the pedal to drive.', target: 'drive', event: 'drive' },
    { title: 'Steer', icon: '◎', info: 'Stay on the road.', hint: 'Turn the steering wheel while you drive.', target: 'drive', event: 'steer' },
    { title: 'Lights', icon: '☼', info: 'Make it bright!', hint: 'Flip the light switch.', target: 'drive', event: 'lights' },
    { title: 'Honk!', icon: '♫', info: 'Say hello!', hint: 'Press the middle of the steering wheel. Beep beep!', target: 'drive', event: 'horn' }
  ];
  const detailItems = {
    steering: { title:'Your steering wheel', image:'./assets/16-steering-wheel-closeup.jpg', copy:'Take the wheel! Your truck has its own steering wheel with buttons, just like a grown-up vehicle.' },
    dashboard: { title:'Your dashboard', image:'./assets/03-interior-dash-closeup.jpg', copy:'Here are the controls: a red power button, music panel and switches. The trim in this reference photo may be a different colour.' },
    seats: { title:'Two seats, two sisters', image:'./assets/04-interior-seats.jpg', copy:'Two black bucket seats with seatbelts, so you can ride together. Buckle up every time!' },
    tires: { title:'Big off-road tires', image:'./assets/14-wheel-tire-closeup.jpg', copy:'Chunky black tires and shiny wheels help give your ride that truck look.' },
    pedals: { title:'Pedals and gears', image:'./assets/17-pedals-and-gear-selector.jpg', copy:'Look at the little foot pedal and gear selector. Ask a grown-up to help with the real controls.' },
    rhino: { title:'The special RHO badge', image:'./assets/15-rhino-logo.jpg', copy:'A little rhinoceros means this truck has a bold, adventurous personality.' },
    cockpit: { title:'See what the driver sees', image:'./generated/driver-view.png', copy:'Pretend you are in the left-hand driver seat looking over your red hood.' }
  };
  const soundFiles = {
    lock: 'lock.mp3', unlock: 'unlock.mp3', start: 'engine-start.mp3',
    stop: 'engine-stop.mp3', idle: 'engine-idle.mp3', rev: 'rev.mp3',
    beep: 'beep.mp3', squish: 'squish.mp3',
    horn: 'horn.mp3', doors: 'doors.mp3', tailgate: 'tailgate.mp3',
    lights: 'lights.mp3', fob: 'key-fob.mp3', music: 'music-loop.mp3',
    belt: 'seatbelt.mp3', drive: 'drive.mp3', brake: 'brake.mp3',
    success: 'success.mp3', collision: 'cone-hit.mp3', badge: 'badge.mp3',
    shift: 'shift.mp3', click: 'click.mp3', sparkle: 'sparkle.mp3'
  };
  const SCREENS = ['garage','cabin','above','drive','fun','academy','licence'];
  const storeKey = 'my-truck-v2';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storeKey) || '{}') || {}; } catch (_) { saved = {}; }
  let profile = FIXED || (saved.active && people[saved.active] ? saved.active : null);
  let currentScreen = 'garage';
  let spin = 0;
  let viewOverride = null;
  let selectedLesson = 0;
  let soundOn = saved.soundOn !== false;
  let toastTimer = null;
  let audioContext = null;
  let musicAudio = null;
  let musicTimer = null;
  let idleAudio = null;
  let musicOn = false;
  let driveMode = 'normal';
  let washPercent = 0, washDown = false;
  const modeNames = { normal:'OPEN ROAD', offroad:'OFF-ROAD TRAIL', night:'NIGHT DRIVE', christmas:'CHRISTMAS DELIVERY' };
  const missingAudio = new Set();
  const audioBase = './audio/';
  const garage = { locked: true, engine: false, lights: false, doors: false, tailgate: false, hadDoors: false, hadTailgate: false };
  let stream = null;
  let photoPending = null;
  const held = { gas: false, brake: false, left: false, right: false };
  let revAt = 0;
  const CAR = new Image();
  CAR.src = ROOT + 'overhead.png';

  const clamp = (v,min,max) => Math.max(min, Math.min(max,v));
  const wrap = (n,max) => (n % max + max) % max;
  const rand = (min,max) => min + Math.random() * (max - min);
  const progress = () => {
    if (!profile) return { completed: [], distance: 0, parks: 0, streak: 0, unlockedAt: null, photo: null };
    if (!saved[profile] || !Array.isArray(saved[profile].completed)) {
      saved[profile] = { completed: [], distance: 0, parks: 0, streak: 0, unlockedAt: null, photo: null };
    }
    return saved[profile];
  };
  const persist = () => {
    if (!FIXED) saved.active = profile;
    saved.soundOn = soundOn;
    try { localStorage.setItem(storeKey, JSON.stringify(saved)); }
    catch (e) { console.warn('Progress storage is unavailable:', e); }
  };
  // The saved key and each profile record keep their original format. Only lesson indices
  // are migrated once from the former 12-step curriculum to the six real controls.
  function migrateAcademyLessons() {
    if (saved.academySchema === 'drive-v2') return;
    for (const id of Object.keys(people)) { const r = saved[id]; if (r && Array.isArray(r.completed)) r.completed = r.unlockedAt ? [0,1,2,3,4,5] : []; }
    saved.academySchema = 'drive-v2';
    try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch (_) {}
    return;
    for (const id of Object.keys(people)) {
      const record = saved[id];
      if (!record || !Array.isArray(record.completed)) continue;
      const legacy = record.completed;
      const earned = Boolean(record.unlockedAt) || Array.from({length:12},(_,i)=>i).every(i=>legacy.includes(i));
      const newSteps = [
        legacy.includes(1), legacy.includes(2), legacy.includes(4),
        legacy.includes(7), legacy.some(i=>[8,9,11].includes(i)) || (record.distance||0)>0,
        legacy.includes(10) || (record.parks||0)>0
      ];
      record.completed = earned ? [0,1,2,3,4,5] : newSteps.flatMap((done,i)=>done?[i]:[]);
    }
    saved.academySchema = 'six-controls-v1';
    try { localStorage.setItem(storeKey, JSON.stringify(saved)); }
    catch (e) { console.warn('Academy migration could not be saved:',e); }
  }
  migrateAcademyLessons();

  const notify = (message, duration = 2300) => {
    const el = $('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, duration);
  };
  /* ---------- Sound engine: real recordings decoded into Web Audio, with crafted fallbacks ---------- */
  const buffers = {};
  let master = null, audioPrimed = false, idleNode = null, driveNode = null;
  function ac() {
    try {
      if (!audioContext) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        audioContext = new C();
        master = audioContext.createGain(); master.gain.value = .9; master.connect(audioContext.destination);
      }
      if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
    } catch (_) { return null; }
    return audioContext;
  }
  function primeAudio() {
    const c = ac(); if (!c) return;
    if (audioPrimed) return;
    audioPrimed = true;
    // Let sound play even when an iPhone's silent switch is on (Safari 17+).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1,1,22050); s.connect(c.destination); s.start(0); } catch (_) {}
    for (const [kind,file] of Object.entries(soundFiles)) {
      fetch(audioBase + file).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
        .then(a => new Promise((res,rej) => c.decodeAudioData(a,res,rej)))
        .then(buf => { buffers[kind] = buf; if (kind === 'idle' && garage.engine) loopSound('idle',true); })
        .catch(() => missingAudio.add(kind));
    }
    radio.probe();
  }
  ['pointerdown','touchend','click','keydown'].forEach(ev => document.addEventListener(ev,primeAudio,{capture:true,passive:true}));
  function playBuffer(kind, opts = {}) {
    const c = ac(); if (!c || !buffers[kind]) return null;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buffers[kind]; src.loop = !!opts.loop;
    g.gain.value = opts.gain ?? .8;
    src.connect(g); g.connect(master); src.start(0);
    src.gainNode = g;
    return src;
  }
  function tone(c, t, f, d, type, vol, f2) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f,t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2,t + d);
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(vol,t + .008); g.gain.exponentialRampToValueAtTime(.0001,t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
  }
  function noise(c, t, d, vol, freq = 1800) {
    const len = Math.max(1,Math.floor(c.sampleRate * d)), b = c.createBuffer(1,len,c.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = vol;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  function synth(kind) {
    const c = ac(); if (!c || !soundOn) return;
    const t = c.currentTime + .01;
    const chirp = (at) => { tone(c,at,2650,.07,'square',.09); tone(c,at,1320,.07,'sine',.08); };
    switch (kind) {
      case 'lock': noise(c,t,.09,.9,900); noise(c,t+.05,.06,.6,300); chirp(t + .12); break;
      case 'unlock': noise(c,t,.07,.8,1200); chirp(t + .08); chirp(t + .24); break;
      case 'lights': case 'click': noise(c,t,.03,1.2,3200); noise(c,t+.035,.03,.6,1800); break;
      case 'shift': noise(c,t,.05,1.3,700); noise(c,t+.03,.04,.8,2400); break;
      case 'belt': noise(c,t,.03,1.2,3500); noise(c,t+.09,.04,1.2,2600); break;
      case 'fob': tone(c,t,1900,.05,'sine',.12); break;
      case 'beep': tone(c,t,1650,.16,'sine',.12); break;
      case 'horn': tone(c,t,392,.32,'sawtooth',.06); tone(c,t,494,.32,'sawtooth',.05); tone(c,t+.4,392,.4,'sawtooth',.06); tone(c,t+.4,494,.4,'sawtooth',.05); break;
      case 'start': tone(c,t,70,.5,'sawtooth',.08,140); tone(c,t+.45,140,.6,'sawtooth',.06,95); break;
      case 'stop': tone(c,t,140,.6,'sawtooth',.06,50); break;
      case 'doors': case 'tailgate': noise(c,t,.12,.9,500); noise(c,t+.1,.08,.8,250); break;
      case 'success': [523,659,784].forEach((f,i) => tone(c,t + i * .12,f,.22,'triangle',.12)); break;
      case 'badge': [523,659,784,1047].forEach((f,i) => tone(c,t + i * .13,f,.3,'triangle',.12)); break;
      case 'sparkle': [1568,2093,2637,3136].forEach((f,i) => tone(c,t + i * .06,f,.25,'sine',.05)); break;
      case 'brake': noise(c,t,.25,.4,2500); break;
      case 'collision': tone(c,t,160,.25,'triangle',.15,70); break;
      default: tone(c,t,880,.1,'sine',.08);
    }
  }
  const engineShots = new Set();
  function playSound(kind, force) {
    if (!soundOn && !force) return;
    ac();
    if (buffers[kind]) {
      const n = playBuffer(kind,{gain: kind === 'horn' ? .9 : .75});
      if (n && (kind === 'start' || kind === 'rev')) { engineShots.add(n); n.onended = () => engineShots.delete(n); }
    } else if (soundOn || force) { const was = soundOn; soundOn = true; synth(kind); soundOn = was; }
    if (navigator.vibrate && ['lock','unlock','horn','start','shift'].includes(kind)) try { navigator.vibrate(kind === 'unlock' ? [25,60,25] : 30); } catch (_) {}
  }
  // Engine off means OFF: every engine sound is cut within a few hundredths of a second.
  function hardStop(n) {
    if (!n || !audioContext) return;
    try { const t = audioContext.currentTime, g = n.gainNode.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value,t); g.linearRampToValueAtTime(0,t + .03); n.stop(t + .04); } catch (_) {}
  }
  function killEngineSound() {
    for (const n of engineShots) hardStop(n);
    engineShots.clear();
    hardStop(idleNode); idleNode = null;
    hardStop(driveNode); driveNode = null;
  }
  function stopNode(n, fade = .25) {
    if (!n) return;
    try { const t = audioContext.currentTime; n.gainNode.gain.setTargetAtTime(0,t,fade / 3); n.stop(t + fade + .05); } catch (_) {}
  }
  function loopSound(kind, on) {
    if (kind === 'music') { if (on && soundOn) radio.play(); else radio.stop(); return; }
    if (kind === 'idle') {
      stopNode(idleNode,.05); idleNode = null;
      if (on && soundOn) idleNode = playBuffer('idle',{loop:true,gain:.3});
    }
  }
  function setDriveSound(speed) {
    // speed 0..1 — blends in the cruising recording and raises its pitch as the truck goes faster
    if (!garage.engine) { if (driveNode) { hardStop(driveNode); driveNode = null; } return; }
    if (!soundOn || speed < .02) { if (driveNode) { stopNode(driveNode,.08); driveNode = null; } return; }
    if (!driveNode) driveNode = playBuffer('drive',{loop:true,gain:0});
    if (!driveNode) return;
    const t = audioContext.currentTime;
    driveNode.gainNode.gain.setTargetAtTime(.15 + speed * .45,t,.15);
    driveNode.playbackRate.setTargetAtTime(1,t,.2);
  }
  function setSound(on) {
    soundOn = on;
    $('soundIcon').textContent = on ? '♫' : '♪̸';
    $('soundToggle').setAttribute('aria-label', on ? 'Mute sound' : 'Enable sound');
    loopSound('music', on && musicOn);
    loopSound('idle', on && garage.engine);
    persist();
    notify(on ? 'Sound on' : 'Sound muted');
  }
  function complete(event) {
    if (!profile || currentScreen !== 'drive') return; // the licence is earned in DRIVE
    const data = progress();
    let changed = false;
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].event === event && !data.completed.includes(i)) {
        data.completed.push(i); changed = true;
        playSound('success'); notify('★ Lesson complete: ' + lessons[i].title, 2900);
      }
    }
    if (changed) {
      data.completed.sort((a,b) => a-b);
      if (data.completed.length === lessons.length && !data.unlockedAt) {
        data.unlockedAt = new Date().toISOString().slice(0,10);
        playSound('badge');
        setTimeout(() => notify('★ JUNIOR DRIVER’S LICENCE UNLOCKED!',4000), 450);
      }
      selectedLesson = lessons.findIndex((l,i) => !data.completed.includes(i));
      if (selectedLesson < 0) selectedLesson = lessons.length - 1;
      persist(); renderProgress();
    }
  }
  function maybeDistanceLessons() {
    const d = progress().distance;
    if (d >= 20) complete('distance20');
    if (d >= 100) complete('distance100');
  }
  function switchProfile(id) {
    if (!people[id]) return;
    profile = id;
    const p = people[id];
    $('profileAvatar').textContent = p.initial;
    $('profileAvatar').style.background = id === 'addy' ? 'linear-gradient(135deg,#f2798c,#ad1831)' : 'linear-gradient(135deg,#8e9fff,#4d47a7)';
    $('profileLabel').textContent = p.short.toUpperCase();
    $('profileModal').hidden = true;
    licenceDrawn = '';
    selectedLesson = lessons.findIndex((l,i) => !progress().completed.includes(i));
    if (selectedLesson < 0) selectedLesson = lessons.length - 1;
    resetDrive();
    resetPark();
    persist(); renderProgress();
    notify('Welcome back, ' + p.short + '!');
  }
  function showModal(id) {
    const modal = $(id);
    if (!modal) return;
    modal.hidden = false;
    const first = modal.querySelector('button');
    if (first) first.focus();
  }
  function closeModal(id) {
    if (id === 'profileModal' && !profile) return;
    if (id === 'countdownModal') stopConfetti();
    $(id).hidden = true;
    if (id === 'photoModal') stopCamera();
    $('profileButton').focus();
  }
  function showScreen(name) {
    if (!$ (name) || !SCREENS.includes(name)) return;
    currentScreen = name;
    document.querySelectorAll('.screen').forEach(section => {
      const active = section.id === name;
      section.hidden = !active;
      section.classList.toggle('active',active);
    });
    document.querySelectorAll('[data-screen]').forEach(btn => {
      btn.classList.toggle('active',btn.dataset.screen === name || (name === 'parking' && btn.dataset.screen === 'academy'));
      if (btn.dataset.screen === name || (name === 'parking' && btn.dataset.screen === 'academy')) btn.setAttribute('aria-current','page');
      else btn.removeAttribute('aria-current');
    });
    if (name === 'cabin' || name === 'above') document.querySelector('.nav-item[data-screen="garage"]')?.classList.add('active');
    if (location.hash !== '#' + name) history.replaceState(null,'','#' + name);
    releaseControls();


    if (name === 'fun') drawWash();
    if (name === 'cabin' || name === 'drive') mountCockpit(name);
    if (name === 'cabin') { const cv = $('cabinCanvas'); if (cv) cv.width = 0; }
    if (name === 'academy' || name === 'licence') renderProgress();
  }
  let imageSequence = 0, spinMotion = null, featureDelay = null, openReturnSpin = 0, flashTimeout = null;
  function cancelTruckMotion() {
    clearInterval(spinMotion);
    clearTimeout(featureDelay);
    spinMotion = null;
    featureDelay = null;
  }
  function setSpin(n) {
    cancelTruckMotion();
    spin = wrap(n,frames.length);
    viewOverride = null;
    if ((garage.doors && spin !== 0) || (garage.tailgate && spin !== 1)) {
      garage.doors = false;
      garage.tailgate = false;
      updateGarage();
    } else renderTruck();
  }
  // Fit the actual alpha bounds, not the transparent padding around each frame.
  const truckBounds = new Map();
  function fitTruckFrame(image) {
    const stage = $('truckStage');
    if (!image.naturalWidth || !stage.clientWidth || !stage.clientHeight) return;
    const feature = /(?:doors-open|tailgate-down)\.png$/.test(image.getAttribute('src') || '');
    if (feature) {
      ['left','top','right','bottom','width','height'].forEach(p=>image.style.removeProperty(p));
      return;
    }
    const key=image.currentSrc || image.src, w=image.naturalWidth,h=image.naturalHeight;
    let b=truckBounds.get(key);
    if(!b && /\/garage\//.test(key)) b=/\/rear/.test(key)?{l:50,t:110,r:1515,bot:995}:{l:0,t:0,r:w,bot:h};
    if(!b){
      try {
        const canvas=document.createElement('canvas');
        const ratio=Math.min(1,512/Math.max(w,h));
        canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let l=canvas.width,t=canvas.height,r=-1,bot=-1;
        for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
          if(data[(y*canvas.width+x)*4+3]>4){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);bot=Math.max(bot,y);}
        }
        if(r>=l)b={l:Math.max(0,l-2)*w/canvas.width,t:Math.max(0,t-2)*h/canvas.height,r:Math.min(canvas.width,r+3)*w/canvas.width,bot:Math.min(canvas.height,bot+3)*h/canvas.height};
      }catch(_){}
      if(!b)b={l:0,t:0,r:w,bot:h};
      truckBounds.set(key,b);
    }
    const sw=stage.clientWidth,sh=stage.clientHeight,bw=b.r-b.l,bh=b.bot-b.t;
    const scale=Math.min(sw*.90/bw,sh*.84/bh);
    const left=(sw-bw*scale)/2-b.l*scale,top=(sh-bh*scale)/2-b.t*scale;
    Object.assign(image.style,{left:left+'px',top:top+'px',right:'auto',bottom:'auto',width:w*scale+'px',height:h*scale+'px'});
    syncRig(image);
    if(image.id==='truckImage'){
      stage.style.setProperty('--wheel-floor',(top+b.bot*scale)+'px');
      stage.style.setProperty('--floor-left',((sw-bw*scale)/2)+'px');
      stage.style.setProperty('--floor-right',((sw-bw*scale)/2)+'px');
    }
  }
  function fitTruckImages(){
    fitTruckFrame($('truckImage'));fitTruckFrame($('truckTransitionImage'));
  }
  function renderTruck() {
    const image = $('truckImage'), overlay = $('truckTransitionImage');
    const src = ROOT + garageImage();
    if (image.getAttribute('src') !== src) {
      const previous = image.getAttribute('src');
      const seq = ++imageSequence;
      if (previous) {
        overlay.src = previous;
        overlay.className = 'truck-transition is-visible';
      }
      image.src = src;
      const fade = () => {
        if (seq !== imageSequence) return;
        requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.add('fade-out')));
        setTimeout(() => { if (seq === imageSequence) overlay.className = 'truck-transition'; }, 410);
      };
      if (previous && image.decode) image.decode().then(fade,fade);
      else if (previous) image.addEventListener('load',fade,{once:true});
    }
    image.alt = viewOverride === 'doors-open.png' ? 'Red ride-on truck with both doors open'
      : viewOverride === 'tailgate-down.png' ? 'Red ride-on truck with its tailgate lowered'
      : 'Red Ram-style ride-on truck — ' + labels[spin].toLowerCase();
    $('viewLabel').textContent = viewOverride ? (viewOverride === 'doors-open.png' ? 'DOORS OPEN' : 'TAILGATE OPEN') : labels[spin];
    updateLightRig();
    document.querySelectorAll('#spinTicks button').forEach((b,i) => b.classList.toggle('active', i === spin));
  }
  function animateToAngle(target, done) {
    clearInterval(spinMotion); spinMotion = null;
    const advance = () => {
      if (spin === target) { clearInterval(spinMotion);spinMotion=null;if(done)done();return; }
      const forward = wrap(target-spin,frames.length);
      const backward = wrap(spin-target,frames.length);
      spin = wrap(spin + (forward <= backward ? 1 : -1),frames.length);
      renderTruck();
      if (spin === target) { clearInterval(spinMotion);spinMotion=null;if(done)featureDelay=setTimeout(done,180); }
    };
    if (spin === target) { if(done)featureDelay=setTimeout(done,180);return; }
    spinMotion = setInterval(advance,95);
  }
  function showTruckFeature(kind) {
    cancelTruckMotion();
    viewOverride = null;
    spin = kind === 'doors' ? 0 : 1;
    renderTruck();
  }
  function flashTruckLights() {
    const stage = $('truckStage');
    stage.classList.remove('lock-flash');
    void stage.offsetWidth;
    stage.classList.add('lock-flash');
    clearTimeout(flashTimeout);
    flashTimeout = setTimeout(() => stage.classList.remove('lock-flash'),620);
  }
  function updateGarage() {
    const states = [
      ['lock', !garage.locked, garage.locked ? 'UNLOCK' : 'LOCK', garage.locked ? 'LOCKED' : 'UNLOCKED'],
      ['engine', garage.engine, garage.engine ? 'STOP' : 'START', garage.engine ? 'RUNNING' : 'ENGINE OFF'],
      ['lights', garage.lights, 'LIGHTS', garage.lights ? 'ON' : 'OFF'],
      ['doors', garage.doors, 'DOORS', garage.doors ? 'OPEN' : 'CLOSED'],
      ['tailgate', garage.tailgate, 'TAILGATE', garage.tailgate ? 'OPEN' : 'CLOSED'],
      ['music', musicOn, 'MUSIC', musicOn ? 'PLAYING' : 'OFF']
    ];
    for (const [key,on,label,detail] of states) {
      const b = $(key + 'Control');
      if (!b) continue;
      b.classList.toggle('active',on);
      b.querySelector('.quick-text').textContent = label;
      const note = $(key + 'State'); if (note) note.textContent = detail;
    }
    $('truckStatus').lastChild.textContent = garage.engine ? ' ENGINE RUNNING' : garage.locked ? ' PARKED & LOCKED' : ' PARKED & READY';
    renderTruck(); updateDriveUI(); renderFob(); renderAbove();
  }
  function doGarageAction(action) {
    switch (action) {
      case 'lock':
        garage.locked = !garage.locked;
        playSound(garage.locked ? 'lock' : 'unlock');
        notify(garage.locked ? '🔒 Truck locked!' : '✨ Welcome back! Truck unlocked');
        lockShow(garage.locked);
        break;
      case 'engine':
        garage.engine = !garage.engine;
        if (garage.engine) {
          playSound('start');
          const on = ++engineRun;
          setTimeout(() => { if (garage.engine && on === engineRun) loopSound('idle',true); }, 4300);
          notify('Vroom! Engine on!');
          complete('engine');
        } else {
          engineRun++;
          engineOff();
          playSound('click');
          notify('Truck off');
        }
        break;
      case 'lights':
        garage.lights = !garage.lights;
        playSound('lights'); notify(garage.lights ? 'Headlights on!' : 'Headlights off');
        if (garage.lights) complete('lights');
        break;
      case 'horn':
        playSound('horn'); notify('BEEP BEEP! 🚗'); complete('horn'); break;
      case 'doors':
        garage.doors = !garage.doors; garage.tailgate = false; if (garage.doors) garage.hadDoors = true;
        showTruckFeature('doors',garage.doors);
        playSound('doors'); notify(garage.doors ? 'Doors opened!' : 'Doors closed!');
        if (garage.doors) complete('doors');
        break;
      case 'tailgate':
        garage.tailgate = !garage.tailgate; garage.doors = false; if (garage.tailgate) garage.hadTailgate = true;
        showTruckFeature('tailgate',garage.tailgate);
        playSound('tailgate'); notify(garage.tailgate ? 'Tailgate down!' : 'Tailgate closed!');

        break;
      case 'music':
        toggleRadio();
        break;
      case 'fob':
        showModal('fobModal'); return;
      default: return;
    }
    updateGarage();
  }
  let engineRun = 0;
  function engineOff() {
    // Stop right away: sound, motion, rev and gear all end now.
    killEngineSound();
    held.gas = false; drive.speed = 0;
    if (typeof cab !== 'undefined') {
      cab.gas = false; cab.speed = 0; cab.rev = 0;
      if (cab.gear !== 'N') { cab.prevGear = 'N'; cab.gear = 'N'; cab.fade = 1; }
    }
  }
  function fobAction(type) {
    if (type === 'lock' && !garage.locked) doGarageAction('lock');
    else if (type === 'unlock' && garage.locked) doGarageAction('lock');
    else if (type === 'remote') {
      if (!garage.engine) doGarageAction('engine'); else { playSound('fob'); notify('Engine is already running'); }
    } else if (type === 'panic') doGarageAction('horn');
    else { playSound('fob'); if (type==='lock'||type==='unlock') lockShow(type==='lock'); }
    $('fobFeedback').textContent = ({lock:'YOUR TRUCK IS LOCKED',unlock:'YOUR TRUCK IS UNLOCKED',remote:'ENGINE ON',panic:'HONK! HONK!'})[type] || 'READY';
    renderFob();
    complete('fob');
  }
  function renderFob() {
    $('fobLock')?.classList.toggle('active',garage.locked);
    $('fobUnlock')?.classList.toggle('active',!garage.locked);
  }
  let dragPointer = null, lastDragX = 0, dragDistance = 0;
  function initSpin() {
    const ticks = $('spinTicks');
    frames.forEach((f,i) => {
      const b = document.createElement('button');
      b.type = 'button';b.setAttribute('aria-label','View angle '+(i+1));
      b.addEventListener('click',()=>setSpin(i));ticks.appendChild(b);
      const preload = new Image();preload.src = ROOT + f;
    });
    for (const state of ['garage/front-lights.webp','garage/front-doors.webp','garage/rear-lights.webp','garage/rear-tailgate.webp']) {
      const preload = new Image();preload.src = ROOT + state;
    }
    $('rotateLeft').addEventListener('click',()=>setSpin(spin-1));
    $('rotateRight').addEventListener('click',()=>setSpin(spin+1));
    const stage = $('truckStage');
    stage.addEventListener('pointerdown',e=>{
      if (e.target.closest('button')) return;
      dragPointer=e.pointerId;lastDragX=e.clientX;dragDistance=0;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove',e=>{
      if (e.pointerId !== dragPointer) return;
      dragDistance += e.clientX-lastDragX;lastDragX=e.clientX;
      if (Math.abs(dragDistance)>=60) { setSpin(spin+1); dragPointer=null; }
    });
    const endDrag=e=>{if (dragPointer===e.pointerId)dragPointer=null;};
    stage.addEventListener('pointerup',endDrag);
    stage.addEventListener('pointercancel',endDrag);
    stage.addEventListener('lostpointercapture',()=>{dragPointer=null;});
    stage.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();setSpin(spin+(e.key==='ArrowRight'?1:-1));
      }
    });
    renderTruck();
  }

  const drive = { x: 400, speed: 0, distance: 0, cones: [], hits: 0, deliveries: 0, gear: 'D', belt: false, moved: false, time: 0, milestone: false };
  const roadCanvas = $('driveCanvas'), dc = roadCanvas.getContext('2d');
  function addCone(y = -30) { drive.cones.push({x: rand(265,535),y:y, hit:false}); }
  function resetDrive() {
    drive.x = 400; drive.speed = 0; drive.distance = 0; drive.hits = 0; drive.deliveries = 0;
    drive.cones = []; drive.moved = false; drive.time = 0; drive.milestone = false;
    for (let i = 0; i < 5; i++) addCone(-i*160-70);
    releaseControls(); updateDriveUI(); drawDrive();
  }
  function updateDriveUI() {
    $('driveSpeed').textContent = Math.abs(drive.speed).toFixed(1);
    $('driveDistanceTop').textContent = Math.floor(drive.distance);
    $('driveCones').textContent = driveMode==='christmas' ? drive.deliveries+' GIFTS DELIVERED' : drive.hits+' HITS';
    $('driveGearText').textContent = garage.engine ? drive.gear : 'P';
    $('driveBeltText').textContent = drive.belt ? 'ON ✓' : 'OFF';
    $('driveEngineText').textContent = garage.engine ? 'ON ✓' : 'OFF';
    $('driveBeltButton').textContent = drive.belt ? '✓ SEATBELT ON' : '⌁ BUCKLE UP';
    $('driveStartButton').textContent = garage.engine ? '⏻ STOP ENGINE' : '⏻ START ENGINE';
    $('driveMessage').textContent = garage.engine ? (drive.belt ? 'LET’S DRIVE' : 'BUCKLE UP!') : 'ENGINE OFF';
    document.querySelectorAll('.gear-picker button').forEach(b => b.classList.toggle('selected', b.dataset.gear === drive.gear));
    $('driveMilestone').textContent = driveMode==='christmas' ? (drive.deliveries>=5 ? '★ CHRISTMAS DELIVERY COMPLETE!' : 'GOAL: COLLECT 5 GIFTS BY DRIVING OVER THEM') : (drive.milestone ? '★ 300 M PRACTICE GOAL REACHED' : 'GOAL: DRIVE 300 M WITHOUT HITTING AN OBSTACLE');
  }
  function drawTruck(ctx,x,y,w,h,angle) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.shadowColor = '#000a'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 9;
    if (CAR.complete && CAR.naturalWidth) { const len = h, wid = h * 887 / 1729; ctx.rotate(Math.PI / 2); ctx.drawImage(CAR,0,0,1729,887,-len/2,-wid/2,len,wid); }
    else {
      ctx.fillStyle = '#bf252f'; roundRect(ctx,-w/2,-h/2,w,h,13);ctx.fill();
      ctx.fillStyle = '#20262a'; roundRect(ctx,-w*.34,-h*.15,w*.68,h*.33,9);ctx.fill();
      ctx.fillStyle = '#eeeeee'; ctx.fillRect(-w*.33,-h*.47,w*.66,5);
    }
    ctx.restore();
  }
  function roundRect(ctx,x,y,w,h,r) {
    ctx.beginPath(); ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  }
  function drawCone(ctx,x,y,scale=1) {
    ctx.save(); ctx.translate(x,y);ctx.scale(scale,scale);
    ctx.fillStyle='#080b0da8';ctx.beginPath();ctx.ellipse(3,12,19,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ff913d';ctx.fillRect(-14,7,28,9);
    ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(12,9);ctx.lineTo(-12,9);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff8e3';ctx.fillRect(-7,-1,14,5);ctx.restore();
  }
  function drawPresent(ctx,x,y) {ctx.save();ctx.translate(x,y);ctx.fillStyle='#eb414f';ctx.fillRect(-17,-16,34,30);ctx.fillStyle='#fff5d2';ctx.fillRect(-4,-16,8,30);ctx.fillRect(-17,-5,34,7);ctx.restore();}
  function drawRock(ctx,x,y) {ctx.save();ctx.translate(x,y);ctx.fillStyle='#342f2c';ctx.beginPath();ctx.moveTo(-24,15);ctx.lineTo(-13,-16);ctx.lineTo(8,-24);ctx.lineTo(25,5);ctx.lineTo(18,20);ctx.closePath();ctx.fill();ctx.fillStyle='#7c7970';ctx.beginPath();ctx.moveTo(-13,-16);ctx.lineTo(8,-24);ctx.lineTo(3,4);ctx.closePath();ctx.fill();ctx.restore();}
  function drawDrive() {
    if (!dc) return;
    const ctx=dc,w=800,h=470;
    const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,driveMode==='night'?'#101a35':driveMode==='christmas'?'#b8d4dc':driveMode==='offroad'?'#725437':'#253c32');grad.addColorStop(1,driveMode==='night'?'#090d1d':driveMode==='christmas'?'#eaf3f3':driveMode==='offroad'?'#3a3525':'#163026');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.fillStyle=driveMode==='offroad'?'#6b5b4b':'#272d32';ctx.fillRect(192,0,416,h);
    ctx.fillStyle=driveMode==='offroad'?'#796755':driveMode==='night'?'#242832':'#353b3e';ctx.fillRect(209,0,382,h);
    ctx.fillStyle=driveMode==='night'?'#bfb6a7':'#e8e9dc';ctx.fillRect(217,0,5,h);ctx.fillRect(578,0,5,h);
    ctx.fillStyle='#e6c75a';
    for(let y=-80+(drive.time*90)%94;y<h;y+=94){ctx.fillRect(397,y,6,54);}
    ctx.fillStyle=driveMode==='christmas'?'#50716b':driveMode==='offroad'?'#2c3c29':'#2c503d';
    for(let i=0;i<9;i++){
      const y=(i*104+(drive.time*47)%936)% (h+110)-45;
      for(const x of [85,690]){
        ctx.beginPath();ctx.arc(x,y,22,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.arc(x-13,y+4,14,0,Math.PI*2);ctx.fill();
      }
    }
    for(const cone of drive.cones){if(cone.y>-45&&cone.y<h+40){ if(driveMode==='christmas') drawPresent(ctx,cone.x,cone.y); else if(driveMode==='offroad') drawRock(ctx,cone.x,cone.y); else drawCone(ctx,cone.x,cone.y); }}
    if(driveMode==='night'){const beam=ctx.createRadialGradient(drive.x,240,10,drive.x,185,260);beam.addColorStop(0,'#fffdd72e');beam.addColorStop(1,'#fffdd700');ctx.fillStyle=beam;ctx.fillRect(200,0,400,350);}
    if(driveMode==='christmas')for(let i=0;i<22;i++){const sx=(i*43+13)%800,sy=(i*97+drive.time*25)%470;ctx.fillStyle='#ffffffc0';ctx.beginPath();ctx.arc(sx,sy,2+(i%3),0,Math.PI*2);ctx.fill();}
    drawTruck(ctx,drive.x,330,106,178,0);
    ctx.fillStyle='#ffffffb8';ctx.font='700 12px Manrope, sans-serif';ctx.textAlign='center';ctx.fillText(modeNames[driveMode],400,38);
  }
  function updateDrive(dt) {
    if (currentScreen !== 'drive' || !$('profileModal').hidden || !$('fobModal').hidden) return;
    drive.time += dt;
    if (!garage.engine || !drive.belt) {drive.speed = Math.max(0,drive.speed-dt*13);drawDrive();return;}
    if (held.gas && !held.brake) drive.speed = clamp(drive.speed+dt*3.8,0,7);
    else drive.speed = clamp(drive.speed - dt*(held.brake ? 13 : 1.6),0,7);
    const steering = (held.right?1:0)-(held.left?1:0);
    if(drive.speed>0.25) { drive.x = clamp(drive.x + steering * dt * (145 + 12*drive.speed),230,570); if(steering!==0) complete('steer'); }
    const delta = (drive.speed / 3.6) * dt;
    drive.distance += delta;
    if (delta>0) {
      drive.moved = true;
      const data=progress();
      data.distance=(data.distance||0)+delta;
      if (data.distance >= 2 && !data.completed.includes(4)) complete('drive');
      if (Math.floor(drive.distance)%5===0 && Math.floor((drive.distance-delta)/5)!==Math.floor(drive.distance/5)) persist();
    }
    const shift=drive.speed*dt*27;
    for(const cone of drive.cones) {
      cone.y += shift;
      if(!cone.hit && cone.y>245 && cone.y<400 && Math.abs(cone.x-drive.x)<66) {
        cone.hit=true;
        if(driveMode==='christmas'){
          drive.deliveries++;
          playSound('success');
          notify(drive.deliveries>=5?'★ ALL FIVE PRESENTS DELIVERED!':'Gift delivered! '+drive.deliveries+' out of 5.',2200);
          if(drive.deliveries===5)playSound('badge');
        }else{
          drive.hits++;drive.milestone=false;drive.speed=Math.min(drive.speed,1.1);
          playSound('collision');notify('Oops! Try steering around that obstacle.',1700);
        }
      }
    }
    drive.cones = drive.cones.filter(cone => cone.y<520);
    if(drive.cones.length<6 && drive.cones[drive.cones.length-1]?.y > -110) addCone(-140);
    if(driveMode!=='christmas' && drive.distance>=300 && drive.hits===0 && !drive.milestone) {
      drive.milestone=true;playSound('badge');notify('★ 300-METRE CLEAN DRIVE! AMAZING!',3800);
    }
    updateDriveUI();drawDrive();
  }

  const parkCanvas = $('parkCanvas'), pc = parkCanvas.getContext('2d');
  const park = { x: 400, y: 526, angle: 0, gear: 'D', targetX: 400, targetY: 180, targetW: 170, targetH: 205, wins: 0, speed: 0, easy: false, done: false, reversed:false };
  function resetPark() {
    park.x=400;park.y=523;park.angle=0;park.speed=0;park.done=false;
    park.targetX=400;park.targetY=175;
    park.gear='D';park.reversed=false;releaseControls();
    $('parkResult').textContent='READY';
    drawPark();
    updateParkUI();
  }
  function updateParkUI() {
    $('parkingWins').textContent=progress().parks||0;
    $('parkStreak').textContent=progress().streak||0;
    document.querySelectorAll('.gear-picker button').forEach(b=>{
      if(b.closest('#parking')) b.classList.toggle('selected',b.dataset.gear===park.gear);
    });
  }
  function drawPark() {
    if (!pc) return;
    const c=pc,w=800,h=650;
    c.fillStyle='#2b3034';c.fillRect(0,0,w,h);
    c.fillStyle='#34393d';c.fillRect(65,55,670,540);
    c.strokeStyle='#d9d9d3';c.lineWidth=5;c.setLineDash([]);
    for(const x of [120,285,515,680]) { c.beginPath();c.moveTo(x,58);c.lineTo(x,305);c.stroke(); }
    for(const x of [120,285,515,680]) { c.beginPath();c.moveTo(x,595);c.lineTo(x,615);c.stroke(); }
    c.fillStyle='#ccdad922';c.fillRect(120,65,165,241);c.fillRect(515,65,165,241);
    const tw=park.easy?235:park.targetW,th=park.easy?242:park.targetH;
    c.fillStyle='#e332372a';c.fillRect(park.targetX-tw/2,park.targetY-th/2,tw,th);
    c.strokeStyle='#ed4c4f';c.lineWidth=7;c.setLineDash([20,13]);c.strokeRect(park.targetX-tw/2,park.targetY-th/2,tw,th);c.setLineDash([]);
    c.fillStyle='#f8a3a3';c.font='800 19px Manrope, sans-serif';c.textAlign='center';c.fillText('PARK HERE',park.targetX,park.targetY);
    for(const x of [160,640]) {drawCone(c,x,350,1.3);}
    c.fillStyle='#d1d6d5';c.font='700 12px Manrope, sans-serif';c.fillText('SLOW ZONE',400,638);
    drawTruck(c,park.x,park.y,95,160,park.angle);
  }
  function updatePark(dt) {
    if(currentScreen!=='parking'||!$('profileModal').hidden||!$('fobModal').hidden||park.done)return;
    const direction=park.gear==='R'?-1:1;
    const creep=(held.left||held.right)&&!held.gas&&!held.brake;
    if(held.gas && !held.brake) park.speed=clamp(park.speed+dt*175,0,85);
    else if(creep) park.speed=park.speed<38?clamp(park.speed+dt*120,0,38):clamp(park.speed-dt*115,38,85);
    else park.speed=clamp(park.speed-dt*(held.brake?280:115),0,85);
    const steering=(held.right?1:0)-(held.left?1:0);
    if(park.speed>.1){
      if(park.gear==='R' && held.gas) park.reversed=true;
      park.angle=clamp(park.angle + steering*dt*(park.easy?1.18:1.4)*direction,-Math.PI,Math.PI);
      park.x += Math.sin(park.angle)*park.speed*dt*direction;
      park.y -= Math.cos(park.angle)*park.speed*dt*direction;
      park.x=clamp(park.x,120,680);park.y=clamp(park.y,140,565);
    }
    drawPark();
  }
  function checkParking() {
    if(currentScreen!=='parking')return;
    const w=park.easy?235:park.targetW,h=park.easy?242:park.targetH;
    const aligned=Math.abs(Math.sin(park.angle))<(park.easy?.62:.3) && Math.cos(park.angle)>0;
    const centered=Math.abs(park.x-park.targetX)<(w-97)/2+18 && Math.abs(park.y-park.targetY)<(h-160)/2+36;
    if(centered && aligned){
      park.done=true;park.speed=0;
      const p=progress();p.parks=(p.parks||0)+1;p.streak=(p.streak||0)+1;
      persist();complete('park');playSound('badge');
      $('parkResult').textContent='★ PERFECT PARK!';
      $('parkHelp').textContent='BEAUTIFUL PARKING! PRESS TRY AGAIN TO GO AGAIN.';
      notify(park.reversed?'★ PERFECT REVERSE PARK! You did it!':'★ GREAT PARK! Lesson complete.',3500);
      updateParkUI();
    } else {
      const p=progress();p.streak=0;persist();updateParkUI();
      $('parkResult').textContent='KEEP TRYING';
      notify(centered?'Straighten your truck and try again!':'Almost! Aim for the red parking space.',1900);
    }
  }
  function releaseControls(){for(const k of Object.keys(held))held[k]=false;document.querySelectorAll('.pedal.held').forEach(e=>e.classList.remove('held'));}
  function bindHold() {
    document.querySelectorAll('[data-hold]').forEach(btn=>{
      const key=btn.dataset.hold;
      btn.addEventListener('pointerdown',e=>{e.preventDefault();held[key]=true;btn.classList.add('held');btn.setPointerCapture(e.pointerId);if(key==='gas'&&currentScreen==='drive'&&garage.engine){const now=performance.now();if(now-revAt>3000){revAt=now;playSound('rev');}}});
      const up=()=>{held[key]=false;btn.classList.remove('held');if(key==='brake'){if(currentScreen==='drive'&&drive.moved) {playSound('brake');complete('brake');}if(currentScreen==='parking')checkParking();}};
      btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('lostpointercapture',()=>{held[key]=false;btn.classList.remove('held');});
    });
    const keyMap={ArrowUp:'gas',w:'gas',W:'gas',ArrowDown:'brake',s:'brake',S:'brake',ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',' ':'brake'};
    window.addEventListener('keydown',e=>{
      if(!['drive','parking'].includes(currentScreen) || document.querySelector('.modal-backdrop:not([hidden])'))return;
      if(e.target.closest('button, input, textarea, select'))return;
      const key=keyMap[e.key];if(!key)return;e.preventDefault();held[key]=true;
    });
    window.addEventListener('keyup',e=>{
      const key=keyMap[e.key];if(!key)return;held[key]=false;
      if(key==='brake'&&currentScreen==='drive'&&drive.moved){playSound('brake');complete('brake');}
      if(key==='brake'&&currentScreen==='parking')checkParking();
    });
    window.addEventListener('blur',releaseControls);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseControls();});
    document.querySelectorAll('[data-gear]').forEach(btn=>btn.addEventListener('click',()=>{
      const g=btn.dataset.gear;
      if(currentScreen==='drive'){drive.gear=g;updateDriveUI();notify(g==='D'?'Drive gear selected':'Reverse gear selected — practice turning!');}
      if(currentScreen==='parking'){park.gear=g;updateParkUI();if(g==='R')notify('REVERSE selected! Roll backward a little, then park.');}
    }));
  }
  let previousTime=0;
  function tick(time){
    const dt=previousTime?Math.min((time-previousTime)/1000,.05):0;
    previousTime=time;
    if(dt){updateDrive(dt);updatePark(dt);drawCabin(dt);}
    requestAnimationFrame(tick);
  }
  function renderProgress() {
    if(!profile)return;
    const p=progress(),done=p.completed.filter(i=>i>=0&&i<lessons.length).length,all=done===lessons.length;
    $('academyNavCount').textContent=done+'/'+lessons.length;
    $('progressNumber').textContent=done;
    $('progressRing').style.setProperty('--pct',(done/lessons.length*100)+'%');
    $('academyProgressLabel').textContent=all?'YOU DID IT! YOU’RE A JUNIOR DRIVER.':'KEEP ON GOING, '+people[profile].short.toUpperCase()+'!';
    $('lessonsRemaining').textContent=all?'ALL COMPLETE!':(lessons.length-done)+' TO GO';
    $('rewardCount').textContent=done+' / '+lessons.length;
    const pick=lessons[selectedLesson];
    $('lessonCounter').textContent='LESSON '+String(selectedLesson+1).padStart(2,'0');
    $('lessonName').textContent=pick.title;
    $('lessonDescription').textContent=pick.info;
    $('lessonInstruction').textContent=pick.hint;
    $('lessonTry').textContent=p.completed.includes(selectedLesson)?'PRACTISE AGAIN ↗':'LET’S DO IT ↗';
    const grid=$('lessonGrid');grid.replaceChildren();
    lessons.forEach((l,i)=>{
      const finished=p.completed.includes(i);
      const b=document.createElement('button');
      b.type='button';b.className='lesson-card'+(finished?' complete':'')+(selectedLesson===i?' selected':'');
      const top=document.createElement('div');top.className='lesson-top';
      const n=document.createElement('span');n.textContent=String(i+1).padStart(2,'0');
      const status=document.createElement('span');status.textContent=finished?'✓ DONE':'○ TO DO';
      top.append(n,status);
      const icon=document.createElement('span');icon.className='lesson-icon';icon.textContent=l.icon;
      const title=document.createElement('strong');title.textContent=l.title;
      const sub=document.createElement('small');sub.textContent=finished?'Nice work, driver!':l.info;
      b.append(top,icon,title,sub);
      b.addEventListener('click',()=>{selectedLesson=i;renderProgress();});
      grid.appendChild(b);
    });
    // Big, at-a-glance progress: steps strip in the Academy, checklist on the licence, count on the tab.
    const left=lessons.length-done, name=people[profile].short;
    $('academyNavCount').hidden=false;
    $('academyNavCount').classList.toggle('all',all);
    $('progBigText').textContent=all?'All 6 done!':done+' of '+lessons.length+' done';
    $('progBigSub').textContent=all?'You earned your licence, '+name+'!':left===1?'Just 1 more for your licence!':left+' more for your licence!';
    const steps=$('progSteps');steps.replaceChildren();
    lessons.forEach((l,i)=>{
      const finished=p.completed.includes(i);
      const b=document.createElement('button');b.type='button';
      b.className='prog-step'+(finished?' done':'')+(selectedLesson===i?' now':'');
      b.setAttribute('aria-label',l.title+(finished?', done':', not done yet'));
      const ic=document.createElement('span');ic.textContent=finished?'✓':l.icon;
      const t=document.createElement('small');t.textContent=l.title;
      b.append(ic,t);b.addEventListener('click',()=>{selectedLesson=i;renderProgress();});
      steps.appendChild(b);
    });
    $('licenceLocked').hidden=all;
    $('licenceUnlocked').hidden=!all;
    $('walletCard').hidden=!all;
    $('licenceLockTitle').textContent=done===0?'Your licence is waiting!':left===1?'One more to go, '+name+'!':'Almost there, '+name+'!';
    $('licenceMeterFill').style.width=(done/lessons.length*100)+'%';
    $('licenceMeterText').textContent=done+' of '+lessons.length;
    const needs=$('licenceNeeds');needs.replaceChildren();
    lessons.forEach((l,i)=>{
      const finished=p.completed.includes(i);
      const li=document.createElement('li');li.className=finished?'done':'';
      const mark=document.createElement('span');mark.textContent=finished?'✓':l.icon;
      const t=document.createElement('strong');t.textContent=l.title;
      li.append(mark,t);needs.appendChild(li);
    });
    if (all) $('walletName').textContent=people[profile].name.toUpperCase();
    if(all) drawLicence();
    const badges=[
      {label:'STARTER',icon:'⏻',count:1},
      {label:'BRIGHT LIGHTS',icon:'☼',count:2},
      {label:'OPEN DOORS',icon:'⌁',count:3},
      {label:'ROAD READY',icon:'◉',count:5},
      {label:'PARKING PRO',icon:'▣',count:6},
      {label:'JUNIOR DRIVER',icon:'★',count:6}
    ];
    const collection=$('badgeCollection');collection.replaceChildren();
    badges.forEach(item=>{
      const el=document.createElement('div');el.className='reward-badge'+(done<item.count?' locked':'');
      const icon=document.createElement('span');icon.textContent=item.icon;
      const title=document.createElement('strong');title.textContent=item.label;
      el.append(icon,title);collection.appendChild(el);
    });
    updateParkUI();
  }
  function stopCamera() {
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
    $('cameraVideo').srcObject=null;
  }
  function setPhoto(data) {
    if(!profile) return;
    progress().photo=data;
    persist();renderProgress();
    $('photoPreview').src=data;
    $('photoPreview').hidden=false;
    $('cameraPlaceholder').hidden=true;
    notify('Photo added to your licence!');
  }
  function cropPhoto(source) {
    const c=document.createElement('canvas');c.width=300;c.height=370;
    const x=c.getContext('2d'),w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight;
    if(!w||!h)return;
    const crop=Math.max(c.width/w,c.height/h);
    const sw=c.width/crop,sh=c.height/crop;
    x.drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);
    setPhoto(c.toDataURL('image/jpeg',.78));
  }
  async function startCamera() {
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('cameraHelp').textContent='Camera access is unavailable. You can choose a photo instead.';return;}
    try {
      stopCamera();
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720}},audio:false});
      $('cameraVideo').srcObject=stream;
      await $('cameraVideo').play();
      $('capturePhoto').disabled=false;
      $('cameraPlaceholder').hidden=true;
      $('photoPreview').hidden=true;
      $('cameraHelp').textContent='Ready! Get your best driver smile.';
    } catch(e){$('cameraHelp').textContent='Could not open camera. Choose a photo instead. (The camera needs HTTPS or localhost.)';}
  }
  /* ---------- Licence: Oran's artwork, filled in for the girl who earned it ---------- */
  const LIC_ART = new Image(); LIC_ART.src = ROOT + 'junior-licence.png';
  let licenceDrawn = '';
  const imgReady = im => im.complete && im.naturalWidth ? Promise.resolve(im) : new Promise(r => { im.addEventListener('load',() => r(im),{once:true}); im.addEventListener('error',() => r(null),{once:true}); });
  async function drawLicence() {
    const p = progress(), who = people[profile], key = profile + '|' + (p.photo || '').length + '|' + p.unlockedAt;
    if (licenceDrawn === key) return;
    licenceDrawn = key;
    const cv = $('licenceCanvas'), x = cv.getContext('2d');
    try { await Promise.all([document.fonts.load('800 40px Manrope'),document.fonts.load('700 70px Caveat')]); } catch (_) {}
    const art = await imgReady(LIC_ART);
    if (licenceDrawn !== key) return;
    x.clearRect(0,0,1536,1024);
    if (art) x.drawImage(art,0,0,1536,1024);
    else { x.fillStyle = '#eaf3fb'; x.fillRect(0,0,1536,1024); }
    if (p.photo) {
      const ph = await imgReady(Object.assign(new Image(),{src:p.photo}));
      if (ph && licenceDrawn === key) {
        const bx = 72, by = 294, bw = 360, bh = 430, sc = Math.max(bw / ph.naturalWidth,bh / ph.naturalHeight);
        x.save(); x.beginPath(); roundRect(x,bx,by,bw,bh,22); x.clip();
        x.drawImage(ph,bx + (bw - ph.naturalWidth * sc) / 2,by + (bh - ph.naturalHeight * sc) / 2,ph.naturalWidth * sc,ph.naturalHeight * sc);
        x.restore();
      }
    }
    const issued = new Date((p.unlockedAt || new Date().toISOString().slice(0,10)) + 'T12:00:00');
    const fields = [
      [who.name, 718, 339, 730], [who.age || 'Junior driver', 720, 424, 340], [who.number, 728, 503, 425],
      ['Red Ram 1500 RHO', 712, 585, 445], ['Never! Drive forever', 708, 668, 445]
    ];
    x.fillStyle = '#0f2c4c'; x.textBaseline = 'middle'; x.textAlign = 'left';
    for (const [text,fx,fy,max] of fields) { x.font = '800 38px Manrope, system-ui, sans-serif'; x.fillText(text,fx,fy,max); }
    x.font = '700 92px Caveat, "Segoe Script", cursive'; x.fillStyle = '#1a3f8a'; x.textBaseline = 'alphabetic';
    x.fillText(who.short,744,846,430);
    x.font = '800 22px Manrope, system-ui, sans-serif'; x.fillStyle = '#3d5878';
    x.fillText('EARNED ' + issued.toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'}).toUpperCase(),490,948);
  }
  function licenceDownload() {
    const p=progress();
    if(p.completed.length!==lessons.length)return;
    drawLicence().then(()=>{
      const a=document.createElement('a');a.href=$('licenceCanvas').toDataURL('image/png');a.download='My-Truck-Junior-Licence-'+profile+'.png';a.click();
      notify('Your licence is ready to save!');
    });
  }
  /* ---------- Truck day countdown: days, hours, minutes, seconds, then a party that stays ---------- */
  const two = n => String(n).padStart(2,'0');
  let arrivedShown = false, confettiTimer = null;
  function setDeliveryText() {
    const ms = DELIVERY - Date.now(), arrived = ms <= 0;
    document.body.classList.toggle('truck-arrived',arrived);
    if (!arrived) {
      const t = Math.floor(ms / 1000), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), sec = t % 60;
      const parts = { d:String(d), h:two(h), m:two(m), s:two(sec) };
      document.querySelectorAll('[data-cd]').forEach(el => { el.textContent = parts[el.dataset.cd]; });
      $('countdown').textContent = d > 0 ? d + 'd ' + two(h) + ':' + two(m) : two(h) + ':' + two(m) + ':' + two(sec);
      $('countdownLabel').textContent = 'TRUCK DAY';
      $('dbLabel').textContent = d === 0 ? 'TRUCK DAY IS TOMORROW! ONLY' : 'YOUR TRUCK ARRIVES IN';
      $('cdTitle').textContent = d === 0 ? 'Tomorrow is truck day!' : 'Your truck is coming!';
      $('cdSub').textContent = 'until truck day!';
      $('cdKicker').textContent = 'FRIDAY, DECEMBER 11';
    } else {
      $('countdown').textContent = 'TODAY!';
      $('countdownLabel').textContent = '🎉 TRUCK';
      $('cdTitle').textContent = 'Your truck is ready to be delivered!';
      $('cdKicker').textContent = 'IT’S TRUCK DAY!';
      $('cdSub').textContent = 'Watch for the delivery truck!';
      if (!arrivedShown) {
        arrivedShown = true;
        const today = new Date().toDateString();
        // Pop the party open the moment it hits zero, and once a day after that.
        if (ms > -2000 || saved.partyShown !== today) {
          saved.partyShown = today; persist();
          openCountdown();
          playSound('horn',true); setTimeout(() => playSound('badge',true),900);
        }
      }
    }
    $('dbClock').hidden = arrived; $('dbParty').hidden = !arrived; $('dbLabel').hidden = arrived;
  }
  function openCountdown() {
    showModal('countdownModal');
    if (Date.now() >= DELIVERY) startConfetti();
  }
  function startConfetti() {
    const box = $('cdConfetti'); stopConfetti();
    const colours = ['#ff4d6d','#ffd166','#7cf0b8','#7cc7ff','#ffffff','#e33237'];
    const add = () => {
      for (let i = 0; i < 6; i++) {
        const c = document.createElement('i');
        c.style.left = Math.random() * 100 + '%';
        c.style.background = colours[Math.floor(Math.random() * colours.length)];
        c.style.animationDuration = (2.4 + Math.random() * 2) + 's';
        c.style.setProperty('--r',(Math.random() * 720 - 360) + 'deg');
        c.addEventListener('animationend',() => c.remove());
        box.appendChild(c);
      }
    };
    add(); confettiTimer = setInterval(add,260);
  }
  function stopConfetti() { clearInterval(confettiTimer); confettiTimer = null; const b = $('cdConfetti'); if (b) b.replaceChildren(); }

  /* ---------- Turn timer: share the driving fairly. Works fully in the page (big clock + horn). ---------- */
  const TURN_LENGTHS = [2,3,5,10];
  const turn = Object.assign({ who:FIXED || 'addy', mins:5, endAt:0, left:0, paused:false, running:false, done:false }, saved.turn || {});
  let wakeLock = null;
  const otherGirl = id => id === 'addy' ? 'lexie' : 'addy';
  function saveTurn() { saved.turn = { who:turn.who, mins:turn.mins, endAt:turn.endAt, left:turn.left, paused:turn.paused, running:turn.running, done:turn.done }; persist(); }
  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release',() => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (_) { wakeLock = null; }
  }
  function turnRemaining() { return turn.paused ? turn.left : Math.max(0,turn.endAt - Date.now()); }
  function startTurn(who) {
    primeAudio();
    turn.who = who; turn.running = true; turn.done = false; turn.paused = false;
    turn.endAt = Date.now() + turn.mins * 60000; turn.left = 0;
    saveTurn(); keepAwake(true); playSound('click');
    renderTurn();
  }
  function stopTurn() { turn.running = false; turn.done = false; turn.paused = false; saveTurn(); keepAwake(false); renderTurn(); }
  function finishTurn(alarm) {
    turn.running = false; turn.done = true; saveTurn(); keepAwake(false);
    if (alarm) {
      // Always heard, even with game sounds muted: this is the whole point of the timer.
      playSound('horn',true); setTimeout(() => playSound('horn',true),1100); setTimeout(() => playSound('success',true),2300);
      if (navigator.vibrate) try { navigator.vibrate([400,200,400,200,400]); } catch (_) {}
    }
    if ($('turnModal').hidden) showModal('turnModal');
    renderTurn();
  }
  function renderTurn() {
    const ms = turnRemaining(), total = turn.mins * 60000, secs = Math.ceil(ms / 1000);
    const clock = Math.floor(secs / 60) + ':' + two(secs % 60);
    $('turnSetup').hidden = turn.running || turn.done;
    $('turnRun').hidden = !turn.running;
    $('turnDone').hidden = !turn.done;
    $('turnChip').hidden = !turn.running && !turn.done;
    $('turnChip').textContent = turn.done ? 'SWITCH!' : clock;
    $('turnOpen').classList.toggle('running',turn.running);
    $('turnOpen').classList.toggle('alarm',turn.done);
    $('turnModal').classList.toggle('alarm',turn.done);
    if (turn.running) {
      $('turnName').textContent = people[turn.who].short.toUpperCase() + '’S TURN';
      $('turnClock').textContent = clock;
      const arc = $('turnArc'), len = 2 * Math.PI * 88;
      arc.style.strokeDasharray = len; arc.style.strokeDashoffset = len * (1 - ms / total);
      $('turnPause').textContent = turn.paused ? 'GO ON' : 'PAUSE';
      $('turnRun').classList.toggle('last',secs <= 10);
    }
    if (turn.done) {
      const next = people[otherGirl(turn.who)].short;
      $('turnNextLine').textContent = next + ', it’s your turn!';
      $('turnNext').textContent = 'START ' + next.toUpperCase() + '’S TURN';
    }
    if (!turn.running && !turn.done) {
      const who = $('turnWho'); who.replaceChildren();
      for (const id of Object.keys(people)) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'turn-girl ' + id + (turn.who === id ? ' picked' : '');
        b.innerHTML = '<span class="driver-avatar ' + id + '-avatar">' + people[id].initial + '</span><strong>' + people[id].short.toUpperCase() + '</strong>';
        b.addEventListener('click',() => { turn.who = id; playSound('click'); renderTurn(); });
        who.appendChild(b);
      }
      const len = $('turnLen'); len.replaceChildren();
      for (const m of TURN_LENGTHS) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'turn-mins' + (turn.mins === m ? ' picked' : '');
        b.innerHTML = '<strong>' + m + '</strong><small>MIN</small>';
        b.addEventListener('click',() => { turn.mins = m; playSound('click'); renderTurn(); });
        len.appendChild(b);
      }
      $('turnStart').textContent = 'START ' + people[turn.who].short.toUpperCase() + '’S TURN';
    }
  }
  function tickTurn() {
    if (turn.running && !turn.paused && turnRemaining() <= 0) finishTurn(true);
    else if (turn.running || turn.done) renderTurn();
  }
  function bindTurn() {
    $('turnOpen').addEventListener('click',() => { renderTurn(); showModal('turnModal'); });
    $('turnStart').addEventListener('click',() => startTurn(turn.who));
    $('turnStop').addEventListener('click',stopTurn);
    $('turnPause').addEventListener('click',() => {
      if (turn.paused) { turn.endAt = Date.now() + turn.left; turn.paused = false; keepAwake(true); }
      else { turn.left = turnRemaining(); turn.paused = true; }
      saveTurn(); renderTurn();
    });
    $('turnPlus').addEventListener('click',() => {
      if (turn.paused) turn.left += 60000; else turn.endAt += 60000;
      turn.mins = Math.max(turn.mins,Math.ceil(turnRemaining() / 60000)); saveTurn(); renderTurn();
    });
    $('turnNext').addEventListener('click',() => startTurn(otherGirl(turn.who)));
    $('turnDoneClose').addEventListener('click',() => { stopTurn(); closeModal('turnModal'); });
    document.addEventListener('visibilitychange',() => { if (!document.hidden && turn.running && !turn.paused) keepAwake(true); tickTurn(); });
    // A turn that ran out while the page was closed shows "Time to switch!" without an old alarm.
    if (turn.running && !turn.paused && turnRemaining() <= 0) finishTurn(false);
    else if (turn.running && !turn.paused) keepAwake(true);
    renderTurn();
  }

  /* ---------- Above: the truck from the top, plus a look down at the driver's seat ---------- */
  function renderAbove() {
    const st = $('aboveStage'); if (!st) return;
    st.classList.toggle('lit',garage.lights);
    $('aboveLights').classList.toggle('active',garage.lights);
  }
  function bindAbove() {
    document.querySelectorAll('[data-above]').forEach(b => b.addEventListener('click',() => {
      const cockpit = b.dataset.above === 'cockpit';
      $('aboveCar').hidden = cockpit; $('aboveCockpit').hidden = !cockpit;
      document.querySelectorAll('[data-above]').forEach(o => o.classList.toggle('active',o === b));
      playSound('click');
    }));
    $('aboveLights').addEventListener('click',() => doGarageAction('lights'));
  }

  // Spoken directions are optional; every lesson remains playable without audio.
  function speakLesson(step) {
    if (!soundOn || !('speechSynthesis' in window)) {
      if (!soundOn) notify('Turn on sound to hear the lesson.');
      else notify(step.hint);
      return;
    }
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance('Lesson ' + (lessons.indexOf(step) + 1) + '. ' + step.title + '. ' + step.hint);
      utterance.rate = .89;
      utterance.pitch = 1.07;
      utterance.volume = .9;
      utterance.lang = 'en-CA';
      speechSynthesis.speak(utterance);
    } catch (_) { notify(step.hint); }
  }
  /* ---------- Fun: a muddy truck to rub clean ---------- */
  let washPainted = false, washImg = null, washMud = null, washBox = null, washTick = 0, washCleanShown = false;
  function washLayout() {
    const cv = $('washCanvas'), w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2,window.devicePixelRatio || 1);
    if (!w || !h || !washImg || !washImg.naturalWidth) return false;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); washPainted = false; }
    const s = Math.min(w * .96 / washImg.width,h * .9 / washImg.height), bw = washImg.width * s, bh = washImg.height * s;
    washBox = { x:(w - bw) / 2, y:(h - bh) / 2, w:bw, h:bh, dpr, cw:w, ch:h };
    return true;
  }
  function paintMud() {
    const b = washBox, m = document.createElement('canvas'); m.width = Math.round(b.cw * b.dpr); m.height = Math.round(b.ch * b.dpr);
    const x = m.getContext('2d'); x.scale(b.dpr,b.dpr);
    for (let i = 0; i < 260; i++) {
      const low = Math.random() < .65, cx = b.x + Math.random() * b.w, cy = b.y + b.h * (low ? .55 + Math.random() * .45 : .12 + Math.random() * .6), r = 3 + Math.pow(Math.random(),2.2) * b.w * (low ? .06 : .035);
      x.fillStyle = `rgba(${['92,58,34','120,80,46','150,104,64','70,45,30'][i % 4]},${.35 + Math.random() * .45})`;
      x.beginPath(); for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6, d = r * (.6 + Math.random() * .7); j ? x.lineTo(cx + Math.cos(a) * d,cy + Math.sin(a) * d) : x.moveTo(cx + Math.cos(a) * d,cy + Math.sin(a) * d); } x.fill();
    }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(washImg,b.x,b.y,b.w,b.h); // mud only sticks to the truck
    washMud = m; washPainted = true; washPercent = 0; washCleanShown = false; updateWashUI();
  }
  function drawWash() {
    if (!washImg) { washImg = new Image(); washImg.onload = () => { washPainted = false; drawWash(); }; washImg.src = ROOT + 'garage/front.webp'; return; }
    if (!washLayout()) return;
    if (!washPainted) paintMud();
    const cv = $('washCanvas'), x = cv.getContext('2d'), b = washBox;
    x.setTransform(b.dpr,0,0,b.dpr,0,0); x.clearRect(0,0,b.cw,b.ch);
    const fl = x.createRadialGradient(b.cw / 2,b.y + b.h * .95,10,b.cw / 2,b.y + b.h * .95,b.w * .6); fl.addColorStop(0,'#000a'); fl.addColorStop(1,'#0000');
    x.fillStyle = fl; x.fillRect(0,0,b.cw,b.ch);
    x.drawImage(washImg,b.x,b.y,b.w,b.h);
    x.setTransform(1,0,0,1,0,0); x.drawImage(washMud,0,0);
    if (washPercent >= 100) { x.setTransform(b.dpr,0,0,b.dpr,0,0); x.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { const sx = b.x + ((i * 97) % 100) / 100 * b.w, sy = b.y + ((i * 53) % 100) / 100 * b.h * .8; x.globalAlpha = .5 + .5 * Math.sin(performance.now() / 200 + i); x.font = `${10 + (i % 3) * 6}px system-ui`; x.fillText('✦',sx,sy); } x.globalAlpha = 1; }
  }
  function updateWashUI() {
    $('washPercent').textContent = Math.round(washPercent) + '% CLEAN';
    $('washBar').style.width = washPercent + '%';
    $('washReset').hidden = washPercent < 100;
  }
  function measureMud() {
    const d = washMud.getContext('2d').getImageData(0,0,washMud.width,washMud.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 40) n++;
    if (!washMud.start) washMud.start = n || 1;
    return n;
  }
  function washAt(e) {
    if (!washDown || !washMud || washPercent >= 100) return;
    const cv = $('washCanvas'), r = cv.getBoundingClientRect(), b = washBox;
    const x = washMud.getContext('2d'); x.save(); x.setTransform(b.dpr,0,0,b.dpr,0,0); x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.arc(e.clientX - r.left,e.clientY - r.top,Math.max(26,b.w * .07),0,Math.PI * 2); x.fill(); x.restore();
    if (++washTick % 4 === 0) {
      if (!washMud.start) measureMud();
      washPercent = clamp(100 - measureMud() / washMud.start * 100,0,100);
      if (washPercent > 94) { washPercent = 100; washMud.getContext('2d').clearRect(0,0,washMud.width,washMud.height); washDone(); }
      updateWashUI();
    }
    if (washTick % 10 === 0) playSound('squish');
    drawWash();
  }
  function washDone() {
    if (washCleanShown) return; washCleanShown = true;
    playSound('sparkle'); setTimeout(() => playSound('badge'),300);
    notify('★ Sparkling clean! Your truck looks amazing.',3400);
    const spin = () => { if (currentScreen === 'fun' && washPercent >= 100) { drawWash(); requestAnimationFrame(spin); } }; spin();
  }
  function resetWash() { washPainted = false; drawWash(); }
  function bindAdventure() {
    $('washReset').addEventListener('click',resetWash);
    const cv = $('washCanvas');
    cv.addEventListener('pointerdown',e => { e.preventDefault(); washDown = true; cv.setPointerCapture(e.pointerId); if (washMud && !washMud.start) measureMud(); washAt(e); });
    cv.addEventListener('pointermove',e => { if (washDown) { e.preventDefault(); washAt(e); } });
    ['pointerup','pointercancel','lostpointercapture'].forEach(ev => cv.addEventListener(ev,() => { washDown = false; }));
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (currentScreen === 'fun') drawWash(); }).observe(cv);
  }


  function bindUI() {
    document.querySelectorAll('[data-screen]').forEach(b=>b.addEventListener('click',()=>showScreen(b.dataset.screen)));
    document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>doGarageAction(b.dataset.action)));
    // Key fob: the pressed key's icon lights up and the little red LED blinks, like a real remote.
    document.querySelectorAll('.fob-key').forEach(k=>k.addEventListener('pointerdown',()=>{
      const fob = k.closest('.key-fob');
      k.classList.remove('pressed'); fob.classList.remove('blink'); void k.offsetWidth;
      k.classList.add('pressed'); fob.classList.add('blink');
      clearTimeout(k._pt); k._pt = setTimeout(() => { k.classList.remove('pressed'); fob.classList.remove('blink'); },650);
    }));
    document.querySelectorAll('[data-profile]').forEach(b=>b.addEventListener('click',()=>switchProfile(b.dataset.profile)));
    document.querySelectorAll('[data-fob]').forEach(b=>b.addEventListener('click',()=>fobAction(b.dataset.fob)));
    document.querySelectorAll('[data-close-modal]').forEach(b=>b.addEventListener('click',()=>closeModal(b.closest('.modal-backdrop').id)));
    document.querySelectorAll('.modal-backdrop').forEach(el=>el.addEventListener('click',e=>{if(e.target===el)closeModal(el.id);}));
    document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(m=>closeModal(m.id));});
    document.querySelectorAll('[data-detail]').forEach(b=>b.addEventListener('click',()=>{
      const item=detailItems[b.dataset.detail];
      if(!item)return;
      $('detailTitle').textContent=item.title;
      $('detailImage').src=item.image;
      $('detailImage').alt=item.title;
      $('detailCopy').textContent=item.copy;
      showModal('detailModal');
    }));
    $('walletCard').addEventListener('click',()=>showScreen('licence'));
    if (!FIXED) $('profileButton').addEventListener('click',()=>showModal('profileModal'));
    $('countdownChip').addEventListener('click',openCountdown);
    $('deliveryBanner').addEventListener('click',openCountdown);
    bindTurn();
    bindAbove();
    $('detailsOpen').addEventListener('click',()=>showModal('detailsSheet'));
    $('rewardsOpen').addEventListener('click',()=>showModal('rewardsModal'));
    $('parkingBack').addEventListener('click',()=>showScreen('academy'));
    document.querySelectorAll('.bottom-sheet .sheet-grip').forEach(grip=>{
      let startY = null;
      grip.addEventListener('pointerdown',e=>{startY=e.clientY;grip.setPointerCapture(e.pointerId);});
      grip.addEventListener('pointerup',e=>{if(startY!==null&&e.clientY-startY>65)closeModal(grip.closest('.modal-backdrop').id);startY=null;});
      grip.addEventListener('pointercancel',()=>{startY=null;});
    });
    $('soundToggle').addEventListener('click',()=>setSound(!soundOn));
    $('driveBeltButton').addEventListener('click',()=>{drive.belt=!drive.belt;playSound('belt');notify(drive.belt?'Seatbelt clicked! Great job.':'Seatbelt off — buckle up before you drive.');if(drive.belt)complete('belt');updateDriveUI();});
    $('driveStartButton').addEventListener('click',()=>doGarageAction('engine'));
    $('driveReset').addEventListener('click',()=>{resetDrive();notify('New drive — you’ve got this!');});
    $('parkingReset').addEventListener('click',()=>{resetPark();notify('New parking challenge!');});
    $('parkingEasy').addEventListener('click',()=>{park.easy=!park.easy;resetPark();$('parkingEasy').textContent=park.easy?'BACK TO NORMAL PARKING':'MAKE IT EASIER';notify(park.easy?'Easy parking mode on':'Regular parking mode on');});
    $('lessonSpeak').addEventListener('click',()=>speakLesson(lessons[selectedLesson]));
    $('lessonTry').addEventListener('click',()=>{const step=lessons[selectedLesson];showScreen(step.target);if(step.event==='fob')showModal('fobModal');speakLesson(step);notify(step.hint,3500);});
    $('academyToLicence').addEventListener('click',()=>showScreen('licence'));
    $('licenceGoAcademy').addEventListener('click',()=>showScreen('academy'));
    $('rewardsAcademy').addEventListener('click',()=>{closeModal('rewardsModal');showScreen('academy');});
    $('photoButton').addEventListener('click',()=>{showModal('photoModal');$('photoPreview').hidden=true;$('cameraPlaceholder').hidden=false;});
    $('startCamera').addEventListener('click',startCamera);
    $('capturePhoto').addEventListener('click',()=>{
      const video=$('cameraVideo');
      if(video.readyState>=2){cropPhoto(video);stopCamera();$('capturePhoto').disabled=true;}
    });
    $('uploadPhoto').addEventListener('change',e=>{
      const file=e.target.files?.[0];if(!file)return;
      if(!file.type.startsWith('image/')){notify('Please choose an image');return;}
      const url=URL.createObjectURL(file),im=new Image();
      im.onload=()=>{cropPhoto(im);URL.revokeObjectURL(url);};
      im.onerror=()=>{URL.revokeObjectURL(url);notify('Could not open that photo');};
      im.src=url;
      e.target.value='';
    });
    $('downloadLicence').addEventListener('click',licenceDownload);
    $('truckImage').addEventListener('load',fitTruckImages);
    $('truckTransitionImage').addEventListener('load',fitTruckImages);
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(fitTruckImages).observe($('truckStage'));
    else window.addEventListener('resize',fitTruckImages);
    fitTruckImages();

    window.addEventListener('hashchange',()=>{const name=location.hash.slice(1);if(SCREENS.includes(name))showScreen(name);});
    bindHold();
    bindAdventure();
  }
  /* ---------- Exterior light rig: lamps sit on the real headlights, taillights and hood lamps of each spin frame ---------- */
  // [x%, y%] of each lamp in the 1254×1254 spin frames. h = headlights, a = amber hood lamps, t = taillights.
  const LAMPS = [
    {h:[[15,54],[82,54]],a:[[42,43],[50,43],[58,43]]},
    {h:[[8,53],[60,55]],a:[[22,42],[27,42],[32,42]]},
    {h:[[8,52],[48,57]],a:[[15,42],[20,42],[25,42]]},
    {h:[[6,53],[17,55]],a:[[8,35],[12,35],[16,35]]},
    {h:[[7,55]],t:[[97,47]]},
    {t:[[61,50],[97,44]]}, {t:[[62,47],[97,40]]}, {t:[[27,52],[87,52]]}, {t:[[20,53],[79,53]]},
    {t:[[13,53],[73,53]]}, {t:[[5,47],[45,50]]}, {t:[[6,48],[57,52]]},
    {h:[[94,49]],t:[[3,47]]}, {h:[[87,45]]},
    {h:[[68,47],[95,47]]}, {h:[[43,50],[88,48]]}
  ];
  let rigFrame = -1, showTimer = null;
  function updateLightRig() {
    const rig = $('lightRig'), stage = $('truckStage');
    if (!rig) return;
    stage.classList.toggle('engine-on',garage.engine);
    const lit = (garage.lights || lightFlash) && !(spin === 0 && garage.doors);
    rig.hidden = false; rig.className = 'light-rig ' + (spin === 0 ? 'front' : 'rear') + (lit ? ' lit' : '');
    if (!rig.firstChild) rig.innerHTML = '<i class="beam b1"></i><i class="beam b2"></i><i class="pool"></i>';
    return;
    if (rigFrame !== spin) {
      rigFrame = spin;
      const f = LAMPS[spin] || {};
      let html = '';
      for (const [k,cls] of [['h','head'],['a','amber'],['t','tail']]) (f[k] || []).forEach(([x,y],i) => {
        html += `<i class="lamp ${cls}" style="left:${x}%;top:${y}%;--i:${i}"></i>`;
      });
      if (f.h) { const xs = f.h.map(p => p[0]); html += `<i class="floor-pool" style="left:${(Math.min(...xs) + Math.max(...xs)) / 2}%"></i>`; }
      if (f.t) { const xs = f.t.map(p => p[0]); html += `<i class="floor-pool red" style="left:${(Math.min(...xs) + Math.max(...xs)) / 2}%"></i>`; }
      rig.innerHTML = html;
    }
    stage.classList.toggle('lights-on',garage.lights);
    stage.classList.toggle('engine-on',garage.engine);
  }
  function syncRig(image) {
    const rig = $('lightRig'); if (!rig || image.id !== 'truckImage') return;
    for (const p of ['left','top','width','height']) rig.style[p] = image.style[p];
  }
  function lockShow(locked) {
    const stage = $('truckStage'), badge = $('lockBadge');
    stage.classList.remove('blink-lock','blink-unlock','welcome');
    void stage.offsetWidth;
    stage.classList.add(locked ? 'blink-lock' : 'blink-unlock');
    if (!locked) stage.classList.add('welcome');
    if (badge) {
      badge.classList.remove('show','locked','unlocked');
      void badge.offsetWidth;
      badge.classList.add('show',locked ? 'locked' : 'unlocked');
    }
    const seq = locked ? [[0,true],[420,false]] : [[0,true],[300,false],[600,true],[950,false]];
    seq.forEach(([t,on]) => setTimeout(() => { lightFlash = on; renderTruck(); },t));
    clearTimeout(showTimer);
    showTimer = setTimeout(() => { stage.classList.remove('blink-lock','blink-unlock','welcome'); badge && badge.classList.remove('show'); }, locked ? 1500 : 3200);
    if (!locked) setTimeout(() => playSound('sparkle'),350);
  }

  /* ---------- Radio: original-arrangement nursery tunes (public domain) plus any songs dropped into audio/ ---------- */
  const SONGS = [
    { name:'BIRTHDAY FM', sub:'Happy Birthday, Addy & Alexis!', bpm:120, lead:'triangle', notes:[[67,.75],[67,.25],[69,1],[67,1],[72,1],[71,2],[67,.75],[67,.25],[69,1],[67,1],[74,1],[72,2],[67,.75],[67,.25],[79,1],[76,1],[72,1],[71,1],[69,2],[77,.75],[77,.25],[76,1],[72,1],[74,1],[72,3]] },
    { name:'TRUCK TUNES', sub:'The Wheels on the Truck', bpm:132, lead:'square', notes:[[72,1],[77,.5],[77,.5],[77,.5],[77,.5],[81,.5],[84,.5],[81,.5],[77,.5],[79,1],[76,.5],[72,1.5],[84,1],[81,.5],[77,1.5],[72,1],[77,.5],[77,.5],[77,.5],[77,.5],[81,.5],[84,.5],[81,.5],[77,.5],[79,1],[72,1],[77,2]] },
    { name:'STARLIGHT 101', sub:'Twinkle Twinkle', bpm:112, lead:'sine', notes:[[72,1],[72,1],[79,1],[79,1],[81,1],[81,1],[79,2],[77,1],[77,1],[76,1],[76,1],[74,1],[74,1],[72,2],[79,1],[79,1],[77,1],[77,1],[76,1],[76,1],[74,2],[79,1],[79,1],[77,1],[77,1],[76,1],[76,1],[74,2],[72,1],[72,1],[79,1],[79,1],[81,1],[81,1],[79,2],[77,1],[77,1],[76,1],[76,1],[74,1],[74,1],[72,2]] }
  ];
  const radio = {
    on:false, station:0, timer:null, idx:0, next:0, el:null, songs:SONGS.slice(), probed:false,
    probe() {
      if (this.probed) return; this.probed = true;
      // Optional real songs: audio/radio-1.mp3 … radio-4.mp3 become extra stations automatically.
      [1,2,3,4].forEach(n => fetch(audioBase + 'radio-' + n + '.mp3',{method:'HEAD'}).then(r => {
        if (r.ok) this.songs.push({ name:'MY SONGS ' + n, sub:'Special song ' + n, file:audioBase + 'radio-' + n + '.mp3' });
      }).catch(() => {}));
    },
    current() { return this.songs[this.station % this.songs.length]; },
    play() {
      this.stop(true); this.on = true;
      const song = this.current(), c = ac();
      if (song.file) {
        const a = new Audio(song.file); a.loop = true; a.volume = .7; this.el = a; a.play().catch(() => {});
      } else if (c) {
        this.idx = 0; this.next = c.currentTime + .1;
        const beat = 60 / song.bpm;
        const step = () => {
          while (this.next < c.currentTime + .3) {
            const [m,b] = song.notes[this.idx], f = 440 * Math.pow(2,(m - 69) / 12), d = b * beat;
            tone(c,this.next,f,Math.max(.12,d * .9),song.lead,song.lead === 'square' ? .035 : .07);
            tone(c,this.next,f / 4,Math.min(d,beat) * .8,'triangle',.06);
            this.next += d; this.idx = (this.idx + 1) % song.notes.length;
            if (this.idx === 0) this.next += beat;
          }
        };
        step(); this.timer = setInterval(step,90);
      }
      renderRadio();
    },
    stop(keep) {
      clearInterval(this.timer); this.timer = null;
      if (this.el) { this.el.pause(); this.el = null; }
      if (!keep) { this.on = false; renderRadio(); }
    },
    tune(dir) { this.station = (this.station + dir + this.songs.length) % this.songs.length; playSound('click'); if (this.on) this.play(); else renderRadio(); }
  };
  function renderRadio() {
    const s = radio.current();
    if ($('radioName')) { $('radioName').textContent = radio.on ? s.name : 'RADIO OFF'; if ($('radioSub')) $('radioSub').textContent = radio.on ? s.sub : ''; }
    if ($('radioPlay')) $('radioPlay').textContent = radio.on ? '❚❚' : '▶';
    document.querySelectorAll('[data-action="music"]').forEach(m => m.classList.toggle('active',radio.on));
    if ($('musicState')) $('musicState').textContent = radio.on ? 'PLAYING' : 'OFF';
  }
  function toggleRadio(force) {
    musicOn = force ?? !musicOn;
    loopSound('music',musicOn);
    if (musicOn) { complete('music'); notify('♪ ' + radio.current().name); }
    renderRadio();
  }

  /* ---------- Inside view: the real dashboard. Every control works where it sits on the truck. ---------- */
  // Pixel positions in generated/cabin/*.webp (1535×1024). Three photos: shifter up (D), middle (N), down (R).
  const CAB = { W:1535, H:1024, x0:140, x1:1265, y1:990,
    wheel:{x:470,y:590,r:242,ri:196,hub:100,band:46,spoke:76},
    horn:{x:478,y:598,r:70}, power:{x:756,y:668,r:34}, shifter:{x:872,y:676,w:110,h:176},
    light:{x:990,y:657,r:42}, speed:{x:1079,y:659,r:42},
    radio:{x0:830,y0:452,x1:1126,y1:524}, radioBtns:{x0:930,y0:522,x1:1104,y1:554},
    pedal:{x:762,y:899,r:62}, lamps:[[657,158],[765,158],[869,158]], hud:{x:705,y:350} };
  const GEARS = ['D','N','R'], GEAR_IMG = { D:'cabin/drive.webp', N:'cabin/neutral.webp', R:'cabin/reverse.webp' };
  const cab = { drive:'lessons', rev:0, imgs:{}, ready:false, wheelSprite:null, angle:0, gear:'N', prevGear:'N', fade:1, speed:0, gas:false, hi:false, dist:0, t:0, drag:null, beepT:0, lat:0, offT:0, steered:0, hiTouched:false, coach:0, coachDone:false };
  const COACH = [
    { at:'power', say:'Press the red power button to turn on your truck.', done:() => garage.engine },
    { at:'shifter', say:'Push the shifter UP to D. D means drive forward.', done:() => cab.gear === 'D' },
    { at:'pedal', say:'Press and hold the pedal to drive.', done:() => cab.odo > .1 },
    { at:'wheel', say:'Turn the steering wheel to stay on the road.', done:() => cab.steered > 1.2 },
    { at:'pedal', say:'Let go of the pedal to stop. Good drivers stop gently!', done:() => cab.speed === 0 && cab.odo > .35 },
    { at:'light', say:'Flip the light switch to turn on your lights.', done:() => garage.lights },
    { at:'speed', say:'This switch picks HIGH speed or LOW speed. Try it!', done:() => cab.hiTouched },
    { at:'radio', say:'Tap the radio to play some music.', done:() => radio.on },
    { at:'shifter', say:'Pull the shifter DOWN to R to back up. Beep beep!', done:() => cab.gear === 'R' },
    { at:'horn', say:'Honk the horn! Press the middle of the steering wheel.', done:() => cab.honked },
    { at:'power', say:'All done! Press the power button to turn your truck off.', done:() => !garage.engine && cab.coach > 0 }
  ];
  function say(text) {
    if (!soundOn || !('speechSynthesis' in window)) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = .95; u.pitch = 1.15; speechSynthesis.speak(u); } catch (_) {}
  }
  function coachStep() {
    if (cab.coachDone) return;
    const step = COACH[cab.coach];
    if (step && step.done()) {
      cab.coach++;
      playSound('success');
      if (cab.coach >= COACH.length) {
        cab.coachDone = true; complete('drive'); playSound('badge');
        $('cabHint').textContent = '★ YOU KNOW HOW TO DRIVE YOUR TRUCK!'; say('Amazing! You know how to drive your truck!');
        notify('★ You know how to drive your truck!',3500);
        return;
      }
      showCoach(true);
    }
  }
  function showCoach(speak) {
    const step = COACH[cab.coach]; if (!step) return;
    $('cabHint').textContent = `${cab.coach + 1}/${COACH.length} · ${step.say}`;
    if (speak && currentScreen === 'cabin') say(step.say);
  }
  function loadCabin() {
    let left = 3;
    for (const [g,src] of Object.entries(GEAR_IMG)) {
      const im = new Image(); im.src = ROOT + src;
      const ok = () => { cab.imgs[g] = im; if (--left === 0) buildWheel(); };
      im.decode ? im.decode().then(ok,() => im.addEventListener('load',ok,{once:true})) : im.addEventListener('load',ok,{once:true});
    }
  }
  function buildWheel() {
    // Cut the wheel (rim, hub, three spokes) out of the photo so it can really turn.
    const W = CAB.wheel, S = Math.ceil(W.r * 2 + 8), src = cab.imgs.N;
    const ws = document.createElement('canvas'); ws.width = ws.height = S;
    const x = ws.getContext('2d'); x.beginPath();
    x.arc(S/2,S/2,W.r + 3,0,Math.PI*2); x.arc(S/2,S/2,W.ri,0,Math.PI*2,true);
    x.moveTo(S/2 + W.hub * 1.08,S/2); x.arc(S/2,S/2,W.hub * 1.08,0,Math.PI*2);
    x.rect(S/2 - W.ri,S/2 - W.band,W.ri * 2,W.band * 2);
    x.rect(S/2 - W.spoke,S/2,W.spoke * 2,W.ri + 4);
    x.clip('nonzero');
    x.drawImage(src,W.x - S/2,W.y - S/2,S,S,0,0,S,S);
    cab.wheelSprite = ws; cab.ready = true; placeHotspots();
  }
  function cabMap() {
    const cv = $('cabinCanvas'), w = cv.clientWidth, h = cv.clientHeight, sc = w / (CAB.x1 - CAB.x0);
    return { sc, w, h, top: h - CAB.y1 * sc };
  }
  const toScreen = (px,py,m) => [(px - CAB.x0) * m.sc, m.top + py * m.sc];
  function placeHotspots() {
    const m = cabMap();
    document.querySelectorAll('[data-cab]').forEach(b => {
      const k = b.dataset.cab, s = CAB[k];
      let l,t,wd,ht;
      if (s.x0 != null) { const [a,c] = toScreen(s.x0,s.y0,m), [d,e] = toScreen(s.x1,s.y1,m); l = a; t = c; wd = d - a; ht = Math.max(26,e - c); }
      else if (s.w) { const [cx,cy] = toScreen(s.x,s.y,m); wd = Math.max(48,s.w * m.sc); ht = Math.max(72,s.h * m.sc); l = cx - wd/2; t = cy - ht/2; }
      else { const [cx,cy] = toScreen(s.x,s.y,m), r = Math.max(23,s.r * m.sc); l = cx - r; t = cy - r; wd = ht = 2 * r; }
      Object.assign(b.style,{left:l+'px',top:t+'px',width:wd+'px',height:ht+'px'});
    });
  }
  function drawRoad(x,m,hz,by,night,dt) {
    const w = m.w, cx = w / 2, curve = Math.sin(cab.dist * .35) * .9 + Math.sin(cab.dist * .13 + 1) * .6, head = cab.angle / 540;
    const g = x.createLinearGradient(0,0,0,hz);
    g.addColorStop(0,night ? '#0f1640' : '#3ea0ff'); g.addColorStop(1,night ? '#4a3a78' : '#bfe6ff');
    x.fillStyle = g; x.fillRect(0,0,w,hz + 2);
    x.fillStyle = night ? '#fff8d8' : '#fff1a0'; x.beginPath(); x.arc(w * .82 - head * w * .3,hz * .35,Math.max(8,hz * .16),0,Math.PI * 2); x.fill();
    if (night) { x.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { x.globalAlpha = .35 + .35 * Math.sin(cab.t * 2 + i); x.fillRect((i * 97.3 + w * 4 - head * w * .3) % w,(i * 41.7) % (hz * .8),2,2); } x.globalAlpha = 1; }
    x.fillStyle = night ? '#ffffff1a' : '#ffffffe0';
    for (let i = 0; i < 4; i++) { const ccx = ((i * w * .33 - cab.t * 6 - head * w * .5) % (w + 160) + w + 160) % (w + 160) - 80, cy = hz * (.25 + (i % 2) * .2); x.beginPath(); x.ellipse(ccx,cy,34,9,0,0,Math.PI*2); x.ellipse(ccx + 19,cy - 6,22,10,0,0,Math.PI*2); x.fill(); }
    x.fillStyle = night ? '#1d2b45' : '#6fbf6a'; x.beginPath(); x.moveTo(0,hz);
    for (let i = 0; i <= 30; i++) x.lineTo(i / 30 * w,hz - 8 - 8 * Math.sin(i * .7 + head * 4 + cab.dist * .05));
    x.lineTo(w,hz); x.fill();
    x.fillStyle = night ? '#173022' : '#58b05a'; x.fillRect(0,hz,w,m.h - hz);
    const N = 50, half = s => w * .62 * s + w * .004, centre = s => cx + curve * (1 - s) * (1 - s) * w * .22 - head * w * .18 * (1 - s) - cab.lat * half(s) * 2;
    for (let i = N; i > 0; i--) {
      const s0 = (i - 1) / N, s1 = i / N, z1 = 1 / (s1 + .02);
      const y0 = hz + (by - hz) * s0 * s0, y1 = hz + (by - hz) * s1 * s1;
      const c0 = centre(s0 * s0), c1 = centre(s1 * s1), h0 = half(s0 * s0), h1 = half(s1 * s1);
      const band = Math.floor(z1 * 1.2 + cab.dist * 6) % 2 === 0;
      x.fillStyle = band ? (night ? '#1c2a21' : '#60b45b') : (night ? '#1a2620' : '#5aae57'); x.fillRect(0,y0,w,y1 - y0 + 1);
      x.fillStyle = band ? '#e8433f' : '#f4f4f4';
      x.beginPath(); x.moveTo(c0 - h0 * 1.12,y0); x.lineTo(c0 + h0 * 1.12,y0); x.lineTo(c1 + h1 * 1.12,y1); x.lineTo(c1 - h1 * 1.12,y1); x.fill();
      x.fillStyle = night ? (band ? '#2c2f36' : '#292c33') : (band ? '#5d6168' : '#575b62');
      x.beginPath(); x.moveTo(c0 - h0,y0); x.lineTo(c0 + h0,y0); x.lineTo(c1 + h1,y1); x.lineTo(c1 - h1,y1); x.fill();
      if (band) { x.fillStyle = '#ffd34d'; const a0 = h0 * .035, a1 = h1 * .035; x.beginPath(); x.moveTo(c0 - a0,y0); x.lineTo(c0 + a0,y0); x.lineTo(c1 + a1,y1); x.lineTo(c1 - a1,y1); x.fill(); }
    }
    for (let i = 0; i < 10; i++) {
      const zz = ((i * 2.3 - cab.dist * 6) % 23 + 23) % 23 + .6, ss = Math.min(1,1.1 / zz), side = i % 2 ? 1 : -1;
      const yy = hz + (by - hz) * ss * ss, xx = centre(ss * ss) + side * half(ss * ss) * (1.6 + (i % 3) * .35), sz = 3 + ss * ss * 60;
      if (i % 5 === 4) { x.strokeStyle = '#ffffff99'; x.lineWidth = 1; x.beginPath(); x.moveTo(xx,yy); x.lineTo(xx,yy - sz * 1.4); x.stroke(); x.fillStyle = ['#ff5d8f','#ffd34d','#7cc7ff'][i % 3]; x.beginPath(); x.ellipse(xx,yy - sz * 1.7,sz * .35,sz * .45,0,0,Math.PI*2); x.fill(); continue; }
      x.fillStyle = '#5b3a22'; x.fillRect(xx - sz * .08,yy - sz * .5,sz * .16,sz * .5);
      x.fillStyle = night ? '#163a26' : '#2f8f46'; x.beginPath(); x.moveTo(xx,yy - sz * 2); x.lineTo(xx - sz * .7,yy - sz * .4); x.lineTo(xx + sz * .7,yy - sz * .4); x.fill();
    }
    if (garage.lights) {
      x.save(); x.globalCompositeOperation = 'lighter';
      const fx = centre(.35), fy = hz + (by - hz) * .35 * .35;
      for (const side of [-1,1]) {
        const bx = cx + side * w * .16, bg = x.createLinearGradient(0,by,0,hz);
        bg.addColorStop(0,'#fff4c870'); bg.addColorStop(.6,'#fff4c838'); bg.addColorStop(1,'#fff4c800');
        x.fillStyle = bg; x.beginPath(); x.moveTo(bx - w * .1,by); x.lineTo(fx + side * w * .02 - w * .09,hz + 3); x.lineTo(fx + side * w * .02 + w * .09,hz + 3); x.lineTo(bx + w * .1,by); x.fill();
      }
      const pool = x.createRadialGradient(fx,fy + (by - fy) * .5,4,fx,fy + (by - fy) * .5,w * .45);
      pool.addColorStop(0,'#fff6d055'); pool.addColorStop(1,'#fff6d000');
      x.fillStyle = pool; x.fillRect(0,hz,w,by - hz); x.restore();
    }
    const steer = clamp(cab.angle / 180,-1.5,1.5);
    cab.lat = clamp(cab.lat + (steer * 1.6 - curve * .9) * cab.speed * dt * (cab.gear === 'R' ? -1 : 1),-1.2,1.2);
    const off = Math.abs(cab.lat) > .55;
    if (off && cab.speed > .15) {
      cab.speed *= 1 - dt * .9;
      if ((cab.offT -= dt) < 0) { cab.offT = 3; notify(cab.lat > 0 ? 'Bumpy! Turn the wheel LEFT to get back on the road' : 'Bumpy! Turn the wheel RIGHT to get back on the road'); }
    }
    return off;
  }
  function drawCabin(dt) {
    const cv = $('cabinCanvas'); if (!cv || (currentScreen !== 'cabin' && currentScreen !== 'drive')) return;
    const parked = currentScreen === 'cabin', lessonsOn = !parked && cab.drive === 'lessons';
    const dpr = Math.min(2,window.devicePixelRatio || 1), m = cabMap();
    if (!m.w || !m.h) return;
    if (cv.width !== Math.round(m.w * dpr) || cv.height !== Math.round(m.h * dpr)) { cv.width = Math.round(m.w * dpr); cv.height = Math.round(m.h * dpr); placeHotspots(); }
    const x = cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0);
    cab.t += dt;
    const max = cab.gear === 'R' ? .12 : cab.hi ? .34 : .2;
    const moving = !parked && garage.engine && cab.gear !== 'N' && cab.gas;
    cab.rev += ((parked && garage.engine && cab.gas ? 1 : 0) - cab.rev) * Math.min(1,dt * (cab.gas ? 2.5 : 1.8));
    if (!parked && cab.odo > .25) complete('drive');
    if (!parked && cab.steered > 1.2) complete('steer');
    cab.speed += ((moving ? max : 0) - cab.speed) * Math.min(1,dt * (moving ? .8 : 1.6));
    if (!moving && cab.speed < .005) cab.speed = 0;
    cab.dist += cab.speed * dt * (cab.gear === 'R' ? -1 : 1); cab.odo = (cab.odo || 0) + cab.speed * dt;
    cab.lat; if (!cab.drag) cab.angle += (0 - cab.angle) * Math.min(1,dt * 1.6);
    setDriveSound(parked ? cab.rev * .9 : cab.speed);
    if (cab.gear === 'R' && garage.engine && (cab.beepT -= dt) < 0) { cab.beepT = .8; playSound('beep'); }
    cab.fade = Math.min(1,cab.fade + dt * 6);
    const shake = garage.engine ? Math.sin(cab.t * 60) * (.3 + cab.rev * 1.4) + cab.speed * Math.sin(cab.t * 23) * 1.1 : 0;
    const sc = m.sc, P = (px,py) => [(px - CAB.x0) * sc, m.top + py * sc];
    const hz = Math.max(14,(m.top + 140 * sc) * .45) + shake, by = m.top + 300 * sc;
    const off = parked ? drawShowroom(x,m,m.top + 125 * sc) : drawRoad(x,m,hz,by,garage.lights,dt);
    if (!cab.ready) return;
    const ofs = off && cab.speed > .1 ? Math.sin(cab.t * 40) * 2.5 : 0;
    x.save(); x.translate(0,shake + ofs);
    const draw = (im,a) => { x.globalAlpha = a; x.drawImage(im,CAB.x0,0,CAB.x1 - CAB.x0,CAB.y1,0,m.top,m.w,CAB.y1 * sc); x.globalAlpha = 1; };
    draw(cab.imgs[cab.prevGear],1);
    if (cab.prevGear !== cab.gear) draw(cab.imgs[cab.gear],cab.fade);
    if (cab.fade >= 1) cab.prevGear = cab.gear;
    // hood lamps: lit with the lights, dark when off
    for (const [lx0,ly0] of CAB.lamps) {
      const [lx,ly] = P(lx0,ly0), r = 26 * sc;
      if (garage.lights) { const rg = x.createRadialGradient(lx,ly,0,lx,ly,r * 3); rg.addColorStop(0,'#fff3c0'); rg.addColorStop(.3,'#ffb03acc'); rg.addColorStop(1,'#ff8a0000'); x.globalCompositeOperation = 'lighter'; x.fillStyle = rg; x.beginPath(); x.arc(lx,ly,r * 3,0,Math.PI*2); x.fill(); x.globalCompositeOperation = 'source-over'; }
      else { x.fillStyle = garage.engine ? '#2a160088' : '#1a0d00c0'; x.beginPath(); x.ellipse(lx,ly,r * 1.15,r * .75,0,0,Math.PI*2); x.fill(); }
    }
    // steering wheel: cover the photo's spokes, then draw the wheel turned
    const W = CAB.wheel, [wcx,wcy] = P(W.x,W.y);
    x.save(); x.beginPath(); x.arc(wcx,wcy,W.ri * sc,0,Math.PI*2); x.clip();
    const pg = x.createLinearGradient(0,wcy - W.ri * sc,0,wcy + W.ri * sc); pg.addColorStop(0,'#1a1b1e'); pg.addColorStop(1,'#0f1012'); x.fillStyle = pg;
    x.fillRect(wcx - W.ri * sc,wcy - W.band * sc,W.ri * 2 * sc,W.band * 2 * sc); x.fillRect(wcx - W.spoke * sc,wcy,W.spoke * 2 * sc,W.ri * sc);
    x.beginPath(); x.arc(wcx,wcy,W.hub * 1.1 * sc,0,Math.PI*2); x.fill(); x.restore();
    const sp = cab.wheelSprite, ss = sp.width * sc;
    x.save(); x.translate(wcx,wcy); x.rotate(cab.angle * Math.PI / 180); x.drawImage(sp,-ss/2,-ss/2,ss,ss); x.restore();
    // radio display
    const [rx0,ry0] = P(944,478), [rx1,ry1] = P(1064,513), rw = rx1 - rx0, rh = ry1 - ry0;
    x.fillStyle = '#05070b'; x.fillRect(rx0,ry0,rw,rh);
    if (garage.engine) {
      if (radio.on) { for (let i = 0; i < 16; i++) { const bh = rh * (.15 + .7 * Math.abs(Math.sin(cab.t * (3 + i % 4) + i))); x.fillStyle = i % 3 ? '#ff4d6d' : '#ffd166'; x.fillRect(rx0 + rw * (.04 + i * .06),ry1 - bh,rw * .04,bh); } }
      else { x.fillStyle = '#9fdcff'; x.font = `800 ${rh * .5}px Manrope, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RADIO',rx0 + rw / 2,ry0 + rh / 2); }
    }
    // windshield heads-up display
    if (garage.engine && parked) {
      const [hx,hy] = P(CAB.hud.x,CAB.hud.y);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = cab.gear === 'R' ? '#ff8088' : cab.gear === 'D' ? '#7cf0b8' : '#9fdcff'; x.font = `800 ${Math.max(18,48 * sc)}px Manrope, system-ui, sans-serif`; x.fillText(cab.gear,hx - 120 * sc,hy);
      x.fillStyle = '#ffffff22'; x.fillRect(hx - 70 * sc,hy - 8 * sc,200 * sc,16 * sc);
      const rg2 = x.createLinearGradient(hx - 70 * sc,0,hx + 130 * sc,0); rg2.addColorStop(0,'#7cf0b8'); rg2.addColorStop(.7,'#ffd166'); rg2.addColorStop(1,'#ff4d6d');
      x.fillStyle = rg2; x.fillRect(hx - 70 * sc,hy - 8 * sc,200 * sc * (.12 + cab.rev * .88),16 * sc);
      x.fillStyle = '#ffffffcc'; x.font = `800 ${Math.max(8,14 * sc)}px Manrope, system-ui, sans-serif`; x.fillText(cab.rev > .5 ? 'VROOM!' : 'PRESS THE PEDAL TO REV',hx + 30 * sc,hy + 26 * sc);
      if (radio.on) { x.fillStyle = '#ffd166'; x.fillText('♪ ' + radio.current().name,hx + 30 * sc,hy - 28 * sc); }
    } else if (garage.engine) {
      const [hx,hy] = P(CAB.hud.x,CAB.hud.y), kmh = Math.round(cab.speed * 20);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#ffffffe6'; x.font = `800 ${Math.max(16,44 * sc)}px Manrope, system-ui, sans-serif`; x.fillText(String(kmh),hx,hy - 4 * sc);
      x.font = `800 ${Math.max(8,16 * sc)}px Manrope, system-ui, sans-serif`;
      x.fillStyle = cab.gear === 'R' ? '#ff8088' : cab.gear === 'D' ? '#7cf0b8' : '#9fdcff';
      x.fillText(`${cab.gear} · KM/H · ${cab.hi ? 'HIGH' : 'LOW'}`,hx,hy + 30 * sc);
      if (radio.on) { x.fillStyle = '#ffd166'; x.fillText('♪ ' + radio.current().name,hx,hy - 38 * sc); }
    }
    // switch glows + pressed pedal
    const glow = (k,col,on,mult = 1.8) => { if (!on) return; const s = CAB[k], [px,py] = P(s.x,s.y), r = (s.r || 50) * sc * mult; const rg = x.createRadialGradient(px,py,r * .3,px,py,r); rg.addColorStop(0,col); rg.addColorStop(1,'transparent'); x.globalCompositeOperation = 'lighter'; x.fillStyle = rg; x.beginPath(); x.arc(px,py,r,0,Math.PI*2); x.fill(); x.globalCompositeOperation = 'source-over'; };
    glow('power','#ff3040aa',garage.engine);
    glow('light','#ffd08acc',garage.lights);
    glow('speed','#9dff9daa',cab.hi && garage.engine);
    if (cab.powerHint > 0 && !garage.engine) { cab.powerHint -= dt; glow('power','#ff6b75cc',true,2.2 + Math.sin(cab.t * 9) * .5); }
    if (cab.gas) { const [px,py] = P(CAB.pedal.x,CAB.pedal.y); x.fillStyle = '#0006'; x.beginPath(); x.ellipse(px,py + 4,CAB.pedal.r * .6 * sc,CAB.pedal.r * 1.05 * sc,0,0,Math.PI*2); x.fill(); }
    // coach ring on the control to use next
    const step = lessonsOn && !cab.coachDone && COACH[cab.coach];
    if (step) {
      const k = step.at, s = k === 'wheel' ? {x:W.x,y:W.y,r:W.r} : k === 'radio' ? {x:987,y:500,r:90} : CAB[k];
      const [px,py] = P(s.x,s.y), base = (s.r || 70) * sc + 8, pulse = (cab.t * 1.4) % 1;
      x.strokeStyle = `rgba(124,240,184,${1 - pulse})`; x.lineWidth = 3;
      x.beginPath(); if (k === 'shifter') { (x.roundRect || x.rect).call(x,px - 34 * sc - 8,py - 98 * sc - 8,68 * sc + 16,196 * sc + 16,12); } else x.arc(px,py,base + pulse * 14,0,Math.PI*2); x.stroke();
      if (k === 'shifter') { x.fillStyle = '#7cf0b8'; x.font = `800 ${Math.max(11,30 * sc)}px Manrope, system-ui`; x.textAlign = 'center'; x.fillText(step.say.includes('UP') ? '▲' : '▼',px + 70 * sc,py); }
    }
    x.restore();
    if (lessonsOn) coachStep();
  }
  // Truck is off: no sound at all, just one gentle reminder and a glow on the power button.
  let powerNagAt = -1e9;
  function needPower() {
    cab.powerHint = 2;
    const now = performance.now();
    if (now - powerNagAt > 4000) { powerNagAt = now; notify('Press the red power button first!'); }
  }
  function setGear(gear) {
    if (gear === cab.gear) return;
    if (gear !== 'N' && !garage.engine) { needPower(); return; }
    cab.prevGear = cab.gear; cab.gear = gear; cab.fade = 0; playSound('shift');
    if (gear === 'D') complete('shift');
    if (gear === 'R') cab.beepT = 0;
    notify({R:'R — Reverse. Beep beep, look behind you!',N:'N — Neutral. The truck is resting.',D:'D — Drive. Press the pedal to go!'}[gear]);
  }
  function initCabin() {
    window.__cab = cab;
    loadCabin();
    const cock = $('cockpit');
    const act = (k,cx) => {
      if (k === 'power') { doGarageAction('engine'); if (!garage.engine) { if (cab.gear !== 'N') { cab.prevGear = cab.gear; cab.gear = 'N'; cab.fade = 0; } cab.gas = false; if (radio.on) toggleRadio(false); } }
      else if (k === 'light') doGarageAction('lights');
      else if (k === 'speed') { if (!garage.engine) { needPower(); return; } cab.hi = !cab.hi; cab.hiTouched = true; playSound('click'); notify(cab.hi ? 'HIGH — a little faster!' : 'LOW — nice and gentle.'); }
      else if (k === 'radio') { if (!garage.engine) { notify('Turn on the truck to play the radio'); return; } toggleRadio(); }
      else if (k === 'radioBtns') {
        if (!garage.engine) { notify('Turn on the truck to play the radio'); return; }
        const r = cock.querySelector('[data-cab="radioBtns"]').getBoundingClientRect(), i = clamp(Math.floor((cx - r.left) / r.width * 5),0,4);
        if (i === 0) radio.tune(-1); else if (i === 2 || i === 3) radio.tune(1); else toggleRadio();
      }
      else if (k === 'horn') { cab.honked = true; doGarageAction('horn'); }
    };
    const gas = on => { cab.gas = on;
      if (!on) return;
      if (!garage.engine) needPower();
      else if (cab.gear === 'N' && currentScreen === 'drive') notify('Push the shifter UP to D first!');
      else if (currentScreen === 'cabin') playSound('start'); };
    const pickGear = (el,y) => { const r = el.getBoundingClientRect(), f = (y - r.top) / r.height; setGear(f < .38 ? 'D' : f > .62 ? 'R' : 'N'); };
    const wheelHit = (x,y) => { const r = cock.getBoundingClientRect(), m = cabMap(), [cx,cy] = toScreen(CAB.wheel.x,CAB.wheel.y,m); const dx = x - r.left - cx, dy = y - r.top - cy; return { dx, dy, d: Math.hypot(dx,dy), R: CAB.wheel.r * m.sc, H: CAB.horn.r * m.sc }; };
    // Every finger is tracked on its own, so a child can hold the pedal and turn the wheel at the same time.
    const fingers = new Map();
    const start = (id,x,y) => {
      const el = document.elementFromPoint(x,y), spot = el && el.closest && el.closest('[data-cab]'), k = spot && spot.dataset.cab;
      if (k === 'pedal') { fingers.set(id,{k}); gas(true); return; }
      if (k === 'shifter') { fingers.set(id,{k,el:spot}); pickGear(spot,y); return; }
      const h = wheelHit(x,y);
      if (h.d <= h.R * 1.15 && (!k || k === 'horn')) { fingers.set(id,{k:'wheel',last:Math.atan2(h.dy,h.dx),hub:h.d < h.H,moved:false}); return; }
      if (k) fingers.set(id,{k,tap:true,x,y});
    };
    const move = (id,x,y) => {
      const f = fingers.get(id); if (!f) return;
      if (f.k === 'shifter') pickGear(f.el,y);
      else if (f.k === 'wheel') {
        const h = wheelHit(x,y); if (h.d < 12) return;
        const a = Math.atan2(h.dy,h.dx); let d = a - f.last;
        if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        f.last = a; if (Math.abs(d) > .02) f.moved = true;
        cab.angle = clamp(cab.angle + d * 180 / Math.PI,-300,300);
        if (cab.speed > 0) cab.steered += Math.abs(d);
      }
    };
    const end = (id,x,y,cancel) => {
      const f = fingers.get(id); if (!f) return; fingers.delete(id);
      if (f.k === 'pedal') { if (![...fingers.values()].some(o => o.k === 'pedal')) gas(false); }
      else if (!cancel && f.k === 'wheel' && f.hub && !f.moved) act('horn');
      else if (!cancel && f.tap && Math.hypot(x - f.x,y - f.y) < 24) act(f.k,x);
      cab.drag = [...fingers.values()].some(o => o.k === 'wheel') || null;
    };
    const opts = { passive:false };
    cock.addEventListener('touchstart',e => { if (e.target.closest('#cabCoach')) return; e.preventDefault(); primeAudio(); for (const t of e.changedTouches) start(t.identifier,t.clientX,t.clientY); cab.drag = [...fingers.values()].some(o => o.k === 'wheel') || null; },opts);
    cock.addEventListener('touchmove',e => { e.preventDefault(); for (const t of e.changedTouches) move(t.identifier,t.clientX,t.clientY); },opts);
    cock.addEventListener('touchend',e => { for (const t of e.changedTouches) end(t.identifier,t.clientX,t.clientY,false); },opts);
    cock.addEventListener('touchcancel',e => { for (const t of e.changedTouches) end(t.identifier,0,0,true); },opts);
    // mouse / pen (computers)
    cock.addEventListener('pointerdown',e => { if (e.pointerType === 'touch' || e.target.closest('#cabCoach')) return; e.preventDefault(); cock.setPointerCapture?.(e.pointerId); start('p' + e.pointerId,e.clientX,e.clientY); cab.drag = [...fingers.values()].some(o => o.k === 'wheel') || null; });
    cock.addEventListener('pointermove',e => { if (e.pointerType !== 'touch') move('p' + e.pointerId,e.clientX,e.clientY); });
    cock.addEventListener('pointerup',e => { if (e.pointerType !== 'touch') end('p' + e.pointerId,e.clientX,e.clientY,false); });
    cock.addEventListener('pointercancel',e => { if (e.pointerType !== 'touch') end('p' + e.pointerId,0,0,true); });
    // keyboard users still get every control
    document.querySelectorAll('[data-cab]').forEach(b => {
      const k = b.dataset.cab;
      b.addEventListener('click',e => { if (e.detail !== 0) return; if (k === 'pedal') { gas(true); setTimeout(() => gas(false),900); } else if (k === 'shifter') setGear(GEARS[(GEARS.indexOf(cab.gear) + 1) % 3]); else act(k,b.getBoundingClientRect().left + 4); });
    });
    $('cabCoach').addEventListener('click',() => { if (cab.coachDone) { cab.coachDone = false; cab.coach = 0; } showCoach(true); });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(placeHotspots).observe(cock);
    document.querySelectorAll('[data-drive-mode]').forEach(b => b.addEventListener('click',() => setDriveMode(b.dataset.driveMode)));
    showCoach(false); renderRadio();
  }
  function setDriveMode(mode) {
    cab.drive = mode;
    document.querySelectorAll('[data-drive-mode]').forEach(b => b.classList.toggle('active',b.dataset.driveMode === mode));
    $('cabCoach').hidden = currentScreen !== 'drive' || mode !== 'lessons';
    if (mode === 'lessons' && currentScreen === 'drive') showCoach(true);
  }
  function mountCockpit(name) {
    const slot = document.querySelector('#' + name + ' .cockpit-slot'), cock = $('cockpit');
    if (slot && cock.parentNode !== slot) slot.appendChild(cock);
    cab.speed = 0; cab.gas = false; cab.rev = 0; cab.lat = 0;
    setDriveMode(cab.drive || 'lessons');
    $('cabinCanvas').width = 0;
    requestAnimationFrame(placeHotspots);
  }
  function drawShowroom(x,m,floorY) {
    // Parked in a bright showroom: wall, spotlights, shiny floor
    const w = m.w, h = m.h, g = x.createLinearGradient(0,0,0,floorY);
    g.addColorStop(0,'#050506'); g.addColorStop(1,'#141518');
    x.fillStyle = g; x.fillRect(0,0,w,floorY);
    for (let i = 0; i < 5; i++) { const sx = w * (.1 + i * .2), sg = x.createRadialGradient(sx,0,2,sx,0,w * .22); sg.addColorStop(0,'#ffffff30'); sg.addColorStop(1,'#ffffff00'); x.fillStyle = sg; x.fillRect(sx - w * .22,0,w * .44,w * .22); }
    
    x.fillStyle = '#ffffff40'; x.font = `800 ${Math.max(10,w * .03)}px Manrope, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(FIXED ? people[FIXED].short.toUpperCase() + '\'S GARAGE' : 'ADDY & ALEXIS\'S GARAGE',w / 2,floorY * .55);
    const fg = x.createLinearGradient(0,floorY,0,h); fg.addColorStop(0,'#1c1d21'); fg.addColorStop(1,'#060607');
    x.fillStyle = fg; x.fillRect(0,floorY,w,h - floorY);
    if (garage.lights) {
      x.save(); x.globalCompositeOperation = 'lighter';
      const bg = x.createRadialGradient(w / 2,floorY * .55,4,w / 2,floorY * .55,w * .5); bg.addColorStop(0,'#fff3c099'); bg.addColorStop(.5,'#fff3c033'); bg.addColorStop(1,'#fff3c000'); x.fillStyle = bg; x.fillRect(0,0,w,h);
      for (const side of [-1,1]) { x.fillStyle = '#fff3c030'; x.beginPath(); x.moveTo(w / 2 + side * w * .2,floorY + 30); x.lineTo(w / 2 + side * w * .05 - w * .14,floorY * .2); x.lineTo(w / 2 + side * w * .05 + w * .14,floorY * .2); x.fill(); }
      x.restore();
    }
    return false;
  }
  function renderShifter() {}
  function setupDriver() {
    if (!FIXED) return;
    // This page belongs to one girl: her name, her progress, no chooser.
    const p = people[FIXED], btn = $('profileButton');
    btn.classList.add('fixed'); btn.setAttribute('aria-label',p.short + '’s truck'); btn.tabIndex = -1;
    btn.querySelector('.tiny-chevron')?.remove();
    document.title = 'My Truck · ' + p.short;
  }
  function init() {
    setupDriver();
    setDeliveryText();
    setInterval(() => { setDeliveryText(); tickTurn(); },1000);
    initSpin();
    bindUI();
    initCabin();
    updateGarage();
    resetDrive();
    resetPark();
    if(profile) switchProfile(profile);
    else showModal('profileModal');
    renderFob(); renderAbove();
    const target=location.hash.slice(1);
    showScreen(SCREENS.includes(target)?target:'garage');
    requestAnimationFrame(tick);
    if('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
    }
  }
  init();
})();