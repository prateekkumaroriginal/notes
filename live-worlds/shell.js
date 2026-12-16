/* Shared desktop shell for the live world prototypes.
   A scene file defines SCENE before this file runs. See live-worlds/README.md for the contract. */
const $ = (selector,root=document) => root.querySelector(selector);
const desktop = $('#desktop'), stage = $('#stage'), touch = $('#touch'), bar = $('#bar'), win = $('#window'), hint = $('#hint'), announcer = $('#announce');
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,v) => { const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = matchMedia('(pointer: coarse)').matches;
function getStored(key,fallback) { try { const v=localStorage.getItem(SCENE.id+':'+key); return v===null ? fallback : JSON.parse(v); } catch { return fallback; } }
function store(key,value) { try { localStorage.setItem(SCENE.id+':'+key,JSON.stringify(value)); } catch {} }
function announce(text) { announcer.textContent=text; }

/* The world every scene reads. hour is 0 to 24. days counts whole days since the first visit, plus any skipped ahead. */
const world = {
  w:1, h:1, dpr:1, hour:12, mode:getStored('mode','clock'), date:new Date(), days:0, skipped:getStored('skipped',0),
  pointer:{x:0,y:0,inside:false,down:false}, apps:{running:new Set(),active:''}, time:0,
};
const firstVisit = getStored('first',0) || (store('first',Date.now()),Date.now());
if (world.mode!=='clock') world.hour=getStored('hour',12);
function tickClock(dt) {
  const now=new Date();
  if (world.mode==='clock') world.hour=now.getHours()+now.getMinutes()/60+now.getSeconds()/3600;
  else if (world.mode==='lapse') {
    world.hour+=dt*24/60;                         // one day a minute
    if (world.hour>=24) { world.hour-=24; skipDays(1,true); }
  }
  world.days=Math.floor((now-firstVisit)/864e5)+world.skipped;
  world.date=new Date(now.getTime()+world.skipped*864e5);
}
function skipDays(n,quiet) {
  world.skipped+=n; store('skipped',world.skipped);
  world.days+=n;
  if (!quiet) announce(n+' days pass');           // first, so a scene can announce what the days brought
  SCENE.skip?.(n);
  if (!quiet) refreshPanel();
}
function hourLabel(hour=world.hour) { const m=Math.round(hour*60)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); }

/* Icons: 24 x 24 stroke paths. */
const ICONS = {
  files:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  notes:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  mail:'M3 6h18v12H3zM3 7l9 6 9-6',
  music:'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  browser:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  minus:'M5 12h14', x:'M6 6l12 12M18 6L6 18',
};
const APPS = {files:'Files',notes:'Notes',mail:'Mail',music:'Music',browser:'Browser',scene:SCENE.name};
function icon(id) { return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${id==='scene' ? SCENE.icon : ICONS[id]}"/></svg>`; }
const timeFormat = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateFormat = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
function renderBar() {
  bar.innerHTML=['files','notes','mail','music','browser'].map(id => `<button type="button" class="task" data-app="${id}" title="${APPS[id]}" aria-label="${APPS[id]}" aria-pressed="false">${icon(id)}</button>`).join('')
    +`<button type="button" class="task scene" data-app="scene" title="${SCENE.name} controls" aria-label="${SCENE.name} controls" aria-pressed="false">${icon('scene')}</button>`
    +'<span class="task clock"><time data-clock></time><small data-date></small></span>';
  syncBar();
}
function syncBar() {
  bar.querySelectorAll('[data-app]').forEach(button => {
    button.dataset.running=String(world.apps.running.has(button.dataset.app));
    button.setAttribute('aria-pressed',String(world.apps.active===button.dataset.app));
  });
  $('[data-clock]',bar).textContent=world.mode==='clock' ? timeFormat.format(new Date()) : hourLabel();
  $('[data-date]',bar).textContent=dateFormat.format(world.date);
}
function action(item) { const pressed=item.pressed?.(); return `<button class="action" type="button" data-action="${item.id}"${pressed===undefined ? '' : ` aria-pressed="${pressed}"`}>${item.label}</button>`; }
function panelBody() {
  return (SCENE.status||[]).map((item,i) => `<div class="line"><span>${item.label}</span><strong data-status="${i}">${item.value()}</strong></div>`).join('')
    +`<div class="field"><div class="line"><span>Time of day</span><strong data-hour>${hourLabel()}</strong></div><input class="dial" type="range" min="0" max="23.95" step="0.05" value="${world.hour}" aria-label="Time of day"></div>`
    +`<div class="buttons">${action({id:'clock',label:'Follow my clock',pressed:() => world.mode==='clock'})}${action({id:'lapse',label:'Timelapse',pressed:() => world.mode==='lapse'})}${action({id:'week',label:'Skip a week'})}</div>`
    +`<div class="buttons">${(SCENE.actions||[]).map(action).join('')}</div>`
    +`<div class="tips">${SCENE.tips.map(tip => `<span>${tip}</span>`).join('')}</div>`;
}
function showWindow() {
  const id=world.apps.active;
  win.hidden=!id; syncBar();
  if (!id) { win.innerHTML=''; return; }
  win.dataset.app=id; win.style.cssText='';
  const body=id==='scene' ? panelBody() : `<p>This stands in for a real ${APPS[id]} window. Opening, switching to and closing it are what the wallpaper reacts to.</p>`;
  win.innerHTML=`<header class="window-header"><h2 class="window-title" id="window-title">${icon(id)}${APPS[id]}</h2><div class="window-buttons"><button class="chrome" type="button" data-window="minimize" title="Minimize" aria-label="Minimize">${icon('minus')}</button><button class="chrome" type="button" data-window="close" title="Close" aria-label="Close">${icon('x')}</button></div></header><div class="window-body">${body}</div>`;
}
function refreshPanel() {
  if (world.apps.active!=='scene') { syncBar(); return; }
  const focused=document.activeElement?.dataset?.action, place=win.style.cssText;
  showWindow(); win.style.cssText=place;
  if (focused) $(`[data-action="${focused}"]`,win)?.focus({preventScroll:true});
}
function openApp(id) {
  const apps=world.apps;
  if (apps.active===id) { apps.active=''; showWindow(); return; }       // a second press minimizes
  const fresh=id!=='scene' && !apps.running.has(id);
  if (id!=='scene') apps.running.add(id);
  apps.active=id; showWindow();
  if (id!=='scene') SCENE.app?.(id,fresh ? 'open' : 'focus');
}
function closeWindow(quit) {
  const id=world.apps.active;
  if (quit && id!=='scene' && world.apps.running.delete(id)) SCENE.app?.(id,'close');
  world.apps.active=''; showWindow();
}
desktop.addEventListener('click',event => {
  const button=event.target.closest('button'); if (!button) return;
  const data=button.dataset;
  if (data.app) openApp(data.app);
  else if (data.window) closeWindow(data.window==='close');
  else if (data.action==='clock') { world.mode='clock'; store('mode','clock'); refreshPanel(); }
  else if (data.action==='lapse') { world.mode=world.mode==='lapse' ? 'still' : 'lapse'; store('mode',world.mode); store('hour',world.hour); refreshPanel(); }
  else if (data.action==='week') skipDays(7);
  else if (data.action) { SCENE.action?.(data.action); refreshPanel(); }
});
desktop.addEventListener('input',event => {
  if (!event.target.matches('.dial')) return;
  world.hour=Number(event.target.value);
  if (world.mode!=='still') { world.mode='still'; win.querySelectorAll('[data-action=clock],[data-action=lapse]').forEach(b => b.setAttribute('aria-pressed','false')); }
  store('mode','still'); store('hour',world.hour);
  $('[data-hour]',win).textContent=hourLabel();
});
/* Window dragging */
let drag=null;
win.addEventListener('pointerdown',event => {
  if (!event.target.closest('.window-header') || event.target.closest('button')) return;
  const box=win.getBoundingClientRect();
  drag={dx:event.clientX-box.left,dy:event.clientY-box.top};
  event.target.closest('.window-header').setPointerCapture(event.pointerId);
});
win.addEventListener('pointermove',event => {
  if (!drag) return;
  const box=win.getBoundingClientRect();
  win.style.cssText=`left:${clamp(event.clientX-drag.dx,0,world.w-box.width)}px;top:${clamp(event.clientY-drag.dy,0,world.h-40)}px;right:auto;bottom:auto;translate:none`;
});
for (const name of ['pointerup','pointercancel']) win.addEventListener(name,() => { drag=null; });

/* Pointer on the bare desktop */
touch.addEventListener('pointerdown',event => {
  touch.setPointerCapture(event.pointerId);
  const p=world.pointer; p.x=event.clientX; p.y=event.clientY; p.inside=true; p.down=event.button===0;
  SCENE.down?.(p.x,p.y,event.button); hideHint();
});
touch.addEventListener('pointermove',event => { const p=world.pointer; p.x=event.clientX; p.y=event.clientY; p.inside=true; SCENE.move?.(p.x,p.y); });
touch.addEventListener('pointerup',event => { const p=world.pointer; p.down=false; SCENE.up?.(event.clientX,event.clientY,event.button); if (event.pointerType!=='mouse') { p.inside=false; SCENE.leave?.(); } });
touch.addEventListener('pointerleave',() => { const p=world.pointer; if (p.down) return; p.inside=false; SCENE.leave?.(); });
touch.addEventListener('pointercancel',() => { const p=world.pointer; p.down=false; p.inside=false; SCENE.leave?.(); });
touch.addEventListener('contextmenu',event => event.preventDefault());

function hideHint() { if (hint.dataset.show==='true') store('hinted',true); hint.dataset.show='false'; }
function showNotice(text,seconds=6) { hint.innerHTML=text; hint.dataset.show='true'; clearTimeout(showNotice.timer); showNotice.timer=setTimeout(() => { hint.dataset.show='false'; },seconds*1000); }

function resize() {
  world.w=desktop.clientWidth; world.h=desktop.clientHeight; world.dpr=Math.min(devicePixelRatio||1,2);
  SCENE.resize?.();
}
let last=0, statusAt=0;
function frame(ms) {
  const t=ms/1000, dt=Math.min(0.1,t-last||0.016); last=t; world.time=t;
  tickClock(dt);
  SCENE.frame(t,dt);
  if (t-statusAt>0.5) {
    statusAt=t; syncBar();
    if (world.apps.active==='scene') {
      (SCENE.status||[]).forEach((item,i) => { const el=$(`[data-status="${i}"]`,win); if (el) el.textContent=item.value(); });
      const dial=$('.dial',win); if (dial && document.activeElement!==dial) { dial.value=world.hour; $('[data-hour]',win).textContent=hourLabel(); }
    }
  }
  requestAnimationFrame(frame);
}
addEventListener('resize',resize);
for (const [name,value] of Object.entries(SCENE.theme||{})) desktop.style.setProperty('--'+name,value);
SCENE.init();
resize(); renderBar(); tickClock(0);
if (!getStored('hinted',false)) { hint.innerHTML=SCENE.hint; setTimeout(() => { hint.dataset.show='true'; },1400); setTimeout(hideHint,16000); }
requestAnimationFrame(frame);
