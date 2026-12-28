/*cut [["const pGeo=X.prog(","const pGeo=[].concat("],["const pLit=X.prog(","const pLit=[].concat("],["const pComp=X.prog(","const pComp=[].concat("],["const pPt=X.prog(","const pPt=[].concat("],["vec2 D=k.ba,A=vec2(asp,1.);","vec2 D=k.ba*zk,A=vec2(asp,1.);"],["uniform float asp,flash,fov;","uniform float asp,flash,fov,zk;"],["src:`vec4 m=texture(m0,uv),","src:`{vec2 eb=min(uv,1.-uv);k*=1.-exp(-min(eb.x*asp,eb.y)*70.)*min(1.,dt*25.);}vec4 m=texture(m0,uv),"]]*/
/* Smoke dragon: the scene's whole smoke chain (body mask, fluid that carries and tears it, lit smoke) with its own flight rules, over a plain background */
const assets=[
 {id:'smoke-dragon',name:'Smoke dragon',motions:['Cruise','Chase the pearl','Circle','Breathe fire','Startled dash'],r:3.45,c:[0,2.75,-.9],yaw:.7,pitch:.10,fov:.84},
 {id:'dragon-pearl',name:'Dragon pearl',pearl:1,motions:['Float','Burst into sparks'],r:.95,c:[0,2.75,-.9],yaw:.7,pitch:.05,fov:.84}];
/*----*/
let A=null,sz='',mt=0,mode0='',tt=2,g0=null,ex=null,pBg=null,pDot=null,pq=null,e0=null,scr0=null,lastCam=null,wait=0,want=null,gulp=0,pop=1,q0=[0,2.75,-.9],wob=0;
const C0=[0,2.75,-.9];
function init(){g0=X.fbo(4,4,16);pBg=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D sm;uniform vec3 bg;uniform float pl;void main(){vec4 s=texture(sm,uv);s.a=1.-pow(1.-min(s.a,1.),1.+pl*2.4);/* flames hide a pale background, or they would drown in it */s.a=max(s.a,pl*.92*smoothstep(.12,.9,(s.r-s.b)-.25*s.a));o=vec4(bg*(1.-s.a)+s.rgb,1);}`);
 /* the scene's light point, with enough body to be seen on a pale background too */
 pDot=X.prog(`#version 300 es
in vec2 p;in vec4 a;in vec4 b;out vec2 q;out vec4 k;uniform float asp;void main(){q=p;k=b;gl_Position=vec4((a.xy+p*a.z/vec2(asp,1.))*2.-1.,0,1);}`,HEAD+`in vec2 q;in vec4 k;out vec4 o;uniform float pl;void main(){float r=dot(q,q);if(r>1.)discard;float g=exp(-r*9.)*1.2+exp(-r*2.5)*.12*(1.-r);vec3 h=k.rgb/max(max(k.r,max(k.g,k.b)),1e-3);float c=clamp(max(k.r,max(k.g,k.b))*g*.5,0.,1.),a=clamp(sqrt(c)*1.05-.06,0.,1.);o=mix(vec4(k.rgb*g,clamp(k.a*smoothstep(.0,1.1,g*1.6),0.,1.)),vec4(mix(h*h*.62,vec3(3.),smoothstep(.70,1.,c))*a,a),pl);}`,['p','a','b']);
 pq=X.mesh([[2,new Float32Array([-1,-1,1,-1,-1,1,1,1])],[4,new Float32Array(2400),2],[4,new Float32Array(2400),2]])}
/* the scene's free flight, started long before so that the body already lies along its path */
const start0=start;
function go(a){if(!g0)init();A=a;mt=0;mode0='';parts=[];fire=inh=0;jaw=.1;scare=0;ember=1;gulp=0;wait=0;pop=1;sz='';lastCam=null;q0=[...C0];pearl=null;E.ptr.in=false;
 if(!a.pearl){if(!dm)dm=build();cam=undefined;hd=null;start0();tt=2;for(let i=0;i<30;i++)spine(tt,1/60)}}
/* steering lines of the scene's move(), with the thing it follows chosen by the motion instead of the pointer. The posts of the courtyard are gone, a soft wall keeps it in the middle */
function fly(t,dt,m){let w=idle(t),mx=2.7;
 if(m==='Chase the pearl'&&want){w=want;mx=5}
 else if(m==='Circle'){w=V.add([0,2.9,-.9],[2.0*cos(t*1.1),1.05*sin(t*1.35),2.0*sin(t*1.1)]);mx=3.4}
 scare-=dt;if(scare>0)mx=6;if(fire>.05||inh>.05)mx=.9;let d=V.sub(w,hp),l=V.len(d)||1,a=V.sub(V.mul(d,1/l*mx),hv);const al=V.len(a),am=scare>0?3:5.2;if(al>am)a=V.mul(a,am/al);
 const o=V.sub(hp,C0),R=hypot(o[0]/3.7,o[1]/1.95,o[2]/2.9);if(R>1){a[0]-=o[0]*(R-1)*14;a[1]-=o[1]*(R-1)*22;a[2]-=o[2]*(R-1)*14}
 hv=V.add(hv,a,dt*1.7);const sp=V.len(hv);if(sp>7)hv=V.mul(hv,7/sp);hp=V.add(hp,hv,dt);ph+=dt*(1.6+V.len(hv)*.55);const s=V.norm(hv),side=V.norm(V.cross(s,[0,1,.2])),up=V.cross(side,s),amp=.20+.05*V.len(hv),q=V.add(V.add(hp,up,sin(ph)*amp),side,cos(ph*.7)*amp*.8);
 if(!path.length||V.len(V.sub(q,path[0]))>.035){path.unshift(q);if(path.length>900)path.length=900}}
const burst=(q,k,n)=>{for(let i=0;i<n;i++){const a=rnd(TAU),v=rnd(.05,.5)*k;spark(q[0],q[1],cos(a)*v,sin(a)*v,rnd(.6,1.6),[.5,.8,1.4],rnd(.003,.007)*min(k,1.6))}};
function frame(S){const dt=S.dt,t=S.t,m=S.motion;mt+=dt;if(m!==mode0){mode0=m;mt=0;wait=0}W=S.W;H=S.H;asp=S.asp;cam={...S.cam};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 const key=W+'x'+H;if(sz!==key){sz=key;[md,smk,hdr,sf1,sf2,ex].forEach(x=>x&&x.free());md=smk=sf1=sf2=ex=null;hdr=X.fbo(W,H,16);C.size(W,H);if(!A.pearl){md=X.mrt(W,H,['16','16'],true);smk=X.fbo(W,H,16);const vh=min(260,round(250/max(asp,1)*1.5));FL.resize(asp,vh,min(1080,H));sf1=X.fbo(vh*asp,vh,16);sf2=X.fbo(vh*asp,vh,16);warm=50}}
 const pale=S.bg[1],bg=S.bgLin(1),draw=(pa,pb)=>{const n=min(600,pa.length/4);if(!n)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);pq.put(1,new Float32Array(pa.slice(0,2400)));pq.put(2,new Float32Array(pb.slice(0,2400)));X.to(hdr);pDot.use({asp,pl:smooth(.55,.85,pale)});pq.draw(n,gl.TRIANGLE_STRIP);gl.disable(gl.BLEND)},op=smooth(.55,.85,pale);
 const sparks=()=>{const pa=[],pb=[];parts=parts.filter(o=>{o.l-=dt;if(o.l<=0)return false;const w=o.p+t*2;o.vx+=(sin(w*1.7+o.y*30)*.12-o.vx*.8)*dt;o.vy+=(.05+cos(w+o.x*30)*.08-o.vy*.6)*dt;o.x+=o.vx*dt/asp;o.y+=o.vy*dt;const k=min(1,o.l*3)*(.6+.4*sin(t*20+o.p*9)),b=mix(4,.75,op);pa.push(o.x,o.y,o.s*1.5,0);pb.push(o.c[0]*k*b,o.c[1]*k*b,o.c[2]*k*b,.25*k);return true});draw(pa,pb)};
 const gl0=A.pearl?.22:.6,orb=(p,k)=>{const q=proj(p),f=k*(.9+.1*sin(t*9)),s=.4/q[2];return[[q[0],q[1],s*3.6,0,q[0],q[1],s*1.1,0],[.45*f*gl0,.8*f*gl0,1.6*f*gl0,.2*k,5*f*gl0,8*f*gl0,13*f*gl0,.9*k]]};
 if(A.pearl){let k=1;if(m!=='Float'){const p=mt%3.6;if(p>=1&&p-dt<1||mt===0&&0){const q=proj(q0);burst(q,2.2,60)}k=p<1?1+.25*smooth(.5,1,p):smooth(1.9,3.1,p)}pop+=(k-pop)*(1-exp(-dt*(k<pop?30:8)));q0=V.add(C0,[.12*sin(t*1.05),.10*sin(t*1.6)-.02*sin(t*.7),0]);X.to(hdr);gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT);if(pop>.01){const[a,b]=orb(q0,pop);draw(a,b)}sparks();gl.clearColor(0,0,0,0);C.out(hdr,t,{...S.film,bl:.05});return}
 /* ---- what the motion asks for ---- */
 let blow=0;if(m==='Chase the pearl'){if(!pearl&&(wait-=dt)<0){let far=null,fd=0;for(let i=0;i<7;i++){const a=i/7*TAU+tt,p=V.add(C0,[2.6*cos(a),rnd(-.8,1.1),1.9*sin(a)]),q=V.len(V.sub(p,hp));if(q>fd){fd=q;far=p}}pearl={p:far,l:9,a:rnd(TAU),k:0}}if(pearl){pearl.a+=dt*.55;pearl.l-=dt;pearl.k=min(1,pearl.k+dt*2);pearl.p=V.add(pearl.p,[sin(t*2.1)*.25*dt+cos(pearl.a)*.5*dt,(sin(t*1.6)*.3)*dt,sin(pearl.a)*.5*dt]);want=pearl.p}}else if(pearl){pearl.k-=dt*2.5;if(pearl.k<=0)pearl=null}
 if(m==='Breathe fire'){const p=mt%5.2;if(p>.5&&p<1.4)inh=min(1,inh+dt*1.5);blow=p>=1.4&&p<3.1?1:0}if(m==='Startled dash'&&mt%4.2-dt<=.3&&mt%4.2>.3){scare=.9;hv=V.add(hv,V.norm(V.add(V.mul(V.norm(V.cross(hv,[0,1,0])),pick([-1,1])),[0,rnd(-.3,.6),0])),4.6)}
 if(gulp>0){gulp-=dt;blow=max(blow,smooth(0,.25,gulp)*smooth(1.7,1.45,gulp));inh=max(inh,.6*smooth(0,.4,gulp))}fire=blow>fire?min(blow,fire+dt*5):max(0,fire-dt*2.2);if(!(m==='Breathe fire'&&mt%5.2>.5&&mt%5.2<3.1))inh=max(0,inh-dt*1.6);
 /* ---- flight, head, breath: as in the scene ---- */
 tt+=dt;const n=max(1,ceil(dt/.02));for(let i=0;i<n;i++)fly(tt-dt+dt*(i+1)/n,dt/n,m);const sn=spine(tt,dt),h0=sn.S[0];let look=V.norm(V.sub(sn.S[0],sn.S[3]));if(m==='Chase the pearl'&&pearl){const aim=V.norm(V.sub(pearl.p,h0));look=V.norm(V.mix(look,aim,clamp(.55+V.dot(aim,look)*.6)*.75))}else look=V.norm(V.add(look,m==='Breathe fire'?[0,.12-look[1]*.8,0]:[0,0,.25]));hd=V.norm(V.mix(hd||look,look,1-exp(-dt*(inh>.1?9:5))));
 const rt=V.norm(V.cross([.12*sin(tt*.7),1,0],hd)),hu=V.cross(hd,rt),HF=new Float32Array([...rt,...hu,...hd]);jaw+=(clamp(.10+.07*sin(tt*1.3)+inh*.42+fire*.5+(pearl?.25:0),0,.95)-jaw)*(1-exp(-dt*9));blink-=dt;if(blink<-.12)blink=rnd(2,6);const eyeB=(blink<0?.08:1)*mix(1,.55,op>.5?1:0);
 const mouth=V.add(V.add(h0,hd,.78),hu,-.12-.1*jaw),mp=proj(mouth),me2=proj(V.add(mouth,hd,.5));let jd=[(me2[0]-mp[0])*asp,me2[1]-mp[1]];const jl=hypot(...jd)||1;jd=jd.map(v=>v/jl);const reach=clamp(jl*2.6,.16,.62),fl=1+.25*sin(t*31)+.18*sin(t*47.3),fp=V.add(mouth,hd,.9),fc=V.mul([1,.40,.11],fire*6.5*fl+inh*.5);
 if(pearl&&m==='Chase the pearl'&&(V.len(V.sub(pearl.p,h0))<.9||pearl.l<0)){if(pearl.l>0){gulp=1.7;ember=2.3}burst(proj(pearl.p),1,50);pearl=null;wait=2.2}ember+=(1-ember)*(1-exp(-dt*.5));
 const Z=Array(NL*3).fill(0),g={g0,R:[W,H],B:cam.m,eye:cam.e,fov,asp,T:t,keyD:S.sun,keyC:V.mul([1,.96,.90],mix(3.3,2.7,op)),sky:[.52,.57,.66],LP:LP.flat(),LC:Z,L2:Array(NL*2).fill(-9),fp,fc,dp:sn.S[8],dc:V.mul([1,.30,.06],(ember-1)*.22+.05+fire*.8),f2:proj(fp).slice(0,2),flash:0,sm1:0,sm2:0};
 X.to(md);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);pDra.use({...g,SP:sn.SP,SU:sn.SU,SV:sn.SV,HF,hv,jaw,emb:ember*(.8+.2*sin(t*1.1))+fire,inh:max(inh*.8,fire),eyeB});dm[0].draw();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);dm[1].draw();gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 /* turning the view must not smear the smoke: old smoke fades away at once while the camera moves */
 const cm=lastCam?V.len(V.sub(cam.e,lastCam))/V.len(V.sub(cam.e,C0)):0;lastCam=cam.e;if(cm>.15)FL.clear();const cut=cm>.0005?min(1,cm*14):0;
 const un={T:t,m0:md.t[0],m1:md.t[1],P:[0,0,.085,0],Pv:[0,0],rg:Array(16).fill(0),jt:[mp[0],mp[1],reach,fire],jd,src4:Array(32).fill(0),cl:0,shed:.42+.6*fire,ddis:.02+cut*30,vdis:.1+cut*30};
 if(warm){for(let i=0;i<warm;i++)FL.step(1/40,un);warm=0}if(dt>2e-4||cut){const ns=clamp(ceil(dt/.017),1,2);for(let i=0;i<ns;i++)FL.step(max(dt,cut?.016:0)/ns,un)}
 X.to(sf1);pBlur.use({t:FL.dye,d:[1.2/sf1.w,0]});X.tri();X.to(sf2);pBlur.use({t:sf1,d:[0,1.2/sf1.h]});X.tri();
 const kx=V.dot(S.sun,cam.r),ky=V.dot(S.sun,cam.up),kl=hypot(kx,ky)||1;X.to(smk);pSm.use({...g,zk:/* seen from close by, the same wind would tear the body to shreds */min(1,S.zoom*S.zoom),keyC:V.mul(g.keyC,mix(1,.13,op)),sky:V.mul(g.sky,mix(1,.20,op)),m0:md.t[0],m1:md.t[1],dye:FL.dye,soft:sf2,kd:[kx/kl*.9/asp,ky/kl*.9]});X.tri();X.to(hdr);pBg.use({sm:smk,bg,pl:op});X.tri();
 if(fire>.2)for(let i=0;i<5;i++)if(Math.random()<dt*60){const a=atan2(jd[1],jd[0])+rnd(-.3,.3),v=rnd(.3,.9);spark(mp[0],mp[1],cos(a)*v,sin(a)*v,rnd(.5,1.7),[2.6,1,.25],rnd(.0015,.004))}if(Math.random()<dt*20){const q=proj(sn.S[floor(rnd(NB*.9))]);spark(q[0],q[1],rnd(-.03,.03),rnd(.0,.06),rnd(.6,1.8),[1.5,.4,.08],rnd(.0014,.003))}
 if(inh>.1&&fire<.1)for(let i=0;i<4;i++)if(Math.random()<dt*60){const a=rnd(TAU),r=rnd(.12,.26);spark(mp[0]+cos(a)*r/asp,mp[1]+sin(a)*r,-cos(a)*r*1.8,-sin(a)*r*1.8,.5,[1.6,.6,.18],rnd(.0014,.003))}
 if(cut)parts=[];sparks();if(pearl&&pearl.k>0){const[a,b]=orb(pearl.p,pearl.k);draw(a,b)}gl.clearColor(0,0,0,0);C.out(hdr,t,{...S.film,bl:.03})}
let warm=0;
return{assets,start:go,frame};
