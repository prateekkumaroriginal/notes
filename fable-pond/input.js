
/* ---------- Touching the pond ---------- */
/* These take plain coordinates so the page's own pointer events and the desktop wallpaper, which is fed
   the pointer by a GNOME Shell extension, drive the pond through the same code. */
/* A resting cursor is a stick held in the water: moving it drags a small dent along the surface,
   and the simulation turns that into the trailing V of ripples (a wake). Faster strokes cut deeper,
   and a fast one right over a fish near the surface makes it bolt. */
function stir(x,y) {
  const now=performance.now(), last=pond.stick;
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
function pointerPress(x,y) {
  const now=performance.now();
  pond.dragged=false; pond.skipClick=false;
  pond.grab=grabAt(x,y);
  if (pond.grab) Object.assign(pond.grab,{x,y,t:now,moved:false});
  else pond.touch={x,y,t:now};
}
/* hover: the pointer is a mouse, so it stirs the water even with no button held. */
function pointerMove(x,y,hover) {
  const now=performance.now(), scale=pondScale(), grab=pond.grab;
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
  if (!pond.touch) { if (hover) stir(x,y); return; }
  const gap=Math.hypot(x-pond.touch.x,y-pond.touch.y);
  if (gap<=5) return;
  const steps=Math.min(4,Math.ceil(gap/(.02*scale)));
  for (let i=1;i<=steps;i++) disturb(pond.touch.x+(x-pond.touch.x)*i/steps,pond.touch.y+(y-pond.touch.y)*i/steps,.03*scale,1.6);
  pond.touch={x,y,t:pond.touch.t}; pond.dragged=true; queueFrame();
}
/* Letting go: a pad or lantern that was only tapped rocks; a plain click feeds, or pokes a fish. */
function pointerRelease(x,y) {
  const grab=pond.grab, plain=pond.touch && !pond.dragged && !pond.skipClick;
  pond.touch=null; pond.grab=null; pond.dragged=false; pond.skipClick=false;
  if (grab) {
    if (grab.moved) return;
    if (grab.kind==='pad') tapPad(grab.i,x,y);
    else { const dx=grab.body.x-x, dy=grab.body.y-y, d=Math.hypot(dx,dy) || 1; grab.body.vx+=dx/d*40; grab.body.vy+=dy/d*40; grab.body.spin+=rand(-.6,.6); disturb(x,y,.03*pondScale(),.7,true); sfx.pad(x); queueFrame(); }
    return;
  }
  if (!plain) return;
  const koi=koiHit(x,y);
  if (koi) tapKoi(x,y,koi); else tossFood(x,y);
}
function pointerCancel() { pond.touch=null; pond.grab=null; }
function pointerLeave() { pond.stick=null; pond.cursor=null; }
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
