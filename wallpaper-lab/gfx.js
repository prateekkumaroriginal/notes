/* ---------- cinematic layer for scenes 6 to 10: HDR targets, meshes, matrices, bloom, film tone curve ---------- */
const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>hypot(a[0],a[1],a[2]),norm:a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]};
const M4={persp(fy,asp,n,f){const t=1/Math.tan(fy/2),r=1/(n-f);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)*r,-1,0,0,2*f*n*r,0])},
  look(e,c,u=[0,1,0]){const z=V.norm(V.sub(e,c)),x=V.norm(V.cross(u,z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1])},
  mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}};
/* basis columns (right, up, forward) for a camera at e looking at c */
const camBasis=(e,c,u=[0,1,0])=>{const f=V.norm(V.sub(c,e)),r=V.norm(V.cross(f,u)),up=V.cross(r,f);return{r,up,f,m:new Float32Array([...r,...up,...f])}};
const N3=`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28)*p+3.1;a*=.5;}return s;}
vec3 bbody(float t){t/=100.;vec3 c;c.r=t<66.?1.:clamp(1.2929*pow(t-60.,-.1332),0.,1.);c.g=t<66.?clamp(.39008*log(t)-.63184,0.,1.):clamp(1.1299*pow(t-60.,-.0755),0.,1.);c.b=t>66.?1.:t<19.?0.:clamp(.54321*log(t-10.)-1.19625,0.,1.);return c*c;}
`;
function Cine(X){const{gl}=X;let mips=[];
  const down=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 d){vec3 c=min(texture(t,uv+d*px).rgb,vec3(60.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.35):c;}
   void main(){vec3 c=g(vec2(0))*.125+(g(vec2(-2,-2))+g(vec2(2,-2))+g(vec2(-2,2))+g(vec2(2,2)))*.03125+(g(vec2(0,-2))+g(vec2(0,2))+g(vec2(-2,0))+g(vec2(2,0)))*.0625+(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125;o=vec4(max(c,0.),1);}`);
  const upP=X.prog(VS,HEAD+`in vec2 uv;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(t,uv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(s/16.*k,1);}`);
  const fin=X.prog(VS,HEAD+NOISE+`in vec2 uv;out vec4 o;uniform sampler2D t,b;uniform vec2 px;uniform float T,ex,bl,vig,ca,sharp,sat,grain;uniform vec3 lift,tint;
   vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
   vec3 s(vec2 p){return max(texture(t,p).rgb,0.);}
   void main(){vec2 q=uv-.5;float r2=dot(q,q);vec2 d=q*r2*ca;vec3 c=vec3(s(uv+d).r,s(uv).g,s(uv-d).b);
    if(sharp>0.){vec3 n=s(uv+vec2(0,px.y)),e=s(uv+vec2(px.x,0)),w=s(uv-vec2(px.x,0)),z=s(uv-vec2(0,px.y));vec3 lo=min(c,min(min(n,e),min(w,z))),hi=max(c,max(max(n,e),max(w,z)));c=clamp(c+(c*4.-n-e-w-z)*sharp*.25,lo*.85,hi*1.15);}
    c=mix(c,texture(b,uv).rgb,bl);c*=ex*tint*mix(1.,smoothstep(.95,.12,r2*1.5),vig);c=aces(c*1.35);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=pow(c,vec3(1./2.2));c+=lift*(1.-c);
    c+=(h21(gl_FragCoord.xy+fract(T*7.31)*517.)-.5)*(grain*(1.-l*.7)+1./255.);o=vec4(c,1);}`);
  return{size(w,h){mips.forEach(m=>m.free());mips=[];for(let i=0;i<7;i++){w/=2;h/=2;if(min(w,h)<6)break;mips.push(X.fbo(w,h,16))}},
    bloom(src){gl.disable(gl.BLEND);let s=src;mips.forEach((m,i)=>{X.to(m);down.use({t:s,px:[1/s.w,1/s.h],first:i?0:1});X.tri();s=m});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=mips.length-1;i>0;i--){X.to(mips[i-1]);upP.use({t:mips[i],px:[1/mips[i].w,1/mips[i].h],k:.92});X.tri()}gl.disable(gl.BLEND);return mips[0]},
    out(src,T,o={}){const b=this.bloom(src);X.to(null);fin.use({t:src,b,px:[1/src.w,1/src.h],T,ex:1,bl:.05,vig:.6,ca:.006,sharp:.25,sat:1.05,grain:.022,lift:[0,0,0],tint:[1,1,1],...o});X.tri()}}}
/* extra GL plumbing on top of GLX */
function GLXX(cv){const X=GLX(cv),gl=X.gl;gl.getExtension('EXT_float_blend');
  X.mrt=(w,h,fmts,depth)=>{w=max(2,round(w));h=max(2,round(h));const fb=gl.createFramebuffer(),t=fmts.map(f=>X.tex(w,h,f==='32'?'16':f,true));let rb=null,dt=null;if(fmts.includes('32'))fmts.forEach((f,i)=>{if(f==='32'){gl.bindTexture(gl.TEXTURE_2D,t[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null)}});gl.bindFramebuffer(gl.FRAMEBUFFER,fb);t.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0));
    if(depth){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)}
    gl.drawBuffers(t.map((_,i)=>gl.COLOR_ATTACHMENT0+i));gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);return{tex:t[0],t,fb,w,h,free(){t.forEach(x=>gl.deleteTexture(x));gl.deleteFramebuffer(fb);rb&&gl.deleteRenderbuffer(rb)}}};
  /* multisampled HDR target with depth; resolve() copies it into a plain one */
  X.msaa=(w,h,n=4)=>{w=max(2,round(w));h=max(2,round(h));const fb=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer(),out=X.fbo(w,h,16);n=min(n,gl.getParameter(gl.MAX_SAMPLES));gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA16F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
    return{fb,w,h,out,resolve(){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,out.fb);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);return out},free(){gl.deleteRenderbuffer(c);gl.deleteRenderbuffer(d);gl.deleteFramebuffer(fb);out.free()}}};
  X.wrap=(t,s=gl.REPEAT,r=s)=>{gl.bindTexture(gl.TEXTURE_2D,t.tex||t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,s);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,r);return t};
  /* attrs: [size, Float32Array, divisor] in shader location order */
  X.mesh=(attrs,idx)=>{const va=gl.createVertexArray();gl.bindVertexArray(va);const bufs=attrs.map(([n,d,div],i)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,div===2?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,0,0);if(div)gl.vertexAttribDivisor(i,1);return b});let ib=null,cnt=attrs[0][1].length/attrs[0][0];if(idx){ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);cnt=idx.length}gl.bindVertexArray(null);
    const ty=idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;return{put(i,d){gl.bindBuffer(gl.ARRAY_BUFFER,bufs[i]);gl.bufferSubData(gl.ARRAY_BUFFER,0,d)},draw(n,mode=gl.TRIANGLES){gl.bindVertexArray(va);if(n===undefined)idx?gl.drawElements(mode,cnt,ty,0):gl.drawArrays(mode,0,cnt);else if(n>0)idx?gl.drawElementsInstanced(mode,cnt,ty,0,n):gl.drawArraysInstanced(mode,0,cnt,n);gl.bindVertexArray(null)}}};
  return X}
/* picks a render scale for a pixel budget (in megapixels) and lowers it when this machine cannot keep up */
function Governor(E,mp,onDrop){let last=0,acc=0,n=0,b=mp;return{get k(){return min(E.D,sqrt(b*1e6/max(1,E.W*E.H)))},tick(){const t=performance.now(),d=t-last;last=t;if(d>120)return;acc+=d;if(++n<110)return;const a=acc/n;acc=n=0;if(a>22&&b>mp*.4){b*=.78;onDrop()}}}}
/* runs the costly geometry samples: the first whole, later ones in tiles so no frame stalls */
function Tiler(gl,samples,tiles){let n=0,k=0;return{reset(){n=k=0},get n(){return n},get k(){return k},get busy(){return n<samples},run(W,H,f){const a=n?k/tiles:0,b=n?(k+1)/tiles:1,x=floor(W*a),w=ceil(W*b)-x;gl.enable(gl.SCISSOR_TEST);gl.scissor(x,0,w,H);f(n,!n);gl.disable(gl.SCISSOR_TEST);if(!n||++k>=tiles){k=0;n++}}}}
