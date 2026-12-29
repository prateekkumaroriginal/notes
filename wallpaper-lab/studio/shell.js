/* The asset viewer: every moving thing from the scenes, alone on a plain background. Each scene file is loaded as it is; studio/<scene>.js runs inside it,
   takes its models, motion and materials, and hands back {assets, start(asset), frame(S)}. */
const IC={prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',pause:'M8 5v14M16 5v14',play:'M7 4.5v15l12-7.5z',step:'M6 5v14l9-7zM18.500 5v14',spin:'M20.500 12.500c0 2-3.800 3.600-8.500 3.600s-8.500-1.600-8.500-3.600S7.300 8.900 12 8.900c2.600 0 4.900.500 6.500 1.300M19 6v4.300h-4.300M12 12.500v.01',home:'M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5',grid:'M4 9h16M4 15h16M9 4v16M15 4v16',full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',list:'M4 6h16M4 12h16M4 18h16'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`,$=s=>document.querySelector(s);
const fit=()=>{},RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mute={on:false,live:false,set(){},fade(){},tone(){},hiss(){}};
/* film curve of Cine.out, so a wanted screen colour can be turned back into scene light */
const film=v=>{v*=1.35;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return pow(clamp(v*1.0),1/2.2)};
const unfilm=y=>{let a=0,b=60;for(let i=0;i<40;i++){const m=(a+b)/2;film(m)<y?a=m:b=m}return a};
const BG={dark:[.075,.085,.105],grey:[.46,.475,.49],light:[.93,.935,.94]};
const st={play:!RM,speed:1,spin:false,bg:'dark',grid:false,light:35,yaw:0,pitch:.14,zoom:1,pan:[0,0]};
/* ground: soft shadow from the light's depth map, and an optional grid that runs under the feet */
const floors=new Map(),groundPass=(X,g)=>{let p=floors.get(X);if(!p)floors.set(X,p=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D smp;uniform vec3 eye,sX,sY,sL,sC,bg;uniform mat3 B;uniform vec2 R,scroll;uniform float fov,srad,rad,grid,zo;
 void main(){o=vec4(bg,1);vec3 d=B*vec3((uv-.5)*vec2(R.x/R.y,1.)*fov,1.);float t=-eye.y/d.y;if(t<0.)discard;vec3 p=eye+d*t;float r=length(p.xz-vec2(0.,zo))/rad,f=smoothstep(1.,.35,r);if(f<=0.)discard;
  vec3 e=p-sC;float z=dot(e,sL)+.008,s=0.,a=h21(gl_FragCoord.xy)*6.283;for(int i=0;i<24;i++){float k=sqrt((float(i)+.5)/24.),b=float(i)*2.39996+a;vec2 u=(vec2(dot(e,sX),dot(e,sY))+vec2(cos(b),sin(b))*k*srad*.022)/srad*.5+.5;s+=(min(u.x,u.y)<.004||max(u.x,u.y)>.996)?1.:step(texture(smp,u).r,z);}s/=24.;
  float g=0.;if(grid>.5){vec2 q=(p.xz-vec2(0.,zo)+scroll)/(rad*.14),w=fwidth(q),l=abs(fract(q-.5)-.5)/max(w,1e-5);g=max(1.-min(l.x,1.),1.-min(l.y,1.))*smoothstep(.5,.15,max(w.x,w.y));}
  vec3 c=bg+(bg.g<.5?bg*2.2+.012:-bg*.35)*g*f*.5;o=vec4(c*mix(1.,.38,(1.-s)*f),1);}`));X.gl.disable(X.gl.DEPTH_TEST);p.use(g);X.tri();X.gl.enable(X.gl.DEPTH_TEST)};
const stageEl=$('#stage'),items=[];const GROUPS=SCENES.map(S=>({S,label:S.name,studio:null,E:null,el:null,used:0}));
/* the list is written at build time so it can be shown before any scene starts */
CATALOG.forEach(([scene,L])=>L.forEach(a=>items.push({...a,g:GROUPS.find(g=>g.label===scene),scene})));
let cur=null,motion='',t=0,want=null;
const pars=()=>({W:max(2,round(stageEl.clientWidth*min(devicePixelRatio||1,2))),H:max(2,round(stageEl.clientHeight*min(devicePixelRatio||1,2)))});
function boot(g){if(g.studio)return;const el=document.createElement('div');el.className='gl';stageEl.append(el);const timers=[];g.el=el;g.timers=timers;
 const E={get W(){return stageEl.clientWidth},get H(){return stageEl.clientHeight},D:min(devicePixelRatio||1,2),hour:12,ptr:{x:0,y:0,in:false,down:false,vx:0,vy:0,moved:false,still:0,sp:0},stage:el,snd:mute,canvas(){const c=document.createElement('canvas');el.append(c);g.cv=c;return c},later(s,f){timers.push([s,f])}};g.studio=g.S.make(E).studio;
 /* at most three scenes stay loaded: each has its own graphics memory */const live=GROUPS.filter(q=>q.studio&&q!==g).sort((a,b)=>a.used-b.used);while(live.length>2){const q=live.shift();q.cv.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext();q.el.remove();q.studio=q.el=q.cv=null}}
function show(it,m){want=null;$('#busy').hidden=!!it.g.studio;$('#err').hidden=true;cur=it;motion=m&&it.motions.includes(m)?m:it.motions[0];ui();history.replaceState(null,'','#'+it.id);
 const go=()=>{try{boot(it.g);it.g.used=performance.now();const a=it.g.studio.assets.find(a=>a.id===it.id);it.a=a;it.g.studio.start(a);Object.assign(st,{yaw:a.yaw??.7,pitch:a.pitch??.14,zoom:1,pan:[0,0]});for(const g of GROUPS)if(g.el)g.el.hidden=g!==it.g;t=0;ready=it;draw(1e-4)}catch(e){console.error(e);$('#err').textContent=it.name+' could not start: '+e.message;$('#err').hidden=false}$('#busy').hidden=true};
 if(it.g.studio)go();else{want=go;setTimeout(()=>requestAnimationFrame(()=>want===go&&go()),40)}}
let ready=null;
function draw(dt){const it=ready;if(!it||it!==cur)return;const{W,H}=pars(),g=it.g,a=it.a;if(g.cv.width!==W||g.cv.height!==H){g.cv.width=W;g.cv.height=H}
 for(let i=g.timers.length;i--;){g.timers[i][0]-=dt;if(g.timers[i][0]<=0)g.timers.splice(i,1)[0][1]()}
 const fov=a.fov??.5,asp=W/H,pad=PADS(),fw=clamp(1-(pad.l+pad.r)/stageEl.clientWidth,.3,1),fh=clamp(1-(pad.t+pad.b)/stageEl.clientHeight,.3,1);
 const dist=a.r*(FIT[a.id]||1)/(fov*.5)/min(fh,asp*fw/1.35)*1.08*st.zoom,cy=cos(st.pitch),dir=[sin(st.yaw+.0)*cy*1,sin(st.pitch),-cos(st.yaw)*cy];
 let c=a.c||[0,0,0],e=V.add(c,dir,dist),b=camBasis(e,c);/* the free part of the window is not in its middle */const sx=(pad.l-pad.r)/2/stageEl.clientHeight*fov*dist+st.pan[0],sy=(pad.b-pad.t)/2/stageEl.clientHeight*fov*dist+st.pan[1];const o=V.add(V.mul(b.r,-sx),b.up,-sy);e=V.add(e,o);if(a.ground)e[1]=max(e[1],.01);
 const la=st.light/180*PI+st.yaw*0,el=.82,sun=V.norm([sin(la)*cos(el),sin(el),-cos(la)*cos(el)]),lin=BG[st.bg].map(unfilm);
 g.studio.frame({W,H,asp,fov,cam:{e,...b},c,sun,t,dt,motion,grid:st.grid?1:0,bg:BG[st.bg],bgLin:(ex=1)=>lin.map(v=>v/ex),dark:st.bg==='dark',floor:groundPass,film:{ex:1,bl:.012,vig:0,ca:0,sharp:.22,sat:1.06,grain:0},zoom:st.zoom})}
const PADS=()=>{const s=innerWidth<760;return s?{l:0,r:0,t:60,b:$('#dock').offsetHeight+12}:{l:$('#list').offsetWidth+16,r:0,t:20,b:$('#dock').offsetHeight+24}};
/* ---------- controls ---------- */
$('#list').innerHTML=CATALOG.map(([s,L])=>`<h2>${s}</h2><ul>${L.map(a=>`<li><button data-id="${a.id}"><i style="${THUMBS[a.id]!==undefined?`background-position:${THUMBS[a.id]%10/9*100}% ${Math.floor(THUMBS[a.id]/10)/max(1,ROWS-1)*100}%`:'background:none'}"></i>${a.name}</button></li>`).join('')}</ul>`).join('');
$('#list').addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(items.find(i=>i.id===b.dataset.id))});
function ui(){const set=(id,n,l,p)=>{const b=$('#'+id);if(n)b.innerHTML=icon(n);b.title=l;b.setAttribute('aria-label',l);if(p!==undefined)b.setAttribute('aria-pressed',p)};
 set('play',st.play?'pause':'play',st.play?'Pause (space)':'Play (space)');set('spin','spin',st.spin?'Stop turning':'Turn slowly',st.spin);set('grid','grid',st.grid?'Hide ground grid':'Show ground grid',st.grid);$('#grid').hidden=!cur?.ground;
 for(const b of document.querySelectorAll('#bg button'))b.setAttribute('aria-pressed',b.dataset.v===st.bg);document.documentElement.dataset.bg=st.bg;
 $('#speed').value=st.speed;$('#speedO').textContent=st.speed.toFixed(2).replace(/0$/,'')+'×';$('#light').value=st.light;for(const i of[$('#speed'),$('#light')])i.style.setProperty('--p',(i.value-i.min)/(i.max-i.min)*100+'%');
 if(!cur)return;$('#name').textContent=cur.name;$('#from').textContent=cur.scene+(cur.note?' · '+cur.note:'');document.title=cur.name+' · Animated assets';
 $('#motions').innerHTML=cur.motions.map(m=>`<button data-m="${m}" aria-pressed="${m===motion}">${m}</button>`).join('');$('#motions').hidden=cur.motions.length<2;
 for(const b of document.querySelectorAll('#list button')){const on=b.dataset.id===cur.id;b.setAttribute('aria-current',on);if(on)b.scrollIntoView({block:'nearest',inline:'nearest'})}}
const step=d=>show(items[(items.indexOf(cur)+d+items.length)%items.length]);
const acts={prev:()=>step(-1),next:()=>step(1),play(){st.play=!st.play},step(){st.play=false;t+=1/30;draw(1/30)},spin(){st.spin=!st.spin},grid(){st.grid=!st.grid},home(){gl_.y=gl_.p=gl_.z=0;Object.assign(st,{yaw:cur.a?.yaw??.7,pitch:cur.a?.pitch??.14,zoom:1,pan:[0,0],spin:false,light:35})},full(){document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{})}};
for(const[k,n,l]of[['prev','prev','Previous (up arrow)'],['next','next','Next (down arrow)'],['step','step','One frame forward (.)'],['home','home','Reset view (R)'],['full','full','Full screen (F)']]){const b=$('#'+k);b.innerHTML=icon(n);b.title=l;b.setAttribute('aria-label',l)}
$('#dock').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m){motion=b.dataset.m}else if(b.dataset.v)st.bg=b.dataset.v;else acts[b.id]?.();ui();if(!st.play&&!b.dataset.m)draw(1e-4);if(b.dataset.m&&!st.play){st.play=true;ui()}});
$('#speed').addEventListener('input',e=>{st.speed=+e.target.value;ui()});$('#light').addEventListener('input',e=>{st.light=+e.target.value;ui();if(!st.play)draw(1e-4)});
for(const i of document.querySelectorAll('input'))i.addEventListener('pointerup',()=>i.blur());
/* turning by hand: the view glides after the pointer and runs out softly when let go */const gl_={y:0,p:0,z:0,vy:0,vp:0,t:0},glide=d=>{if(abs(gl_.y)+abs(gl_.p)+abs(gl_.z)<2e-4)return false;const k=1-exp(-d*20),r=pts.size?k:1-exp(-d*7);st.yaw+=gl_.y*r;gl_.y*=1-r;st.pitch=clamp(st.pitch+gl_.p*r,cur.ground?.0:-1.45,1.45);gl_.p*=1-r;st.zoom=clamp(st.zoom*exp(gl_.z*k),.12,4);gl_.z*=1-k;return true};
const pts=new Map();let pd=0;const redraw=()=>{if(!st.play)draw(1e-4)};
stageEl.addEventListener('pointerdown',e=>{stageEl.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);st.spin=false;pd=0;Object.assign(gl_,{y:0,p:0,vy:0,vp:0,t:performance.now()});ui()});
stageEl.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;if(pts.size>1){const[a,b]=[...pts.values()],d=hypot(a[0]-b[0],a[1]-b[1]);if(pd)st.zoom=clamp(st.zoom*pd/d,.12,4);pd=d}else if(e.shiftKey||e.buttons===4){const k=(cur.a?.r||1)*2.2*st.zoom/stageEl.clientHeight;st.pan[0]+=dx*k;st.pan[1]-=dy*k}else{const n=performance.now(),d=max(4,n-gl_.t);gl_.t=n;gl_.y+=dx*.008;gl_.p+=dy*.006;const k=min(1,d/50);gl_.vy+=(dx*8/d-gl_.vy)*k;gl_.vp+=(dy*6/d-gl_.vp)*k;return}redraw()});
for(const k of['pointerup','pointercancel'])stageEl.addEventListener(k,e=>{if(pts.delete(e.pointerId)&&!pts.size&&!RM&&performance.now()-gl_.t<60){gl_.y+=clamp(gl_.vy*.16,-1.4,1.4);gl_.p+=clamp(gl_.vp*.12,-.5,.5)}pd=0});
stageEl.addEventListener('wheel',e=>{e.preventDefault();gl_.z+=e.deltaY*(e.ctrlKey?.01:.0015)},{passive:false});
addEventListener('keydown',e=>{if(e.target.matches('input')||e.metaKey||e.ctrlKey||e.altKey)return;const k={' ':'play',ArrowUp:'prev',ArrowDown:'next','.':'step',r:'home',f:'full',g:'grid'}[e.key];if(k){e.preventDefault();if(e.repeat&&k==='play')return;acts[k]();ui();redraw();return}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const M=cur.motions,i=M.indexOf(motion);motion=M[(i+(e.key==='ArrowRight'?1:-1)+M.length)%M.length];ui()}});
new ResizeObserver(redraw).observe(stageEl);
let lt=0;requestAnimationFrame(function loop(n){requestAnimationFrame(loop);if(n-lt<12)return;const d=min(.05,(n-lt)/1000);lt=n;if(!ready||ready!==cur||HOLD.on)return;if(st.spin)st.yaw+=d*.5;const mv=glide(d);if(st.play&&st.speed>0){t+=d*st.speed;draw(d*st.speed)}else if(st.spin||mv)draw(1e-4)});
const HOLD={on:false};
/* for checks and for making the thumbnails: draw exact moments, return the picture */
window.__STUDIO={items,FIT,get cur(){return cur?.id},st,show,get ready(){return ready===cur&&!!ready},hold(v){HOLD.on=v},run(s,m,dt=1/60){if(m)motion=m;for(let i=0;i<s/dt;i++){t+=dt;draw(dt)}ui()},shot(){draw(1e-4);return cur.g.cv.toDataURL('image/png')},pads:null};
show(items.find(i=>i.id===decodeURIComponent(location.hash.slice(1)))||items[0]);
addEventListener('hashchange',()=>{const i=items.find(i=>i.id===decodeURIComponent(location.hash.slice(1)));if(i&&i!==cur)show(i)});
