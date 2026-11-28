const $ = (query, root = document) => root.querySelector(query);
/* Everything that differs between the two ponds lives in this one object. */
const VARIANT = /*@VARIANT@*/;
const desktop = $('#desktop');
const terrain = $('#terrain');
const announce = $('#announce');
const taskbars = $('#taskbars');
const win = $('#window');
const hint = $('#hint');
desktop.dataset.variant = VARIANT.n;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const limit = (v,min,max) => Math.min(max,Math.max(min,v));
const lerp = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,x) => { const t=limit((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const rand = (a=1,b) => b===undefined ? Math.random()*a : a+Math.random()*(b-a);
const turnTo = (from,to) => Math.atan2(Math.sin(to-from),Math.cos(to-from));
const circle = Math.PI * 2;
function getStored(key,fallback) { try { const v=localStorage.getItem(VARIANT.id+':'+key); return v===null ? fallback : JSON.parse(v); } catch { return fallback; } }
function store(key,value) { try { localStorage.setItem(VARIANT.id+':'+key,JSON.stringify(value)); } catch {} }
const fishImage = new Image();
/*@FISH@*/
/* Top-view shubunkin skin, drawn procedurally in the same layout as the koi photo. */
const shubunkinImage = new Image();
/*@SHUB@*/
const pond = {school:[],fry:[],pellets:[],drops:[],bubbles:[],later:[],leaves:[],lamps:[],flies:[],scares:[],stones:[],splashes:[],pads:[],anchors:null,inlet:null,dragonfly:null,
  fed:Number(getStored('fed',0)),lastToss:0,nextDrop:0,sync:0,touch:null,dragged:false,grab:null,cursor:null,stick:null,taps:null,skipClick:false};
let width = 0, height = 0, dpr = 1, frame = 0, lastFrame = 0;

/* ---------- Sky: one clock drives the light, the reflections, the fireflies and the flowers ---------- */
const tone = (c,k) => c.map(v => v*k);
const SKY_NIGHT = {sun:tone([.55,.72,1],.5),amb:tone([.22,.32,.6],.1),low:[.012,.022,.06],up:[.03,.05,.11],cloud:[.06,.08,.14],tint:[.001,.005,.011],canopy:[.004,.008,.006],stars:1,night:1,expo:1.45};
const SKY_DAWN = {sun:tone([1,.72,.6],1.5),amb:tone([.5,.52,.7],.2),low:[.25,.33,.65],up:[1.05,.75,.75],cloud:[1.25,.8,.8],tint:[.004,.017,.019],canopy:[.015,.025,.014],stars:.1,night:.3,expo:1.2};
const SKY_MORNING = {sun:tone([1,.86,.66],3),amb:tone([.52,.6,.74],.27),low:[.55,.78,1.15],up:[1.3,1.25,1.3],cloud:[1.7,1.5,1.4],tint:[.005,.022,.018],canopy:[.022,.045,.017],stars:0,night:0,expo:1.04};
const SKY_DAY = {sun:tone([1,.95,.86],3.6),amb:tone([.5,.64,.78],.3),low:[.75,.95,1.25],up:[1.25,1.4,1.6],cloud:[1.7,1.7,1.7],tint:[.005,.026,.02],canopy:[.025,.05,.018],stars:0,night:0,expo:1};
const SKY_GOLDEN = {sun:tone([1,.64,.32],3),amb:tone([.62,.5,.5],.25),low:[.5,.62,1],up:[1.6,1.05,.7],cloud:[2,1.3,.85],tint:[.01,.022,.013],canopy:[.03,.04,.012],stars:0,night:0,expo:1.05};
const SKY_DUSK = {sun:tone([.95,.55,.5],.9),amb:tone([.4,.44,.72],.2),low:[.2,.27,.62],up:[.62,.4,.62],cloud:[.9,.5,.5],tint:[.003,.012,.022],canopy:[.012,.018,.014],stars:.08,night:.45,expo:1.25};
const SKY_BLUE = {sun:tone([.6,.7,1],.5),amb:tone([.25,.34,.64],.13),low:[.03,.05,.14],up:[.07,.1,.24],cloud:[.1,.1,.18],tint:[.002,.007,.016],canopy:[.005,.009,.007],stars:.8,night:.9,expo:1.4};
const SKY_KEYS = [[0,SKY_NIGHT],[4.7,SKY_NIGHT],[5.9,SKY_DAWN],[7.3,SKY_MORNING],[10,SKY_DAY],[15.5,SKY_DAY],[17.6,SKY_GOLDEN],[18.8,SKY_DUSK],[19.8,SKY_BLUE],[20.8,SKY_NIGHT],[24,SKY_NIGHT]];
const SKY_NAMES = [[4.7,'Night'],[6.6,'Dawn'],[11,'Morning'],[15,'Midday'],[17,'Afternoon'],[18.4,'Golden hour'],[20.2,'Dusk'],[24.1,'Night']];
const sky = {mode:'still',hour:VARIANT.hour,rain:false,wet:0,cloud:0,atm:null};
function atmosphere(hour,wet,cloud) {
  let i=0;
  while (i<SKY_KEYS.length-2 && hour>=SKY_KEYS[i+1][0]) i++;
  const [h0,a]=SKY_KEYS[i], [h1,b]=SKY_KEYS[i+1], t=smooth(h0,h1,hour), out={};
  for (const key in a) out[key]=Array.isArray(a[key]) ? a[key].map((v,n) => lerp(v,b[key][n],t)) : lerp(a[key],b[key],t);
  /* Rain greys the sky and takes the edge off the sun; a passing cloud does a little of the same. */
  const grey=(c,k) => { const l=(c[0]+c[1]+c[2])/3; return c.map(v => lerp(v,l*k,wet*.85)); };
  out.sun=out.sun.map(v => v*lerp(1-.3*cloud,.3,wet));
  out.amb=grey(out.amb,.95); out.low=grey(out.low,.8); out.up=grey(out.up,.75); out.cloud=grey(out.cloud,.6);
  out.cover=lerp(.5+.2*cloud,1,wet); out.crisp=lerp(1-.45*cloud,.25,wet);
  return out;
}
function skyTick(now,dt) {
  if (sky.mode==='clock') { const d=new Date(); sky.hour=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600; }
  else if (sky.mode==='lapse') sky.hour=(sky.hour+dt*24/150)%24;
  sky.wet+=((sky.rain ? 1 : 0)-sky.wet)*(1-Math.exp(-dt*.45));
  const t=now/1000, drift=.5+.25*Math.sin(t*.031)+.15*Math.sin(t*.077+1.3)+.1*Math.sin(t*.13+4);
  sky.cloud=motion.matches ? 0 : smooth(.62,.86,drift);
  sky.atm=atmosphere(sky.hour,sky.wet,sky.cloud);
}
function skyLabel() {
  const h=Math.floor(sky.hour)%24, m=Math.floor((sky.hour%1)*60);
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')} · ${SKY_NAMES.find(([until]) => sky.hour<until)[1]}`;
}
sky.atm=atmosphere(sky.hour,0,0);

/* Koi pond: a small physically based pond. The water surface is a wave simulation plus wind ripples,
   light is refracted through it onto a generated pond bed to form caustics, and the fish swim on
   jointed spines under the surface. */
const KOI_METERS = .62;
const KOI_JOINTS = 18;
/* Wind ripples run on a slowed clock: true speed reads as frantic at screen scale. */
const POND_FLOW = .2;
const WIND = .55;
const SUNRAY = (() => { const v=[.5,.62,-1], l=Math.hypot(...v); return v.map(x => x/l); })();
function koiLength() { return limit(width*.17,96,270); }
function pondScale() { return koiLength()/KOI_METERS; }
/* How far a point reaches into the bank, in short screen sides. The shaders carry the same curve. */
function bankT(x,y) {
  const u=Math.min(width,height), xr=(width-x)/u, yt=y/u;
  return .15+.045*Math.sin(yt*4.1+.7)+.022*Math.sin(yt*11.3+2)+.24*Math.exp(-yt*yt*7)-xr;
}
function baseDepth(x,y) {
  const sx=x/width, sy=y/height;
  const t=limit((sx+.16*Math.sin(sy*3.1+1.3)+.07*Math.sin(sy*8.3+.4)-.1*sy-.28)/.58,0,1);
  let depth=1.3-.96*t*t*(3-2*t);
  if (VARIANT.shore) depth-=.78*smooth(-.2,.12,bankT(x,y));
  return depth;
}
const swimmable = (x,y) => !VARIANT.shore || baseDepth(x,y)>.27;
function waterPoint(away=0) {
  const margin=koiLength()*.55;
  for (let n=0;n<60;n++) {
    const x=margin+Math.random()*Math.max(1,width-margin*2), y=margin+Math.random()*Math.max(1,height-margin*2);
    if (!swimmable(x,y) || onPad(x,y)) continue;
    if (pond.school.some(koi => Math.hypot(x-koi.x,y-koi.y)<away)) continue;
    return {x,y};
  }
  return {x:width*.45,y:height*.5};
}

/* Each pad is tethered to the bed by its stem, so it wanders slowly around an anchor: a shared
   push from the breeze plus its own slack, and a slow turn as the stem twists. A pad can also be
   dragged or tapped; then its stem pulls it back and it rocks until it settles. */
const padBody = VARIANT.pads.map(() => ({ox:0,oy:0,vx:0,vy:0,tx:0,ty:0,tvx:0,tvy:0,spin:0}));
function padAnchors() {
  if (pond.anchors) return pond.anchors;
  const scale=pondScale();
  return pond.anchors=VARIANT.pads.map(([fx,fy,r]) => {
    let x=fx*width;
    const y=fy*height;
    if (VARIANT.shore) for (let n=0;n<300 && baseDepth(x+r*scale,limit(y,0,height))<.12;n++) x-=6;
    return {x,y};
  });
}
function padStates(now) {
  const scale=pondScale(), t=motion.matches ? 0 : now/1000, anchors=padAnchors();
  const breeze=(Math.sin(t*.021)+.6*Math.sin(t*.0083+1.1))*.022*scale;
  return VARIANT.pads.map(([fx,fy,r,a],i) => {
    const slack=.032*scale*Math.min(1,r/.12), body=padBody[i];
    return {
      x:anchors[i].x+Math.cos(WIND)*breeze+Math.sin(t*.017+i*1.7)*slack+Math.sin(t*.23+i*1.7)*1.2+body.ox,
      y:anchors[i].y+Math.sin(WIND)*breeze+Math.cos(t*.013+i*2.3)*slack+Math.cos(t*.19+i*2.3)*1.2+body.oy,
      r:r*scale, a:a+Math.sin(t*.011+i)*.22+Math.sin(t*.15+i)*.02+body.spin,
      tx:Math.sin(t*.8+i*1.3)*.05+body.tx, ty:Math.cos(t*.65+i*2.1)*.05+body.ty,
    };
  });
}
function padsNow() { return pond.pads.length ? pond.pads : (pond.pads=padStates(performance.now())); }
function onPad(x,y) { return padsNow().some(pad => Math.hypot(x-pad.x,y-pad.y)<pad.r*1.05); }
function padsTick(dt) {
  const reach=.55*pondScale();
  padBody.forEach((body,i) => {
    if (pond.grab?.kind!=='pad' || pond.grab.i!==i) {
      body.vx+=(-.1*body.ox-1.3*body.vx)*dt; body.vy+=(-.1*body.oy-1.3*body.vy)*dt;
      body.ox+=body.vx*dt; body.oy+=body.vy*dt;
    }
    const far=Math.hypot(body.ox,body.oy);
    if (far>reach) { body.ox*=reach/far; body.oy*=reach/far; }
    body.tvx+=(-70*body.tx-4.5*body.tvx)*dt; body.tvy+=(-70*body.ty-4.5*body.tvy)*dt;
    body.tx+=body.tvx*dt; body.ty+=body.tvy*dt;
  });
}
function tapPad(i,x,y) {
  const pad=padsNow()[i], body=padBody[i], dx=(x-pad.x)/pad.r, dy=(y-pad.y)/pad.r;
  body.tvx+=dx*3.2; body.tvy+=dy*3.2;
  body.vx-=dx*14; body.vy-=dy*14;
  disturb(pad.x+dx*pad.r*.9,pad.y+dy*pad.r*.9,pad.r*.5,.8);
  pond.later.push({t:performance.now()+160,x:pad.x,y:pad.y,r:pad.r*1.15,s:.35});
  sfx.pad(x);
  queueFrame();
}
function bloomStates() {
  const scale=pondScale(), pads=padsNow(), open=1-smooth(.24,.92,sky.atm.night);
  return VARIANT.blooms.map(([i,angle,size]) => {
    const pad=pads[i], r=size*scale;
    return {x:pad.x+Math.cos(angle)*(pad.r+r*.55),y:pad.y+Math.sin(angle)*(pad.r+r*.55),r,open,turn:(pad.a-VARIANT.pads[i][3])*.58+.14*pad.tx};
  });
}

/* Everything that floats (leaves, petals, lanterns) is pushed around by whatever disturbs the water. */
function disturb(x,y,radius,strength,quiet=false) {
  if (motion.matches) return;
  pond.drops.push([x,y,radius,strength]);
  if (pond.drops.length>32) pond.drops.shift();
  if (quiet) return;
  const reach=radius*4+24, push=Math.abs(strength)*radius*5;
  for (const body of [...pond.leaves,...pond.lamps]) {
    if (body.lift>0) continue;
    const dx=body.x-x, dy=body.y-y, d=Math.hypot(dx,dy);
    if (d>reach || d<.01) continue;
    const k=push*(1-d/reach)/(body.mass || 1);
    body.vx+=dx/d*k; body.vy+=dy/d*k;
    body.spin+=(Math.random()-.5)*k*.004;
  }
}
function drift(body,dt,breeze) {
  const scale=pondScale(), speed=Math.hypot(body.vx,body.vy), top=.3*scale;
  if (speed>top) { body.vx*=top/speed; body.vy*=top/speed; }
  body.x+=(body.vx+Math.cos(WIND)*breeze*scale)*dt; body.y+=(body.vy+Math.sin(WIND)*breeze*scale)*dt;
  body.vx*=Math.exp(-dt*1.3); body.vy*=Math.exp(-dt*1.3);
  body.a+=body.spin*dt; body.spin*=Math.exp(-dt*.5);
  for (const pad of padsNow()) {
    const dx=body.x-pad.x, dy=body.y-pad.y, d=Math.hypot(dx,dy) || 1, gap=pad.r+body.size*.6;
    if (d<gap) { body.x=pad.x+dx/d*gap; body.y=pad.y+dy/d*gap; }
  }
}

/* Petals in spring, maple leaves in autumn. One flutters down every so often, rides the breeze and the
   wakes, and is replaced once it leaves the water. */
function makeLeaf(falling) {
  const scale=pondScale(), spot=waterPoint(), maple=VARIANT.leafKind===1;
  if (falling && VARIANT.shore && Math.random()<.2) spot.x=width-rand(.04,.16)*Math.min(width,height);
  return {x:spot.x,y:spot.y,vx:0,vy:0,a:rand(circle),spin:rand(-.2,.2),size:(maple ? rand(.036,.056) : rand(.015,.021))*scale,
    seed:rand(100),kind:VARIANT.leafKind,lift:falling ? 1 : 0,alpha:falling ? 0 : 1,mass:maple ? 1.6 : 1,rest:0,wait:0};
}
function leavesTick(now,dt) {
  if (!pond.leaves.length) pond.leaves=Array.from({length:VARIANT.leaves},() => makeLeaf(false));
  pond.leaves.forEach((leaf,i) => {
    if (leaf.wait) {
      if (now>leaf.wait) pond.leaves[i]=makeLeaf(true);
      return;
    }
    if (leaf.lift>0) {
      leaf.lift=Math.max(0,leaf.lift-dt/2.8);
      leaf.alpha=Math.min(1,leaf.alpha+dt*1.4);
      leaf.x+=Math.sin(now*.0035+leaf.seed)*26*leaf.lift*dt; leaf.y+=Math.cos(now*.0027+leaf.seed)*18*leaf.lift*dt;
      leaf.a+=(1.2+leaf.spin*4)*leaf.lift*dt;
      if (leaf.lift===0) {
        if (baseDepth(leaf.x,leaf.y)<.01 || onPad(leaf.x,leaf.y)) leaf.rest=now+rand(20000,50000);
        else disturb(leaf.x,leaf.y,leaf.size*.6,.5,true);
      }
      return;
    }
    if (leaf.rest) {
      if (now>leaf.rest) { leaf.alpha-=dt*.4; if (leaf.alpha<=0) leaf.wait=now+rand(2000,9000); }
      return;
    }
    drift(leaf,dt,.011+.004*Math.sin(now*.0003+leaf.seed));
    if (VARIANT.shore && baseDepth(leaf.x,leaf.y)<.015) { leaf.rest=now+rand(15000,40000); leaf.vx=leaf.vy=0; }
    const out=leaf.size*2;
    if (leaf.x<-out || leaf.x>width+out || leaf.y<-out || leaf.y>height+out) { leaf.alpha=0; leaf.wait=now+rand(3000,14000); }
  });
}

/* Paper lanterns: set one afloat and it drifts with the breeze, lights the water and draws the fish. */
function lampSize() { return .05*pondScale(); }
function floatLamp(x,y,quiet=false) {
  if (!VARIANT.lanterns) return;
  const spot=x===undefined ? waterPoint(koiLength()*.5) : {x,y}, now=performance.now();
  pond.lamps.push({x:spot.x,y:spot.y,vx:rand(-8,8),vy:rand(-8,8),a:rand(circle),spin:rand(-.1,.1),size:lampSize()*2.2,mass:3,born:quiet ? now-4000 : now,out:0,seed:rand(circle),gain:0});
  const lit=pond.lamps.filter(lamp => !lamp.out);
  if (lit.length>5) lit[0].out=now;
  if (quiet) return;
  disturb(spot.x,spot.y,.035*pondScale(),.8,true);
  sfx.chime(spot.x);
  announce.textContent='A lantern is afloat';
  queueFrame();
}
function lampsTick(now,dt) {
  for (const lamp of pond.lamps) {
    if (pond.grab?.body!==lamp) {
      const from={x:lamp.x,y:lamp.y};
      drift(lamp,dt,.006);
      if (!swimmable(lamp.x,lamp.y) || lamp.x<lamp.size || lamp.x>width-lamp.size || lamp.y<lamp.size || lamp.y>height-lamp.size) {
        lamp.vx=(width*.45-lamp.x)*.02; lamp.vy=(height*.5-lamp.y)*.02;
        if (!swimmable(lamp.x,lamp.y)) { lamp.x=from.x; lamp.y=from.y; }
      }
    }
    const flicker=.86+.09*Math.sin(now*.011+lamp.seed)+.05*Math.sin(now*.029+lamp.seed*3);
    /* A candle is nothing against the sun; it comes into its own as the light goes. */
    lamp.gain=smooth(0,1600,now-lamp.born)*(lamp.out ? 1-smooth(0,1800,now-lamp.out) : 1)*flicker*lerp(.1,1,smooth(0,.8,sky.atm.night));
  }
  pond.lamps=pond.lamps.filter(lamp => !lamp.out || now-lamp.out<1800);
}

/* A cruising beetle changes course in short bouts. Its flash has a quick rise and
   a longer decay, sometimes followed by a weaker pulse before the next dark interval. */
function fliesTick(now,dt) {
  const scale=pondScale(), wet=motion.matches ? Number(sky.rain) : sky.wet;
  const show=smooth(.24,.74,sky.atm.night)*(1-.87*wet);
  if(!pond.flies.length)pond.flies=Array.from({length:VARIANT.flies},(_,i)=>{
    const a=rand(circle),period=rand(2.6,4.6);
    return {x:rand(width),y:rand(height),a,course:a,speed:.045,pace:.045,
      h:rand(.034,.105),altitude:.065,bout:rand(.1,1.8),period,
      age:period*((i+.21)/VARIANT.flies),pair:rand()<.48,beat:rand(circle),tint:rand(),glow:0};
  });
  const still=pond.cursor && now-pond.cursor.moved>500 ? pond.cursor : null;
  const pulse=t=>smooth(0,.14,t)*(1-smooth(.16,.74,t));
  for(const fly of pond.flies){
    fly.show=show;
    if(show<=.001){ fly.glow=0; continue; }
    if(dt>0){
      fly.bout-=dt;
      if(fly.bout<=0){
        fly.bout=rand(.65,2.5);
        fly.course=fly.a+rand(-1.8,1.8);
        let goal=still && Math.hypot(still.x-fly.x,still.y-fly.y)<.75*scale ? still :
          pond.lamps.find(lamp=>Math.hypot(lamp.x-fly.x,lamp.y-fly.y)<.82*scale);
        const margin=.13*scale;
        if(fly.x<margin || fly.y<margin || fly.x>width-margin || fly.y>height-margin)goal={x:width/2,y:height/2};
        if(goal)fly.course=Math.atan2(goal.y-fly.y,goal.x-fly.x)+rand(-.86,.86);
        fly.pace=rand()<.29 ? rand(.004,.025) : rand(.048,.145);
        fly.altitude=rand(.028,.115);
      }
      fly.a+=turnTo(fly.a,fly.course)*(1-Math.exp(-2.8*dt));
      fly.speed+=(fly.pace-fly.speed)*(1-Math.exp(-2.1*dt));
      fly.h+=(fly.altitude-fly.h)*(1-Math.exp(-1.9*dt));
      fly.beat=(fly.beat+dt*(19+fly.tint*8))%circle;
      fly.x+=Math.cos(fly.a)*fly.speed*scale*dt;
      fly.y+=Math.sin(fly.a)*fly.speed*scale*dt;
      fly.age+=dt;
      if(fly.age>=fly.period){
        fly.age-=fly.period;fly.period=rand(2.6,4.6);fly.pair=rand()<.48;
      }
    }
    fly.glow=show*(pulse(fly.age)+(fly.pair ? .70*pulse((fly.age-.83)*1.3) : 0));
  }
}

/* A dragonfly works the pond by day: it rests on a pad, lifts off when the cursor comes close or the
   pad is moved, darts between a few hovering spots, then settles again. */
function dragonflyTick(now,dt) {
  if (!VARIANT.dragonfly) return;
  const scale=pondScale(), pads=padsNow();
  const d=pond.dragonfly ||= {x:width*.72,y:height*.34,a:2.4,h:.2,mode:'hover',until:now+1800,tx:0,ty:0,pad:0,ox:0,oy:0,show:0,hops:1,blur:1};
  d.show+=((1-smooth(.2,.5,sky.atm.night))*(1-smooth(.15,.5,sky.wet))-d.show)*Math.min(1,dt*.7);
  const dart=(x,y,mode) => { d.tx=limit(x,30,width-30); d.ty=limit(y,30,height-30); d.mode=mode; };
  if (d.mode==='perch') {
    const pad=pads[d.pad];
    d.x=pad.x+d.ox*pad.r; d.y=pad.y+d.oy*pad.r; d.h=Math.max(.012,d.h-dt*.4);
    const near=pond.cursor && now-pond.cursor.moved<400 && Math.hypot(pond.cursor.x-d.x,pond.cursor.y-d.y)<.2*scale;
    if (now>d.until || near || (pond.grab?.kind==='pad' && pond.grab.i===d.pad)) { d.hops=1+Math.floor(rand(3)); dart(d.x+rand(-1,1)*scale,d.y+rand(-.7,.7)*scale,'dart'); }
  } else if (d.mode==='hover') {
    d.x+=Math.sin(now*.011)*9*dt; d.y+=Math.cos(now*.014)*9*dt;
    d.h+=(.22-d.h)*Math.min(1,dt*3);
    if (now>d.until) {
      if (d.hops-->0) dart(d.x+rand(-1.1,1.1)*scale,d.y+rand(-.8,.8)*scale,'dart');
      else { d.pad=Math.floor(rand(pads.length)); d.ox=rand(-.45,.45); d.oy=rand(-.45,.45); d.mode='land'; }
    }
  } else {
    if (d.mode==='land') { d.tx=pads[d.pad].x+d.ox*pads[d.pad].r; d.ty=pads[d.pad].y+d.oy*pads[d.pad].r; }
    const dx=d.tx-d.x, dy=d.ty-d.y, gap=Math.hypot(dx,dy);
    if (gap<4) {
      if (d.mode==='land') { d.mode='perch'; d.until=now+rand(7000,16000); }
      else { d.mode='hover'; d.until=now+rand(500,2200); }
    } else {
      const step=Math.min(gap,Math.min(2.4*scale,gap*5+50)*dt);
      d.x+=dx/gap*step; d.y+=dy/gap*step;
      d.a+=turnTo(d.a,Math.atan2(dy,dx))*Math.min(1,dt*12);
      d.h+=(.22-d.h)*Math.min(1,dt*3);
    }
  }
  d.blur+=((d.mode==='perch' ? 0 : 1)-d.blur)*Math.min(1,dt*8);
}

/* Rain is a steady scatter of small drops; the wave simulation turns each into its own ring. */
function rainTick(now,dt) {
  if (sky.wet<.03 || !dt) return;
  const scale=pondScale(), rate=sky.wet*sky.wet*(width*height/(scale*scale))*13;
  let n=rate*dt;
  n=Math.floor(n)+(Math.random()<n%1 ? 1 : 0);
  pond.bubbles=pond.bubbles.slice(-48);
  for (let i=0;i<Math.min(n,12);i++) {
    const x=rand(width), y=rand(height);
    if (baseDepth(x,y)<0) continue;
    if (onPad(x,y)) { const k=padsNow().findIndex(pad => Math.hypot(x-pad.x,y-pad.y)<pad.r); if (k>=0) { padBody[k].tvx+=rand(-.25,.25); padBody[k].tvy+=rand(-.25,.25); } continue; }
    disturb(x,y,rand(.011,.02)*scale,rand(1.2,2.6),true);
    /* Now and then a drop leaves a bubble behind for a moment. */
    if (Math.random()<.22) pond.bubbles.push({x,y,born:now+60,life:rand(350,1500),size:rand(.35,.8),seed:rand(circle)});
    if (Math.random()<.1) sfx.drip(x);
  }
}

/* The bamboo spout on the bank keeps a thread of water falling into the pool. */
function placeInlet() {
  if (!VARIANT.inlet) return pond.inlet=null;
  const scale=pondScale(), y=height*.55;
  let x=width;
  while (x>0 && baseDepth(x,y)<.03) x-=2;
  const lean=-.22, tip={x:x-.17*scale,y}, reach=(width+60-tip.x)/Math.cos(lean), base={x:tip.x+Math.cos(lean)*reach,y:tip.y+Math.sin(lean)*reach};
  pond.inlet={tip,base,hit:{x:tip.x-Math.cos(lean)*.055*scale,y:tip.y-Math.sin(lean)*.055*scale},next:0,bubble:0};
}
function inletTick(now,dt) {
  const inlet=pond.inlet;
  if (!inlet || !dt) return;
  const scale=pondScale();
  if (now>inlet.next) {
    inlet.next=now+rand(55,95);
    disturb(inlet.hit.x+rand(-3,3),inlet.hit.y+rand(-3,3),rand(.012,.018)*scale,rand(.5,1.3),true);
  }
  if (now>inlet.bubble) {
    inlet.bubble=now+rand(260,620);
    const a=rand(circle);
    pond.bubbles.push({x:inlet.hit.x+Math.cos(a)*rand(.035)*scale,y:inlet.hit.y+Math.sin(a)*rand(.035)*scale,born:now,life:rand(900,2600),size:rand(.45,1),seed:rand(circle),vx:-rand(.02,.05)*scale,vy:rand(-.02,.02)*scale});
    pond.bubbles=pond.bubbles.slice(-48);
  }
}

/* The school: koi cut from the photo in three colourings, a shubunkin and a young one. Each has its own
   spine, appetite, depth and nerve, and they keep a little distance from each other. */
const DYES = {
  sanke:{w:[1,1,1,0],r:[1,0,0,0],k:[0,0,0,0]},
  kohaku:{w:[1,1,1,0],r:[.86,.13,.06,.35],k:[.93,.9,.86,1]},
  utsuri:{w:[1,.52,.2,1],r:[.9,.3,.08,1],k:[.04,.04,.05,.6]},
  platinum:{w:[1,.98,.94,1],r:[.96,.93,.86,1],k:[.9,.88,.84,1]},
};
const SCHOOL = [
  ['koi',1,'sanke',.66,.42,.83,.4],['shubunkin',.72,'sanke',.3,.68,-.2,.55],['kohaku',.84,'kohaku',.42,.3,.1,.5],
  ['hi utsuri',.74,'utsuri',.55,.74,1.2,.6],['platinum koi',.6,'platinum',.2,.36,.5,.35],
];
function makeKoi(x,y,angle,size,image,depth,name,dye) {
  const L=koiLength()*size, seg=L/KOI_JOINTS;
  const joints=Array.from({length:KOI_JOINTS+1},(_,i) => ({x:x-Math.cos(angle)*seg*i,y:y-Math.sin(angle)*seg*i}));
  return {x,y,angle,joints,size,image,name,dye,speed:L*.3,turn:0,phase:Math.random()*circle,amp:.4,freq:.8,stroke:'beat',beats:2,glide:0,hover:0,flee:0,fleeAngle:0,depth,sat:rand(.25,.5),goal:null,wake:0,
    bias:Math.random()*circle,mouth:0,gulp:-1e9,chews:[],curious:0,bored:0,nibble:0,nerve:rand(.7,1.3)};
}
function fishLength(koi) { return koiLength()*koi.size; }
function seedFish() {
  pond.school=SCHOOL.map(([name,size,dye,fx,fy,turns,depth]) => {
    let x=fx*width, y=fy*height;
    if (!swimmable(x,y)) ({x,y}=waterPoint());
    return makeKoi(x,y,Math.PI*turns,size,name==='shubunkin' ? shubunkinImage : fishImage,depth,name,DYES[dye]);
  });
  const home=waterPoint();
  pond.fry=Array.from({length:VARIANT.fry},() => { const a=rand(circle); return {x:home.x+rand(-60,60),y:home.y+rand(-60,60),vx:Math.cos(a)*10,vy:Math.sin(a)*10,a,phase:rand(circle),fear:0}; });
  pond.fryGoal=null;
  pond.pellets=[]; pond.bubbles=[]; pond.later=[]; pond.drops=[]; pond.scares=[];
  pond.leaves=[]; pond.flies=[]; pond.lamps=[]; pond.dragonfly=null;
  if (VARIANT.lanterns) { floatLamp(width*.36,height*.4,true); floatLamp(width*.56,height*.63,true); }
}
function tossFood(x,y,count=5) {
  if (onPad(x,y) || baseDepth(x,y)<.03) return;
  const now=performance.now();
  if (count>2 && now-pond.lastToss<170 && pond.pellets.length) return;
  pond.lastToss=now;
  const scale=pondScale();
  for (let i=0;i<count;i++) {
    const a=i*2.4+Math.random()*.6, r=(.01+i*.012)*scale;
    const pellet={x:limit(x+Math.sin(a)*r,9,width-9),y:limit(y+Math.cos(a)*r,9,height-9),born:now+i*55,landed:false,seed:Math.random()*circle,
      size:.8+Math.random()*.45,kind:Math.floor(Math.random()*4)};
    if (!onPad(pellet.x,pellet.y)) pond.pellets.push(pellet);
  }
  pond.pellets=pond.pellets.slice(-24);
  queueFrame();
}
/* A pebble dropped into the pond. You see it fall with its shadow closing in under it; it goes in with a
   crown of spray and a jet that leaps back out of the hole it made; hard rings run out from it; spray
   lands in rings of its own; and the stone sinks, wavering, to lie on the bed in a puff of silt. Thrown
   at a lily pad it skips off the leaf into the water beside it. */
const STONE_FALL = 300;
function dropPebble(x,y) {
  if (baseDepth(x,y)<.03) return;
  pond.stones.push({x,y,born:performance.now(),seed:Math.floor(rand(100)),size:rand(.85,1.2),depth:0,floor:0,phase:'air',sway:rand(circle),skipped:false});
  queueFrame();
}
function pebbleSplash(stone,now) {
  const scale=pondScale(), pads=padsNow();
  const pad=pads.findIndex(item => Math.hypot(stone.x-item.x,stone.y-item.y)<item.r);
  if (pad>=0 && !stone.skipped) {
    const leaf=pads[pad], a=Math.atan2(stone.y-leaf.y,stone.x-leaf.x);
    tapPad(pad,stone.x,stone.y);
    padBody[pad].tvx*=1.8; padBody[pad].tvy*=1.8;
    stone.x=leaf.x+Math.cos(a)*leaf.r*1.2; stone.y=leaf.y+Math.sin(a)*leaf.r*1.2;
    stone.born=now-STONE_FALL*.45; stone.skipped=true;
    if (baseDepth(stone.x,stone.y)<.03) stone.gone=now-3000;
    return;
  }
  const {x,y}=stone;
  stone.phase='sink'; stone.hit=now; stone.floor=Math.max(.02,baseDepth(x,y)-.045);
  disturb(x,y,.05*scale,7);
  pond.later.push({t:now+100,x,y,r:.075*scale,s:-4},{t:now+240,x,y,r:.045*scale,s:2.6},{t:now+420,x,y,r:.03*scale,s:-1.3});
  pond.splashes.push({x,y,t:now});
  for (let i=0,n=9+Math.floor(rand(5));i<n;i++) {
    const a=rand(circle), speed=rand(.3,.95)*scale;
    pond.bubbles.push({x:x+Math.cos(a)*.03*scale,y:y+Math.sin(a)*.03*scale,born:now+rand(50),life:rand(240,520),size:rand(.7,1.35),seed:rand(circle),vx:Math.cos(a)*speed,vy:Math.sin(a)*speed});
  }
  for (let i=0,n=4+Math.floor(rand(3));i<n;i++) {
    const a=rand(circle), r=rand(.05)*scale;
    pond.bubbles.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,born:now+320+i*130,life:rand(900,2400),size:rand(.6,1.2),seed:rand(circle)});
  }
  pond.bubbles=pond.bubbles.slice(-48);
  pond.scares.push({x,y,t:now,r:1.1*scale});
  for (const koi of pond.school) {
    const d=Math.hypot(koi.x-x,koi.y-y), L=fishLength(koi);
    if (d<L*2.4) { koi.flee=0; spook(koi,x,y,limit(1.3-d/(L*2.4),.45,1)); }
  }
  sfx.splash(x,1.2);
  announce.textContent='A pebble splashed into the pond';
}
function stonesTick(now,dt) {
  const scale=pondScale();
  for (const stone of pond.stones) {
    if (stone.phase==='air') { if (now-stone.born>=STONE_FALL) pebbleSplash(stone,now); }
    else if (stone.phase==='sink') {
      const age=now-stone.hit;
      stone.depth=Math.min(stone.floor,stone.depth+dt*(.3+.5*Math.min(1,age/500)));
      stone.x+=Math.sin(age*.009+stone.sway)*.04*scale*dt; stone.y+=Math.cos(age*.007+stone.sway)*.03*scale*dt;
      if (stone.depth>=stone.floor) { stone.phase='rest'; stone.rested=now; }
    }
  }
  /* The newest dozen stay on the bed; older ones silt over. */
  const resting=pond.stones.filter(stone => stone.phase==='rest' && !stone.gone);
  if (resting.length>12) resting[0].gone=now;
  pond.stones=pond.stones.filter(stone => !stone.gone || now-stone.gone<3000);
  pond.splashes=pond.splashes.filter(splash => now-splash.t<1300);
}
function bodyPoints(koi,L) {
  const N=KOI_JOINTS, joints=koi.joints;
  return joints.map((joint,i) => {
    const s=i/N, ahead=joints[Math.max(0,i-1)], behind=joints[Math.min(N,i+1)];
    const tx=ahead.x-behind.x, ty=ahead.y-behind.y, d=Math.hypot(tx,ty) || 1;
    const envelope=.025-.05*s+.12*s*s;
    const side=envelope*L*koi.amp*Math.sin(circle*s/1.05-koi.phase);
    return {x:joint.x-ty/d*side,y:joint.y+tx/d*side,nx:-ty/d,ny:tx/d};
  });
}
/* Where the snout tip sits in a skin, as a fraction of its length (skins run tail left, nose right). */
function noseU(image) {
  if (image.noseU) return image.noseU;
  if (!image.naturalWidth) return .98;
  const c=document.createElement('canvas'); c.width=image.naturalWidth; c.height=image.naturalHeight;
  const g=c.getContext('2d'); g.drawImage(image,0,0);
  const row=g.getImageData(0,c.height>>1,c.width,1).data;
  let x=c.width-1;
  while (x>0 && row[x*4+3]<128) x--;
  return image.noseU=(x+.5)/c.width;
}
function mouthPoint(koi) {
  const back=(1-noseU(koi.image))*fishLength(koi)+.03*fishLength(koi)*koi.mouth*.9;
  return {x:koi.x-Math.cos(koi.angle)*back,y:koi.y-Math.sin(koi.angle)*back};
}
function koiHit(x,y) {
  return [...pond.school].sort((a,b) => a.depth-b.depth).find(koi => {
    const L=fishLength(koi);
    return bodyPoints(koi,L).some(point => Math.hypot(point.x-x,point.y-y)<L*.14+8);
  }) || null;
}
function spook(koi,x,y,strength) {
  if (koi.flee>0) return;
  koi.flee=1.8*strength;
  koi.fleeAngle=Math.atan2(koi.y-y,koi.x-x)+(Math.random()-.5)*.5;
  koi.stroke='beat'; koi.beats=Math.round(1+2*strength); koi.hover=0; koi.goal=null;
  koi.curious=0; koi.bored=performance.now()+9000;
}
/* The spooked koi bolts; a companion close by catches the panic and swims off too, less hard. */
function startle(x,y,koi) {
  spook(koi,x,y,1);
  for (const other of pond.school) if (other!==koi && Math.hypot(other.x-koi.x,other.y-koi.y)<fishLength(koi)*2.5) spook(other,x,y,.6);
  pond.scares.push({x,y,t:performance.now(),r:.8*pondScale()});
  sfx.splash(x,.5);
  announce.textContent=`The ${koi.name} darted away`;
  queueFrame();
}
function updatePond() {
  if (space().active!=='pond' || !pond.school.length) return;
  const sat=pond.school.reduce((sum,koi) => sum+koi.sat,0)/pond.school.length;
  const counter=$('[data-fed]',win), mood=$('[data-mood]',win), bar=$('.satiety',win), hour=$('[data-hour]',win), dial=$('.dial',win);
  if (counter) counter.textContent=pond.fed;
  if (mood) mood.textContent=sat<.35?'Hungry':sat<.8?'Content':'Full';
  if (bar) bar.style.setProperty('--fill',`${Math.round(sat*100)}%`);
  if (hour) hour.textContent=skyLabel();
  const gpu=$('[data-gpu]',win);
  if (gpu) gpu.textContent=gpuLabel();
  if (dial && sky.mode!=='still') dial.value=sky.hour;
}

function swim(koi,now,dt) {
  const L=fishLength(koi), scale=pondScale(), time=now/1000+koi.bias*40;
  let target=null, best=Infinity;
  if (koi.sat<.9 && koi.flee<=0) for (const pellet of pond.pellets) {
    if (!pellet.landed || pellet.eaten || pellet.stone) continue;
    const d=Math.hypot(pellet.x-koi.x,pellet.y-koi.y);
    const rival=pond.school.find(other => other!==koi && other.target===pellet && Math.hypot(pellet.x-other.x,pellet.y-other.y)<d);
    if (d<best && !rival) { best=d; target=pellet; }
  }
  koi.target=target;
  /* A cursor held still over the water is a finger at the surface. The nearest fish or two drift over,
     rise, and mouth at it for a while before they lose interest. */
  const cursor=pond.cursor;
  let visit=null;
  if (cursor && !target && koi.flee<=0 && now>koi.bored && now-cursor.moved>650 && swimmable(cursor.x,cursor.y) && !onPad(cursor.x,cursor.y)) {
    const d=Math.hypot(cursor.x-koi.x,cursor.y-koi.y);
    const nearer=pond.school.filter(other => other!==koi && other.curious>0 && Math.hypot(cursor.x-other.x,cursor.y-other.y)<d).length;
    if (d<L*3.4*koi.nerve && nearer<2) visit={x:cursor.x,y:cursor.y,d};
  }
  if (visit) {
    koi.curious+=dt;
    if (koi.curious>7+koi.bias) { koi.curious=0; koi.bored=now+rand(12000,22000); koi.goal=null; visit=null; }
  } else koi.curious=0;
  koi.visit=visit;
  let goal=null, cruise=L*(.32+.08*Math.sin(time*.11));
  if (target) { goal=target; koi.hover=0; }
  else if (visit) { goal=visit; koi.hover=0; }
  else if (koi.flee<=0) {
    if (!koi.goal || Math.hypot(koi.goal.x-koi.x,koi.goal.y-koi.y)<L*.8) {
      if (koi.goal && Math.random()<.45) koi.hover=2+Math.random()*4;
      koi.goal=waterPoint(L*1.6);
      /* After dark the lanterns are the brightest thing in the pond, and the fish idle around them. */
      const lamp=pond.lamps[Math.floor(rand(pond.lamps.length))];
      if (lamp && Math.random()<.55*sky.atm.night) {
        const a=rand(circle), spot={x:lamp.x+Math.cos(a)*L*.9,y:lamp.y+Math.sin(a)*L*.9};
        if (swimmable(spot.x,spot.y) && spot.x>0 && spot.x<width && spot.y>0 && spot.y<height) koi.goal=spot;
      }
    }
    goal=koi.goal;
  }
  const hovering=koi.hover>0 && !target && !visit && koi.flee<=0;
  if (hovering) koi.hover-=dt;
  const fleeing=koi.flee>0;

  let desired=fleeing ? koi.fleeAngle : goal ? Math.atan2(goal.y-koi.y,goal.x-koi.x) : koi.angle;
  const look=L*(.6+Math.min(1.5,koi.speed/L)*.4), edge=L*.2;
  const blocked=offset => {
    const a=koi.angle+offset, x=koi.x+Math.cos(a)*look, y=koi.y+Math.sin(a)*look;
    return x<edge||x>width-edge||y<edge||y>height-edge||!swimmable(x,y);
  };
  if (blocked(0) && !(target && best<look)) {
    const left=!blocked(-.9), right=!blocked(.9);
    desired=koi.angle+(right&&!left ? 1.2 : left&&!right ? -1.2 : (koi.turn>=0 ? 1.2 : -1.2));
    if (fleeing) koi.fleeAngle=desired;
  }
  for (const other of pond.school) {
    if (other===koi || fleeing || Math.abs(other.depth-koi.depth)>.3) continue;
    const ahead={x:koi.x+Math.cos(koi.angle)*L*.25,y:koi.y+Math.sin(koi.angle)*L*.25}, reach=Math.max(L,fishLength(other))*.6;
    let close=null, d=Infinity;
    for (const joint of other.joints) { const g=Math.hypot(joint.x-ahead.x,joint.y-ahead.y); if (g<d) { d=g; close=joint; } }
    if (d>reach || (target && best<L*.12)) continue;
    const side=Math.sin(Math.atan2(close.y-koi.y,close.x-koi.x)-koi.angle);
    desired=koi.angle-Math.sign(side||1)*1.4*(1-d/reach);
  }
  const diff=Math.atan2(Math.sin(desired-koi.angle),Math.cos(desired-koi.angle));
  const near=target && best<L*1.3;
  if (target) cruise=limit(best*.8,L*.12,L*1.1)*Math.max(.25,Math.cos(diff));
  else if (visit) cruise=limit((visit.d-L*.2)*.6,0,L*.5)*Math.max(.2,Math.cos(diff));
  const maxTurn=fleeing ? 4.2 : hovering ? .35 : .35+1.1*Math.min(1,koi.speed/L)+(near || visit ? .8 : 0);
  koi.turn+=(limit(diff*1.8,-maxTurn,maxTurn)-koi.turn)*Math.min(1,dt*(fleeing?9:2));
  koi.angle+=koi.turn*dt;

  const drive=fleeing ? L*3.6 : cruise;
  let amp=.08, freq=.75;
  if (hovering) { koi.speed*=Math.exp(-dt*.8); amp=.06; freq=.6; }
  else if (koi.stroke==='beat') {
    koi.speed+=(drive-koi.speed)*(1-Math.exp(-dt*(fleeing?4.5:1.1)));
    amp=.45+.55*Math.min(1,drive/(L*1.4)); freq=limit(.55+drive/(L*.75),.7,4.2);
  } else {
    koi.speed*=Math.exp(-dt*(target?.8:.42));
    koi.glide-=dt;
    if (koi.glide<=0 || koi.speed<drive*.45) { koi.stroke='beat'; koi.beats=target ? 1 : 2+Math.floor(Math.random()*2); }
  }
  koi.amp+=(amp-koi.amp)*Math.min(1,dt*(fleeing?9:2.6));
  koi.freq+=(freq-koi.freq)*Math.min(1,dt*3.5);
  const before=Math.floor(koi.phase/circle);
  koi.phase+=circle*koi.freq*dt;
  if (Math.floor(koi.phase/circle)>before && koi.stroke==='beat' && !hovering && --koi.beats<=0) {
    koi.stroke='glide';
    koi.glide=fleeing ? 1.3 : target ? .4+Math.random()*.3 : 1+Math.random()*1.8;
  }
  koi.flee=Math.max(0,koi.flee-dt);
  const from={x:koi.x,y:koi.y};
  koi.x+=Math.cos(koi.angle)*koi.speed*dt;
  koi.y+=Math.sin(koi.angle)*koi.speed*dt;
  koi.x=limit(koi.x,-L*.2,width+L*.2); koi.y=limit(koi.y,-L*.2,height+L*.2);
  /* The bank is a wall: a fish that would run aground stops short and turns along it. */
  if (VARIANT.shore && baseDepth(koi.x,koi.y)<.22 && baseDepth(koi.x,koi.y)<baseDepth(from.x,from.y)) { koi.x=from.x; koi.y=from.y; koi.speed*=Math.exp(-dt*6); }

  // Jointed spine: every joint trails the one ahead with a limited bend, so the body can curve but never fold.
  const seg=L/KOI_JOINTS, joints=koi.joints;
  joints[0]={x:koi.x,y:koi.y};
  let ahead=koi.angle;
  for (let i=1;i<=KOI_JOINTS;i++) {
    const bend=i<4 ? .04 : i<11 ? .11 : .15;
    let a=Math.atan2(joints[i-1].y-joints[i].y,joints[i-1].x-joints[i].x);
    const off=Math.atan2(Math.sin(a-ahead),Math.cos(a-ahead));
    if (off>bend) a=ahead+bend; else if (off<-bend) a=ahead-bend;
    joints[i]={x:joints[i-1].x-Math.cos(a)*seg,y:joints[i-1].y-Math.sin(a)*seg};
    ahead=a;
  }

  const floor=baseDepth(koi.x,koi.y);
  const close=visit && visit.d<L*.75;
  const depthGoal=fleeing ? .85 : target ? (best<L*.9 ? .01 : .12) : close ? .03 : visit ? .16 : hovering ? .3 : .4+.24*Math.sin(time*.06)+.12*sky.wet;
  koi.depth+=(Math.max(.01,Math.min(depthGoal,floor-.14))-koi.depth)*Math.min(1,dt*(fleeing?1.6:target?1:.4));
  koi.sat=Math.max(0,koi.sat-dt*.009);
  if (koi.depth<.05 && koi.speed>L*.15 && now>koi.wake) {
    disturb(koi.x,koi.y,L*.12,-.7*Math.min(1.5,koi.speed/L));
    koi.wake=now+90;
  }
  /* Feeding at the surface: the mouth opens into an "O" on the way in and sucks nearby pellets toward it.
     A catch is a gulp: the pellet shrinks into the mouth, the head tosses, a sharp double ring spreads,
     a couple of bubbles escape, then two small chews. */
  const mouth=mouthPoint(koi);
  if (koi.depth<.12 && koi.flee<=0 && koi.sat<.9) for (const pellet of pond.pellets) {
    if (!pellet.landed || pellet.eaten || pellet.stone) continue;
    const dx=mouth.x-pellet.x, dy=mouth.y-pellet.y, d=Math.hypot(dx,dy), reach=L*.17;
    if (d<reach) { const pull=Math.min(1,dt*(2+14*(1-d/reach))*(1-koi.depth*6)); pellet.x+=dx*pull; pellet.y+=dy*pull; }
  }
  const bite=target && Math.hypot(target.x-mouth.x,target.y-mouth.y);
  if (target && bite<L*.035+3 && koi.depth<.05) {
    target.eaten=now; target.koi=koi;
    koi.sat=Math.min(1,koi.sat+.11); pond.fed++;
    store('fed',pond.fed);
    disturb(mouth.x,mouth.y,.03*scale,2.4);
    pond.later.push({t:now+140,x:mouth.x,y:mouth.y,r:.02*scale,s:1.2});
    koi.gulp=now; koi.chews=[{t:now+420},{t:now+760}];
    koi.turn+=(Math.random()<.5 ? -1 : 1)*(1.2+Math.random()*.8);
    for (let i=0,n=1+Math.floor(Math.random()*3);i<n;i++) {
      const a=Math.random()*circle, r=Math.random()*L*.03;
      pond.bubbles.push({x:mouth.x+Math.cos(a)*r,y:mouth.y+Math.sin(a)*r,born:now+i*90,life:1200+Math.random()*2200,size:.6+Math.random()*.7,seed:Math.random()*circle});
    }
    pond.bubbles=pond.bubbles.slice(-48);
    koi.speed*=.4; koi.stroke='glide'; koi.glide=.6;
    sfx.gulp(mouth.x);
    updatePond();
  }
  let open=target && koi.depth<.15 ? .62*limit(1-(best-L*.08)/(L*.4),0,1) : 0;
  const since=now-koi.gulp;
  if (since<300) open=Math.max(open,since<70 ? since/70 : 1-(since-70)/230);
  koi.chews=koi.chews.filter(chew => now<chew.t+240);
  for (const chew of koi.chews) {
    const t=now-chew.t;
    if (t<0) continue;
    if (!chew.rippled) { chew.rippled=true; disturb(mouth.x,mouth.y,.012*scale,.7); }
    open=Math.max(open,.38*Math.sin(Math.PI*t/240));
  }
  /* Mouthing at the finger: a quick open-and-shut with a small ring, every second or so. */
  if (close && koi.depth<.1) {
    if (now>koi.nibble) { koi.nibble=now+rand(700,1700); koi.nip=now; disturb(mouth.x,mouth.y,.011*scale,.6); sfx.nibble(mouth.x); }
    const t=now-(koi.nip || -1e9);
    if (t<260) open=Math.max(open,.5*Math.sin(Math.PI*t/260));
  }
  koi.mouth+=(open-koi.mouth)*Math.min(1,dt*20);
}

/* A shoal of fry keeps to itself: the young fish hold together, follow each other's heading, and
   burst apart from the cursor, a splash, or a koi that comes too close. */
function swimFry(now,dt) {
  const scale=pondScale(), len=.07*scale, fry=pond.fry;
  if (!fry.length || !dt) return;
  let cx=0, cy=0;
  for (const f of fry) { cx+=f.x; cy+=f.y; }
  cx/=fry.length; cy/=fry.length;
  if (!pond.fryGoal || now>pond.fryGoal.until || Math.hypot(pond.fryGoal.x-cx,pond.fryGoal.y-cy)<len*1.5) pond.fryGoal={...waterPoint(),until:now+rand(9000,20000)};
  pond.scares=pond.scares.filter(scare => now-scare.t<700);
  const cursor=pond.cursor && now-pond.cursor.moved<500 ? pond.cursor : null;
  for (const f of fry) {
    let ax=0, ay=0, mx=0, my=0, near=0, fear=0;
    for (const other of fry) {
      if (other===f) continue;
      const dx=other.x-f.x, dy=other.y-f.y, d=Math.hypot(dx,dy) || 1;
      if (d<len*.9) { ax-=dx/d*(len*.9-d)*9; ay-=dy/d*(len*.9-d)*9; }
      if (d<len*4) { mx+=other.vx; my+=other.vy; near++; }
    }
    if (near) { ax+=(mx/near-f.vx)*.9; ay+=(my/near-f.vy)*.9; }
    const gx=pond.fryGoal.x-f.x, gy=pond.fryGoal.y-f.y, gd=Math.hypot(gx,gy) || 1;
    ax+=gx/gd*.05*scale+(cx-f.x)*.25; ay+=gy/gd*.05*scale+(cy-f.y)*.25;
    const flee=(x,y,reach,force) => {
      const dx=f.x-x, dy=f.y-y, d=Math.hypot(dx,dy) || 1;
      if (d>reach) return;
      const k=(1-d/reach)*force*scale;
      ax+=dx/d*k; ay+=dy/d*k; fear=Math.max(fear,1-d/reach);
    };
    if (cursor) flee(cursor.x,cursor.y,(.22+Math.min(.5,cursor.speed*.25))*scale,2.6);
    for (const scare of pond.scares) flee(scare.x,scare.y,scare.r,5);
    for (const koi of pond.school) flee(koi.x,koi.y,fishLength(koi)*.42,1.3);
    const m=len;
    if (f.x<m) ax+=(m-f.x)*4; if (f.x>width-m) ax-=(f.x-width+m)*4;
    if (f.y<m) ay+=(m-f.y)*4; if (f.y>height-m) ay-=(f.y-height+m)*4;
    if (VARIANT.shore && baseDepth(f.x+f.vx*.6,f.y+f.vy*.6)<.16) { ax-=.5*scale; ay+=(height*.5-f.y)/height*.3*scale; }
    f.fear=Math.max(fear,f.fear-dt*1.5);
    f.vx+=ax*dt; f.vy+=ay*dt;
    const speed=Math.hypot(f.vx,f.vy) || 1, want=lerp(.06,.75,f.fear)*scale*(.8+.3*Math.sin(now*.002+f.phase));
    const next=speed+(want-speed)*Math.min(1,dt*(f.fear>.1 ? 7 : 2.4));
    f.vx*=next/speed; f.vy*=next/speed;
    f.x+=f.vx*dt; f.y+=f.vy*dt;
    f.a+=turnTo(f.a,Math.atan2(f.vy,f.vx))*Math.min(1,dt*9);
    f.phase+=dt*(5+next/len*5);
  }
}

function drawPond(now,dt) {
  if (!pond.school.length) seedFish();
  const scale=pondScale();
  skyTick(now,dt);
  pond.pads=padStates(now);
  padsTick(dt);
  for (const koi of pond.school) swim(koi,now,dt);
  swimFry(now,dt);
  stonesTick(now,dt);
  fliesTick(now,motion.matches ? 0 : dt);
  if (dt) { leavesTick(now,dt); lampsTick(now,dt); dragonflyTick(now,dt); rainTick(now,dt); inletTick(now,dt); }
  /* Holding the pointer still on the water keeps a pinch of food trickling in. */
  const touch=pond.touch;
  if (touch && !pond.dragged && now-touch.t>380 && now>(touch.next || 0)) {
    touch.next=now+240; pond.skipClick=true;
    tossFood(touch.x+rand(-10,10),touch.y+rand(-10,10),2);
  }
  for (const pellet of pond.pellets) {
    if (!pellet.landed && now>=pellet.born) { pellet.landed=true; disturb(pellet.x,pellet.y,.018*scale,1.4); sfx.plop(pellet.x,.6); }
    if (!pellet.landed || pellet.stone) continue;
    if (pellet.eaten) {
      const m=mouthPoint(pellet.koi), k=Math.min(1,dt*30);
      pellet.x+=(m.x-pellet.x)*k; pellet.y+=(m.y-pellet.y)*k;
      pellet.shrink=Math.max(0,1-(now-pellet.eaten)/170);
      continue;
    }
    const age=(now-pellet.born)/1000;
    pellet.x+=(Math.cos(WIND)*.01+Math.sin(age*.7+pellet.seed)*.004)*scale*dt;
    pellet.y+=(Math.sin(WIND)*.01+Math.cos(age*.6+pellet.seed)*.004)*scale*dt;
  }
  pond.pellets=pond.pellets.filter(pellet => pellet.stone ? now-pellet.born<1100 : now-pellet.born<25000 && !(pellet.eaten && pellet.shrink<=0));
  for (const bubble of pond.bubbles) {
    const age=(now-bubble.born)/1000;
    bubble.x+=((bubble.vx || 0)+(Math.cos(WIND)*.012+Math.sin(age*1.3+bubble.seed)*.006)*scale)*dt;
    bubble.y+=((bubble.vy || 0)+(Math.sin(WIND)*.012+Math.cos(age*1.1+bubble.seed)*.006)*scale)*dt;
    if (now-bubble.born>bubble.life) disturb(bubble.x,bubble.y,.008*scale,.6,true);
  }
  pond.bubbles=pond.bubbles.filter(bubble => now-bubble.born<=bubble.life);
  for (const ripple of pond.later.filter(ripple => now>=ripple.t)) disturb(ripple.x,ripple.y,ripple.r,ripple.s);
  pond.later=pond.later.filter(ripple => now<ripple.t);
  if (!motion.matches && now>pond.nextDrop) {
    if (pond.nextDrop) { const spot=waterPoint(); disturb(spot.x,spot.y,.01*scale,1.1); }
    pond.nextDrop=now+4000+Math.random()*9000;
  }
  if (now>pond.sync) { pond.sync=now+500; updatePond(); }
  try { audioTick(now); } catch (error) { console.warn('Pond sound stopped:',error); audio.on=false; }
  renderPond(now,dt);
}
