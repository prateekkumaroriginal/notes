/* ---------- shared 2D fluid: pressure-projected velocity, sharp MacCormack dye, moving solid obstacles ----------
   Space: uv 0..1, y up. Velocity is in screen heights per second. Dye rgba is free for the scene to define.
   const F=Fluid(X,{force:GLSL that edits vec2 u, src:GLSL that edits vec4 k, decl:GLSL uniforms, iters:22});
   F.resize(asp,velHeight,dyeHeight); F.step(dt,{T,...uniforms}); F.vel F.dye F.prs are textures; F.solid is a target you draw into:
   rg = solid velocity * .25 + .5 (screen heights / s), b = solid 0..1. In force/src: uv, w=vec2(uv.x*asp,uv.y), d=texture(q,uv) dye, W curl, T, dt, asp. */
function Fluid(X,o={}){const{gl}=X,FS=HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D v,q,c,sl;uniform vec2 px,dpx;uniform float dt,T,asp,dis,vor;${o.decl||''}
 `;const P={
  adv:FS+`void main(){o=texture(q,uv-dt*texture(v,uv).xy*vec2(1./asp,1.))*exp(-dt*dis);}`,
  mac:FS+`void main(){vec2 k=dt*vec2(1./asp,1.),p=uv-k*texture(v,uv).xy;vec4 f=texture(q,p),b=texture(q,p+k*texture(v,p).xy),r=f+.5*(texture(q,uv)-b);vec2 g=(floor(p/dpx-.5)+.5)*dpx;vec4 a0=texture(q,g),a1=texture(q,g+vec2(dpx.x,0)),a2=texture(q,g+vec2(0,dpx.y)),a3=texture(q,g+dpx);o=clamp(r,min(min(a0,a1),min(a2,a3)),max(max(a0,a1),max(a2,a3)))*exp(-dt*dis);}`,
  curl:FS+`void main(){float L=texture(v,uv-vec2(px.x,0)).y,R=texture(v,uv+vec2(px.x,0)).y,B=texture(v,uv-vec2(0,px.y)).x,A=texture(v,uv+vec2(0,px.y)).x;o=vec4((R-L-A+B)*.5/px.y,0,0,1);}`,
  force:FS+`void main(){vec2 u=texture(v,uv).xy,w=vec2(uv.x*asp,uv.y);vec4 d=texture(q,uv);float L=texture(c,uv-vec2(px.x,0)).x,R=texture(c,uv+vec2(px.x,0)).x,B=texture(c,uv-vec2(0,px.y)).x,A=texture(c,uv+vec2(0,px.y)).x,W=texture(c,uv).x;vec2 g=vec2(abs(A)-abs(B),abs(L)-abs(R));g/=length(g)+1e-4;u+=dt*g*W*vor;
   ${o.force||''}
   vec4 s=texture(sl,uv);u=mix(u,(s.rg-.5)*4.,smoothstep(.3,.7,s.b));o=vec4(clamp(u,-4.,4.),0,1);}`,
  src:FS+`void main(){vec4 k=texture(q,uv);vec2 w=vec2(uv.x*asp,uv.y);
   ${o.src||''}
   k*=1.-.9*smoothstep(.5,.9,texture(sl,uv).b);o=min(k,vec4(${(o.cap||4).toFixed(1)}));}`,
  div:FS+`void main(){vec2 C=texture(v,uv).xy;vec2 l=texture(v,uv-vec2(px.x,0)).xy,r=texture(v,uv+vec2(px.x,0)).xy,b=texture(v,uv-vec2(0,px.y)).xy,a=texture(v,uv+vec2(0,px.y)).xy;o=vec4((r.x-l.x+a.y-b.y)*.5,0,0,1);}`,
  jac:FS+`float fpr(vec2 e,float C){vec2 k=uv+e;return mix(texture(q,k).x,C,smoothstep(.4,.6,texture(sl,k).b));}void main(){float C=texture(q,uv).x;o=vec4((fpr(vec2(px.x,0),C)+fpr(-vec2(px.x,0),C)+fpr(vec2(0,px.y),C)+fpr(-vec2(0,px.y),C)-texture(c,uv).x)*.25,0,0,1);}`,
  grad:FS+`float fpr(vec2 e,float C){vec2 k=uv+e;return mix(texture(q,k).x,C,smoothstep(.4,.6,texture(sl,k).b));}void main(){float C=texture(q,uv).x;vec2 u=texture(v,uv).xy-.5*vec2(fpr(vec2(px.x,0),C)-fpr(-vec2(px.x,0),C),fpr(vec2(0,px.y),C)-fpr(-vec2(0,px.y),C));vec4 s=texture(sl,uv);u=mix(u,(s.rg-.5)*4.,smoothstep(.5,.8,s.b));o=vec4(u,0,1);}`};
 const G={};for(const k in P)G[k]=X.prog(VS,P[k]);let vel,prs,dye,div,crl,asp=1;const F={
  resize(a,vh=280,dh=900){asp=a;[vel,prs,dye,div,crl,F.solid].forEach(x=>x&&x.free());const vw=round(vh*a);vel=X.pair(vw,vh,16);prs=X.pair(vw,vh,16);div=X.fbo(vw,vh,16);crl=X.fbo(vw,vh,16);dye=X.pair(dh*a,dh,16);F.solid=X.fbo(vw,vh,16);X.to(F.solid);gl.clearColor(.5,.5,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.clearColor(0,0,0,0)},
  clear(){for(const f of[vel.r,vel.w,dye.r,dye.w,prs.r,prs.w]){X.to(f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}},
  step(dt,u={}){dt=min(dt,1/30);gl.disable(gl.BLEND);const b={T:0,vor:o.vor??.01,...u,dt,asp,sl:F.solid,px:[1/vel.r.w,1/vel.r.h],dpx:[1/dye.r.w,1/dye.r.h]},run=(p,to,e)=>{X.to(to);G[p].use({...b,...e});X.tri()};
   run('curl',crl,{v:vel.r});run('force',vel.w,{v:vel.r,q:dye.r,c:crl});vel.swap();run('div',div,{v:vel.r});for(let i=0,n=o.iters||22;i<n;i++){run('jac',prs.w,{q:prs.r,c:div});prs.swap()}run('grad',vel.w,{v:vel.r,q:prs.r});vel.swap();
   run('adv',vel.w,{v:vel.r,q:vel.r,dis:u.vdis??.05});vel.swap();run('src',dye.w,{q:dye.r,v:vel.r});dye.swap();run('mac',dye.w,{v:vel.r,q:dye.r,dis:u.ddis??.1});dye.swap()},
  get vel(){return vel.r},get dye(){return dye.r},get prs(){return prs.r},get curl(){return crl}};return F}
