/* 10. Backflow smoke: a real fluid solver pours heavy incense smoke over a miniature mountain of wet black stone. */
SCENES.push({name:'Backflow smoke',n:10,bed:[['lowpass',300,.4,.10,.07],['bandpass',900,2,.012,.13]],make(E){
const X=GLXX(E.canvas()),gl=X.gl,C=Cine(X);
/* the scene is modelled once, in detail, into buffers of surface position, normal and material; light is live */
const MAP=`
 float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
 float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
 mat2 rt(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
 float rock(vec3 p,vec3 b,float sd){p.xz=rt(sd*2.1)*p.xz;p.xy=rt(sin(sd*5.)*.12)*p.xy;float d=bx(p,b,min(b.x,min(b.y,b.z))*.5);if(d>.16)return d;for(int i=0;i<5;i++){float f=float(i);vec3 n=normalize(h33(vec3(sd,f,3.))-.5);d=max(d,dot(p,n)-length(b*n)*(.74+.1*h11(sd+f)));}return d;}
 float map(vec3 p){float d=1e3;
  d=min(d,rock(p-vec3(-.15,.34,-.35),vec3(.95,.42,.55),1.));d=min(d,rock(p-vec3(.52,.55,-.42),vec3(.52,.72,.42),2.));d=min(d,rock(p-vec3(-.10,1.02,-.5),vec3(.42,.62,.34),3.));d=min(d,rock(p-vec3(.20,1.5,-.52),vec3(.30,.34,.26),4.));
  d=min(d,rock(p-vec3(-.72,.42,-.12),vec3(.36,.16,.34),5.));d=min(d,rock(p-vec3(.30,.86,-.02),vec3(.34,.12,.26),6.));d=min(d,rock(p-vec3(-.28,.62,.12),vec3(.34,.12,.24),7.));d=min(d,rock(p-vec3(.42,.32,.22),vec3(.42,.13,.28),8.));d=min(d,rock(p-vec3(-.36,.14,.42),vec3(.44,.13,.26),9.));d=min(d,rock(p-vec3(1.05,.16,-.05),vec3(.34,.22,.34),10.));d=min(d,rock(p-vec3(-1.15,.14,-.2),vec3(.32,.2,.34),11.));
  if(d<.12){float n=fbm3(p*vec3(3.4,6.5,3.4))-.5;d+=n*.085+(fbm3(p*15.)-.5)*.022+(n3(p*70.)-.5)*.0035;d*=.75;}
  if(p.y<.36)for(int i=0;i<16;i++){float f=float(i);vec3 h=h33(vec3(f,7.,2.));vec2 c=vec2((h.x-.5)*6.4,.25+h.y*1.7);if(abs(c.x)<1.3&&c.y<.75)c.y+=.7;float s=.06+.13*h.z*h.z;vec3 q=p-vec3(c.x,s*.42,c.y);q.xz=rt(f)*q.xz;q/=vec3(1.25,.62,1.);d=min(d,(length(q)-s+.012*n3(q*9.))*.6);}
  else d=min(d,p.y-.22);return d;}
 float bowl(vec3 p){p-=vec3(.2,1.86,-.5);float r=length(p.xz);vec2 q=vec2(r,p.y);float d=max(abs(length(q-vec2(0.,.06))-.13)-.010,p.y-.03);d=min(d,length(vec2(r-.125,p.y-.03))-.013);d=min(d,max(r-.05,abs(p.y+.09)-.02));return d;}
 float cone(vec3 p){p-=vec3(.2,1.90,-.5);float r=length(p.xz);return max(dot(vec2(r,p.y),normalize(vec2(.13,.045)))-.014*1.,-p.y-.07)*.9;}
`;
const pGeo=X.prog(VS,`#version 300 es
precision highp float;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;in vec2 uv;`+N3+`uniform vec2 R,J;uniform vec3 eye;uniform mat3 B;uniform float fov;`+MAP+`
 float world(vec3 p,out float m){float a=map(p),b=bowl(p),c=cone(p),f=p.y+.0012*sin(p.x*3.)*0.;m=0.;float d=a;if(b<d){d=b;m=1.;}if(c<d){d=c;m=2.;}if(f<d){d=f;m=3.;}return d;}
 void main(){vec2 q=(gl_FragCoord.xy+J-.5*R)/R.y*fov;vec3 d=normalize(B*vec3(q,1.));float t=1.5,m=-1.;vec3 p;bool hit=false;for(int i=0;i<220;i++){p=eye+d*t;float k=world(p,m);if(k<.0007*t){hit=true;break;}t+=k*.82;if(t>26.)break;}
 if(!hit){o0=vec4(eye+d*26.,0);o1=vec4(0);o2=vec4(0);return;}
 vec2 e=vec2(.0009*t,0);float mm;vec3 n=normalize(vec3(world(p+e.xyy,mm)-world(p-e.xyy,mm),world(p+e.yxy,mm)-world(p-e.yxy,mm),world(p+e.yyx,mm)-world(p-e.yyx,mm)));if(m==3.)n=vec3(0,1,0);
 float ao=0.;for(int i=1;i<=7;i++){float h=.012*float(i*i);ao+=(h-min(world(p+n*h,mm),h))/h*exp(-float(i)*.22);}ao=clamp(1.-ao*.34,0.,1.);
 float mo=m==0.?smoothstep(.45,.75,n.y)*smoothstep(.5,.66,fbm3(p*5.+9.)+n.y*.08)*smoothstep(1.9,.2,p.y):0.;if(mo>0.)n=normalize(n+(h33(floor(p*190.))-.5)*1.1*mo);
 o0=vec4(p,1.);o1=vec4(n,ao);o2=vec4(m,mo,fbm3(p*vec3(6.,18.,6.)),1.);}`);
const pAcc=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform float a;void main(){o=vec4(texture(t,uv).rgb,a);}`);
/* light the stored surfaces: key window, warm ember, pointer lamp; smoke casts shadows and glows */
const LIT=`
 uniform vec3 eye,keyD,keyC,sky0,lp,lc,ember;uniform float T,emb,wet;
 float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
 vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 al,float ro,vec3 f0){float nl=max(dot(n,l),0.);if(nl<=0.)return vec3(0);vec3 h=normalize(v+l);float nv=max(dot(n,v),.02),nh=max(dot(n,h),0.),k=ro*ro*.5;float g=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);vec3 f=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);return(al*.318+min(D(nh,ro*ro)*g,40.)*f)*nl;}
 vec3 surf(vec3 p,vec4 na,vec4 mt,vec3 v,float shK,float shL){vec3 n=normalize(na.xyz);float ao=na.w;vec3 al=mix(vec3(.030,.031,.034),vec3(.095,.085,.075),smoothstep(.35,.75,mt.z));float ro=mix(.55,.26,wet*smoothstep(.62,.35,mt.z));vec3 f0=vec3(.045);al=mix(al,vec3(.075,.115,.022)*(.55+.9*mt.z),mt.y);ro=mix(ro,.9,mt.y);
  if(mt.x>.5&&mt.x<1.5){al=vec3(.02);f0=vec3(.86,.52,.24)*.8;ro=.34;}else if(mt.x>1.5&&mt.x<2.5){al=vec3(.16,.09,.05);ro=.95;}
  vec3 c=al*(sky0*(.5+.5*n.y)+vec3(.010,.007,.005))*ao;c+=brdf(n,v,keyD,al,ro,f0)*keyC*shK*mix(ao,1.,.4);vec3 L=lp-p;float r2=dot(L,L);c+=brdf(n,v,L/sqrt(r2),al,ro,f0)*lc/(r2+.05)*mix(ao,1.,.5)*shL;L=ember-p;r2=dot(L,L);c+=brdf(n,v,L/sqrt(r2),al,ro,f0)*vec3(1.,.36,.10)*emb*.35/(r2+.01)*ao;
  vec3 rf=reflect(-v,n);float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);c+=(sky0*smoothstep(-.1,1.,rf.y)*1.3)*mix(f0*4.,vec3(1),fr)*(1.-ro)*ao;
  if(mt.x>1.5&&mt.x<2.5){float g=smoothstep(.025,.075,p.y-1.885);c+=vec3(1.,.25,.05)*g*emb*(3.+1.5*sin(T*3.+p.x*90.));}return c;}`;
/* the room behind: its random numbers are the shader hash h21, worked out once here, in single precision like there */
const h2=(x,y)=>{const r=Math.fround,f=v=>r(v-floor(v)),c=r(33.33),a=f(r(x*r(.1031))),b=f(r(y*r(.1031))),k=r(r(r(a*r(b+c))+r(b*r(a+c)))+r(a*r(a+c)));return f(r(r(r(a+k)+r(b+k))*r(a+k)))},gv=(n,f)=>Array.from({length:n},(_,i)=>`vec4(${f(i).map(v=>v.toFixed(7))})`),ga=(n,l)=>`const vec4 ${n}[${l.length}]=vec4[${l.length}](${l});`;
const BGU=`uniform vec2 win;uniform vec3 back;uniform float ngt,asp,T;`,BG=ga('BA',gv(11,i=>[(i+.5+.7*(h2(i,3)-.5))/11*1.06,.012+.022*h2(i,5),.010+.020*h2(i,6),.10*(h2(i,8)-.5)]))+ga('BB',gv(11,i=>[h2(i,9),.5+.5*h2(i,11),0,0]))+ga('BC',gv(9,i=>[.04+.92*h2(i,21),.62+.34*h2(i,22),.018+.026*h2(i,23),h2(i,24)]))+`
vec3 bgSoft(vec2 u){vec2 q=u-vec2(.5);vec2 w=vec2(u.x*asp,u.y);vec2 dq=q-win*.86;float g=exp(-dot(dq,dq)*2.6);vec3 c=back*(g*1.5+.05)*(1.+.5*(fbm(u*3.)-.5));
  /* out of focus bamboo beyond the window */for(int j=0;j<11;j++){float i=float(j);vec4 b=BA[j];float x=b.x*asp,wd=b.y,bl=b.z;float e=x+(u.y-.5)*b.w+.004*sin(T*.4+i)*u.y;float k=smoothstep(wd+bl,wd-bl*.6,abs(w.x-e));float nd=smoothstep(.012,.0,abs(fract(u.y*2.6+BB[j].x)-.5)-.004)*.25;c*=1.-k*(.62-nd)*BB[j].y;c+=k*back*.05;}
  float lf=smoothstep(.50,.72,fbm(w*vec2(3.2,5.)+vec2(T*.02,3.))+.30*(u.y-.75)+.1*abs(q.x));c*=1.-lf*.6;return c;}
 vec3 lights(vec2 u){vec2 w=vec2(u.x*asp,u.y);vec3 c=vec3(0);for(int j=0;j<9;j++){vec4 b=BC[j];float i=float(j),r=b.z,d=length(w-vec2(b.x*asp,b.y));if(d<r){float k=smoothstep(r,r*.82,d)*(.65+.5*smoothstep(r*.5,r,d));c+=k*mix(vec3(1.,.50,.16),vec3(1.,.72,.38),b.w)*(.02+.17*ngt)*(.8+.2*sin(T*.8+i*3.));}}return c;}`;
const pMir=X.prog(VS,`#version 300 es
precision highp float;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;in vec2 uv;`+NOISE+`uniform sampler2D g0,g2;uniform vec2 R;uniform vec3 eye;uniform mat3 B;uniform float fov;void main(){vec4 a=texture(g0,uv);o0=o1=vec4(0);if(a.w<.5||texture(g2,uv).x<2.5)return;
  vec3 p=a.xyz,v=normalize(eye-p);vec2 w=vec2(fbm(p.xz*1.7),fbm(p.xz*1.7+9.))-.5;vec2 fine=vec2(vn(p.xz*60.),vn(p.xz*60.+7.))-.5;vec3 n=normalize(vec3(w.x*.010+fine.x*.006,1.,w.y*.010+fine.y*.006));vec3 r=reflect(-v,n);o1=vec4(n,1);o0=vec4(0);float t=.03;for(int i=0;i<84;i++){vec3 q=p+r*t;vec3 e=(q-eye)*B;vec2 s=e.xy/e.z/fov;s=vec2(s.x*R.y/R.x,s.y)+.5;if(s.x<0.||s.x>1.||s.y>1.)break;vec4 h=texture(g0,s);if(h.w>.5){float dz=e.z-dot(h.xyz-eye,B[2]);if(dz>0.&&dz<.75&&texture(g2,s).x<2.5){o0=vec4(s,1,1);break;}}t*=1.045;t+=.006;}
   if(o0.z<.5){vec3 e=r*B;vec2 s=e.z>0.?e.xy/e.z/fov:vec2(0,.5);o0=vec4(vec2(s.x*R.y/R.x,s.y)+.5,0,1);}}`);
const pRock=X.prog(VS,HEAD+NOISE+LIT+`in vec2 uv;out vec4 o;uniform sampler2D g0,g1,g2,dye,sh,bgt,m0,m1;uniform vec2 R;uniform mat3 B;uniform float fov;`+BGU.replace(',T;',';')+`
 ${BG}
 /* the soft part comes from a half size picture, the crisp lights are drawn here; reflections may look past its edge */
 vec3 bg(vec2 u){return(min(u.x,u.y)>0.&&max(u.x,u.y)<1.?texture(bgt,u).rgb:bgSoft(u))+lights(u);}
 vec3 shade(vec2 u,vec4 a){vec4 na=texture(g1,u),mt=texture(g2,u);vec3 v=normalize(eye-a.xyz);vec4 sm=texture(sh,u);return surf(a.xyz,na,mt,v,exp(-sm.r*1.5)*sm.g,sm.b);}
 void main(){vec4 a=texture(g0,uv);float cov=a.w;vec4 mt=texture(g2,uv);vec3 c;if(cov<.5)c=bg(uv);else{bool fl=mt.x>2.5;if(!fl)c=shade(uv,a);else{
   /* polished black table: the mirror ray was marched through the stored depth once, by pMir */vec3 p=a.xyz,v=normalize(eye-p),n=texelFetch(m1,ivec2(gl_FragCoord.xy),0).xyz;vec4 mh=texelFetch(m0,ivec2(gl_FragCoord.xy),0);vec3 rc;if(mh.z>.5){vec4 h=texture(g0,mh.xy);rc=shade(mh.xy,h);vec4 dy=texture(dye,mh.xy);rc=mix(rc,dy.rgb,min(dy.a,1.)*.8);}else rc=bg(mh.xy)*.9;float fr=.055+.945*pow(1.-max(dot(n,v),0.),5.);vec4 sm=texture(sh,uv);float ao=texture(g1,uv).w;vec3 L=lp-p;c=rc*fr*2.1+vec3(.006,.006,.007)*ao;vec3 al=vec3(.012);c+=brdf(n,v,keyD,al,.3,vec3(.04))*keyC*exp(-sm.r*1.5)*sm.g*.35;c+=brdf(n,v,normalize(L),al,.22,vec3(.05))*lc/(dot(L,L)+.05)*sm.b*.6;c+=vec3(.05,.055,.06)*al.r*sky0;c=mix(c,bg(uv),smoothstep(4.5,13.,length(p-eye)));}}
  o=vec4(c,1);}`);
/* shadow terms per pixel: smoke thickness toward the key, rock shadow of key and of lamp from stored depth */
const pBg=X.prog(VS,HEAD+NOISE+BGU+BG+`in vec2 uv;out vec4 o;void main(){o=vec4(bgSoft(uv),1);}`);
const pSh=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D g0,g1,g2,dn,ks;uniform vec2 R,kd;uniform vec3 eye,keyD,lp;uniform mat3 B;uniform float fov,T;
 vec2 scr(vec3 q,out float z){vec3 e=(q-eye)*B;z=e.z;vec2 s=e.xy/e.z/fov;return vec2(s.x*R.y/R.x,s.y)+.5;}
 float occ(vec3 p,vec3 l,float mx,float j){float s=1.;for(int i=0;i<18;i++){float t=mx*pow((float(i)+j)/18.,1.6)+.02;float z;vec2 u=scr(p+l*t,z);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;vec4 h=texture(g0,u);if(h.w<.5||texture(g2,u).x>2.5)continue;float dz=z-dot(h.xyz-eye,B[2]);if(dz>.012+t*.03&&dz<.45){s=0.;break;}}return s;}
 void main(){vec4 a=texture(g0,uv);if(a.w<.5){o=vec4(0,1,1,1);return;}float j=h21(gl_FragCoord.xy+fract(T)*37.);vec3 p=a.xyz+normalize(texture(g1,uv).xyz)*.012;float s=0.;for(int i=0;i<12;i++){vec2 u=uv+kd*(float(i)+j)/12.*.22;s+=texture(dn,u).r;}vec3 L=lp-p;float l=length(L);o=vec4(s/12.*2.2,texture(ks,uv).r,occ(p,L/l,min(l,1.4),j),1);}`);
/* neither key light nor rocks move: jittered samples of that shadow add up over the first frames, then it is kept */
const pKs=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D g0,g1,g2,ks;uniform vec2 R;uniform float ka;uniform vec3 eye,keyD;uniform mat3 B;uniform float fov,T;
 vec2 scr(vec3 q,out float z){vec3 e=(q-eye)*B;z=e.z;vec2 s=e.xy/e.z/fov;return vec2(s.x*R.y/R.x,s.y)+.5;}
 float occ(vec3 p,vec3 l,float mx,float j){float s=1.;for(int i=0;i<18;i++){float t=mx*pow((float(i)+j)/18.,1.6)+.02;float z;vec2 u=scr(p+l*t,z);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;vec4 h=texture(g0,u);if(h.w<.5||texture(g2,u).x>2.5)continue;float dz=z-dot(h.xyz-eye,B[2]);if(dz>.012+t*.03&&dz<.45){s=0.;break;}}return s;}
 void main(){vec4 a=texture(g0,uv);if(a.w<.5){o=vec4(1);return;}float j=h21(gl_FragCoord.xy+fract(T)*37.);vec3 p=a.xyz+normalize(texture(g1,uv).xyz)*.012;o=mix(texture(ks,uv),vec4(occ(p,keyD,1.5,j)),ka);}`);
const pHalf=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;void main(){o=texture(t,uv);}`);
const pMixS=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D a,b;uniform vec2 px;uniform float k;void main(){vec4 s=vec4(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(a,uv+vec2(x,y)*px*1.5);o=mix(texture(b,uv),s/9.,k);}`);
/* fluid */
const FS=HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D v,q,m,c;uniform vec2 px;uniform float dt,T,asp;`;
const pAdv=X.prog(VS,FS+`uniform float dis;void main(){vec2 p=uv-dt*texture(v,uv).xy*vec2(1./asp,1.);o=texture(q,p)*exp(-dt*dis);}`);
/* MacCormack keeps the thin curling sheets */
const pMac=X.prog(VS,FS+`uniform float dis;uniform vec2 dpx;void main(){vec2 k=dt*vec2(1./asp,1.);vec2 p=uv-k*texture(v,uv).xy;vec4 f=texture(q,p);vec4 b=texture(q,p+k*texture(v,p).xy);vec4 r=f+.5*(texture(q,uv)-b);vec2 g=(floor(p/dpx-.5)+.5)*dpx;vec4 a0=texture(q,g),a1=texture(q,g+vec2(dpx.x,0)),a2=texture(q,g+vec2(0,dpx.y)),a3=texture(q,g+dpx);r=clamp(r,min(min(a0,a1),min(a2,a3)),max(max(a0,a1),max(a2,a3)));o=max(r,0.)*exp(-dt*dis);}`);
const pForce=X.prog(VS,FS+`uniform sampler2D ob;uniform vec4 P;uniform vec2 Pv;uniform vec4 bl[4];uniform float table;void main(){vec2 u=texture(v,uv).xy;float d=texture(q,uv).r,h=texture(q,uv).a;
  float L=texture(c,uv-vec2(px.x,0)).x,R=texture(c,uv+vec2(px.x,0)).x,B=texture(c,uv-vec2(0,px.y)).x,A=texture(c,uv+vec2(0,px.y)).x,W=texture(c,uv).x;vec2 g=vec2(abs(A)-abs(B),abs(L)-abs(R));g/=length(g)+1e-4;u+=dt*g*W*vec2(1,1)*.010*min(d*6.,1.);
  u.y-=dt*min(d,1.4)*1.05;u.y+=dt*h*1.1;vec2 w=vec2(uv.x*asp,uv.y);u+=dt*min(d*5.,1.)*.10*(vec2(vn(w*7.+vec2(T*.35,0)),vn(w*7.+vec2(9.,T*.3)))-.5);
  vec2 r=w-P.xy*vec2(asp,1.);float f=exp(-dot(r,r)/(P.z*P.z));u=mix(u,Pv,f*P.w);for(int i=0;i<4;i++){if(bl[i].z<=0.)continue;vec2 e=w-bl[i].xy*vec2(asp,1.);float l=length(e);u+=e/(l+.01)*exp(-l*l/.012)*bl[i].z*dt*9.;}
  vec4 o1=texture(ob,uv);/* ledges carry smoke outward, the table spreads it */u=mix(u,vec2((o1.x*2.-1.)*.02+u.x*.99,max(u.y,-.03)),o1.z*.8);float tb=smoothstep(table+.03,table-.012,uv.y);u.y=mix(u.y,max(u.y,0.),tb);u*=exp(-dt*(.45+tb*.4));vec2 bd=smoothstep(vec2(0),vec2(.02),uv)*smoothstep(vec2(0),vec2(.02),1.-uv);u.y*=bd.y;o=vec4(clamp(u,-2.5,2.5),0,1);}`);
const pSrc=X.prog(VS,FS+`uniform vec4 sr[14];uniform vec4 sc[14];void main(){vec4 k=texture(q,uv);vec2 w=vec2(uv.x*asp,uv.y);for(int i=0;i<14;i++){if(sr[i].w<=0.)continue;vec2 e=w-sr[i].xy*vec2(asp,1.);float g=exp(-dot(e,e)/(sr[i].z*sr[i].z));float a=g*sr[i].w*dt;k.r+=a;k.g+=a*sc[i].x;k.b+=a*sc[i].y;k.a+=a*sc[i].z;}k.a*=exp(-dt*1.6);o=min(k,vec4(4.));}`);
const pCurl=X.prog(VS,FS+`void main(){float L=texture(v,uv-vec2(px.x,0)).y,R=texture(v,uv+vec2(px.x,0)).y,B=texture(v,uv-vec2(0,px.y)).x,A=texture(v,uv+vec2(0,px.y)).x;o=vec4((R-L-A+B)*.5/px.y,0,0,1);}`);
const pDiv=X.prog(VS,FS+`void main(){float L=texture(v,uv-vec2(px.x,0)).x,R=texture(v,uv+vec2(px.x,0)).x,B=texture(v,uv-vec2(0,px.y)).y,A=texture(v,uv+vec2(0,px.y)).y;o=vec4((R-L+A-B)*.5,0,0,1);}`);
const pJac=X.prog(VS,FS+`void main(){o=vec4((texture(q,uv-vec2(px.x,0)).x+texture(q,uv+vec2(px.x,0)).x+texture(q,uv-vec2(0,px.y)).x+texture(q,uv+vec2(0,px.y)).x-texture(c,uv).x)*.25,0,0,1);}`);
const pGrad=X.prog(VS,FS+`void main(){vec2 u=texture(v,uv).xy;u-=.5*vec2(texture(q,uv+vec2(px.x,0)).x-texture(q,uv-vec2(px.x,0)).x,texture(q,uv+vec2(0,px.y)).x-texture(q,uv-vec2(0,px.y)).x);o=vec4(u,0,1);}`);
const pBlur=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=texture(t,uv+d*float(i))*k;w+=k;}o=s/w;}`);
/* smoke light: march the density toward each light for self shadow, then forward scattering */
const pSmoke=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D dye,dh,soft;uniform vec2 kd,lp2,em2;uniform vec3 keyC,lc,sky0;uniform float asp,T,emb;
 float march(vec2 d,float j){float s=0.;for(int i=0;i<14;i++)s+=texture(dh,uv+d*(float(i)+j)/14.).r;return s/14.;}
 void main(){vec4 k=texture(dye,uv);float sf=texture(soft,uv).r;float d=k.r*.72+sf*.42;if(d<.002){o=vec4(0);return;}float j=h21(gl_FragCoord.xy+fract(T)*11.);vec2 A=vec2(asp,1.);float s1=march(kd*.16,j);vec2 e=1.5/vec2(textureSize(dye,0));vec2 g=vec2(texture(dye,uv+vec2(e.x,0)).r-texture(dye,uv-vec2(e.x,0)).r,texture(dye,uv+vec2(0,e.y)).r-texture(dye,uv-vec2(0,e.y)).r);float rel=clamp(.5-dot(g,normalize(kd*A))*1.5,.25,1.4);
  vec2 L=lp2-uv;float r=length(L*A);float s2=march(L*min(1.,.22/max(r,.01)),j);vec3 al=vec3(.93,.95,1.);vec2 cc=k.gb/max(d,.001);al=mix(al,vec3(1.,.36,.30),clamp(cc.x,0.,1.));al=mix(al,vec3(.25,.55,1.),clamp(cc.y,0.,1.));
  vec3 c=keyC*(exp(-s1*2.6)*.85+exp(-s1*.7)*.22)*rel*.34;c+=sky0*exp(-sf*.9)*.75;c+=lc*(exp(-s2*2.4)*.8+.12*exp(-s2*.6))/(r*r*5.5+.09)*.075;vec2 q=(em2-uv)*A;c+=vec3(1.,.36,.10)*emb*.0035/(dot(q,q)+.0022);float a=1.-exp(-d*1.25);o=vec4(c*al*a,a);}`);
const pComp=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D rk,sm,soft;uniform vec2 kd,win,lp2,R;uniform vec3 keyC,lc,back;uniform float T,lamp;void main(){vec4 s=texture(sm,uv);vec3 c=texture(rk,uv).rgb*(1.-s.a)+s.rgb;vec2 A=vec2(R.x/R.y,1.);
  /* dusty light shaft from the window */vec2 dr=normalize(-kd*A);vec2 q=(uv-vec2(.5)-win)*A;float al=dot(q,dr),ac=dot(q,vec2(-dr.y,dr.x));float sl=.55+.45*smoothstep(-.2,.2,sin(ac*34./(1.+al*.35)));float sf=exp(-ac*ac*7./(1.+al*.8))*exp(-al*.9)*smoothstep(-.15,.3,al);if(sf>.001)c+=keyC*sf*sl*.0105*(.7+.6*fbm(uv*A*4.+vec2(T*.03,-T*.02)));
  float d2=dot((uv-lp2)*A,(uv-lp2)*A);c+=lc*(.00022/(d2+.0006)+.0014/(d2+.09));o=vec4(c,1);}`);
/* dust in the light, each a tiny square added on top */
const pMote=X.prog(`#version 300 es
in vec2 p;out vec2 e;flat out vec4 k;uniform vec2 kd,win,lp2,R;uniform vec3 keyC,lc;uniform float T;`+NOISE+`void main(){vec2 A=vec2(R.x/R.y,1.),dr=normalize(-kd*A);float i=float(gl_InstanceID);vec2 q=vec2(fract(h21(vec2(i,1.))+T*.006*(h21(vec2(i,4.))-.3)+.02*sin(T*.3+i)),fract(h21(vec2(i,2.))-T*.008*(.3+h21(vec2(i,3.)))));float r=.0009+.0016*h21(vec2(i,5.));e=p*r*1.6;float ld=dot((q-lp2)*A,(q-lp2)*A);vec2 w=(q-vec2(.5)-win)*A;float b=dot(w,vec2(-dr.y,dr.x));k=vec4(keyC*exp(-b*b*6.)*.05+lc*.006/(ld+.03),r);gl_Position=vec4((q+e/A)*2.-1.,0,1);}`,HEAD+`in vec2 e;flat in vec4 k;out vec4 o;void main(){o=vec4(k.rgb*smoothstep(k.w*1.6,k.w*.4,length(e)),0);}`);
const quad=X.mesh([[2,new Float32Array([-1,-1,1,-1,-1,1,1,1])]]);
let W=2,H=2,G=null,hdr=null,rk=null,sm=null,shA=null,bgT=null,mir=null,ksT=null,ksN=0,dyh=null,vel,prs,div,crl,dye,sf1,sf2,ob=null,cam,asp=1.6,blow=[],puff=[],em=[.5,.8],table=.2;const tl=Tiler(gl,12,12),fov=.86;
const gov=Governor(E,1.9,()=>api.resize());let lamp={x:.7,y:.6,on:0},wind=0;
let spill=[];const ledges=[[-.72,.60,.30,-1],[.30,1.0,.30,1],[-.28,.76,.30,-1],[.42,.47,.36,1],[-.36,.29,.38,-1],[-.05,1.62,.2,-1]];
const proj=p=>{const d=V.sub(p,cam.e),z=V.dot(d,cam.f);return[V.dot(d,cam.r)/z/fov/asp+.5,V.dot(d,cam.up)/z/fov+.5]};
const api={resize(){const k=gov.k;W=round(E.W*k);H=round(E.H*k);asp=W/H;fit(E.stage.querySelector('canvas'),E.D);[G,hdr,rk,sm,shA,bgT,mir,ksT].forEach(x=>x&&x.free());G={g:X.mrt(W,H,['32','16','16']),a:X.mrt(W,H,['32','16','16'])};G.free=()=>{G.g.free();G.a.free()};hdr=X.fbo(W,H,16);rk=X.fbo(W,H,16);sm=X.fbo(W,H,16);shA=X.pair(W/2,H/2,16);bgT=X.fbo(W/2,H/2,16);mir=X.mrt(W,H,['32','16']);ksT=X.pair(W/2,H/2,16);ksN=0;C.size(W,H);tl.reset();
   const e=[.0,1.32,asp<1?6.6:3.75];cam={e,...camBasis(e,[0,.94,0])};em=proj([.2,1.94,-.5]);table=proj([0,0,.95])[1];spill=[[.02,1.60,-.2,.013,8],[.42,1.52,-.2,.012,7],[-.42,1.10,.1,.011,5],[.60,.99,.2,.013,7],[-.60,.74,.3,.012,6],[.80,.44,.4,.014,6],[-1.0,.58,.2,.011,5]].map((q,i)=>[...proj(q),q[3],q[4],.7+i*.13]);
   const vh=min(300,round(300/max(asp,1)*1.6)),vw=round(vh*asp);[vel,prs,div,crl,dye,sf1,sf2,dyh].forEach(x=>x&&x.free());vel=X.pair(vw,vh,16);prs=X.pair(vw,vh,16);div=X.fbo(vw,vh,16);crl=X.fbo(vw,vh,16);const dh=min(1000,H);dye=X.pair(dh*asp,dh,16);dyh=X.fbo(dh*asp/2,dh/2,16);sf1=X.fbo(vw,vh,16);sf2=X.fbo(vw,vh,16);
   const c=newCanvas(vw,vh),g=c.getContext('2d');g.fillStyle='rgb(128,0,0)';g.fillRect(0,0,vw,vh);const im=g.getImageData(0,0,vw,vh);for(const l of ledges){const[a,b]=proj([l[0],l[1],.2]),w=l[2]/asp/3.6*1.0;for(let y=0;y<vh;y++)for(let x=0;x<vw;x++){const u=(x+.5)/vw,v=1-(y+.5)/vh,dy=abs(v-b)/.012,dx=abs(u-a)/w;if(dy<1&&dx<1){const k=(1-dy)*smooth(1,.75,dx),i=(y*vw+x)*4;im.data[i]=128+127*clamp((u-a)/w*1.2+l[3]*.35,-1,1);im.data[i+2]=max(im.data[i+2],255*k*.85)}}}g.putImageData(im,0,0);if(!ob)ob=X.tex(2,2);gl.bindTexture(gl.TEXTURE_2D,ob);X.canvasTex(ob,c);this.warm=1},
 restart(){for(const f of[vel.r,vel.w,dye.r,dye.w,prs.r,prs.w]){X.to(f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}blow=[];puff=[]},
 sim(t,dt){const px=[1/vel.r.w,1/vel.r.h],b={px,dt,T:t,asp},P=E.ptr;const run=(p,to,u)=>{X.to(to);p.use({...b,...u});X.tri()};
   run(pCurl,crl,{v:vel.r});blow=blow.filter(o=>(o.t-=dt)>0);const bl=[];for(let i=0;i<4;i++){const o=blow[i];o?bl.push(o.x,o.y,o.t*5,0):bl.push(0,0,0,0)}
   const sp=E.H,pv=[clamp(P.vx/sp,-2,2)*.75,clamp(-P.vy/sp,-2,2)*.75];
   run(pForce,vel.w,{v:vel.r,q:dye.r,c:crl,ob,P:[P.x/E.W,1-P.y/E.H,.075,P.in&&P.sp>25?min(.5,P.sp/900):0],Pv:pv,bl,table});vel.swap();
   run(pDiv,div,{v:vel.r});for(let i=0;i<22;i++){run(pJac,prs.w,{q:prs.r,c:div});prs.swap()}run(pGrad,vel.w,{v:vel.r,q:prs.r});vel.swap();run(pAdv,vel.w,{v:vel.r,q:vel.r,dis:.05});vel.swap();
   puff=puff.filter(o=>(o.t-=dt)>0);const sr=[],sc=[];const w=.004*sin(t*1.7)+.003*sin(t*4.1);sr.push(em[0]+w-.012,em[1]-.030,.0085,9,em[0]+w+.016,em[1]-.028,.0065,6,em[0]+w*.6,em[1]+.012,.0045,3.2);sc.push(0,0,0,0,0,0,0,0,0,0,2.6,0);for(const q of spill){const n=.55+.45*sin(t*q[4]+q[0]*40);sr.push(q[0]+.004*sin(t*1.3+q[1]*9),q[1],q[2],q[3]*n);sc.push(0,0,0,0)}for(const o of puff.slice(-5)){sr.push(o.x+.01*sin(t*9+o.p),o.y,.017,o.k*7);sc.push(o.c[0],o.c[1],.15,0)}while(sr.length<56){sr.push(0,0,1,0);sc.push(0,0,0,0)}
   run(pSrc,dye.w,{q:dye.r,sr,sc});dye.swap();run(pMac,dye.w,{v:vel.r,q:dye.r,dis:.115,dpx:[1/dye.r.w,1/dye.r.h]});dye.swap()},
 frame(t,dt){gov.tick();gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);const P=E.ptr,B=cam.m,R=[W,H];
  /* anti-aliased geometry builds up over the first frames */if(tl.busy)tl.run(W,H,acc=>{X.to(G.g);pGeo.use({R,J:[(acc*.754877)%1-.5,(acc*.569840)%1-.5],eye:cam.e,B,fov});X.tri();if(!G.l)G.l=G.a.t.map(x=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);return f});
     if(!acc){for(let i=0;i<3;i++){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.g.fb);gl.readBuffer(gl.COLOR_ATTACHMENT0+i);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,G.l[i]);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST)}}
     else{gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.bindFramebuffer(gl.FRAMEBUFFER,G.l[1]);gl.viewport(0,0,W,H);pAcc.use({t:G.g.t[1],a:1/(acc+1)});X.tri();gl.disable(gl.BLEND)}});
  if(this.warm){this.warm=0;for(let i=0;i<200;i++)this.sim(i/50-5,1/50)}
  const steps=clamp(ceil(dt/.017),1,3);for(let i=0;i<steps;i++)this.sim(t,min(dt/steps,.02));
  const h=E.hour,ng=nightOf(h),gold=exp(-pow((h-18)/1.5,2))+exp(-pow((h-6.6)/1.3,2));if(P.in&&P.sp>900&&Math.random()<dt*4)E.snd.hiss(420,.6,.06);const keyC=V.mul(V.mix(V.mix([1,.95,.86],[1,.52,.22],clamp(gold)),[.34,.50,.95],ng),mix(7.5,2.6,ng)),sky0=V.mul(V.mix(V.mix([.55,.68,.85],[.62,.42,.40],clamp(gold)),[.08,.13,.28],ng),.20),back=V.mul(V.mix(V.mix([.30,.36,.42],[.55,.26,.13],clamp(gold)),[.03,.055,.13],ng),mix(.30,.55,ng));
  const kd3=V.norm([-.72,.62,.10]),win=[-.42,.42];let kd=[-.80/asp*1.2,.62];
  if(P.in){lamp.x+=(P.x/E.W-lamp.x)*(1-exp(-dt*14));lamp.y+=(1-P.y/E.H-lamp.y)*(1-exp(-dt*14))}else{lamp.x+=(.70+.12*sin(t*.23)-lamp.x)*(1-exp(-dt*.8));lamp.y+=(.60+.10*sin(t*.31)-lamp.y)*(1-exp(-dt*.8))}
  const pw=P.down?2.4:1;lamp.on+=((P.in?1:.55)*pw-lamp.on)*(1-exp(-dt*5));const lz=.95,q=[(lamp.x-.5)*asp*fov,(lamp.y-.5)*fov],lz0=cam.e[2]-lz,lp=V.add(V.add(V.add(cam.e,cam.f,lz0),cam.r,q[0]*lz0),cam.up,q[1]*lz0),lc=V.mul([1,.62,.30],lamp.on*mix(1.5,2.6,ng)*(1+.05*sin(t*11)*sin(t*7.3))),emb=1+.3*sin(t*1.3)+.2*sin(t*3.7);
  X.to(sf1);pBlur.use({t:dye.r,d:[1.2/sf1.w,0]});X.tri();X.to(sf2);pBlur.use({t:sf1,d:[0,1.2/sf1.h]});X.tri();
  const g={g0:G.a.t[0],g1:G.a.t[1],g2:G.a.t[2],R,eye:cam.e,B,fov,T:t,keyD:kd3,keyC,sky0,lp,lc,ember:[.2,1.96,-.5],emb,wet:1,win,back,ngt:ng,asp};
  /* once the stones are stored */if(!ksN){X.to(mir);pMir.use(g);X.tri()}if(ksN<48){X.to(ksT.w);pKs.use({...g,ks:ksT.r,ka:1/++ksN});X.tri();ksT.swap()}
  X.to(shA.w);pSh.use({...g,dn:sf2,kd,ks:ksT.r});X.tri();const rw=shA.w;shA.swap();X.to(shA.w);pMixS.use({a:rw,b:this.shp||rw,px:[1/rw.w,1/rw.h],k:.5});X.tri();
  const sh=shA.w;X.to(dyh);pHalf.use({t:dye.r});X.tri();X.to(sm);pSmoke.use({dye:dye.r,dh:dyh,soft:sf2,kd,lp2:[lamp.x,lamp.y],em2:em,keyC,lc,sky0,asp,T:t,emb});X.tri();
  X.to(bgT);pBg.use(g);X.tri();X.to(rk);pRock.use({...g,dye:sm,sh,bgt:bgT,m0:mir.t[0],m1:mir.t[1]});X.tri();X.to(hdr);pComp.use({rk,sm,soft:sf2,kd,win,lp2:[lamp.x,lamp.y],R,keyC,lc,back,T:t,lamp:lamp.on});X.tri();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);pMote.use({kd,win,lp2:[lamp.x,lamp.y],R,keyC,lc,T:t});quad.draw(34,gl.TRIANGLE_STRIP);gl.disable(gl.BLEND);
  C.out(hdr,t,{ex:1.25,bl:.07,vig:.75,ca:.004,sharp:.3,sat:1.1,grain:.025,tint:[1.03,1,.96]})},
 click(x,y){puff.push({x:x/E.W,y:1-y/E.H,t:1.3,k:1,p:rnd(9),c:pick([[0,0],[.75,0],[0,.8],[.6,.6]])});blow.push({x:x/E.W,y:1-y/E.H,t:.12});E.snd.hiss(700,1.1,.12,'lowpass')}};return api}});
