/*cut [["const pRoom=X.prog(VS,", "const pRoom=((...a)=>0)(VS,"], ["const pMir=X.prog(VS,", "const pMir=((...a)=>0)(VS,"], ["const pObj=X.prog(vObj,HEAD+NOISE+N3+ROOM+", "const STU=`uniform vec3 eye,sun,sX,sY,sC;uniform float T,thr,srad;uniform vec3 las;uniform sampler2D smp;\n float litK(){return 1.;}float fanL(vec2 p){return 0.;}\n float shd(vec3 p,vec3 n){vec3 e=p+n*srad*.006-sC;float z=dot(e,sun)+srad*.004,s=0.,a=h21(gl_FragCoord.xy)*6.283;for(int i=0;i<14;i++){float k=sqrt((float(i)+.5)/14.),b=float(i)*2.39996+a;vec2 u=(vec2(dot(e,sX),dot(e,sY))+vec2(cos(b),sin(b))*k*srad*.010)/srad*.5+.5;s+=step(texture(smp,u).r,z);}return s/14.;}\n vec3 irr(vec3 p,vec3 n){float d=max(dot(n,sun),0.);return vec3(1.,.96,.90)*2.2*(d>0.?d*shd(p,n):0.)+mix(vec3(.24,.24,.25),vec3(.62,.70,.82),.5+.5*n.y);}\n vec3 room(vec3 p,vec3 d,float ro){float e=.02+ro*.6;vec3 c=mix(vec3(.10,.10,.105),vec3(.20,.23,.27),smoothstep(-e-.03,e+.03,d.y));c=mix(c,vec3(.62,.70,.82),smoothstep(.05,1.,d.y)*.8);\n  if(d.y>.02){vec2 h=d.xz/d.y;float s=min(abs(h.y-1.1),abs(h.y+1.1));c+=vec3(.95,.98,1.)*2.6*smoothstep(.20+e,max(.20-e,0.),s)*smoothstep(3.+e*3.,2.6-e,abs(h.x))/(1.+ro*3.)*smoothstep(.02,.2,d.y);}\n  float k=dot(d,sun);if(k>0.){vec2 q=abs(vec2(dot(d,sX),dot(d,sY))/k)-vec2(.34,.20);c+=vec3(1.,.96,.90)*8.*smoothstep(e,-e,max(q.x,q.y))/(1.+ro*6.);}return c;}\n`;\nconst pObj=X.prog(vObj,HEAD+NOISE+N3+STU+"], ["M.grid(150,72,body,0);", "M.grid(150,72,body,0);for(const q of[0,1])M.grid(8,72,(u,v)=>{const p=body(q,q?1-v:v);return[p[0]+(q?.03:-.03)*(1-u*u),mix(q?.62:.365,p[1],u),p[2]*u]},0);"], ["if(d<cr&&az>.52&&lp.y<.80)discard;", "if(d<cr&&az>.52&&lp.y<.80&&ln.y<.7)discard;"], ["V0.push([p,V.mul(V.norm(n),fl)])", "n=V.norm(n);if(m===0&&nu===150&&abs(n[2])>.5&&n[2]*p[2]<0)n=V.mul(n,-1);V0.push([p,V.mul(n,fl)])"], ["vec3(.45,.6,1.),thr)*3.,.12+thr);al=vec3(0);}", "vec3(.45,.6,1.),thr)*1.9,.12+thr);al=vec3(0);}if(M==3&&id>.5&&id<1.5&&lp.x>2.19){vec2 q=vec2(lp.y-.03,lp.z-sign(lp.z)*.115);if(dot(n.yz,q)<0.)em+=mix(vec3(1.,.35,.12),vec3(.40,.55,1.),thr*.8)*thr*thr*(1.5*exp(-max(lp.x-2.3,0.)*8.)+.25)*(.92+.08*sin(T*47.));}"]]*/
/* Wind tunnel: the four test models with the scene's skins, springs and smoke, lit by one studio lamp instead of the tunnel's room */
const assets=[
 {id:'sports-car',name:'Sports car',i:0,motions:['Drive','Drop','In the wind'],r:1.75,c:[0,.55,0],yaw:-.62,pitch:.2,ground:1},
 {id:'fighter-jet',name:'Fighter jet',i:1,motions:['Fly level','Climb and dive','Full throttle','In the wind'],r:1.95,c:[0,1.72,0],yaw:1.12,pitch:.2},
 {id:'wing-section',name:'Aircraft wing',i:2,motions:['Tilt','In the wind','Stall in the wind'],r:1.3,c:[0,1.75,0],yaw:-.6,pitch:.26},
 {id:'golf-ball',name:'Golf ball',i:3,motions:['Spin','In the wind'],r:.8,c:[0,1.62,0],yaw:-.45,pitch:.18}];
/*----*/
let Q=null,o=null,out=null,sm=null,pDep=null,flow=0;
const mk=[car,jet,wing,ball];
function start(a){Q=a;cur=a.i;if(!msh[cur])msh[cur]=mk[cur]();o={T:rnd(3),mt:0,last:'',x:0,y:0,v:0,p:0,pv:0,tp:0,sp:0,drop:0,ty:0,w:0,roll:0,th:0,run:0,sc:0};
 if(!sm){sm=X.mrt(1536,1536,['16'],true);pDep=X.prog(vObj,HEAD+`in vec3 wp,wn,lp,ln;in float m;out vec4 o;uniform vec3 sun,sC;uniform float id;void main(){if(m<.5&&id<.5)for(int i=0;i<2;i++){float cx=i==0?-1.36:1.33,cr=i==0?.385:.402;if(length(lp.xy-vec2(cx,.345))<cr&&abs(lp.z)>.52&&lp.y<.80&&ln.y<.7)discard;}o=vec4(dot(wp-sC,sun),0,0,1);}`,['p','n','a'])}
 if(flow){F.clear();warm=0}}
const ez=(k,to,dt,r)=>o[k]+=(to-o[k])*(1-exp(-dt*r));
/* the scene's springs: the model follows a target height and tilt; a dropped car falls and bounces on its tyres */
function move(m,dt){if(m!==o.last){o.last=m;o.mt=0}o.mt+=dt;o.T+=dt;const t=o.T,n=ceil(dt/.012),d=dt/n,i=Q.i,windy=/wind/i.test(m);
 ez('w',windy?1:0,dt,1.6);ez('th',m==='Full throttle'?1:windy?.55:0,dt,1.1);ez('run',m==='Drop'?0:1,dt,1.5);o.sp+=dt*14*o.run;o.sc-=dt*3.4*o.run;
 let grab=0;if(i===0){if(m==='Drop'){const p=o.mt%3.4;if(p<1.35){grab=1;o.ty=.62*smooth(0,.9,p);o.tp=.10*sin(o.mt*1.1)*smooth(0,.9,p);o.drop=0}else o.tp=0}else o.tp=.006*sin(t*2.1)+.004*sin(t*5.3)}
 else if(i===1)o.tp=m==='Climb and dive'?-.42*sin(o.mt*.95):-.04+.02*sin(t*.8);else if(i===2)o.tp=m==='Tilt'?-.12-.42*sin(o.mt*1.0):m==='In the wind'?-.10:-.52;
 for(let k=0;k<n;k++){if(!i&&!grab&&o.ty>0){o.drop+=9.8*d;o.ty-=o.drop*d;if(o.ty<=0){o.ty=0;o.pv+=rnd(-.4,.4);o.drop=0}}
  o.v+=((o.ty-o.y)*(i||grab?95:160)-o.v*(i?13:14))*d;o.y+=o.v*d;o.pv+=((o.tp-o.p)*90-o.pv*11)*d+(i?o.th*o.th*rnd(-1,1)*.12*d*20:0);o.p+=o.pv*d;if(!i)o.y=max(0,o.y)}
 if(i===3)o.roll-=dt*1.1*(1-o.w*.75)}
function frame(S){const dt=max(S.dt,1e-4),bob=Q.i?.02*sin(o.T*1.1):0;move(S.motion,dt);if(!out||out.w!==S.W||out.h!==S.H){out&&out.free();out=X.msaa(S.W,S.H,4);C.size(S.W,S.H)}
 const e=S.cam.e,{r,up,f}=S.cam,vw=new Float32Array([r[0],up[0],-f[0],0,r[1],up[1],-f[1],0,r[2],up[2],-f[2],0,-V.dot(r,e),-V.dot(up,e),V.dot(f,e),1]),PV=M4.mul(M4.persp(2*Math.atan(S.fov/2),S.asp,.12,90),vw);
 const y=(Q.i?OBJ[Q.i].y:0)+o.y+bob,Oo=[0,y,0,Q.i===3?o.roll:o.p],K=[OBJ[Q.i].k,o.sp,0,0],L=S.sun,x=V.norm(V.cross([0,1,0],L)),yy=V.cross(L,x),sC=[0,Q.i?y:.5,0],sr=[2.7,3.1,1.9,.85][Q.i];
 const LV=new Float32Array([x[0]/sr,yy[0]/sr,-L[0]/9,0,x[1]/sr,yy[1]/sr,-L[1]/9,0,x[2]/sr,yy[2]/sr,-L[2]/9,0,-V.dot(x,sC)/sr,-V.dot(yy,sC)/sr,V.dot(L,sC)/9,1]);
 const g={eye:e,sun:L,sL:L,sX:x,sY:yy,sC,srad:sr,smp:sm,B:S.cam.m,R:[S.W,S.H],fov:S.fov,T:o.T,thr:Q.i===1?.06+.94*max(0,o.th-.55*o.w):0,las:[0,0,0],O:Oo,K,clip:[-99,1,0,0],id:Q.i,ortho:0,mirr:0},M=msh[Q.i];
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);X.to(sm);gl.clearColor(-99,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);pDep.use({...g,PV:LV});M.draw();
 /* smoke threads round the model: the tunnel's own flow on its light sheet */
 if(o.w>.01){gl.disable(gl.DEPTH_TEST);if(!flow){flow=1;F.resize(ASP,264,840);quad=quad||X.mesh([[2,new Float32Array([0,0,1,0,0,1,1,1])]]);warm=0}
  X.to(F.solid);gl.clearColor(.5,.5,0,1);gl.clear(gl.COLOR_BUFFER_BIT);pSil.use({O:Oo,K,clip:g.clip,ortho:1,sl:Q.i===1?.16:9,vel:[0,clamp(o.v/SH,-1.5,1.5),0,y],PV});M.draw();
  const Uw=.85;gl.enable(gl.SCISSOR_TEST);if(!Q.i){gl.scissor(0,0,F.solid.w,3);gl.clearColor(Uw*.25+.5,.5,1,1);gl.clear(gl.COLOR_BUFFER_BIT)}gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);
  const z4=new Float32Array(16),fu={acc:1,T:o.T,U:Uw,thr:.35,ddis:0,vdis:.015,pf:z4,pc:z4,P:[0,0,.035,0],Pv:[0,0]};if(warm<1){for(;warm<150;warm++)F.step(1/30,fu)}else if(S.dt>1e-3)F.step(dt,fu);
  X.to(sheet);pSmk.use({eye:e,T:o.T,day:S.dark?1:S.bg[1]>.7?.5:1.3,fan:0,U:Uw,thr:.40,las:[0,0,0],hist:hist.r,dye:F.dye,vel:F.vel,sol:F.solid,Uh:Uw});X.tri();gl.enable(gl.DEPTH_TEST)}
 X.to(out);const bg=S.bgLin(1);gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(Q.ground)S.floor(X,{...g,bg,scroll:[o.sc,0],grid:S.grid,rad:4.6,zo:0});
 pObj.use({...g,PV});M.draw();
 if(o.w>.01){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);for(const[z,s]of[[-.05,.30],[-.02,.40],[.01,.48],[.04,.32]]){pSl.use({PV,z,sl:s*o.w*1.25,t:sheet});quad.draw(undefined,gl.TRIANGLE_STRIP)}gl.depthMask(true);gl.disable(gl.BLEND)}
 gl.disable(gl.DEPTH_TEST);out.resolve();C.out(out.out,S.t,S.film)}
return{assets,start,frame};
