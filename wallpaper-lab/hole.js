/* 7. Black hole: every pixel is a light ray bent by Schwarzschild gravity, through a glowing gas disc. */
SCENES.push({name:'Black hole',n:7,bed:[['lowpass',90,.8,.5,.05],['bandpass',220,6,.05,.11]],make(E){
const X=GLXX(E.canvas()),gl=X.gl,C=Cine(X),NS=3;
const pSky=X.prog(VS,HEAD+NOISE+N3+`in vec2 uv;out vec4 o;void main(){float a=uv.x*6.28318,b=(uv.y-.5)*3.14159;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
 vec3 ax=normalize(vec3(.35,.86,-.38));float h=dot(d,ax);vec3 w=d*2.4;vec3 q=vec3(fbm3(w*1.4+3.),fbm3(w*1.4+17.),fbm3(w*1.4+31.))-.5;float band=exp(-pow(h*3.1+q.x*.7,2.));
 float n=fbm3(d*4.+q*2.2),m=fbm3(d*9.+q*3.4+9.),dust=smoothstep(.44,.72,fbm3(d*6.+q*2.8+40.))*exp(-pow(h*6.5+q.y*.8,2.));
 vec3 c=band*(vec3(.030,.030,.042)*n+vec3(.34,.22,.13)*pow(n,3.2)*1.5);float core=exp(-pow(length(d-normalize(cross(ax,vec3(.2,.1,1.))))*1.5,2.));c+=core*band*vec3(.5,.30,.15)*.3;
 float neb=smoothstep(.5,.86,fbm3(d*3.+q*1.9+77.))*smoothstep(.0,.6,band+.12);c+=neb*mix(vec3(.45,.07,.11),vec3(.05,.17,.34),smoothstep(.35,.62,m))*.75;c+=smoothstep(.56,.9,fbm3(d*2.2+q+120.))*vec3(.03,.06,.12);
 c*=1.-dust*.9;float s=0.;for(float i=0.;i<3.;i++){vec3 g=d*(170.+i*120.);vec3 id=floor(g);vec3 f=fract(g)-.5;float r=h31(id+i*7.);s+=step(.962-band*.09,r)*smoothstep(.42,.0,length(f))*pow(h31(id+3.),5.)*(.5+band);}c+=s*vec3(1.,.93,.86)*(1.-dust*.8);o=vec4(c,1);}`);
/* polar gas map: x is angle, y is radius. r density, g heat. Kepler shear carries whatever falls in. */
const pGas=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform float dt;uniform vec4 inj[4];uniform vec2 injv[4];void main(){float r=mix(2.6,13.,uv.y);float om=3.1*pow(r,-1.5);vec2 q=vec2(uv.x-om*dt/6.28318,uv.y+dt*.0035*(1.+2./r));vec4 c=texture(t,vec2(fract(q.x),min(q.y,.998)));c.rg*=exp(-dt*vec2(.085,.20));
 for(int i=0;i<4;i++){if(inj[i].z<=0.)continue;float da=abs(fract(uv.x-inj[i].x/6.28318+.5)-.5)*6.28318*r;float dr=r-inj[i].y;float g=exp(-(da*da+dr*dr)/(inj[i].w*inj[i].w));c.r+=g*inj[i].z*dt*injv[i].x;c.g+=g*inj[i].z*dt*injv[i].y;}o=min(c,vec4(5.));}`);
/* streaks of the disc at rest: x is angle, y is radius, one channel for each of the two fields that cross-fade */
const pStk=X.prog(VS,HEAD+NOISE+N3+`in vec2 uv;out vec4 o;
 float streak(float r,float a,float sd){vec2 cs=vec2(cos(a),sin(a));float w=fbm3(vec3(cs*1.6,r*.9+sd))*.9;float n=fbm3(vec3(cs*2.6,r*3.2+w*2.+sd))*.5+n3(vec3(cs*5.,r*11.+w*5.+sd))*.26+n3(vec3(cs*9.,r*27.+w*8.+sd))*.24;return n;}
 void main(){float r=mix(2.75,12.6,uv.y),a=uv.x*6.28318530718;o=vec4(streak(r,a,0.),streak(r,a,31.),0,1);}`);
const SHADE=` /* mu: how much the ray runs along with the gas */vec3 shade(float r,float n,float mu,vec2 g){float v=sqrt(.5/max(r-1.,.6));float gm=sqrt(max(1.-v*v,.02));float sh=gm/(1.+v*mu*.82)*sqrt(1.-1./r);
  float fr=pow(RI/r,.95),t=temp*fr*(1.+g.g*.6)*(.7+.62*n);vec3 col=bbody(clamp(t*sh,1000.,22000.));return col*(sh*sh*sh*fr*fr)*(1.+g.g*3.);}
`;
/* light of the thin haze: x is mu, y is radius; alpha is how thick it is in the mid plane */
const pHz=X.prog(VS,HEAD+N3+`in vec2 uv;out vec4 o;uniform float temp;const float RI=2.75,RO=12.6;
${SHADE} void main(){float r=mix(RI*.9,RO,uv.y),k=smoothstep(RI*.9,RI+1.,r)*smoothstep(RO,5.,r);o=vec4(shade(r,.5,uv.x*2.-1.,vec2(0))*k*.75,k);}`);
const pMain=X.prog(VS,HEAD+NOISE+N3+`in vec2 uv;out vec4 o;uniform sampler2D sky,gas,stk,hz;uniform float ns,far;uniform vec2 R;uniform vec3 eye;uniform mat3 B;uniform float T,fov,jet,temp,flare;uniform vec4 S[${NS}];uniform vec3 Sv[${NS}];uniform vec4 pl;
 const float RI=2.75,RO=12.6;const vec3 STAR=vec3(${[1.2929*pow(16,-.1332),1.1299*pow(16,-.0755),1].map(v=>(v*v).toFixed(6))});/* bbody(7600.) */
 vec3 back(vec3 d){float a=atan(d.z,d.x)/6.28318;vec3 c=textureLod(sky,vec2(fract(a),asin(clamp(d.y,-1.,1.))/3.14159+.5),0.).rgb*.75;for(float i=0.;i<3.;i++){float k=34.+i*46.;vec3 g=d*k,id=floor(g),f=h33(id+i*13.)*.6+.2;float r=h31(id+i*19.+2.);if(r>.86){float dd=length(fract(g)-f)/k*R.y/fov;float m=pow(h31(id+5.),7.)*9.+.25;float tw=.85+.15*sin(T*2.+r*400.);c+=bbody(mix(3200.,12500.,h31(id+8.)))*m*tw*exp(-dd*dd*1.1);}}return c;}
 /* both streak fields are baked: only their turn with time is live */float streak(float r,float a,float ph,float sd){vec2 s=textureLod(stk,vec2((a-3.1*pow(r,-1.5)*ph)/6.28318530718,(r-RI)/(RO-RI)),0.).rg;return sd<1.?s.x:s.y;}
${SHADE} vec4 plane(vec3 p,vec3 d){float r=length(p.xz);if(r<RI||r>RO)return vec4(0);float a=atan(p.z,p.x);float P=26.,f1=fract(T/P),f2=fract(T/P+.5);float n=mix(streak(r,a,f1*P,0.),streak(r,a,f2*P,31.),abs(f1*2.-1.));vec2 g=texture(gas,vec2(fract(a/6.28318+1.),(r-2.6)/10.4)).rg;
  float edge=smoothstep(RI,RI+.35,r)*smoothstep(RO,5.5,r);float k=smoothstep(mix(.30,.52,smoothstep(4.,12.,r)),.74,n);float den=edge*(k*k*3.6+.10)+g.r*.9*smoothstep(RI,RI+.5,r)*(.35+k*1.6);float al=1.-exp(-den*1.5/max(abs(d.y),.16)*.42);vec3 s=shade(r,n,dot(vec3(-p.z,0.,p.x),d)/r,g);return vec4(s*den*5.2/(.45+abs(d.y)),al);}
 vec3 haze(vec3 p,vec3 d){float r2=dot(p.xz,p.xz),y2=p.y*p.y/(.0025*r2);if(y2>4.62||r2<RI*RI*.81||r2>RO*RO)return vec3(0);float r=sqrt(r2),e=exp(-y2);vec4 k=textureLod(hz,vec2(dot(vec2(-p.z,p.x),d.xz)/(r*length(d))*.5+.5,(r-RI*.9)/(RO-RI*.9)),0.);return k.a*e<.01?vec3(0):k.rgb*e;}
 void main(){vec2 q=(gl_FragCoord.xy-.5*R)/R.y*fov;vec3 d=normalize(B*vec3(q,1.)),p=eye;float j=h21(gl_FragCoord.xy+fract(T)*91.);vec3 L=cross(p,d);float h2=dot(L,L);vec3 c=vec3(0);float tr=1.;bool cap=false,quiet=far>.5&&(jet<=.01||L.y*L.y>.55*h2);/* a ray keeps to its plane; one tilted this far from the axis cannot touch the jet */
  /* skip the empty approach */float b=dot(p,d),e=dot(p,p)-17.*17.;float dd=b*b-e;if(dd>0.&&b<0.)p+=d*max(0.,-b-sqrt(dd));
  for(int i=0;i<190;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.02)cap=true;else if(r<2.4&&h2<4.3&&quiet&&dot(p,d)<0.){cap=true;/* a ray aimed this low never comes back out: all it still meets is the faint glow of stars, if there are any */if(ns>0.){float g=0.;vec3 m=p*(.5+.51/r);for(int s=0;s<${NS};s++){vec3 v=S[s].xyz-m;float R2=S[s].w*S[s].w;g+=.11*R2/(dot(v,v)+R2*.4+1e-6);}c+=tr*STAR*g*2.2*(r-1.02)*1.08;}}if(cap)break;if(r>17.5&&dot(p,d)>0.)break;
   float st=clamp(.085*r,.035,1.1)*mix(1.,.5,smoothstep(2.4,1.4,r));float rr=length(p.xz);if(rr<RO+.6){float hh=.045*rr;float ay=abs(p.y);st=min(st,max(hh*1.5,(ay-hh*2.)*.8/max(abs(d.y),.25)));}if(i==0)st*=j;
   vec3 ac=-1.5*h2*p/(r2*r2*r);vec3 d2=d+ac*st;vec3 pm=p+(d+d2)*.5*st;
   if(p.y*pm.y<=0.){float u=p.y/(p.y-pm.y+1e-6);vec4 k=plane(mix(p,pm,u),normalize(d2));c+=tr*k.rgb;tr*=1.-k.a*.93;}c+=tr*haze(mix(p,pm,j),d2)*st;
   if(ns>0.){float id2=1./dot(d2,d2),g=0.;for(int s=0;s<${NS};s++){if(S[s].w<=0.)continue;vec3 v=S[s].xyz-p,m=v-d2*clamp(dot(v,d2)*id2,0.,st);float el=dot(m,Sv[s]),D2=dot(m,m)-el*el,R2=S[s].w*S[s].w;g+=.11*R2/(D2+R2*.4);if(D2<R2*1.1)g+=smoothstep(R2*1.1,R2*.75,D2)*9.;}c+=tr*STAR*(g*min(1.,st*2.2));}
   {vec3 v=pl.xyz-p;if(dot(v,v)<9.){float t=dot(v,d2)/dot(d2,d2);if(t>-.5&&t<st+pl.w){float bb=dot(v,v)-t*t*dot(d2,d2);if(bb<pl.w*pl.w&&t-sqrt(pl.w*pl.w-bb)<st){vec3 hp=p+d2*max(0.,t-sqrt(pl.w*pl.w-bb));vec3 n=normalize(hp-pl.xyz);float sp=T*.05;vec3 nn=vec3(n.x*cos(sp)-n.z*sin(sp),n.y,n.x*sin(sp)+n.z*cos(sp));vec3 l=normalize(-hp);float w=fbm3(nn*vec3(2.,7.,2.)+fbm3(nn*4.)*1.3);vec3 al=mix(vec3(.34,.20,.12),vec3(.75,.62,.48),w);al=mix(al,vec3(.55,.25,.14),smoothstep(.55,.75,fbm3(nn*vec3(3.,14.,3.)+4.)));float df=max(dot(n,l),0.);float rim=pow(1.-max(dot(n,-normalize(d2)),0.),3.);c+=tr*(al*df*vec3(1.,.74,.46)*2.1+rim*df*vec3(.5,.7,1.)*1.6+al*.006);tr=0.;break;}}}}
   if(jet>.01){float ay=abs(p.y);float wd=.16+ay*.085;float x=rr/wd;if(x<3.&&ay>1.){float kn=.5+.9*n3(vec3(p.xz*2.5,p.y*1.4-sign(p.y)*T*9.));c+=tr*vec3(.34,.55,1.)*exp(-x*x*1.4)*jet*kn*st*2.4/(1.+ay*.16);}}
   p=pm;d=d2;if(tr<.012)break;}
  if(!cap&&tr>.012)c+=tr*back(normalize(d));c*=1.+flare*.5;if(any(isnan(c)))c=vec3(0);o=vec4(min(c,vec3(80.)),1);}`);
let hdr=null,W=1,H=1,skyT=null,stk=null,hzT=-1;const hz=X.fbo(128,512,16),gas=X.pair(1024,256,16);[gas.r,gas.w].forEach(g=>X.wrap(g,gl.REPEAT,gl.CLAMP_TO_EDGE));
const gov=Governor(E,1.35,()=>api.resize());
let az=.6,el=.13,azT=0,elT=0,dragA=0,dragE=0,lx=0,ly=0,cam=null,stars=[],next=9,jet=0,jetT=0,flare=0,stir={x:0,y:0,on:0},drag=false;
const R0=21,elBase=.17;
function throwStar(from){const r=13.5,a=from?atan2(from[2],from[0]):rnd(TAU);if(stars.length>=NS)stars.shift();stars.push({r,a,y:from?clamp(from[1],-3,3):rnd(-2,2),s:0,k:1,st:.42,t:0});E.snd.tone(160,2.6,.14,'sine',42)}
const hitDisc=(x,y)=>{const asp=W/H,u=(x/E.W-.5)*asp*fov,v=(.5-y/E.H)*fov,d=V.norm(V.add(V.add(V.mul(cam.r,u),cam.up,v),cam.f));const t=-cam.e[1]/d[1];const p=t>0?V.add(cam.e,d,t):null;return{d,p:p&&hypot(p[0],p[2])<16?p:null}};const fov=.92;
const api={resize(){const k=gov.k;W=max(2,round(E.W*k));H=max(2,round(E.H*k));fit(E.stage.querySelector('canvas'),E.D);hdr&&hdr.free();hdr=X.fbo(W,H,16);C.size(W,H);if(!skyT){skyT=X.wrap(X.fbo(3072,1536,16),gl.REPEAT,gl.CLAMP_TO_EDGE);X.to(skyT);pSky.use();X.tri();stk=X.wrap(X.fbo(1024,2048,16),gl.REPEAT,gl.CLAMP_TO_EDGE);X.to(stk);pStk.use();X.tri()}},
 restart(){stars=[];next=6;jet=jetT=flare=0;dragA=dragE=0;for(const g of[gas.r,gas.w]){X.to(g);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}},
 frame(t,dt){gov.tick();const P=E.ptr;if(P.in&&!P.down){azT=(P.x/E.W-.5)*.55;elT=(P.y/E.H-.5)*.34}if(P.down&&drag){dragA-=(P.x-lx)/E.W*3.6;dragE=clamp(dragE+(P.y-ly)/E.H*2.2,-1.3,1.15);lx=P.x;ly=P.y}else if(!P.down)dragE*=exp(-dt*.05);
  const s=1-exp(-dt*2.6);az+=(t*.022+.6+azT+dragA-az)*s;el+=(clamp(elBase+sin(t*.05)*.035+elT+dragE,-1.35,1.35)-el)*s;const roll=.17;
  const e=[R0*cos(el)*cos(az),R0*sin(el),R0*cos(el)*sin(az)];const fw=V.norm(V.mul(e,-1)),rt=V.norm(V.cross(fw,[0,1,0])),up0=V.cross(rt,fw);const up=V.add(V.mul(up0,cos(roll)),rt,sin(roll)),r2=V.norm(V.cross(fw,up));const B=new Float32Array([...r2,...up,...fw]);cam={e,r:r2,up,f:fw};
  const hold=P.down&&!P.moved&&P.still>.35;jetT=hold?1:max(0,jetT-dt*.25);jet+=(jetT*1.5+max(0,flare-.3)-jet)*(1-exp(-dt*2));if(hold&&Math.random()<dt*6)E.snd.hiss(300,.5,.05);flare*=exp(-dt*.8);
  next-=dt;if(next<0){next=rnd(22,34);throwStar()}
  const inj=[],injv=[];stars=stars.filter(o=>{o.t+=dt;const om=3.1*pow(o.r,-1.5);o.a+=om*dt*1.05;o.r-=dt*(.34+2.6/(o.r*o.r)*1.9+.10*o.t);o.y*=exp(-dt*.42);const tide=smooth(8.5,3.6,o.r);o.s=tide*3.4;o.k=1-smooth(4.6,2.7,o.r);if(o.r<11){inj.push(o.a+rnd(-.03,.03),max(o.r,2.8),1,.22+.35*tide);injv.push(.7+tide*2.6,1.1+tide*3.4)}if(o.r<2.5){flare=1;E.snd.tone(58,3,.3,'sine',26);return false}return true});
  if(P.in&&P.sp>30){const h=hitDisc(P.x,P.y);if(h.p){const r=hypot(h.p[0],h.p[2]);if(r>2.8&&r<12.8&&inj.length<16){inj.push(atan2(h.p[2],h.p[0]),r,1,.5);injv.push(.9,2.6)}}}
  while(inj.length<16){inj.push(0,0,0,1);injv.push(0,0)}
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);for(let i=0,n=dt>.02?2:1;i<n;i++){X.to(gas.w);pGas.use({t:gas.r,dt:min(dt,.1)/n,inj:inj.slice(0,16),injv:injv.slice(0,8)});X.tri();gas.swap()}
  const S=[],Sv=[];for(let i=0;i<NS;i++){const o=stars[i];if(o){S.push(o.r*cos(o.a),o.y*.6,o.r*sin(o.a),o.st*sqrt(max(o.k,0)));/* scaled so that the shader only has to square it */const q=o.s*o.s/sqrt(1+o.s*o.s);Sv.push(-sin(o.a)*q,0,cos(o.a)*q)}else{S.push(0,0,0,0);Sv.push(0,0,0)}}
  const pa=t*.05+3.9,pr=14.6;const hr=E.hour,warm=.5-.5*cos((hr-1)/24*TAU);const temp=mix(4300,9800,pow(warm,1.6));
  if(temp!==hzT){hzT=temp;X.to(hz);pHz.use({temp});X.tri()}
  X.to(hdr);pMain.use({hz,sky:skyT,stk,ns:stars.length,far:stars.every(o=>o.r>4.2)?1:0,gas:gas.r,R:[W,H],eye:e,B,T:t,fov,jet,temp,flare,S,Sv,pl:[pr*cos(pa),1.1*sin(pa*1.3),pr*sin(pa),.62]});X.tri();
  C.out(hdr,t,{ex:.8,bl:.085,vig:.5,ca:.012,sharp:.35,sat:1.08,grain:.02})},
 down(x,y){lx=x;ly=y;drag=true},up(){drag=false},click(x,y){const h=hitDisc(x,y);throwStar(h.p&&hypot(h.p[0],h.p[2])>5?h.p:V.add(V.mul(cam.r,(x/E.W-.5)*20),cam.up,(.5-y/E.H)*10))}};return api}});
