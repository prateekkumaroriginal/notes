'use strict';
const {sin,cos,min,max,abs,sqrt,exp,hypot,atan2,floor,ceil,round,pow,PI,sign}=Math,TAU=PI*2;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[floor(rnd(a.length))];
const angd=(a,b)=>{let d=(a-b)%TAU;return d>PI?d-TAU:d<-PI?d+TAU:d};
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lerpHex=(a,b,t)=>{a=hex(a);b=hex(b);return a.map((v,i)=>mix(v,b[i],t))};
const css=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
/* value of a colour ramp [[hour,'#hex'],...] at an hour, wrapping at midnight */
const ramp=(r,h)=>{for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],e=b[0]<=a[0]?b[0]+24:b[0],x=h<a[0]?h+24:h;if(x>=a[0]&&x<=e)return lerpHex(a[1],b[1],(x-a[0])/(e-a[0]))}return hex(r[0][1])};
const nightOf=h=>1-smooth(5.2,7.4,h)*(1-smooth(17.6,19.8,h));
const NOISE=`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
`;
const VS=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2DShadow;
`;
function GLX(cv,opt){
  const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',...opt});
  if(!gl)throw Error('This browser has no WebGL 2');
  gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  const X={gl,
    prog(vs,fs,attrs=['p']){const o=gl.createProgram();gl.attachShader(o,sh(gl.VERTEX_SHADER,vs));gl.attachShader(o,sh(gl.FRAGMENT_SHADER,fs));attrs.forEach((a,i)=>gl.bindAttribLocation(o,i,a));gl.linkProgram(o);if(!gl.getProgramParameter(o,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(o));
      const u={},n=gl.getProgramParameter(o,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(o,i);u[a.name.replace('[0]','')]=[gl.getUniformLocation(o,a.name),a.type,a.size]}
      return{o,use(v={}){gl.useProgram(o);let unit=0;for(const k in u){const[l,t]=u[k],x=v[k];if(x===undefined)continue;
        if(t===gl.SAMPLER_2D||t===gl.SAMPLER_2D_SHADOW){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,x.tex||x);gl.uniform1i(l,unit++)}
        else if(t===gl.FLOAT)x.length!==undefined?gl.uniform1fv(l,x):gl.uniform1f(l,x);else if(t===gl.INT)gl.uniform1i(l,x);
        else if(t===gl.FLOAT_VEC2)gl.uniform2fv(l,x);else if(t===gl.FLOAT_VEC3)gl.uniform3fv(l,x);else if(t===gl.FLOAT_VEC4)gl.uniform4fv(l,x);
        else if(t===gl.FLOAT_MAT3)gl.uniformMatrix3fv(l,false,x);else if(t===gl.FLOAT_MAT4)gl.uniformMatrix4fv(l,false,x)}}}},
    tex(w,h,f='8',lin=true,data=null){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const F={8:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE],16:[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT]}[f];gl.texImage2D(gl.TEXTURE_2D,0,F[0],w,h,0,F[1],F[2],data);
      for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,lin?gl.LINEAR:gl.NEAREST);return t},
    fbo(w,h,f='8',lin=true){w=max(2,round(w));h=max(2,round(h));const tex=X.tex(w,h,f,lin),fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return{tex,fb,w,h,free(){gl.deleteTexture(tex);gl.deleteFramebuffer(fb)}}},
    pair(w,h,f){let a=X.fbo(w,h,f),b=X.fbo(w,h,f);return{get r(){return a},get w(){return b},swap(){[a,b]=[b,a]},free(){a.free();b.free()}}},
    canvasTex(t,c){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)},
    to(f){gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.fb:null);gl.viewport(0,0,f?f.w:cv.width,f?f.h:cv.height)},
    tri(){gl.bindVertexArray(tv);gl.drawArrays(gl.TRIANGLES,0,3)}};
  const tv=gl.createVertexArray();gl.bindVertexArray(tv);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  return X}
const newCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=max(1,round(w));c.height=max(1,round(h));return c};
function blob(c,x,y,r,col,a=1){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,css(col,a));g.addColorStop(.35,css(col,a*.42));g.addColorStop(1,css(col,0));c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}

/* ---------- sound: silent until switched on ---------- */
let AC=null,noiseBuf=null;
function Sound(){let out=null,bed=null,on=false;
  const need=()=>{if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();noiseBuf=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}AC.resume();if(!out){out=AC.createGain();out.gain.value=0;out.connect(AC.destination)}};
  const env=(v,a,d)=>{const g=AC.createGain(),t=AC.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);g.connect(out);return g};
  return{get on(){return on},live:true,
    set(v,spec){on=v;if(v){need();if(spec&&!bed){bed=spec.map(([type,f,q,vol,wob])=>{const s=AC.createBufferSource(),b=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noiseBuf;s.loop=true;s.playbackRate.value=rnd(.8,1.1);b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=vol;if(wob){const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=wob;lg.gain.value=vol*.5;l.connect(lg).connect(g.gain);l.start()}s.connect(b).connect(g).connect(out);s.start();return s})}}this.fade()},
    fade(){if(out)out.gain.setTargetAtTime(on&&this.live?.7:0,AC.currentTime,.15)},
    tone(f,d=.6,v=.12,type='sine',f2){if(!on||!this.live)return;const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f,AC.currentTime);if(f2)o.frequency.exponentialRampToValueAtTime(f2,AC.currentTime+d*.8);o.connect(env(v,.008,d));o.start();o.stop(AC.currentTime+d+.1)},
    hiss(f=1200,d=.3,v=.15,type='bandpass',q=1){if(!on||!this.live)return;const s=AC.createBufferSource(),b=AC.createBiquadFilter();s.buffer=noiseBuf;b.type=type;b.frequency.value=f;b.Q.value=q;s.connect(b).connect(env(v,.01,d));s.start(0,rnd(2));s.stop(AC.currentTime+d+.1)}}}
const SCENES=[];
