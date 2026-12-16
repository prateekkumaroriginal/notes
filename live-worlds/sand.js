/* Sand garden: a dry garden seen from above. The sand is a height map that the pointer rakes,
   drawn by a WebGL shader with real sun, moon and lantern light. Leaves, pebbles, the cat, the
   maple branch and the rake are drawn on a 2D canvas above it. */
const SAND = {
  gl:null, glCanvas:null, top:null, ctx:null, program:null, uniforms:{}, texture:null,
  gw:0, gh:0, cell:2, grid:null, dirty:true, saveAt:0, simClock:0, chunkAt:null, chunk:0,
  stones:[], pebbles:[], rings:[], leaves:[], falling:[], cat:null, catAt:0,
  rake:{x:0,y:0,dx:1,dy:0,on:false,tines:null,alpha:0}, press:null, dragStone:-1,
  branch:null, sprites:null, shade:null, season:0, seasonShift:0, gust:0,
};
const SPACING = 7;            // half a furrow, in CSS px: grooves sit 14 px apart
const TINES = 5;
const SEASONS = ['Spring','Summer','Autumn','Winter'];
const LEAF_TONES = [['#a9d66b','#8fc655','#c3e486'],['#3f8a3a','#2f7334','#57a046'],['#d4472b','#e8792a','#b5301f'],['#8a6a45','#7a5a3a','#9b7a52']];

function sandRandom(seed) { let s=seed>>>0; return () => { s=(s+0x6D2B79F5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }

/* ---------- Light ---------- */
function sandLight() {
  const raw=Math.sin(Math.PI*(world.hour-6)/12), day=clamp(raw,0,1), phi=Math.PI*(world.hour-6)/12;
  const sunPower=smooth(0,0.14,raw), night=1-smooth(-0.14,0.06,raw);
  const el=(11+27*day)*Math.PI/180;
  let dir=[-Math.cos(phi)*Math.cos(el),-Math.sin(phi)*Math.cos(el)-0.18,Math.sin(el)]; { const l=Math.hypot(...dir); dir=dir.map(v => v/l); }   // morning light comes from the left, midday from the top
  const warm=smooth(0,0.5,day);
  let color=[1.5*sunPower,mix(0.84,1.44,warm)*sunPower,mix(0.45,1.3,warm)*sunPower];
  if (sunPower<0.02) {                              // moonlight from the upper left
    const m=Math.PI*0.2; dir=[-0.55*Math.cos(m),-0.75*Math.cos(m),Math.sin(m)*1.2];
    const l=Math.hypot(...dir); dir=dir.map(v => v/l);
    color=[0.13*night,0.16*night,0.24*night];
  }
  const ambient=[mix(0.05,0.3,1-night)+0.05*(1-warm)*sunPower,mix(0.065,0.32,1-night),mix(0.11,0.37,1-night)];
  return {dir,color,ambient,night,sunPower};
}

/* ---------- Height map ---------- */
function stoneFrame(stone,x,y,margin=0) {
  const dx=x-stone.x, dy=y-stone.y, c=Math.cos(stone.rot), s=Math.sin(stone.rot);
  return [(c*dx+s*dy)/(stone.rx+margin),(-s*dx+c*dy)/(stone.ry+margin)];
}
function stoneUnder(x,y) {
  for (let i=SAND.stones.length-1;i>=0;i--) { const [u,v]=stoneFrame(SAND.stones[i],x,y,4); if (u*u+v*v<1) return i; }
  return -1;
}
function deflect(x,y,margin) {
  for (const stone of SAND.stones) {
    const [u,v]=stoneFrame(stone,x,y,margin), r=Math.hypot(u,v);
    if (r<1 && r>0.001) {
      const c=Math.cos(stone.rot), s=Math.sin(stone.rot), qx=u/r*(stone.rx+margin), qy=v/r*(stone.ry+margin);
      x=stone.x+c*qx-s*qy; y=stone.y+s*qx+c*qy;
    }
  }
  return [x,y];
}
function freshPattern() {
  const {gw,gh,cell,grid,stones}=SAND, band=SPACING*2*4.5;
  for (let j=0;j<gh;j++) for (let i=0;i<gw;i++) {
    const x=(i+0.5)*cell, y=(j+0.5)*cell;
    let near=1e9;
    for (const stone of stones) { const [u,v]=stoneFrame(stone,x,y), r=Math.hypot(u,v); near=Math.min(near,(r-1)*Math.min(stone.rx,stone.ry)*1.12); }
    const u=near<band ? near : y;
    grid[j*gw+i]=0.5*Math.cos(Math.PI*u/SPACING+(near<band ? Math.PI : 0));
  }
  SAND.dirty=true;
}
/* Carve one furrow along a segment, in CSS px. New furrows replace what was there. */
function carve(x0,y0,x1,y1,depth=1) {
  const {gw,gh,cell,grid}=SAND, reach=SPACING*1.35;
  const i0=Math.max(0,Math.floor((Math.min(x0,x1)-reach)/cell)), i1=Math.min(gw-1,Math.ceil((Math.max(x0,x1)+reach)/cell));
  const j0=Math.max(0,Math.floor((Math.min(y0,y1)-reach)/cell)), j1=Math.min(gh-1,Math.ceil((Math.max(y0,y1)+reach)/cell));
  const ex=x1-x0, ey=y1-y0, len2=ex*ex+ey*ey||1e-6;
  for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
    const px=(i+0.5)*cell-x0, py=(j+0.5)*cell-y0, t=(px*ex+py*ey)/len2;
    if (t<-0.2 || t>1.2) continue;                      // no round caps: they would leave a bead at every joint
    const d=Math.hypot(px-ex*t,py-ey*t);
    if (d>=reach) continue;
    const target=-0.5*Math.cos(Math.PI*Math.min(d,SPACING)/SPACING)*depth, weight=d<SPACING ? 1 : 1-(d-SPACING)/(reach-SPACING), k=j*gw+i;
    grid[k]+=(target-grid[k])*weight;
  }
  SAND.dirty=true;
}
function dimple(x,y,radius,depth) {
  const {gw,gh,cell,grid}=SAND;
  for (let j=Math.max(0,Math.floor((y-radius)/cell));j<=Math.min(gh-1,Math.ceil((y+radius)/cell));j++)
    for (let i=Math.max(0,Math.floor((x-radius)/cell));i<=Math.min(gw-1,Math.ceil((x+radius)/cell));i++) {
      const d=Math.hypot((i+0.5)*cell-x,(j+0.5)*cell-y); if (d>=radius) continue;
      const k=j*gw+i, w=smooth(radius,radius*0.35,d); grid[k]+=(depth-grid[k])*w;
    }
  SAND.dirty=true;
}
function carveRing(x,y,radius) {
  const steps=Math.max(16,Math.round(radius*Math.PI/3));
  let px=x+radius, py=y;
  for (let k=1;k<=steps;k++) { const a=k/steps*Math.PI*2, nx=x+Math.cos(a)*radius, ny=y+Math.sin(a)*radius; carve(px,py,nx,ny,0.9); px=nx; py=ny; }
}
/* Wind: furrows fade over about an hour. The map is aged a strip at a time. */
function ageSand(dt) {
  const S=SAND, speed=world.mode==='lapse' ? 1440 : 1;
  S.simClock+=dt*speed;
  const strips=S.chunkAt.length, c=S.chunk=(S.chunk+1)%strips, elapsed=S.simClock-S.chunkAt[c];
  if (elapsed<6) return;
  S.chunkAt[c]=S.simClock;
  const keep=Math.exp(-elapsed/1500), from=Math.floor(c*S.gh/strips)*S.gw, to=Math.floor((c+1)*S.gh/strips)*S.gw;
  for (let k=from;k<to;k++) S.grid[k]*=keep;
  S.dirty=true;
}
function saveSand() {
  const S=SAND, w=world.w, h=world.h;
  if (!S.grid || S.broken) return;
  const bytes=new Uint8Array(S.grid.length);
  for (let k=0;k<bytes.length;k++) bytes[k]=clamp(Math.round((S.grid[k]+0.6)*212),0,255);
  let text=''; for (let k=0;k<bytes.length;k+=8192) text+=String.fromCharCode.apply(null,bytes.subarray(k,k+8192));
  store('sand',{gw:S.gw,gh:S.gh,at:Date.now(),day:new Date().toDateString(),data:btoa(text)});
  saveThings(w,h);
}
function saveThings(w,h) {
  const S=SAND;
  store('things',{stones:S.stones.map(s => ({x:s.x/w,y:s.y/h,moved:s.moved})),pebbles:S.pebbles.map(p => [p.x/w,p.y/h,p.r,p.tone]),leaves:S.leaves.map(l => [l.x/w,l.y/h,l.rot,l.season,l.tone,l.size])});
}
function loadSand() {
  const S=SAND, saved=getStored('sand',null);
  if (!saved || saved.gw!==S.gw || saved.gh!==S.gh || saved.day!==new Date().toDateString()) return false;   // a new day starts with a fresh raking
  try {
    const text=atob(saved.data), keep=Math.exp(-(Date.now()-saved.at)/1000/1500);
    if (text.length!==S.grid.length) return false;
    for (let k=0;k<text.length;k++) S.grid[k]=(text.charCodeAt(k)/212-0.6)*keep;
    S.dirty=true; return true;
  } catch { return false; }
}

/* ---------- Things on the sand ---------- */
function layoutStones() {
  const S=SAND, unit=Math.min(world.w,world.h), saved=getStored('things',null);
  const base=[[0.29,0.44,0.105,0.075,0.5],[0.375,0.545,0.048,0.036,2.1],[0.69,0.6,0.085,0.058,-0.4],[0.755,0.29,0.04,0.031,1.2],[0.52,0.23,0.06,0.042,0.2]];
  S.stones=base.map(([x,y,rx,ry,rot],i) => ({x:(saved?.stones?.[i]?.x ?? x)*world.w,y:(saved?.stones?.[i]?.y ?? y)*world.h,rx:rx*unit,ry:ry*unit,rot,seed:1.7+i*2.31,height:Math.min(rx,ry)*unit*0.62,moved:saved?.stones?.[i]?.moved ?? -3}));
  S.pebbles=(saved?.pebbles||[]).map(([x,y,r,tone]) => ({x:x*world.w,y:y*world.h,r,tone,born:-9}));
  S.leaves=(saved?.leaves||[]).map(([x,y,rot,season,tone,size]) => ({x:x*world.w,y:y*world.h,rot,season,tone,size}));
}
const stoneMoss = stone => clamp((world.days-stone.moved)/45,0,1);
function currentSeason() {
  const month=world.date.getMonth();                    // northern seasons
  return ((month<2 || month===11 ? 3 : month<5 ? 0 : month<8 ? 1 : 2)+SAND.seasonShift)%4;
}
function buildBranch() {
  const S=SAND, rand=sandRandom(41), unit=Math.min(world.w,world.h), limbs=[], anchors=[];
  function grow(x,y,angle,length,width,depth) {
    const parts=9; let px=x, py=y, a=angle;
    for (let k=0;k<parts;k++) {
      a+=(rand()-0.5)*0.34;
      const nx=px+Math.cos(a)*length/parts, ny=py+Math.sin(a)*length/parts;
      limbs.push({x0:px,y0:py,x1:nx,y1:ny,w:width*(1-k/parts*0.62)});
      if (depth>0 && k>1 && rand()<0.5) grow(nx,ny,a+(rand()<0.5 ? -1 : 1)*(0.5+rand()*0.6),length*(0.42+rand()*0.2),width*0.55,depth-1);
      if (depth<2) for (let n=0;n<(depth===0 ? 3 : 1);n++) anchors.push({x:nx+(rand()-0.5)*unit*0.07,y:ny+(rand()-0.5)*unit*0.07,rot:rand()*6.28,size:unit*(0.015+rand()*0.011),tone:Math.floor(rand()*3),phase:rand()*6.28,keep:rand()});
      px=nx; py=ny;
    }
  }
  grow(-unit*0.03,-unit*0.02,0.5,unit*0.5,unit*0.015,2);
  grow(-unit*0.03,unit*0.16,0.15,unit*0.3,unit*0.009,1);
  S.branch={limbs,anchors};
}
function leafSprite(color,vein) {
  const size=64, canvas=document.createElement('canvas'); canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'), half=[[0,-1],[0.17,-0.56],[0.46,-0.72],[0.4,-0.36],[0.96,-0.3],[0.62,0.02],[0.76,0.36],[0.3,0.27],[0.13,0.6],[0,0.46]];
  c.translate(size/2,size/2); c.scale(size*0.46,size*0.46);
  c.beginPath(); half.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y)); for (let i=half.length-2;i>0;i--) c.lineTo(-half[i][0],half[i][1]); c.closePath();
  c.fillStyle=color; c.fill();
  c.strokeStyle=vein; c.lineWidth=0.045; c.beginPath(); c.moveTo(0,-0.8); c.lineTo(0,0.95); c.moveTo(0,0.2); c.lineTo(0.6,-0.2); c.moveTo(0,0.2); c.lineTo(-0.6,-0.2); c.moveTo(0,0.25); c.lineTo(0.5,0.25); c.moveTo(0,0.25); c.lineTo(-0.5,0.25); c.stroke();
  return canvas;
}
function dropLeaf(fromApp) {
  const S=SAND, season=currentSeason(), unit=Math.min(world.w,world.h);
  let tx, ty; do { tx=world.w*(0.12+Math.random()*0.76); ty=world.h*(0.14+Math.random()*0.66); } while (stoneUnder(tx,ty)>=0);
  S.falling.push({x:unit*(0.1+Math.random()*0.22),y:unit*(0.05+Math.random()*0.18),tx,ty,t:0,span:3.2+Math.random()*1.6,rot:Math.random()*6.28,spin:(Math.random()-0.5)*5,season,tone:Math.floor(Math.random()*3),size:unit*(0.022+Math.random()*0.012),sway:Math.random()*6.28});
  if (fromApp) announce('A leaf falls onto the sand');
}
function dropPebble(x,y) {
  const S=SAND;
  S.pebbles.push({x,y,r:4.5+Math.random()*3,tone:Math.random(),born:world.time});
  if (S.pebbles.length>14) S.pebbles.shift();
  S.rings.push({x,y,at:world.time,done:0});
}
function startCat() {
  const S=SAND, right=Math.random()<0.5;
  S.cat={x:right ? -60 : world.w+60,y:world.h*(0.3+Math.random()*0.45),dir:right ? 1 : -1,walked:0,step:0,wave:Math.random()*6.28,heading:right ? 0 : Math.PI};
  announce('A cat walks across the garden');
}

/* ---------- Shader ---------- */
const SAND_VERTEX = `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }`;
const SAND_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uSize; uniform float uDpr, uAmp, uTime;
uniform vec3 uSun, uSunColor, uAmbient, uLamp;
uniform vec4 uS[5]; uniform vec4 uB[5]; uniform float uMoss[5];
out vec4 outColor;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+7.1; a*=.5; } return v; }
vec2 stoneQ(vec2 p,int i){ vec2 d=p-uS[i].xy; float c=cos(uB[i].x), s=sin(uB[i].x); return vec2(c*d.x+s*d.y,-s*d.x+c*d.y)/uS[i].zw; }
float stoneR(vec2 q,int i){ float a=atan(q.y,q.x), k=uB[i].y; return length(q)/(1.+.1*sin(3.*a+k)+.06*sin(5.*a+k*2.7)+.03*sin(9.*a+k*5.1)); }
float stoneH(vec2 p,int i){
  vec2 d=p-uS[i].xy; float big=max(uS[i].z,uS[i].w)*1.25; if(dot(d,d)>big*big) return 0.;
  vec2 q=stoneQ(p,i); float r=stoneR(q,i); if(r>=1.) return 0.;
  return uB[i].w*pow(1.-r*r,.6)*(.72+.56*fbm(q*2.2+uB[i].y*3.));
}
float sandH(vec2 p){ return texture(uT,p/uSize).r*uAmp; }
float H(vec2 p){ float s=0.; for(int i=0;i<5;i++) s=max(s,stoneH(p,i)); return s>0. ? s+1.5 : sandH(p); }
float shadow(vec2 p,float h0,vec3 L,float reach){
  float flat_=length(L.xy); if(flat_<.001) return 1.;
  vec2 dir=L.xy/flat_; float slope=L.z/flat_, res=1., t=1.4;
  for(int i=0;i<26;i++){ if(t>reach) break; float clear=h0+slope*t-H(p+dir*t); res=min(res,clamp(clear/(t*.11)+.3,0.,1.)); t*=1.22; }
  return res;
}
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y), p=fc/uDpr;
  int id=-1; float top=0., edge=9.;
  for(int i=0;i<5;i++){ float h=stoneH(p,i); if(h>top){ top=h; id=i; } vec2 q=stoneQ(p,i); edge=min(edge,(stoneR(q,i)-1.)*min(uS[i].z,uS[i].w)); }
  vec3 albedo, n; float h0;
  if(id>=0){
    float e=1.; float hx=stoneH(p+vec2(e,0),id)-stoneH(p-vec2(e,0),id), hy=stoneH(p+vec2(0,e),id)-stoneH(p-vec2(0,e),id);
    n=normalize(vec3(-hx,-hy,2.*e)); h0=top+1.5;
    vec2 q=stoneQ(p,id); float k=uB[id].y;
    float grain=fbm(q*7.+k*5.), speck=noise(fc*.6+k);
    albedo=vec3(.105,.105,.11)*(.6+.9*grain)+vec3(.05)*smoothstep(.72,.95,speck);
    albedo=mix(albedo,vec3(.2,.18,.16),.35*smoothstep(.45,.75,fbm(q*2.+k)));
    float lichen=smoothstep(.62,.8,fbm(q*5.+k*9.)); albedo=mix(albedo,vec3(.3,.32,.27),lichen*.3);
    float moss=uMoss[id], cover=fbm(q*3.2+k*2.)+.35*fbm(q*11.+k)-.25*n.y;
    float mossy=smoothstep(1.02-moss*.66,1.14-moss*.66,cover+.25*smoothstep(.45,1.,stoneR(q,id))*moss);
    vec3 green=mix(vec3(.06,.13,.035),vec3(.17,.27,.07),noise(fc*.35+k))*(.75+.5*noise(fc*.9));
    albedo=mix(albedo,green,mossy*step(.02,moss)); n=normalize(mix(n,vec3(n.xy+(vec2(noise(fc*.5),noise(fc*.5+9.))-.5)*.7,n.z),mossy));
  } else {
    float e=1.3; float hx=sandH(p+vec2(e,0))-sandH(p-vec2(e,0)), hy=sandH(p+vec2(0,e))-sandH(p-vec2(0,e));
    vec2 grit=vec2(hash(fc),hash(fc+17.3))-.5;
    n=normalize(vec3(-hx,-hy,2.*e)+vec3(grit*.5,0.)); h0=sandH(p);
    float g=hash(fc*1.7+3.1), g2=noise(fc*.45);
    albedo=vec3(.66,.6,.48)*(.9+.14*g+.07*g2)*(.94+.12*fbm(p/85.));
    albedo=mix(albedo,vec3(.3,.29,.28),step(.965,g)*.5);                      // dark grains
    albedo+=vec3(.2)*step(.992,hash(fc+uSun.xy*40.))*step(.4,dot(n,uSun));   // glints
    albedo*=mix(.62,1.,smoothstep(0.,16.,edge));                              // contact shade round stones
    float damp=0.; for(int i=0;i<5;i++) damp=max(damp,uMoss[i]*smoothstep(15.,2.,(stoneR(stoneQ(p,i),i)-1.)*min(uS[i].z,uS[i].w))*smoothstep(.45,.6,fbm(p/9.+uB[i].y)));
    albedo=mix(albedo,vec3(.2,.31,.1)*(.8+.4*g),damp*.8);
    albedo*=1.-.1*clamp(-h0/uAmp*2.,0.,1.);                                    // furrow floors are a touch darker
  }
  float sun=max(dot(n,uSun),0.)*shadow(p,h0,uSun,260.);
  vec3 light=uAmbient*(.75+.25*n.z)+uSunColor*sun;
  if(uLamp.z>.01){
    vec3 toLamp=vec3(uLamp.xy-p,30.-h0); float far=length(toLamp); vec3 L=toLamp/far;
    float glow=uLamp.z/(1.+far*far/26000.);
    light+=vec3(1.,.6,.27)*glow*max(dot(n,L),0.)*2.6*shadow(p,h0,L,length(toLamp.xy)-10.);
  }
  vec3 color=albedo*light;
  vec2 uv=p/uSize-.5; color*=1.-.22*dot(uv,uv)*2.;
  color=pow(color*1.05,vec3(1./2.2));
  outColor=vec4(color+(hash(fc+uTime)-.5)/255.,1.);
}`;
function buildShader() {
  const S=SAND, gl=S.gl;
  const compile=(type,source) => { const shader=gl.createShader(type); gl.shaderSource(shader,source); gl.compileShader(shader); if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)); return shader; };
  const program=S.program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,SAND_VERTEX)); gl.attachShader(program,compile(gl.FRAGMENT_SHADER,SAND_FRAGMENT));
  gl.linkProgram(program); if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(program,'aPos'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  for (const name of ['uT','uSize','uDpr','uAmp','uTime','uSun','uSunColor','uAmbient','uLamp','uS','uB','uMoss']) S.uniforms[name]=gl.getUniformLocation(program,name);
  S.texture=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,S.texture);
  for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value);
}
const lampSpot = () => [world.w*0.865,world.h*0.7];
function drawSand(light,t) {
  const S=SAND, gl=S.gl, u=S.uniforms;
  const key=[Math.round(world.hour*500),light.night>0.01 ? Math.floor(t*14) : 0,S.glCanvas.width,S.glCanvas.height,...S.stones.map(s => Math.round(s.x*2)+Math.round(s.y*2)*4099+Math.round(stoneMoss(s)*300)*7)].join();
  if (!S.dirty && key===S.drawn) return;
  S.drawn=key;
  if (S.dirty) { gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,S.gw,S.gh,0,gl.RED,gl.FLOAT,S.grid); S.dirty=false; }
  gl.viewport(0,0,S.glCanvas.width,S.glCanvas.height);
  gl.uniform1i(u.uT,0); gl.uniform2f(u.uSize,world.w,world.h); gl.uniform1f(u.uDpr,S.glCanvas.width/world.w); gl.uniform1f(u.uAmp,4.6); gl.uniform1f(u.uTime,0);
  gl.uniform3fv(u.uSun,light.dir); gl.uniform3fv(u.uSunColor,light.color); gl.uniform3fv(u.uAmbient,light.ambient);
  const [lx,ly]=lampSpot(); gl.uniform3f(u.uLamp,lx,ly,light.night*(0.92+0.05*Math.sin(t*5.3)+0.03*Math.sin(t*11.1)));
  const a=new Float32Array(20), b=new Float32Array(20), moss=new Float32Array(5);
  S.stones.forEach((s,i) => { a.set([s.x,s.y,s.rx,s.ry],i*4); b.set([s.rot,s.seed,0,s.height],i*4); moss[i]=stoneMoss(s)*0.72; });
  gl.uniform4fv(u.uS,a); gl.uniform4fv(u.uB,b); gl.uniform1fv(u.uMoss,moss);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

/* ---------- The 2D layer ---------- */
function shadowOffset(light,height) {
  const flat=Math.hypot(light.dir[0],light.dir[1])||1, reach=Math.min(height*flat/Math.max(light.dir[2],0.12),height*5);
  return [-light.dir[0]/flat*reach,-light.dir[1]/flat*reach];
}
function drawLeaf(c,sprite,x,y,rot,size,squash=1) { c.save(); c.translate(x,y); c.rotate(rot); c.scale(1,squash); c.drawImage(sprite,-size,-size,size*2,size*2); c.restore(); }
function drawTop(light,t,dt) {
  const S=SAND, c=S.ctx, season=currentSeason(), unit=Math.min(world.w,world.h);
  const strength=clamp(light.sunPower+light.night*0.35,0,1)*0.42;
  c.setTransform(world.dpr,0,0,world.dpr,0,0); c.clearRect(0,0,world.w,world.h);
  const sway=Math.sin(t*0.7)*0.02+Math.sin(t*1.9)*0.012+S.gust*0.12*Math.sin(t*9);
  const px=(world.pointer.inside ? (world.pointer.x/world.w-0.5) : 0)*-7, py=(world.pointer.inside ? (world.pointer.y/world.h-0.5) : 0)*-7;
  const leafy=season===3 ? 0.06 : season===0 ? 0.7 : 1;

  /* Soft shadows are drawn small and scaled up, which blurs them. */
  const sc=S.shade.getContext('2d'), k=0.2; sc.setTransform(k,0,0,k,0,0); sc.clearRect(0,0,world.w,world.h); sc.fillStyle=sc.strokeStyle='#000';
  let [ox,oy]=shadowOffset(light,unit*0.05);
  sc.lineCap='round';
  for (const limb of S.branch.limbs) { sc.lineWidth=limb.w; sc.beginPath(); sc.moveTo(limb.x0+ox,limb.y0+oy); sc.lineTo(limb.x1+ox,limb.y1+oy); sc.stroke(); }
  for (const leaf of S.branch.anchors) if (leaf.keep<leafy) { sc.beginPath(); sc.arc(leaf.x+ox+Math.sin(t*1.3+leaf.phase)*3,leaf.y+oy,leaf.size*0.6,0,6.3); sc.fill(); }
  for (const leaf of S.falling) { const lift=Math.sin(Math.PI*clamp(leaf.t/leaf.span,0,1))*unit*0.1+4, [fx,fy]=shadowOffset(light,lift); sc.beginPath(); sc.arc(leaf.px+fx,leaf.py+fy,leaf.size*0.7,0,6.3); sc.fill(); }
  if (S.cat) { const [cx,cy]=shadowOffset(light,9); sc.save(); sc.translate(S.cat.x+cx,S.cat.y+cy); sc.rotate(S.cat.heading); sc.beginPath(); sc.ellipse(0,0,25,11,0,0,6.3); sc.fill(); sc.restore(); }
  c.globalAlpha=strength; c.imageSmoothingEnabled=true; c.drawImage(S.shade,0,0,S.shade.width,S.shade.height,0,0,S.shade.width/k,S.shade.height/k); c.globalAlpha=1;
  const dim=clamp(light.ambient[1]*1.1+light.sunPower*0.75,0.16,1), shadeLayer=`rgba(4,6,14,${1-dim})`;

  /* Leaves and pebbles lying on the sand */
  const [sx,sy]=shadowOffset(light,1.6);
  for (const leaf of S.leaves) {
    c.globalAlpha=strength*0.45; c.fillStyle='#000'; c.beginPath(); c.ellipse(leaf.x+sx,leaf.y+sy,leaf.size*0.6,leaf.size*0.5,leaf.rot,0,6.3); c.fill(); c.globalAlpha=1;
    drawLeaf(c,S.sprites[leaf.season][leaf.tone],leaf.x,leaf.y,leaf.rot,leaf.size);
  }
  for (const pebble of S.pebbles) {
    const pop=clamp((t-pebble.born)*5,0,1), r=pebble.r*(0.6+0.4*pop), [qx,qy]=shadowOffset(light,r*0.8);
    c.globalAlpha=strength*1.3; c.fillStyle='#000'; c.beginPath(); c.ellipse(pebble.x+qx,pebble.y+qy,r*1.05,r*0.85,0.4,0,6.3); c.fill(); c.globalAlpha=1;
    const shade=c.createRadialGradient(pebble.x+light.dir[0]*r*0.5,pebble.y+light.dir[1]*r*0.5,r*0.1,pebble.x,pebble.y,r*1.1), g=70+pebble.tone*70;
    shade.addColorStop(0,`rgb(${g+50},${g+48},${g+44})`); shade.addColorStop(1,`rgb(${g-30},${g-30},${g-28})`);
    c.fillStyle=shade; c.beginPath(); c.ellipse(pebble.x,pebble.y,r,r*0.82,0.4,0,6.3); c.fill();
  }
  /* The lantern */
  const [lx,ly]=lampSpot(), lit=light.night;
  c.save(); c.translate(lx,ly); c.rotate(0.3);
  c.fillStyle='#2a1f17'; c.beginPath(); c.roundRect(-17,-17,34,34,5); c.fill();
  c.fillStyle=`rgb(${mix(170,255,lit)},${mix(160,214,lit)},${mix(140,150,lit)})`; c.beginPath(); c.roundRect(-12,-12,24,24,3); c.fill();
  c.strokeStyle='#2a1f17'; c.lineWidth=2; c.beginPath(); c.moveTo(0,-12); c.lineTo(0,12); c.moveTo(-12,0); c.lineTo(12,0); c.stroke();
  c.restore();
  c.fillStyle=shadeLayer; c.globalCompositeOperation='source-atop'; c.fillRect(0,0,world.w,world.h); c.globalCompositeOperation='source-over';
  if (lit>0.02) {
    const glow=c.createRadialGradient(lx,ly,2,lx,ly,150); glow.addColorStop(0,`rgba(255,205,130,${0.75*lit})`); glow.addColorStop(0.14,`rgba(255,170,90,${0.3*lit})`); glow.addColorStop(1,'rgba(255,150,60,0)');
    c.globalCompositeOperation='lighter'; c.fillStyle=glow; c.fillRect(lx-150,ly-150,300,300); c.globalCompositeOperation='source-over';
  }

  /* The cat */
  if (S.cat) drawCat(c,S.cat,t,dim);
  /* Falling leaves */
  for (const leaf of S.falling) drawLeaf(c,S.sprites[leaf.season][leaf.tone],leaf.px,leaf.py,leaf.rot,leaf.size*(1+0.5*Math.sin(Math.PI*clamp(leaf.t/leaf.span,0,1))),0.55+0.45*Math.cos(leaf.t*4+leaf.sway));

  /* The maple branch, a little above everything else */
  c.save(); c.translate(px,py); c.rotate(sway*0.2);
  c.lineCap='round'; c.strokeStyle=`rgb(${Math.round(74*dim)},${Math.round(54*dim)},${Math.round(42*dim)})`;
  for (const limb of S.branch.limbs) { c.lineWidth=limb.w; c.beginPath(); c.moveTo(limb.x0,limb.y0); c.lineTo(limb.x1,limb.y1); c.stroke(); }
  c.filter=`brightness(${dim})`;
  for (const leaf of S.branch.anchors) if (leaf.keep<leafy) drawLeaf(c,S.sprites[season][leaf.tone],leaf.x+Math.sin(t*1.3+leaf.phase)*(2+S.gust*5),leaf.y+Math.cos(t*1.1+leaf.phase)*1.5,leaf.rot+Math.sin(t*1.7+leaf.phase)*0.12,leaf.size);
  c.filter='none'; c.restore();

  /* The rake */
  const rake=S.rake; rake.alpha+=((rake.on && S.dragStone<0 ? 1 : 0)-rake.alpha)*Math.min(1,dt*8);
  if (rake.alpha>0.01) {
    const [rx,ry]=shadowOffset(light,7), angle=Math.atan2(rake.dy,rake.dx), half=(TINES-1)*SPACING+7;
    for (const pass of [0,1]) {
      c.save(); c.globalAlpha=rake.alpha*(pass ? 1 : strength*1.2); c.translate(rake.x+(pass ? 0 : rx),rake.y+(pass ? 0 : ry)); c.rotate(angle);
      const wood=c.createLinearGradient(0,-half,0,half); wood.addColorStop(0,pass ? '#b98a55' : '#000'); wood.addColorStop(1,pass ? '#8f6438' : '#000');
      c.fillStyle=pass ? `rgb(${Math.round(150*dim)},${Math.round(108*dim)},${Math.round(64*dim)})` : '#000';
      const handle=c.createLinearGradient(0,0,unit*0.42,0); handle.addColorStop(0,c.fillStyle); handle.addColorStop(0.7,c.fillStyle); handle.addColorStop(1,'rgba(0,0,0,0)');
      c.beginPath(); c.roundRect(-5,-half,10,half*2,3); c.fill();
      c.fillStyle=handle; c.beginPath(); c.roundRect(0,-3.2,unit*0.42,6.4,3); c.fill();
      c.fillStyle=pass ? `rgb(${Math.round(96*dim)},${Math.round(66*dim)},${Math.round(38*dim)})` : '#000';
      for (let i=0;i<TINES;i++) { c.beginPath(); c.arc(0,(i-(TINES-1)/2)*SPACING*2,2.6,0,6.3); c.fill(); }
      c.restore();
    }
  }
}
function drawCat(c,cat,t,dim) {
  const body=`rgb(${Math.round(214*dim)},${Math.round(138*dim)},${Math.round(62*dim)})`, dark=`rgb(${Math.round(160*dim)},${Math.round(92*dim)},${Math.round(36*dim)})`, cream=`rgb(${Math.round(240*dim)},${Math.round(226*dim)},${Math.round(204*dim)})`;
  const stride=Math.sin(cat.walked*0.28);
  c.save(); c.translate(cat.x,cat.y); c.rotate(cat.heading);
  c.strokeStyle=body; c.lineCap='round'; c.lineWidth=6; c.beginPath(); c.moveTo(-22,0); c.bezierCurveTo(-36,stride*5,-44,-stride*9,-52,stride*7); c.stroke();
  c.fillStyle=dark; for (const [x,side] of [[13,1],[13,-1],[-14,1],[-14,-1]]) { c.beginPath(); c.ellipse(x+stride*side*(x>0 ? 5 : -5),side*9,5,3.4,0,0,6.3); c.fill(); }
  c.fillStyle=body; c.beginPath(); c.ellipse(0,0,25,11+stride*0.6,0,0,6.3); c.fill();
  c.fillStyle=dark; for (const x of [-12,-3,6]) { c.beginPath(); c.ellipse(x,0,2.2,8,0,0,6.3); c.fill(); }
  c.fillStyle=body; c.beginPath(); c.arc(27,stride*1.2,9.5,0,6.3); c.fill();
  c.beginPath(); c.moveTo(24,-8+stride); c.lineTo(31,-14+stride); c.lineTo(33,-5+stride); c.fill(); c.beginPath(); c.moveTo(24,8+stride); c.lineTo(31,14+stride); c.lineTo(33,5+stride); c.fill();
  c.fillStyle=cream; c.beginPath(); c.ellipse(34,stride*1.2,3.4,4.4,0,0,6.3); c.fill();
  c.restore();
}

/* ---------- Moving parts ---------- */
function moveRake(x,y) {
  const S=SAND, rake=S.rake;
  if (!rake.on) { rake.on=true; rake.x=x; rake.y=y; rake.tines=null; return; }
  const dx=x-rake.x, dy=y-rake.y, moved=Math.hypot(dx,dy);
  if (moved<1.2) return;
  const turn=clamp(moved/26,0.12,0.6), nx=rake.dx+(dx/moved-rake.dx)*turn, ny=rake.dy+(dy/moved-rake.dy)*turn, len=Math.hypot(nx,ny)||1;
  rake.dx=nx/len; rake.dy=ny/len; rake.x=x; rake.y=y;
  const tines=[];
  for (let i=0;i<TINES;i++) { const off=(i-(TINES-1)/2)*SPACING*2; tines.push(deflect(x-rake.dy*off,y+rake.dx*off,SPACING*1.3)); }
  if (rake.tines && moved<260) for (let i=0;i<TINES;i++) carve(rake.tines[i][0],rake.tines[i][1],tines[i][0],tines[i][1]);
  rake.tines=tines;
  for (const leaf of S.leaves) { const d=Math.hypot(leaf.x-x,leaf.y-y); if (d<SPACING*TINES+6) { leaf.x+=dx*0.85; leaf.y+=dy*0.85; leaf.rot+=moved*0.012; } }
  for (const pebble of S.pebbles) { const d=Math.hypot(pebble.x-x,pebble.y-y); if (d<SPACING*TINES) { pebble.x+=dx*0.6; pebble.y+=dy*0.6; } }
}
function stepThings(t,dt) {
  const S=SAND, unit=Math.min(world.w,world.h);
  S.gust=Math.max(0,S.gust-dt*0.6);
  for (const ring of S.rings) while (ring.done<4 && t-ring.at>0.1+ring.done*0.2) { ring.done++; carveRing(ring.x,ring.y,ring.done*SPACING*2); }
  S.rings=S.rings.filter(ring => ring.done<4);
  for (const leaf of S.falling) {
    leaf.t+=dt; const k=clamp(leaf.t/leaf.span,0,1), ease=k*k*(3-2*k), wave=(1-k)*unit*0.05;
    leaf.px=mix(leaf.x,leaf.tx,ease)+Math.sin(leaf.t*2.6+leaf.sway)*wave; leaf.py=mix(leaf.y,leaf.ty,ease)+Math.cos(leaf.t*2.1+leaf.sway)*wave*0.6; leaf.rot+=leaf.spin*dt*(1-k);
    if (k>=1) { S.leaves.push({x:leaf.tx,y:leaf.ty,rot:leaf.rot,season:leaf.season,tone:leaf.tone,size:leaf.size}); dimple(leaf.tx,leaf.ty,5,-0.12); leaf.done=true; if (S.leaves.length>40) S.leaves.shift(); }
  }
  S.falling=S.falling.filter(leaf => !leaf.done);
  if (S.gust>0.3) for (const leaf of S.leaves) { leaf.x+=dt*S.gust*26*(0.5+Math.sin(leaf.rot*7)*0.5); leaf.y+=dt*S.gust*9; leaf.rot+=dt*S.gust*1.6; }
  for (const leaf of S.leaves) if (leaf.away) { leaf.x+=dt*unit*0.55; leaf.y+=dt*unit*0.12; leaf.rot+=dt*5; }
  S.leaves=S.leaves.filter(leaf => leaf.x<world.w+60);
  const cat=S.cat;
  if (cat) {
    const speed=58*dt, targetY=cat.y+Math.sin(cat.walked*0.011+cat.wave)*0.5;
    let nx=cat.x+cat.dir*speed, ny=targetY; [nx,ny]=deflect(nx,ny,30);
    cat.heading=Math.atan2(ny-cat.y,nx-cat.x); cat.x=nx; cat.y=ny; cat.walked+=speed;
    if (cat.walked>cat.step*19) {
      cat.step++; const side=cat.step%2 ? 1 : -1, c=Math.cos(cat.heading), s=Math.sin(cat.heading), bx=cat.x-c*8-s*side*7, by=cat.y-s*8+c*side*7;
      if (stoneUnder(bx,by)<0) { dimple(bx,by,4.2,-0.42); for (const a of [-0.6,0,0.6]) dimple(bx+Math.cos(cat.heading+a)*5.5,by+Math.sin(cat.heading+a)*5.5,2.4,-0.36); }
    }
    if (cat.x<-90 || cat.x>world.w+90) S.cat=null;
  } else if (t>S.catAt) { S.catAt=t+500+Math.random()*700; if (t>30) startCat(); }
}

const SCENE = {
  id:'sand-garden', name:'Sand garden', icon:'M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l9-9',
  theme:{accent:'#e9c58a',panel:'#231e18',ink:'#f7efe2',soft:'#bdae98',line:'#e9c58a45',chip:'#40362bd9'},
  hint:TOUCH_HINT(),
  tips:['<b>Move</b> over the sand to rake it. <b>Click</b> to drop a pebble.','<b>Drag</b> a stone. New furrows curve around it, and its moss starts again.','<b>Open an app</b> and a leaf falls. <b>Close</b> it and one blows away. Switching apps brings a gust.','Wind smooths the sand over about an hour, and each new day starts freshly raked.'],
  status:[
    {label:'Season',value:() => SEASONS[currentSeason()]},
    {label:'Moss on the stones',value:() => Math.round(SAND.stones.reduce((sum,s) => sum+stoneMoss(s),0)/SAND.stones.length*100)+'%'},
    {label:'Leaves on the sand',value:() => String(SAND.leaves.length)},
  ],
  actions:[{id:'fresh',label:'Rake it fresh'},{id:'season',label:'Next season'},{id:'cat',label:'A cat walks by'}],
  init() {
    const S=SAND;
    S.glCanvas=document.createElement('canvas'); S.top=document.createElement('canvas'); stage.append(S.glCanvas,S.top);
    S.gl=S.glCanvas.getContext('webgl2',{antialias:false,alpha:false}); S.ctx=S.top.getContext('2d'); S.shade=document.createElement('canvas');
    if (!S.gl) { showNotice('This prototype needs WebGL 2, which this browser does not offer.',600); S.broken=true; return; }
    try { buildShader(); } catch (error) { console.error(error); showNotice('The sand shader failed to start on this graphics card.',600); S.broken=true; }
    S.seasonShift=getStored('season',0);
    S.sprites=LEAF_TONES.map(tones => tones.map(tone => leafSprite(tone,'#0003')));
    S.catAt=140+Math.random()*300;
    addEventListener('pagehide',saveSand);
  },
  resize() {
    const S=SAND; if (S.broken) return;
    const scale=Math.min(world.dpr,1.5);
    S.glCanvas.width=Math.round(world.w*scale); S.glCanvas.height=Math.round(world.h*scale);
    S.top.width=Math.round(world.w*world.dpr); S.top.height=Math.round(world.h*world.dpr);
    S.shade.width=Math.ceil(world.w*0.2); S.shade.height=Math.ceil(world.h*0.2);
    S.cell=Math.max(2,world.w/820); S.gw=Math.round(world.w/S.cell); S.gh=Math.round(world.h/S.cell); S.cell=world.w/S.gw;
    const old=S.grid, ow=S.gw0, oh=S.gh0;
    if (old && ow===S.gw && oh===S.gh) return;
    if (old) saveThings(S.size[0],S.size[1]);                       // keeps stones, pebbles and leaves in place across a resize
    S.grid=new Float32Array(S.gw*S.gh); S.chunkAt=new Float64Array(24).fill(S.simClock);
    S.size=[world.w,world.h];
    layoutStones(); buildBranch();
    if (old) { for (let j=0;j<S.gh;j++) for (let i=0;i<S.gw;i++) S.grid[j*S.gw+i]=old[Math.min(oh-1,Math.floor(j*oh/S.gh))*ow+Math.min(ow-1,Math.floor(i*ow/S.gw))]; S.dirty=true; }
    else if (!loadSand()) freshPattern();
    S.gw0=S.gw; S.gh0=S.gh; S.rake.on=false;
  },
  frame(t,dt) {
    const S=SAND; if (S.broken) return;
    const light=sandLight();
    stepThings(t,dt); ageSand(dt);
    drawSand(light,t); drawTop(light,t,dt);
    if (t>S.saveAt) { S.saveAt=t+6; saveSand(); }
  },
  move(x,y) {
    const S=SAND;
    if (S.dragStone>=0) { const stone=S.stones[S.dragStone]; stone.x=clamp(x-S.press.ox,stone.rx,world.w-stone.rx); stone.y=clamp(y-S.press.oy,stone.ry,world.h-stone.ry); S.press.moved=9; return; }
    if (S.press) S.press.moved+=Math.hypot(x-S.press.lx,y-S.press.ly), S.press.lx=x, S.press.ly=y;
    if (TOUCH && !world.pointer.down) return;
    if (stoneUnder(x,y)>=0) { S.rake.on=false; touch.style.cursor='grab'; return; }
    touch.style.cursor='none';
    moveRake(x,y);
  },
  down(x,y,button) {
    const S=SAND; if (button!==0) return;
    const hit=stoneUnder(x,y);
    S.press={x,y,lx:x,ly:y,moved:0,ox:0,oy:0};
    if (hit>=0) { S.dragStone=hit; S.press.ox=x-S.stones[hit].x; S.press.oy=y-S.stones[hit].y; S.rake.on=false; touch.style.cursor='grabbing'; }
    else if (TOUCH) { S.rake.on=false; moveRake(x,y); }
  },
  up(x,y) {
    const S=SAND, press=S.press; S.press=null;
    if (S.dragStone>=0) { if (press.moved) { S.stones[S.dragStone].moved=world.days; announce('The stone settles in its new place'); } S.dragStone=-1; touch.style.cursor='grab'; return; }
    if (press && press.moved<6) dropPebble(x,y);
    if (TOUCH) S.rake.on=false;
  },
  leave() { SAND.rake.on=false; if (SAND.dragStone>=0) SAND.dragStone=-1; },
  app(id,kind) {
    const S=SAND;
    if (kind==='open') dropLeaf(true);
    else if (kind==='focus') { S.gust=1; }
    else if (kind==='close') { const leaf=S.leaves.find(l => !l.away); if (leaf) leaf.away=true; S.gust=0.6; }
  },
  action(id) {
    const S=SAND;
    if (id==='fresh') { freshPattern(); announce('The sand is raked fresh'); }
    else if (id==='season') { S.seasonShift=(S.seasonShift+1)%4; store('season',S.seasonShift); }
    else if (id==='cat' && !S.cat) startCat();
  },
  skip() { ageSand(0); },
};
function TOUCH_HINT() {
  return matchMedia('(pointer: coarse)').matches
    ? '<b>Drag</b> to rake the sand · <b>tap</b> to drop a pebble · <b>drag</b> a stone · the <b>leaf button</b> has time and seasons'
    : '<b>Move</b> to rake the sand · <b>click</b> to drop a pebble · <b>drag</b> a stone · open an app and a leaf falls · the <b>leaf button</b> has time and seasons';
}
