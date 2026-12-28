/*cut [["const pGeo=X.prog(VS,","const pGeo=((...a)=>0)(VS,"],["const pLit=X.prog(VS,","const pLit=((...a)=>0)(VS,"],["const pComp=X.prog(VS,","const pComp=((...a)=>0)(VS,"],["dot(vec3(O.x,O.y,0.)-eye,B[2])","dot(-eye,B[2])"],["(z.z/20.*2.-1.)*z.z","(z.z/70.*2.-1.)*z.z"],["if(i==3.)dr=sin(T*.13)>0.?1.:-1.;","if(i==3.)dr=clamp(sin(T*.13)*5.,-1.,1.);"],["uniform vec2 Pv;uniform float shed,stoke;`","uniform vec2 Pv,wind;uniform float shed,stoke;`"],["  u*=exp(-dt*.40);`","  u+=dt*wind*min(d.r*3.+.25,1.)*(1.-mk);u*=exp(-dt*.40);`"],["+sd*q.z)*s;m=","+sd*q.z)*s*amp;m="]]*/
/* Pipe dreams: the smoke actors. Same passes as the scene (thickness, light through it, fluid that sheds from it), but lit by one studio lamp and laid over a plain colour */
const D='Dissolve and gather',assets=[
 {id:'smoke-ship',name:'Smoke sailing ship',k:'ship',motions:['Sail','Storm','Turn',D],r:1.28,c:[0,.08,0],yaw:.4,pitch:.12},
 {id:'smoke-whale',name:'Smoke humpback whale',k:'whale',motions:['Swim','Breach',D],r:1.05,c:[0,0,0],yaw:.6,pitch:.36},
 {id:'smoke-horses',name:'Smoke horses',k:'horses',motions:['Gallop',D],r:1.4,c:[0,0,0],yaw:.7,pitch:.14},
 {id:'smoke-castle',name:'Smoke floating castle',k:'castle',motions:['Float','Ship sails round',D],r:1.5,c:[0,.08,0],yaw:-.3,pitch:.14},
 {id:'smoke-kraken',name:'Smoke kraken',k:'kraken',motions:['Writhe','Seize a ship','Storm',D],r:1.2,c:[0,.1,0],yaw:.2,pitch:.12},
 {id:'smoke-birds',name:'Smoke birds',k:'birds',motions:['Fly',D],r:.95,c:[0,0,0],yaw:-.3,pitch:.85},
 {id:'smoke-ring',name:'Smoke ring',k:'ring',motions:['Roll','Blow a ring',D],r:1.0,c:[0,0,0],yaw:.75,pitch:.12}];
/*----*/
let Q=null,o=null,mt=0,last='',T=0,buf=null,none=null,pOver=null,view=null,hold=[];
const mk={ship:mkShip,whale:mkWhale,horse:mkHorse,castle:mkCastle,kraken:mkKraken,head:mkHead,birds:mkBirds,ring:mkRing},mesh=n=>(A=A||{})[n]||(A[n]=mk[n]());
function start(a){Q=a;last='';mt=0;T=rnd(4,9);o={form:1,amp:1,flash:0,hd:0,ship:0,storm:0,leap:0,b:.5};view=null;hold=[];
 if(!none){none=X.fbo(2,2,16);pOver=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec3 bg;uniform float k,dn,up;void main(){vec4 c=texture(s,uv);float a=clamp(c.a,0.,1.);vec3 q=c.rgb/max(a,1e-3)*k+bg*up;float b=1.-pow(1.-a,dn);o=vec4(bg*(1.-b)+q*b,1);}`)}}
const ez=(k,to,dt,r)=>o[k]+=(to-o[k])*(1-exp(-dt*r));
/* what is drawn this moment, in the scene's own poses */
function pose(m,dt){const L=[],put=(n,kind,O,S,R,e={})=>L.push({m:mesh(n),kind,O,S,M:R,...e}),t=T;let wind=[0,0,0];const rg=[0,0,0];
 if(m!==last){mt=0;last=m}mt+=dt;
 /* the scene's own rates of letting go and gathering again */
 if(m===D){const p=mt%7.4;if(p>.5&&p<2.6){o.form=max(0,o.form-dt*.62);o.closing=true}else if(p>2.6){o.form=min(1,o.form+dt*.42);o.closing=false}}else{o.form=min(1,o.form+dt*.6);o.closing=false}
 const storm=m==='Storm'?1:0;ez('amp',storm?1.9:1,dt,1.2);ez('storm',storm,dt,1.5);o.flash=max(0,o.flash-dt*(o.flash>.5&&Math.random()<.25?-2:2.8));if(storm&&mt>.8&&Math.random()<dt*.5)o.flash=1;
 const shipAt=(x,y,z,s,yw)=>{const d=.45*s,h=(q)=>seaH((x+q),z,t,o.amp),pt=clamp((h(d)-h(-d))/(2*d),-.6,.6),rl=.10*sin(t*1.1)*o.amp;put('ship',0,[x,y+h(0)*.8,z],s,rot(yw,pt*.9,rl))};
 if(Q.k==='ship'){if(m==='Turn')o.hd+=dt*.45;else o.hd+=angd(.14*sin(t*.23),o.hd)*(1-exp(-dt*1.6));shipAt(0,-.68,0,.94,o.hd);wind=V.mul([cos(o.hd),0,-sin(o.hd)],-.35-.12*o.storm)}
 if(Q.k==='whale'){if(m==='Breach'){o.b+=dt/4.2;if(o.b>1.12)o.b=0}else if(m!==D||o.b!==.5){/* finish the leap, then swim on */if(o.b>.02&&Math.abs(o.b-.5)>.01){o.b+=dt/4.2;if(o.b>1)o.b=0;if(o.b<.5&&o.b+dt/4.2>=.5)o.b=.5}else o.b=o.b<.1?o.b+dt/4.2+.02:.5}
  ez('leap',m==='Breach'?1:0,dt,1.6);const b=min(1,o.b),l=o.leap,a=b*PI,swim=[.05*sin(t*.4),.05*sin(t*.85),0],br=[mix(-.40,.40,b),-.40+sin(a)*.68,0],pt=mix(.10*sin(t*.85+1.2),cos(a),l);
  put('whale',1,V.mix(swim,br,l),.72,rot(mix(.12*sin(t*.3),.05,l),pt,mix(.10*sin(t*.5),.5*sin(b*3),l)),{form:min(o.form,mix(1,smooth(0,.16,b)*smooth(1,.86,b),l))});wind=[-.30*(1-l),-.0,0]}
 if(Q.k==='horses'){[[.56,-.02,-.50,0],[.02,.06,.56,.37],[-.72,-.04,-.12,.69]].forEach(([x,y,z,p],i)=>{const ph=t*1.75+p;put('horse',2,[x+.10*sin(t*.5+i*2),.02+y*.6+.10*sin(ph*TAU),z],.80-.05*i,rot(.10*sin(t*.3)),{BN:bones(ph)})});wind=[-.6,0,0]}
 if(Q.k==='castle'){ez('ship',m==='Ship sails round'?1:0,dt,1.4);put('castle',3,[0,-.12+.05*sin(t*.6),0],.90,rot(.45*sin(t*.17)));if(o.ship>.02){const a=t*.45;put('ship',0,[1.22*cos(a),.12+.05*sin(t),1.0*sin(a)],.24,rot(-a+PI/2+PI,.05,.1*sin(t)),{form:min(o.form,o.ship)});put('birds',5,[0,.66,0],.55,rot(0),{amp:1,form:min(o.form,o.ship)})}}
 if(Q.k==='kraken'){const s=m==='Seize a ship'||m==='Storm'?1:0;ez('ship',m==='Seize a ship'?1:0,dt,1.4);if(o.ship>.02)shipAt(.0,-.56,-.42,.58,.25+.2*sin(t*.4)),L[L.length-1].form=min(o.form,o.ship);put('kraken',4,[0,-.62,0],.98,rot(.1*sin(t*.2)));put('head',9,[.12,-.30+.10*sin(t*.7)+.30*o.ship,.40*o.ship],.66,rot(1.3+.12*sin(t*.5)))}
 if(Q.k==='birds'){put('birds',5,[0,0,0],.62,rot(0),{amp:1.6,dim:1.6});}
 if(Q.k==='ring'){if(m==='Blow a ring'){const p=mt%5.2,R=mix(.10,.74,1-exp(-p*1.5)),v=.62*exp(-p*.16),x=-.78+.62*(1-exp(-p*.16))/.16*.42;put('ring',7,[x,0,0],R,rot(0),{form:min(smooth(0,.3,p)*smooth(5.0,2.9,p),o.form),Ov:[v*.42,0,0]});rg[0]=R;rg[1]=.9*smooth(5,3,p);rg[2]=x}
  else put('ring',7,[.05*sin(t*.5),.04*sin(t*.7),0],.70,rot(.10*sin(t*.4),.08*sin(t*.53)));wind=[-.12,0,0]}
 return{L,wind,rg}}
function frame(S){const dt=min(S.dt,.05),kk=min(1,sqrt(2.3e6/(S.W*S.H))),w=round(S.W*kk),h=round(S.H*kk),as=S.asp;
 if(!buf||buf.w!==w||buf.h!==h){if(buf)for(const k of['md','mr','smk','hdr','sf1','sf2'])buf[k].free();buf={w,h,md:X.mrt(w*.62,h*.62,['16','16','16']),mr:X.mrt(w*.62,h*.62,['16','16']),smk:X.fbo(w,h,16),hdr:X.fbo(w,h,16)};C.size(w,h);const vh=min(240,round(230/max(as,1)*1.5));FL.resize(as,vh,min(900,h));buf.sf1=X.fbo(vh*as,vh,16);buf.sf2=X.fbo(vh*as,vh,16);view=null}
 const B=S.cam.m,e=S.cam.e,pr=p=>{const d=V.sub(p,e),z=max(.1,V.dot(d,S.cam.f));return[V.dot(d,S.cam.r)/z/S.fov/as+.5,V.dot(d,S.cam.up)/z/S.fov+.5,z]},side=v=>[V.dot(v,S.cam.r),V.dot(v,S.cam.up)];
 T+=dt;const{L,wind,rg}=pose(S.motion,dt),ct=pr([0,0,0]),scl=1/ct[2]/S.fov*2.3;
 /* the lamp is the scene's window light, moved to where the user puts it; a weak cool one stands opposite */
 const sun=S.sun,far=(v,k)=>{const q=side(v);return[ct[0]+q[0]*k/as,ct[1]+q[1]*k]},w2=far(sun,3),bk=V.norm([-sun[0],.25,-sun[2]]),l2=far(bk,3),fl=o.flash*o.flash,key=[1,.965,.91];
 const g={g0:none,R:[buf.md.w,buf.md.h],B,eye:e,fov:S.fov,asp:as,T,wick:V.mul(bk,2.2),hearth:[0,-6,0],win:V.mul(sun,6),bowl:[0,-9,0],cC:[.55,.68,.95],fC:[0,0,0],wC:V.mul(key,2.3),eC:[0,0,0],rC:[0,0,0],sky:[.26,.31,.39],flash:fl,stoke:0};
 X.to(buf.md);gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);const id=new Float32Array(NK*4);
 L.forEach((d,i)=>{const p=hold[i],v=d.Ov||(p&&dt>1e-3?V.mul(V.sub(d.O,p),1/dt):[0,0,0]);if(dt>1e-3)hold[i]=d.O;pAct.use({...g,O:d.O,Ov:V.len(v)>4?[0,0,0]:v,S:d.S,M:d.M,kind:d.kind,form:d.form===undefined?o.form:d.form,amp:d.amp||o.amp,seed:3.7,BN:d.BN||id,dim:d.dim||1});d.m.draw()});gl.disable(gl.BLEND);
 const lt={l2,h2:[.5,-3],w2,b2:[.5,-4]};X.to(buf.mr);pRes.use({...g,a0:buf.md.t[0],a1:buf.md.t[1],a2:buf.md.t[2],px:[1/buf.md.w,1/buf.md.h],...lt});X.tri();
 /* the loose smoke lives on the screen: when the view moves it is let go quicker so it doesn't hang where the thing used to be */
 const nv=[...e,ct[0]*3,ct[1]*3],mv=view?hypot(...nv.map((v,i)=>v-view[i]))/ct[2]:9;view=nv;const gath=o.closing?0:smooth(1,.2,o.form),wd=V.mul([...side(wind),0],scl).slice(0,2),r1=rg[0]?pr([rg[2],rg[0],0])[1]-pr([rg[2],0,0])[1]:0,rc=pr([rg[2],0,0]),face=V.dot(S.cam.r,[1,0,0]);
 const src=new Float32Array(32);if(gath>0)src.set([ct[0],ct[1]-.30*scl,.05*scl,1.6*gath]);
 const un={T,m0:buf.mr.t[0],m1:buf.mr.t[1],P:[0,0,.08,0],Pv:[0,0],wind:wd,rg:[rc[0],rc[1],max(r1,.01),(rg[1]||0)*face*.8,0,0,0,0,0,0,0,0,0,0,0,0],src4:src,pull:[ct[0],ct[1]-.03,0,(.5*gath+.06)*(o.closing?0:1)],shed:o.closing?2.8:1.4-.3*o.storm-.5*(Q.k==='horses'),ddis:(Q.k==='horses'?.8:.25+.6*o.storm+.9*o.leap)+min(12,mv*60*(dt>1e-3?1:0)),vdis:.1};
 if(mv>1||mv>1e-4&&dt<=1e-3){FL.clear();for(let i=0;i<(mv>1?50:14);i++)FL.step(1/40,un)}if(dt>1e-3){const n=dt>.02?2:1;for(let i=0;i<n;i++)FL.step(dt/n,un)}
 X.to(buf.sf1);pBlur.use({t:FL.dye,d:[1.2/buf.sf1.w,0]});X.tri();X.to(buf.sf2);pBlur.use({t:buf.sf1,d:[0,1.2/buf.sf1.h]});X.tri();
 X.to(buf.smk);pSm.use({...g,R:[w,h],m0:buf.mr.t[0],dye:FL.dye,soft:buf.sf2,...lt});X.tri();
 const bg=S.bgLin(1),lum=bg[1];/* white smoke on dark and grey; in front of a bright wall smoke is seen as shade */
 X.to(buf.hdr);pOver.use({s:buf.smk,bg,k:lum>1?.42:lum>.12?1.15:1,up:lum>1?.05:0,dn:lum>1?2.1:lum>.12?1.4:1});X.tri();C.out(buf.hdr,S.t,{...S.film,sharp:.3})}
return{assets,start,frame};
