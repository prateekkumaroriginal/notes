
/* ---------- Touching the pond ---------- */
/* A resting cursor is a stick held in the water: moving it drags a small dent along the surface,
   and the simulation turns that into the trailing V of ripples (a wake). Faster strokes cut deeper,
   and a fast one right over a fish near the surface makes it bolt. */
function stir(event) {
  const now=performance.now(), x=event.clientX, y=event.clientY, last=pond.stick;
  pond.stick={x,y,t:now};
  const cursor=pond.cursor ||= {x,y,moved:now,speed:0};
  if (Math.hypot(x-cursor.x,y-cursor.y)>2) cursor.moved=now;
  cursor.x=x; cursor.y=y;
  if (!last || now-last.t>120) { cursor.speed=0; return; }
  const scale=pondScale(), gap=Math.hypot(x-last.x,y-last.y);
  if (gap<1) return;
  const speed=gap/Math.max(8,now-last.t)*1000/scale, depth=Math.min(1,speed/.6)*1.1;
  cursor.speed=speed;
  if (baseDepth(x,y)<.02) return;
  const steps=Math.min(4,Math.ceil(gap/(.014*scale)));
  for (let i=1;i<=steps;i++) disturb(last.x+(x-last.x)*i/steps,last.y+(y-last.y)*i/steps,.017*scale,depth/Math.sqrt(steps));
  if (speed>2.2) {
    const koi=koiHit(x,y);
    if (koi && koi.depth<.45 && koi.flee<=0) { spook(koi,x,y,.55); sfx.splash(x,.25); }
  }
}
function grabAt(x,y) {
  const lamp=pond.lamps.find(item => !item.out && Math.hypot(x-item.x,y-item.y)<lampSize()*1.7);
  if (lamp) return {kind:'lamp',body:lamp};
  const i=padsNow().findIndex(pad => Math.hypot(x-pad.x,y-pad.y)<pad.r);
  return i<0 ? null : {kind:'pad',i,body:padBody[i]};
}
terrain.addEventListener('pointerdown',event => {
  if (event.button!==0) return;
  const x=event.clientX, y=event.clientY, now=performance.now();
  pond.dragged=false; pond.skipClick=false;
  pond.grab=grabAt(x,y);
  if (pond.grab) Object.assign(pond.grab,{x,y,t:now,moved:false});
  else pond.touch={x,y,t:now};
  terrain.setPointerCapture(event.pointerId);
  hideHint();
});
terrain.addEventListener('pointermove',event => {
  const x=event.clientX, y=event.clientY, now=performance.now(), scale=pondScale();
  const grab=pond.grab;
  if (grab) {
    /* Dragging a pad or a lantern across the water: it follows the pointer, pushing a small bow wave. */
    const dx=x-grab.x, dy=y-grab.y, gap=Math.hypot(dx,dy), dt=Math.max(8,now-grab.t)/1000;
    if (!grab.moved && gap<5) return;
    grab.moved=true; pond.dragged=true;
    const body=grab.body;
    if (grab.kind==='pad') { body.ox+=dx; body.oy+=dy; body.vx=dx/dt*.5; body.vy=dy/dt*.5; body.tvx+=dx*.012; body.tvy+=dy*.012; }
    else { body.x=limit(body.x+dx,body.size,width-body.size); body.y=limit(body.y+dy,body.size,height-body.size); body.vx=dx/dt*.5; body.vy=dy/dt*.5; }
    if (gap>3) disturb(x,y,.02*scale,Math.min(1.2,gap*.08),true);
    Object.assign(grab,{x,y,t:now});
    queueFrame();
    return;
  }
  if (!pond.touch) { if (event.pointerType==='mouse') stir(event); return; }
  const gap=Math.hypot(x-pond.touch.x,y-pond.touch.y);
  if (gap<=5) return;
  const steps=Math.min(4,Math.ceil(gap/(.02*scale)));
  for (let i=1;i<=steps;i++) disturb(pond.touch.x+(x-pond.touch.x)*i/steps,pond.touch.y+(y-pond.touch.y)*i/steps,.03*scale,1.6);
  pond.touch={x,y,t:pond.touch.t}; pond.dragged=true; queueFrame();
});
terrain.addEventListener('pointerleave',() => { pond.stick=null; pond.cursor=null; });
terrain.addEventListener('pointerup',event => {
  const grab=pond.grab;
  if (grab && !grab.moved) {
    pond.skipClick=true;
    if (grab.kind==='pad') tapPad(grab.i,event.clientX,event.clientY);
    else { const dx=grab.body.x-event.clientX, dy=grab.body.y-event.clientY, d=Math.hypot(dx,dy) || 1; grab.body.vx+=dx/d*40; grab.body.vy+=dy/d*40; grab.body.spin+=rand(-.6,.6); disturb(event.clientX,event.clientY,.03*pondScale(),.7,true); sfx.pad(event.clientX); }
  }
});
for (const event of ['pointerup','pointercancel','lostpointercapture']) terrain.addEventListener(event,() => { pond.touch=null; pond.grab=null; });
terrain.addEventListener('click',event => {
  if (pond.dragged || pond.skipClick) { pond.dragged=false; pond.skipClick=false; return; }
  const koi=koiHit(event.clientX,event.clientY);
  if (koi) tapKoi(event.clientX,event.clientY,koi);
  else tossFood(event.clientX,event.clientY);
});
terrain.addEventListener('contextmenu',event => { event.preventDefault(); dropPebble(event.clientX,event.clientY); hideHint(); });
/* Taps on the koi only ripple the water; three quick taps in a row (like a double-click, one more)
   spook it into darting away. */
function tapKoi(x,y,koi) {
  const now=performance.now(), last=pond.taps;
  const chained=last && last.koi===koi && now-last.t<450;
  pond.taps={koi,t:now,n:chained ? last.n+1 : 1};
  disturb(x,y,.02*pondScale(),pond.taps.n>=3 ? 2.4 : 1);
  if (pond.taps.n>=3) { pond.taps=null; startle(x,y,koi); }
  queueFrame();
}
const TOUCH = matchMedia('(pointer: coarse)').matches;
const HINT = `<b>${TOUCH ? 'Tap' : 'Click'}</b> to feed · <b>hold</b> to sprinkle · <b>drag</b> a lily pad${VARIANT.lanterns ? ' or a lantern' : ''}${TOUCH ? '' : ' · <b>right-click</b> for a pebble'} · the <b>fish button</b> has sky, rain and sound`;
function hideHint() { if (hint.dataset.pinned) return; if (hint.dataset.show==='true') store('hinted',true); hint.dataset.show='false'; }
function showNotice(text) { hint.textContent=text; hint.dataset.show='true'; hint.dataset.pinned='true'; }
function showHint() {
  if (getStored('hinted',false) || hint.dataset.pinned) return;
  hint.innerHTML=HINT;
  setTimeout(() => { hint.dataset.show='true'; },1400);
  setTimeout(hideHint,15000);
}

/* Taskbar and windows, carried over from the Koi Current scene of Desktop studies. */
const APPS = {
  launcher:['Start','layout-grid'], workspace:['Workspaces','panels-top-left'], files:['Files','folder-open'],
  notes:['Notes','notebook-pen'], pond:['Pond','fish'], tray:['Quick settings','settings-2'],
};
/*@BRANDS@*/
const WORKSPACES = ['Main','Focus','Reference'];
const desk = {space:0,file:-1,spaces:WORKSPACES.map(() => ({running:new Set(),active:'',positions:{}}))};
const space = () => desk.spaces[desk.space];
let dragWindow = null, opener = null;
const timeFormat = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const longDate = new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'});
const shortDate = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
function icon(id) { return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-${id}"></use></svg>`; }
function appIcon(id) { return APP_BRANDS[id] ? `<img class="brand" alt="" src="${APP_BRANDS[id]}">` : icon(APPS[id][1]); }
function task(id) {
  const title = id==='workspace' ? `Workspaces · ${WORKSPACES[desk.space]}` : APPS[id][0];
  const clock = '<span class="task-time"><time data-clock="local"></time><small data-clock="short"></small></span>';
  return `<button type="button" class="task${id==='tray' ? ' tray' : ''}" data-app="${id}" aria-label="${title}" title="${title}" aria-pressed="false">${appIcon(id)}${id==='tray' ? clock : ''}</button>`;
}
function action(id,glyph,text,pressed) { return `<button class="action" type="button" data-action="${id}"${pressed===undefined ? '' : ` aria-pressed="${pressed}"`}>${icon(glyph)}<span>${text}</span></button>`; }
function appRow(id) { return `<button class="row" type="button" data-app="${id}">${appIcon(id)}${APPS[id][0]}<span class="end">${icon('chevron-right')}</span></button>`; }
function windowButton(name,id,text) { return `<button class="chrome-button" type="button" data-window="${name}" title="${text}" aria-label="${text}">${icon(id)}</button>`; }
function renderTaskbar() {
  taskbars.innerHTML = `<nav class="taskbar koi-bar" aria-label="Taskbar">${['launcher','files','pond','notes','workspace','tray'].map(task).join('')}</nav>`;
  updateClocks();
  syncTasks();
}
function updateClocks() {
  const now = new Date(), values = {local:timeFormat.format(now),long:longDate.format(now),short:shortDate.format(now)};
  desktop.querySelectorAll('[data-clock]').forEach(item => { item.textContent = values[item.dataset.clock]; });
}
function syncTasks() {
  taskbars.querySelectorAll('[data-app]').forEach(button => {
    const id = button.dataset.app;
    button.dataset.running = String(space().running.has(id));
    button.setAttribute('aria-pressed',String(space().active===id));
    if (id==='workspace') { const label=`Workspaces · ${WORKSPACES[desk.space]}`; button.title=label; button.setAttribute('aria-label',label); }
  });
}
function weatherButtons() { return action('rain','cloud-rain',sky.rain ? 'Raining' : 'Rain',sky.rain)+action('sound',audio.on ? 'volume-2' : 'volume-x',audio.on ? 'Sound on' : 'Sound off',audio.on); }
function windowContent(id) {
  switch(id) {
    case 'launcher': return `<div class="rows">${['files','notes','pond','workspace'].map(appRow).join('')}</div>`;
    case 'workspace': return `<div class="rows">${WORKSPACES.map((label,i) => `<button class="row" type="button" data-space="${i}" aria-pressed="${i===desk.space}">${icon('panels-top-left')}${label}<span class="end">${i===desk.space ? icon('check') : desk.spaces[i].running.size}</span></button>`).join('')}</div>`;
    case 'files': {
      const files = [['Koi pond','Scene','image'],['Field notes','Notebook','file-text'],['Pond controls','Application','settings-2']];
      const chosen = files[desk.file];
      return `<div class="rows">${files.map(([label,kind,glyph],i) => `<button type="button" class="row" data-file="${i}" aria-pressed="${desk.file===i}">${icon(glyph)}${label}<span class="end">${kind}</span></button>`).join('')}</div>${chosen ? `<div class="details"><strong>${chosen[0]}</strong><span>${chosen[1]}</span></div><div class="button-row">${action('open-file','arrow-up-right','Open')}</div>` : ''}`;
    }
    case 'notes': return '<textarea class="notes" aria-label="Field notes" placeholder="Field notes" maxlength="16000"></textarea>';
    case 'tray': return `<div class="status-line"><strong data-clock="long"></strong><strong data-clock="local"></strong></div><div class="button-row">${weatherButtons()}</div><div class="button-row">${action('close-panel','panel-top','Show desktop')}</div>`;
    case 'pond': return `<div class="status-line"><span>Appetite</span><span class="koi-state"><strong data-mood></strong><span class="satiety" aria-hidden="true"><i></i></span></span></div>
      <div class="status-line"><span>Pellets eaten</span><strong data-fed>${pond.fed}</strong></div>
      <div class="status-line"><span>Drawn by</span><strong data-gpu>${gpuLabel()}</strong></div>
      <div class="field"><div class="status-line"><span>Sky</span><strong data-hour>${skyLabel()}</strong></div>
      <input class="dial" type="range" min="0" max="23.95" step="0.05" value="${sky.hour}" aria-label="Time of day"></div>
      <div class="button-row">${action('sky-clock','clock','Follow my clock',sky.mode==='clock')}${action('sky-lapse','fast-forward','Timelapse',sky.mode==='lapse')}</div>
      <div class="button-row">${weatherButtons()}</div>
      <div class="button-row">${action('feed','fish','Feed koi')}${VARIANT.lanterns ? action('lantern','flame','Float a lantern') : ''}</div>
      <p class="tips"><span><b>Click</b> the water to feed, <b>hold</b> to keep sprinkling.</span><span><b>Drag</b> a lily pad${VARIANT.lanterns ? ' or a lantern' : ''}; tap a pad to rock it.</span><span><b>Right-click</b> drops a pebble. Three quick taps spook a fish.</span><span>Rest the cursor on the water and the fish come to look.</span></p>`;
  }
  return '';
}
function displayWindow() {
  const id = space().active;
  win.hidden = !id;
  syncTasks();
  if (!id) { win.innerHTML=''; return; }
  const position = space().positions[id];
  win.dataset.app = id;
  win.dataset.full = String(Boolean(position?.full));
  win.style.left = position?.x!==undefined ? `${position.x}px` : '';
  win.style.top = position?.y!==undefined ? `${position.y}px` : '';
  win.style.bottom = position?.y!==undefined ? 'auto' : '';
  win.style.translate = position?.x!==undefined ? 'none' : '';
  win.innerHTML = `<header class="window-header"><h1 class="window-title" id="window-title">${appIcon(id)}${APPS[id][0]}</h1><div class="window-buttons">${windowButton('minimize','minus','Minimize')}${id==='pond' ? '' : windowButton('expand','maximize-2','Resize window')}${windowButton('close','x','Close')}</div></header><div class="window-body">${windowContent(id)}</div>`;
  if (id==='notes') $('.notes',win).value = getStored('notes-'+desk.space,'');
  updateClocks();
  updatePond();
}
function openApp(id,trigger) {
  if (!APPS[id]) return;
  if (trigger && !win.contains(trigger)) opener=trigger;
  if (space().active===id && trigger?.classList.contains('task')) { closeWindow(true); return; }
  if (!['launcher','workspace','tray'].includes(id)) space().running.add(id);
  space().active = id;
  displayWindow();
}
function closeWindow(minimize=false) {
  if (!minimize) space().running.delete(space().active);
  space().active = '';
  displayWindow();
  if (opener?.isConnected) opener.focus({preventScroll:true,focusVisible:false});
}
/* Sky, weather and sound switches redraw the window they sit in, then hand focus back to the same switch. */
function pondAction(id) {
  if (id==='feed') { const spot=waterPoint(koiLength()*1.2); tossFood(spot.x,spot.y); return; }
  if (id==='lantern') { floatLamp(); return; }
  if (id==='sky-clock') sky.mode=sky.mode==='clock' ? 'still' : 'clock';
  else if (id==='sky-lapse') sky.mode=sky.mode==='lapse' ? 'still' : 'lapse';
  else if (id==='rain') { sky.rain=!sky.rain; announce.textContent=sky.rain ? 'It starts to rain' : 'The rain eases off'; }
  else if (id==='sound') setSound(!audio.on);
  else return;
  displayWindow();
  $(`[data-action="${id}"]`,win)?.focus({preventScroll:true});
  queueFrame();
}
desktop.addEventListener('click',event => {
  const button=event.target.closest('button');
  if (!button) return;
  const data=button.dataset;
  if (data.app) openApp(data.app,button);
  if (data.file!==undefined) { desk.file=Number(data.file); displayWindow(); }
  if (data.space!==undefined) { desk.space=Number(data.space); space().active='workspace'; displayWindow(); }
  if (data.action==='close-panel') closeWindow(true);
  else if (data.action==='open-file') { if (desk.file===0) closeWindow(true); else openApp(desk.file===1 ? 'notes' : 'pond'); }
  else if (data.action) pondAction(data.action);
  if (data.window==='close') closeWindow();
  if (data.window==='minimize') closeWindow(true);
  if (data.window==='expand') { const id=space().active; space().positions[id]={full:!space().positions[id]?.full}; displayWindow(); }
});
desktop.addEventListener('input',event => {
  if (event.target.matches('.notes')) store('notes-'+desk.space,event.target.value);
  if (event.target.matches('.dial')) {
    sky.mode='still'; sky.hour=Number(event.target.value);
    win.querySelectorAll('[data-action^="sky-"]').forEach(button => button.setAttribute('aria-pressed','false'));
    $('[data-hour]',win).textContent=skyLabel();
    queueFrame();
  }
});
document.addEventListener('keydown',event => {
  if (event.key==='Escape' && space().active) { closeWindow(true); return; }
  if (event.target.closest('textarea,input') || event.ctrlKey || event.metaKey || event.altKey) return;
  const key=event.key.toLowerCase();
  if (key==='f') pondAction('feed');
  else if (key==='r') pondAction('rain');
  else if (key==='m') pondAction('sound');
  else if (key==='l') pondAction('lantern');
});
win.addEventListener('pointerdown',event => {
  if (!event.target.closest('.window-header') || event.target.closest('button') || event.button!==0) return;
  const bounds=win.getBoundingClientRect();
  dragWindow={id:event.pointerId,x:event.clientX-bounds.left,y:event.clientY-bounds.top};
  win.setPointerCapture(event.pointerId);
});
win.addEventListener('pointermove',event => {
  if (!dragWindow || event.pointerId!==dragWindow.id || !space().active) return;
  const x=limit(event.clientX-dragWindow.x,0,Math.max(0,width-win.offsetWidth));
  const y=limit(event.clientY-dragWindow.y,0,Math.max(0,height-win.offsetHeight));
  space().positions[space().active]={x,y,full:win.dataset.full==='true'};
  win.style.left=`${x}px`; win.style.top=`${y}px`; win.style.bottom='auto'; win.style.translate='none';
});
for (const event of ['pointerup','pointercancel','lostpointercapture']) win.addEventListener(event,() => { dragWindow=null; });

/* Which graphics device is drawing the pond, how fast, and how long its shaders took to compile. */
let frameRate=0;
function gpuLabel() {
  const parts=[rendererName()];
  if (pondGL.programs && frameRate) parts.push(`${Math.round(frameRate)} fps`);
  if (pondGL.compileMs) parts.push(`ready in ${(pondGL.compileMs/1000).toFixed(1)} s`);
  return parts.join(' · ');
}
function queueFrame() {
  if (!frame && !document.hidden) frame=requestAnimationFrame(paint);
}
function paint(now) {
  frame=0;
  if (!width || !height) return;
  const gap=now-lastFrame, delta=limit(gap/1000,0,.047);
  if (gap>0 && gap<250) frameRate+=(1000/gap-frameRate)*(frameRate ? .05 : 1);
  lastFrame=now;
  const busy=pond.pellets.length || pond.bubbles.length || pond.touch || pond.grab || pond.splashes.length || pond.stones.some(stone => stone.phase!=='rest') || pond.school.some(koi => koi.flee>0 || koi.mouth>.01);
  drawPond(now,motion.matches && !busy ? 0 : delta);
  /* Keep ticking while the pond is still being prepared, even when motion is reduced. */
  if (!motion.matches || busy || !(pondGL.programs || pondGL.failed)) queueFrame();
}
new ResizeObserver(entries => {
  const priorW=width, priorH=height;
  ({width,height}=entries[0].contentRect);
  dpr=Math.min(window.devicePixelRatio||1,2);
  pond.anchors=null; pond.pads=[];
  if (priorW && priorH) {
    const things=[...pond.school.flatMap(koi => [koi,koi.goal,...koi.joints]),...pond.pellets,...pond.fry,...pond.leaves,...pond.lamps,...pond.flies,...pond.bubbles,...pond.stones,...pond.splashes,pond.fryGoal,pond.dragonfly];
    for (const item of things) { if (item) { item.x*=width/priorW; item.y*=height/priorH; } }
  } else seedFish();
  placeInlet();
  queueFrame();
}).observe(desktop);
document.addEventListener('visibilitychange',queueFrame);
motion.addEventListener('change',queueFrame);
fishImage.addEventListener('load',queueFrame);
shubunkinImage.addEventListener('load',queueFrame);
renderTaskbar();
showHint();
setInterval(updateClocks,10000);
