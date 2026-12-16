/* Void Strike orbit: the game's title screen ("Silver Orbit") as a live wallpaper.
   The planet, ring, moon and rock shaders, the camera and the generated textures are ported from
   bullet-hell-game (src/renderer/src/components/game/screens/orbit). Changes from the game:
   the sun is a uniform that follows the hour, the dust belt grows with the days, the pointer can
   drag the camera, and a 2D layer draws one satellite per open app, strikes and comets. */
const ORBIT = {
  maxWidth:1600, maxHeight:1000, pointerResponse:3, seed:4021, multiplier:16807, modulus:2147483647,
  noiseSize:512, noiseRange:256, skySize:2048, stars:11000, starRadius:.3, starSpread:1.27, starExponent:8,
  starOpacity:.18, starOpacityRange:.75, haloInterval:48, haloRadius:7,
  latitudeSteps:6, longitudeSteps:9, twist:.27, roughness:.4, baseRadius:.7, rockY:.71, rockZ:.8,
  dustCount:245, dustOrbit:2.18, beltWidth:.53, beltHeight:.19, beltOffset:-.06, dustSize:.0015, dustRange:.014, dustExponent:4,
  rockAngles:[-.58,.39,1.6,2.68,4.1,4.86,5.21], rockOrbit:2.36, rockHeight:.08, rockSize:.032, rockRange:.017,
  dustPerDay:18, dustMax:1500,                       // wallpaper only: fragments the belt gains each day, and the cap
};
const CAMERA = {
  yaw:.46, yawRate:.147, yawPointer:.08, tilt:.33, tiltRange:.19, tiltRate:.24, tiltPointer:.056,
  roll:.47, rollRange:.15, rollRate:.2, rollPointer:.045, distance:4.24, distanceRange:.51, distanceRate:.201, phase:.33,
  centerX:.412, centerY:.022, drift:.04, horizontalRate:.19, verticalRate:.27, pointerX:.025, pointerY:.019, zoom:1.58,
  designAspect:1280/720,
};
const SUN_HEIGHT = .55, SUN_REACH = .835;            // at 19:18 this is the game's fixed sun, (-0.79, 0.55, -0.27)

const LIGHTING = `
uniform vec3 SUN;
const float POLAR_RADIUS = 0.946;
const float INNER_RING = 1.21;
const float OUTER_RING = 2.19;
const float CLOUD_SPEED = 0.042;
const float RING_SPEED = 0.083;
const float MOON_SPEED = 0.091;
const float OUTER_MOON_RADIUS = 0.091;
const float INNER_MOON_RADIUS = 0.049;
const float OUTER_MOON_ORBIT = 2.36;
const float INNER_MOON_ORBIT = 1.117;
const vec3 POLAR_SCALE = vec3(1., 1. / POLAR_RADIUS, 1.);

float planetLight(vec3 position) {
  vec3 p = position * POLAR_SCALE;
  vec3 light = normalize(SUN * POLAR_SCALE);
  return smoothstep(.973, 1.027, length(p + light * max(0., -dot(p, light))));
}`;
const FULLSCREEN_VERT = `#version 300 es
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p,0.,1.);
}`;
const ROCK_VERT = `#version 300 es
precision highp float;
${LIGHTING}
layout(location=0) in vec3 point;
layout(location=1) in vec3 face;
layout(location=2) in vec4 orbit;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 offset;
uniform float zoom;
uniform vec2 size;
uniform float t;
out vec3 color;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float a=orbit.x+t*RING_SPEED*pow(2.45/orbit.y,1.5);
 vec3 center=vec3(sin(a)*orbit.y,orbit.z,cos(a)*orbit.y);
 vec3 p=point;vec3 n=face;
 mat2 A=spin(orbit.x*27.+t*.37),B=spin(t*.68+orbit.z*76.);
 p.xy=A*p.xy;n.xy=A*n.xy;p.yz=B*p.yz;n.yz=B*n.yz;
 vec3 v=transpose(basis)*(center+p*orbit.w-eye);
 vec2 uv=zoom*v.xy/(-v.z)+offset;
 gl_Position=vec4(uv*vec2(2. * size.y / size.x,2.)*(-v.z),(-v.z)*.45-1.,-v.z);
 float lit=max(0.,dot(n,normalize(SUN)));
 color=vec3(.024,.034,.052)+vec3(.68,.72,.8)*sqrt(lit)*.87*planetLight(center);
}`;
const ROCK_FRAG = `#version 300 es
precision highp float;
in vec3 color;
out vec4 outColor;
void main(){ outColor = vec4(color,1.); }`;
const PLANET_FRAG = `#version 300 es
precision highp float;
${LIGHTING}
uniform sampler2D grain;
uniform sampler2D stars;
uniform vec2 size;
uniform float t;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 offset;
uniform float zoom;
out vec4 frag;

const float FAR = 1000.;
const vec3 ICE = vec3(.49, .69, .96);

float noiseAt(vec2 p) {
  return textureLod(grain, p / float(textureSize(grain, 0).x), 0.).r;
}

float cloud(vec2 p) {
  return noiseAt(p)*.49 + noiseAt(p*2.14+13.)*.26 + noiseAt(p*4.26)*.14
       + noiseAt(p*8.54)*.075 + noiseAt(p*17.2)*.035;
}

// Return the front intersection and closest approach, even for a grazing miss.
vec2 hit(vec3 origin, vec3 ray, float radius) {
  float b = dot(origin, ray);
  float d = max(0., dot(origin, origin) - b*b);
  float h = radius*radius - d;
  return vec2(h > 0. ? -b - sqrt(h) : FAR, sqrt(d));
}

float gap(float r, float start, float end, float blur) {
  return smoothstep(start-blur, start+blur, r) * (1.-smoothstep(end-blur, end+blur, r));
}

// The same radial density determines transmitted light and the shadow on the clouds.
float density(float r, float blur) {
  if (r < INNER_RING || r > OUTER_RING) return 0.;
  float a = smoothstep(INNER_RING, 1.37, r) * (1.-smoothstep(2.11, OUTER_RING, r));
  a *= .26 + .74*smoothstep(1.395, 1.42, r);
  a *= 1. - .95*gap(r, 1.78, 1.85, blur);
  a *= 1. - .86*gap(r, 2.007, 2.021, blur);
  a *= 1. - .46*gap(r, 1.52, 1.56, blur);
  float bands = .48 + .32*noiseAt(vec2(r*54., 12.)) + .18*noiseAt(vec2(r*146., 28.));
  float fine = textureLod(grain, vec2(r*1.3, .43), max(0., log2(blur*620.))).r;
  return a * (bands + (fine-.5)*.36);
}

vec3 weather(vec3 p) {
  float lat = asin(clamp(p.y, -1., 1.));
  float longitude = atan(p.x, p.z) - t*CLOUD_SPEED;
  // Advect neighboring jet streams at different speeds. Wrap the storm at the dateline.
  vec2 vortex = vec2(atan(sin(longitude+.46), cos(longitude+.46)), lat-.185);
  vortex.y *= 2.25;
  float radius = length(vortex);
  float swirl = exp(-radius*radius*13.);
  float angle = swirl*2.7;
  vec2 flow = mat2(cos(angle), sin(angle), -sin(angle), cos(angle))*vortex;
  float belt = lat + (flow.y-vortex.y)*.39;
  vec2 uv = vec2(longitude+(flow.x-vortex.x)+.06*sin(lat*19.+t*.27), belt);
  vec2 streams = uv*vec2(8., 29.);
  float eddies = cloud(streams + 1.65*cloud(streams*1.74));
  float wisps = cloud(streams*vec2(3., 4.) + 3.6*eddies);
  float y = belt + .048*(eddies-.5) + .012*(wisps-.5);
  float band = .49*noiseAt(vec2(11., y*15.)) + .28*noiseAt(vec2(1., y*66.))
             + .15*noiseAt(vec2(3., y*165.)) + .08*noiseAt(vec2(23., y*320.));
  float value = band + .44*(eddies-.5) + .35*(wisps-.5) + .075*sin(27.*y);
  value += .15*swirl*cos(radius*66. + 3.*wisps);
  vec3 low = mix(vec3(.21,.30,.42), vec3(.47,.405,.355), .36+.28*sin(y*16.));
  return mix(low, vec3(.99,.975,.94), smoothstep(.13,.92,value));
}

vec3 moonSurface(vec3 normal, vec3 center, vec3 light) {
  vec3 p = normal + .25*normalize(center);
  vec2 uv = p.xy*11. + p.z*4.;
  float rock = cloud(uv) + .38*cloud(uv*4.);
  vec2 slope = vec2(cloud(uv+vec2(.09,0.)), cloud(uv+vec2(0.,.09))) - cloud(uv);
  // Crater bowls have inward sloping walls and a narrow raised lip.
  vec2 cell = floor(uv);
  vec2 delta = fract(uv)-.5 + .22*(vec2(noiseAt(cell),noiseAt(cell+19.))-.5);
  float r = length(delta) / (.14+.22*noiseAt(cell+31.));
  float wall = smoothstep(.46, .91, r) - smoothstep(.91, 1.18, r);
  vec3 n = normalize(normal + vec3(slope*2.4-delta*wall*1.65, 0.));
  float direct = max(0., dot(n, light)) * smoothstep(-.14,.18,dot(normal,light));
  float reflected = max(0., dot(normal, -normalize(center)));
  return vec3(.012,.017,.026) + ICE*.092*reflected
       + vec3(.92,.9,.87)*rock*sqrt(direct*planetLight(center))*(.86+.23*wall);
}

void main() {
  vec2 uv = (gl_FragCoord.xy-.5*size)/size.y-offset;
  vec3 ray = normalize(basis*vec3(uv,-zoom));
  vec3 light = normalize(SUN);
  vec3 scaledRay = ray*POLAR_SCALE;
  vec2 planet = hit(eye*POLAR_SCALE, normalize(scaledRay), 1.);
  float depth = planet.x/length(scaledRay);
  vec2 sky = ray.xy/(max(.1,-ray.z)+1.)*1.54;
  vec2 sunDir = normalize((transpose(basis)*light).xy);
  float limb = zoom/sqrt(dot(eye,eye)-1.);
  vec2 glint = uv - sunDir*limb*(.99+.045*sin(t*.22));
  float flare = length(glint);
  vec3 col;
  if (depth < FAR*.5) {
    vec3 p = eye + depth*ray;
    vec3 normal = normalize(p*POLAR_SCALE*POLAR_SCALE);
    float reflected = max(0., dot(normal,light));
    float shadowRadius = length((p-light*p.y/light.y).xz);
    float shadow = p.y < 0. ? density(shadowRadius,.016) : 0.;
    float rim = 1.-max(0., dot(normal,-ray));
    float twilight = smoothstep(-.18,.22,dot(normal,light));
    vec3 albedo = weather(normalize(p*POLAR_SCALE));
    col = albedo*(.023 + .91*sqrt(reflected)*exp(-1.85*shadow));
    col += ICE*(.008+.092*twilight+.23*pow(rim,2.))*exp(-.77*shadow);
    col += ICE*pow(rim,5.)*(.04+.88*twilight);
  } else {
    vec2 fog = sky*4.+vec2(10.2,13.7);
    float dust = cloud(fog*2.+cloud(fog*5.)*.9);
    float streak = exp(-abs(sky.y-.34*sky.x-.11)*6.);
    col = vec3(.005,.009,.021)+vec3(.17,.24,.32)*pow(dust,3.)*(.32+streak*1.85);
    col += textureLod(stars,sky*.69,max(0.,log2(1100./size.y))).rgb*(.46+.53*streak);
    float edge = max(0.,planet.y-1.);
    col += ICE*(.014+.83*exp(-flare*3.5))*(1.1*exp(-edge*130.)+.36*exp(-edge*16.));
  }

  for(int j=0;j<2;j++) {
    float a = j==0 ? t*MOON_SPEED-.45 : t*MOON_SPEED*2.4+2.69;
    float inclination = j==0 ? .14 : -.26;
    float orbit = j==0 ? OUTER_MOON_ORBIT : INNER_MOON_ORBIT;
    float radius = j==0 ? OUTER_MOON_RADIUS : INNER_MOON_RADIUS;
    vec3 center = orbit*vec3(sin(a), cos(a)*sin(inclination), cos(a)*cos(inclination));
    vec2 moon = hit(eye-center,ray,radius);
    if(moon.x<depth) {
      depth=moon.x;
      col=moonSurface(normalize(eye+ray*depth-center),center,light);
    }
  }

  float plane = -eye.y/min(ray.y,-.0001);
  vec3 ringPoint = eye+plane*ray;
  float r = length(ringPoint.xz);
  float footprint = clamp(fwidth(r),.001,.04);
  if(plane<depth && r>INNER_RING && r<OUTER_RING) {
    float a = density(r,footprint);
    float opacity = 1.-exp(-a*.91/max(abs(ray.y),.06));
    float scatter = noiseAt(vec2(atan(ringPoint.x,ringPoint.z)*227.-t*19./pow(r,1.5),r*426.));
    float brightness = (.28+.66*a+.09*scatter)*(.074+.926*planetLight(ringPoint));
    vec3 ring = mix(vec3(.51,.63,.79),vec3(1.,.976,.931),a)*brightness;
    col = mix(col,ring,opacity);
    if(a>.35)depth=plane;
  }

  float visible = smoothstep(.965,1.02,planet.y);
  col += vec3(.79,.88,1.)*visible*(.32*exp(-flare*11.)+1.9*exp(-flare*68.)
       + .22*exp(-abs(glint.y)*630.-abs(glint.x)*9.));
  col += .009*(noiseAt(gl_FragCoord.xy)-.5);
  // Match the asteroid projection so depth clipping never stretches a triangle.
  gl_FragDepth = depth>FAR*.5 ? 1. : min(1.,.725-.5/max(.01,depth*dot(ray,-basis[2])));
  frag=vec4(col,1.);
}`;

/* ---------- generated assets, in the game's order so the sky, rocks and first belt match it ---------- */
function makeOrbitAssets() {
  let seed=ORBIT.seed;
  const random=() => { seed=(seed*ORBIT.multiplier)%ORBIT.modulus; return seed/ORBIT.modulus; };
  const noise=Uint8Array.from({length:ORBIT.noiseSize**2},() => random()*ORBIT.noiseRange);
  const sky=document.createElement('canvas'); sky.width=sky.height=ORBIT.skySize;
  const ctx=sky.getContext('2d');
  ctx.fillStyle='black'; ctx.fillRect(0,0,sky.width,sky.height);
  for (let i=0;i<ORBIT.stars;i++) {
    const x=random()*sky.width, y=random()*sky.height;
    const r=ORBIT.starRadius+random()**ORBIT.starExponent*ORBIT.starSpread;
    ctx.fillStyle=`rgba(222,236,255,${ORBIT.starOpacity+random()*ORBIT.starOpacityRange})`;
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    if (i%ORBIT.haloInterval===0) {
      const halo=ORBIT.haloRadius, gradient=ctx.createRadialGradient(x,y,0,x,y,halo);
      gradient.addColorStop(0,'#c5e3ff'); gradient.addColorStop(1,'transparent');
      ctx.fillStyle=gradient; ctx.fillRect(x-halo,y-halo,halo*2,halo*2);
    }
  }
  const vertices=[];
  const face=(a,b,c) => {
    const [u,v,w]=b.map((value,i) => value-a[i]), [x,y,z]=c.map((value,i) => value-a[i]);
    const normal=[v*z-w*y,w*x-u*z,u*y-v*x], length=Math.hypot(...normal);
    for (const point of [a,b,c]) vertices.push(...point,...normal.map(value => value/length));
  };
  let previous=[];
  for (let i=0;i<=ORBIT.latitudeSteps;i++) {
    const latitude=(i/ORBIT.latitudeSteps-.5)*Math.PI, layer=[];
    for (let j=0;j<ORBIT.longitudeSteps;j++) {
      const a=j*Math.PI*2/ORBIT.longitudeSteps+i*ORBIT.twist;
      const radius=i===0 || i===ORBIT.latitudeSteps ? 1 : ORBIT.baseRadius+random()*ORBIT.roughness;
      layer.push([radius*Math.cos(latitude)*Math.cos(a),radius*Math.cos(latitude)*Math.sin(a)*ORBIT.rockY,radius*Math.sin(latitude)*ORBIT.rockZ]);
    }
    for (let j=0;j<previous.length;j++) {
      const next=(j+1)%previous.length;
      if (i>1) face(previous[j],previous[next],layer[j]);
      if (i<ORBIT.latitudeSteps) face(layer[j],previous[next],layer[next]);
    }
    previous=layer;
  }
  const orbits=[];
  const dust=() => orbits.push(random()*Math.PI*2,ORBIT.dustOrbit+random()*ORBIT.beltWidth,random()*ORBIT.beltHeight+ORBIT.beltOffset,ORBIT.dustSize+ORBIT.dustRange*random()**ORBIT.dustExponent);
  for (let i=0;i<ORBIT.dustCount;i++) dust();
  for (const angle of ORBIT.rockAngles) orbits.push(angle,ORBIT.rockOrbit,ORBIT.rockHeight,ORBIT.rockSize+random()*ORBIT.rockRange);
  for (let i=ORBIT.dustCount;i<ORBIT.dustMax;i++) dust();        // fragments the belt gains over the days
  return {noise,sky,rock:new Float32Array(vertices),orbits:new Float32Array(orbits)};
}

function createOrbitRenderer(gl) {
  function program(vertex,fragment) {
    const handle=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader); gl.attachShader(handle,shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle) || 'Shader link failed');
    const uniform=name => gl.getUniformLocation(handle,name);
    return {handle,time:uniform('t'),size:uniform('size'),basis:uniform('basis'),eye:uniform('eye'),offset:uniform('offset'),zoom:uniform('zoom'),sun:uniform('SUN')};
  }
  const texture=unit => { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); };
  const upload=data => { gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW); };
  const planet=program(FULLSCREEN_VERT,PLANET_FRAG), debris=program(ROCK_VERT,ROCK_FRAG);
  const {noise,sky,rock,orbits}=makeOrbitAssets();
  gl.useProgram(planet.handle);
  texture(0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,ORBIT.noiseSize,ORBIT.noiseSize,0,gl.RED,gl.UNSIGNED_BYTE,noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(gl.getUniformLocation(planet.handle,'grain'),0);
  texture(1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sky);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(gl.getUniformLocation(planet.handle,'stars'),1);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  upload(rock);
  for (const index of [0,1]) { gl.enableVertexAttribArray(index); gl.vertexAttribPointer(index,3,gl.FLOAT,false,24,index*12); }
  upload(orbits);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(2,1);
  gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST);
  return function draw(view,sun,fragments) {
    const width=gl.drawingBufferWidth, height=gl.drawingBufferHeight;
    gl.viewport(0,0,width,height);
    for (const pass of [planet,debris]) {
      gl.useProgram(pass.handle);
      gl.uniform1f(pass.time,view.t); gl.uniform2f(pass.size,width,height); gl.uniform1f(pass.zoom,view.zoom);
      gl.uniformMatrix3fv(pass.basis,false,view.basis);
      gl.uniform3f(pass.eye,view.eye[0],view.eye[1],view.eye[2]);
      gl.uniform2f(pass.offset,view.offsetX,view.offsetY);
      gl.uniform3f(pass.sun,sun[0],sun[1],sun[2]);
      if (pass===planet) { gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES,0,3); }   // also writes depth for the planet, rings and moons
      else { gl.depthFunc(gl.LESS); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES,0,rock.length/6,fragments); gl.bindVertexArray(null); }
    }
  };
}

/* ---------- wallpaper state ---------- */
const SATS = {                                       // one satellite per app: orbit radius, inclination, node, speed, colour
  files:{r:1.34,inc:.95,node:.4,speed:.21,color:'#8fd0ff'},
  notes:{r:1.5,inc:-.7,node:1.9,speed:.17,color:'#f3e3a2'},
  mail:{r:1.42,inc:1.25,node:3.1,speed:.19,color:'#ff9d8a'},
  music:{r:1.62,inc:-1.1,node:4.4,speed:.15,color:'#c5a6ff'},
  browser:{r:1.28,inc:.45,node:5.5,speed:.24,color:'#9df0c8'},
};
const orbitState = {
  gl:null, draw:null, glCanvas:null, fx:null, ctx:null, lost:false, failed:false,
  elapsed:0, px:0, py:0, tx:0, ty:0,                 // eased and target pointer, -1 to 1
  dragYaw:0, dragTilt:0, drag:null, moved:0,
  view:{t:0,zoom:1,basis:new Float32Array(9),eye:[0,0,1],offsetX:0,offsetY:0},
  sun:[-.79,.55,-.27], lowPower:false, menuHidden:false, lastDraw:0,
  strikes:[], comet:null, menu:null, rows:{},
};
for (const id in SATS) { SATS[id].alpha=0; SATS[id].on=false; SATS[id].phase=SATS[id].node*2.3; }

const ORBIT_CSS = `
.vs-shade,.vs{position:absolute;inset:0;pointer-events:none}
.vs-shade{z-index:1;background:linear-gradient(90deg,#010409cd,#01040977 30%,transparent 44%),linear-gradient(0deg,#020409be,transparent 15%);transition:opacity .6s}
.vs{z-index:2;--unit:min(1vw,calc(16vh / 9));--skew:-9deg;--silver:linear-gradient(110deg,white,#e5ebf5 75%,#aebdce);transition:opacity .6s}
.desk[data-menu=hidden] .vs,.desk[data-menu=hidden] .vs-shade{opacity:0}
.desk[data-menu=hidden] .vs-menu button{pointer-events:none}
.vs-content{position:absolute;top:11%;bottom:11%;left:7.3%;display:flex;flex-direction:column;justify-content:space-between;animation:vs-enter 900ms cubic-bezier(.14,.79,.24,1)}
.vs-title{margin:0;display:flex;flex-direction:column;transform:skewX(var(--skew));font:400 calc(10.5*var(--unit))/.97 Anton,Impact,sans-serif}
.vs-title span{background:linear-gradient(168deg,white 13%,#eef2f8 39%,#a9b5c6 68%,#f7fbff 88%);-webkit-background-clip:text;background-clip:text;color:transparent}
.vs-menu{display:flex;flex-direction:column;gap:calc(.33*var(--unit));width:calc(24*var(--unit))}
.vs-menu button{position:relative;isolation:isolate;pointer-events:auto;display:flex;align-items:center;justify-content:space-between;height:calc(3.85*var(--unit));padding:0 calc(2.2*var(--unit));border:0;background:none;
  font:700 calc(1.98*var(--unit)) "Chakra Petch",Inter,sans-serif;letter-spacing:.15em;color:#c6d0df;transition:color 160ms,translate 160ms}
.vs-menu button::before,.vs-menu button::after{content:"";position:absolute;inset:0;z-index:-1;transform:skewX(var(--skew))}
.vs-menu button::before{background:linear-gradient(90deg,#2631464a,transparent)}
.vs-menu button::after{background:var(--silver);transform:skewX(var(--skew)) scaleX(0);transform-origin:left center;transition:transform 160ms cubic-bezier(.2,.8,.2,1)}
.vs-menu button[data-running=true]::after{transform:skewX(var(--skew)) scaleX(.012)}
.vs-menu button:is(:hover,:focus-visible,[data-active=true]){color:#060911;translate:calc(.8*var(--unit))}
.vs-menu button:is(:hover,:focus-visible,[data-active=true])::after{transform:skewX(var(--skew)) scaleX(1)}
.vs-menu button:focus-visible{outline:0}
.vs-menu small{font:inherit;font-size:.62em;letter-spacing:.13em;opacity:0;transition:opacity .3s}
.vs-menu button[data-running=true] small{opacity:.75}
@keyframes vs-enter{from{transform:translateX(-1.5vw);opacity:.8}}
@media(max-aspect-ratio:4/5){.vs{--unit:1.9vw}.vs-content{bottom:calc(var(--edge) + 84px)}}
@media(prefers-reduced-motion:reduce){.vs-content{animation:none}}`;

function sunAt(hour) {
  const a=(hour-12)/24*Math.PI*2, x=-SUN_REACH*Math.sin(a), z=SUN_REACH*Math.cos(a), n=Math.hypot(x,SUN_HEIGHT,z);
  return [x/n,SUN_HEIGHT/n,z/n];
}
function fragmentCount() { return Math.min(ORBIT.dustMax,ORBIT.dustCount+Math.max(0,world.days)*ORBIT.dustPerDay)+ORBIT.rockAngles.length; }
function setView(t,dx,dy) {
  const s=orbitState, view=s.view, basis=view.basis, {cos,sin}=Math;
  const yaw=CAMERA.yaw*sin(CAMERA.yawRate*t)+CAMERA.yawPointer*dx+s.dragYaw;
  const tilt=clamp(CAMERA.tilt+CAMERA.tiltRange*sin(t*CAMERA.tiltRate)+CAMERA.tiltPointer*dy+s.dragTilt,-1.2,1.2);
  const roll=CAMERA.roll+CAMERA.rollRange*sin(t*CAMERA.rollRate)+dy*CAMERA.rollPointer;
  const distance=CAMERA.distance+CAMERA.distanceRange*sin(t*CAMERA.distanceRate+CAMERA.phase);
  const sy=sin(yaw), cy=cos(yaw), st=sin(tilt), ct=cos(tilt), sr=sin(roll), cr=cos(roll);
  // Camera right, up and back vectors, stored as columns for GLSL.
  basis[0]=cy*cr+sy*st*sr; basis[1]=-ct*sr; basis[2]=-sy*cr+cy*st*sr;
  basis[3]=cy*sr-sy*st*cr; basis[4]=ct*cr; basis[5]=-sy*sr-cy*st*cr;
  basis[6]=sy*ct; basis[7]=st; basis[8]=cy*ct;
  const aspect=world.w/world.h, scale=Math.min(1,aspect/CAMERA.designAspect);
  const x=CAMERA.centerX+CAMERA.drift*cos(t*CAMERA.horizontalRate)+dx*CAMERA.pointerX;
  const y=CAMERA.centerY+CAMERA.drift*sin(t*CAMERA.verticalRate)+dy*CAMERA.pointerY;
  view.t=t; view.zoom=CAMERA.zoom*scale;
  view.eye[0]=basis[6]*distance; view.eye[1]=basis[7]*distance; view.eye[2]=basis[8]*distance;
  view.offsetX=x*aspect/CAMERA.designAspect; view.offsetY=y;
}
/* Project a point in planet space to CSS pixels, the same way the shaders do. */
function project(p) {
  const {basis,eye,zoom,offsetX,offsetY}=orbitState.view, d=[p[0]-eye[0],p[1]-eye[1],p[2]-eye[2]];
  const vx=basis[0]*d[0]+basis[1]*d[1]+basis[2]*d[2], vy=basis[3]*d[0]+basis[4]*d[1]+basis[5]*d[2], vz=basis[6]*d[0]+basis[7]*d[1]+basis[8]*d[2];
  if (vz>-.1) return null;
  const length=Math.hypot(d[0],d[1],d[2]), b=(eye[0]*d[0]+eye[1]*d[1]+eye[2]*d[2])/length, miss=eye[0]**2+eye[1]**2+eye[2]**2-b*b;
  const hidden=miss<.97 && -b-Math.sqrt(1-Math.min(1,miss))<length;                    // behind the planet
  return {x:world.w/2+(zoom*vx/-vz+offsetX)*world.h, y:world.h/2-(zoom*vy/-vz+offsetY)*world.h, hidden, depth:-vz};
}
function satellitePoint(sat,angle) {
  const x=sat.r*Math.cos(angle), z=sat.r*Math.sin(angle), y=-z*Math.sin(sat.inc), z2=z*Math.cos(sat.inc), c=Math.cos(sat.node), n=Math.sin(sat.node);
  return [x*c+z2*n,y,-x*n+z2*c];
}
function inShadow(p) {
  const sun=orbitState.sun, along=p[0]*sun[0]+p[1]*sun[1]+p[2]*sun[2];
  return along<0 && Math.hypot(p[0]-sun[0]*along,p[1]-sun[1]*along,p[2]-sun[2]*along)<1;
}
function drawOverlay(t,dt) {
  const s=orbitState, ctx=s.ctx; if (!ctx) return;
  ctx.setTransform(world.dpr,0,0,world.dpr,0,0); ctx.clearRect(0,0,world.w,world.h);
  ctx.globalCompositeOperation='lighter';
  const unit=Math.min(world.w,world.h*16/9)/100;
  for (const id in SATS) {
    const sat=SATS[id];
    sat.alpha=clamp(sat.alpha+(sat.on ? dt : -dt)/1.2,0,1);
    if (!sat.alpha) continue;
    const active=world.apps.active===id, angle=sat.phase+s.elapsed*sat.speed;
    ctx.lineCap='round';
    let before=null;
    for (let i=22;i>=0;i--) {                                                          // a fading trail back along the orbit
      const point=satellitePoint(sat,angle-i*.022), at=project(point), dim=inShadow(point) ? .22 : 1;
      if (at && !at.hidden && before && i<22) {
        ctx.strokeStyle=sat.color; ctx.globalAlpha=sat.alpha*dim*(1-i/22)**2*.7; ctx.lineWidth=unit*.11;
        ctx.beginPath(); ctx.moveTo(before.x,before.y); ctx.lineTo(at.x,at.y); ctx.stroke();
      }
      before=at && !at.hidden ? at : null;
      if (i===0 && before) {
        const size=unit*(active ? .95 : .7), glow=ctx.createRadialGradient(at.x,at.y,0,at.x,at.y,size*2.6);
        glow.addColorStop(0,'#fff'); glow.addColorStop(.16,sat.color); glow.addColorStop(1,'transparent');
        ctx.globalAlpha=sat.alpha*dim; ctx.fillStyle=glow; ctx.fillRect(at.x-size*3,at.y-size*3,size*6,size*6);
        if (active) {
          ctx.globalAlpha=sat.alpha*.85; ctx.strokeStyle=sat.color; ctx.lineWidth=1;
          ctx.beginPath(); ctx.arc(at.x,at.y,unit*1.1+Math.sin(t*3)*unit*.12,0,Math.PI*2); ctx.stroke();
          ctx.fillStyle='#e5ebf5'; ctx.font=`700 ${Math.max(10,unit*1.05)}px "Chakra Petch",Inter,sans-serif`; ctx.textBaseline='middle';
          ctx.fillText(id.toUpperCase().split('').join(' '),at.x+unit*1.7,at.y);
        }
      }
    }
  }
  ctx.globalAlpha=1;
  s.strikes=s.strikes.filter(strike => t-strike.t0<1.3);
  for (const strike of s.strikes) {
    const age=t-strike.t0, fly=clamp(age/.28,0,1), x=mix(strike.fromX,strike.x,fly), y=mix(strike.fromY,strike.y,fly);
    if (age<.34) {
      const tail=.3, tx=mix(strike.fromX,strike.x,Math.max(0,fly-tail)), ty=mix(strike.fromY,strike.y,Math.max(0,fly-tail));
      const line=ctx.createLinearGradient(tx,ty,x,y); line.addColorStop(0,'transparent'); line.addColorStop(1,'#f4f8ff');
      ctx.strokeStyle=line; ctx.lineWidth=unit*.22; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(x,y); ctx.stroke();
    }
    if (age>.26) {
      const k=(age-.26)/1.04, radius=unit*(1+k**.5*7);
      const flash=ctx.createRadialGradient(strike.x,strike.y,0,strike.x,strike.y,unit*5);
      flash.addColorStop(0,'#ffffff'); flash.addColorStop(.25,'#9ec4ff'); flash.addColorStop(1,'transparent');
      ctx.globalAlpha=(1-k)**3; ctx.fillStyle=flash; ctx.fillRect(strike.x-unit*5,strike.y-unit*5,unit*10,unit*10);
      ctx.globalAlpha=(1-k)**2*.8; ctx.strokeStyle='#dfeaff'; ctx.lineWidth=unit*.14*(1-k)+.5;
      ctx.beginPath(); ctx.ellipse(strike.x,strike.y,radius,radius*.42,-.42,0,Math.PI*2); ctx.stroke();
      ctx.globalAlpha=1;
    }
  }
  const comet=s.comet;
  if (comet) {
    const k=(t-comet.t0)/comet.seconds;
    if (k>=1) s.comet=null;
    else {
      const x=mix(comet.fromX,comet.toX,k)*world.w, y=mix(comet.fromY,comet.toY,k)*world.h, fade=Math.sin(Math.PI*k)**.6;
      const b=s.view.basis, sun=s.sun;                                                 // the tail points away from the sun on screen
      let ax=-(b[0]*sun[0]+b[1]*sun[1]+b[2]*sun[2]), ay=b[3]*sun[0]+b[4]*sun[1]+b[5]*sun[2]; const n=Math.hypot(ax,ay) || 1; ax/=n; ay/=n;
      const length=unit*17;
      for (const [spread,alpha] of [[0,.55],[-.09,.22],[.09,.22]]) {
        const c=Math.cos(spread), sn=Math.sin(spread), ex=x+(ax*c-ay*sn)*length, ey=y+(ax*sn+ay*c)*length;
        const tail=ctx.createLinearGradient(x,y,ex,ey); tail.addColorStop(0,'#cfe2ff'); tail.addColorStop(1,'transparent');
        ctx.globalAlpha=fade*alpha; ctx.strokeStyle=tail; ctx.lineWidth=unit*(spread ? .5 : .3); ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(ex,ey); ctx.stroke();
      }
      const head=ctx.createRadialGradient(x,y,0,x,y,unit*1.6); head.addColorStop(0,'#fff'); head.addColorStop(.2,'#bcd6ff'); head.addColorStop(1,'transparent');
      ctx.globalAlpha=fade; ctx.fillStyle=head; ctx.fillRect(x-unit*2,y-unit*2,unit*4,unit*4); ctx.globalAlpha=1;
    }
  }
}
function sendComet() {
  const fromLeft=Math.random()<.5, y=.08+Math.random()*.3;
  orbitState.comet={t0:world.time,seconds:REDUCED ? 30 : 16,fromX:fromLeft ? -.1 : 1.1,toX:fromLeft ? 1.1 : -.1,fromY:y,toY:y+.12+Math.random()*.3};
}
function startGL() {
  const s=orbitState;
  try {
    s.gl=s.glCanvas.getContext('webgl2',{alpha:false,antialias:false,depth:true});
    if (!s.gl) throw new Error('WebGL 2 unavailable');
    s.draw=createOrbitRenderer(s.gl); s.failed=false;
  } catch (error) {
    console.warn('Void Strike orbit unavailable',error); s.draw=null; s.failed=true;
    showNotice('This browser cannot draw the planet: it needs <b>WebGL 2</b>.',20);
  }
}
function syncMenu() {
  for (const id in orbitState.rows) {
    const row=orbitState.rows[id], running=world.apps.running.has(id);
    row.dataset.running=String(running); row.dataset.active=String(world.apps.active===id);
    row.lastElementChild.textContent=running ? 'IN ORBIT' : '';
    SATS[id].on=running;
  }
}
function litLabel() {
  const b=orbitState.view.basis, s=orbitState.sun, facing=b[6]*s[0]+b[7]*s[1]+b[8]*s[2], lit=Math.round((1+facing)*50);
  return (lit>88 ? 'Full' : lit>60 ? 'Gibbous' : lit>40 ? 'Half' : lit>12 ? 'Crescent' : 'Backlit')+', '+lit+'% lit';
}

const SCENE = {
  id:'void-strike-orbit', name:'Void Strike orbit',
  icon:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM3.2 15.6c-1.6-1.4 2.2-4.6 7.6-6.6s10-2 10 .2c0 1.2-1.6 2.7-4 4.1',
  theme:{accent:'#e5ebf5',panel:'#0b1220',ink:'#eef2f8',soft:'#9daabd',line:'#e5ebf540',chip:'#1c2638d9'},
  hint:'<b>Move</b> to lean the camera, <b>drag</b> to fly around the planet, <b>click</b> for a strike, <b>open an app</b> to launch a satellite',
  tips:[
    '<b>Move</b> the pointer: the camera leans, as on the game\'s title screen.',
    '<b>Drag</b> the sky to fly around the planet. Let go and the camera drifts back.',
    '<b>Click</b> anywhere for a strike.',
    '<b>Open an app</b> from the menu or taskbar: it launches a satellite. The app in front is ringed and named.',
    '<b>Time of day</b> moves the sun: full at noon, backlit at midnight. At 19:18 it is the game\'s own lighting.',
    '<b>Each day</b> the belt gains 18 fragments.',
  ],
  status:[
    {label:'Planet',value:litLabel},
    {label:'Belt',value:() => fragmentCount()+' fragments'},
    {label:'Satellites',value:() => world.apps.running.size ? [...world.apps.running].join(', ') : 'none'},
  ],
  actions:[
    {id:'comet',label:'Send a comet'},
    {id:'menu',label:'Hide title and menu',pressed:() => orbitState.menuHidden},
    {id:'power',label:'Low power (30 fps)',pressed:() => orbitState.lowPower},
  ],
  init() {
    const s=orbitState;
    for (const family of ['Anton','Chakra+Petch:wght@700']) {
      const link=document.createElement('link'); link.rel='stylesheet'; link.href='https://fonts.googleapis.com/css2?family='+family+'&display=swap'; document.head.append(link);
    }
    const style=document.createElement('style'); style.textContent=ORBIT_CSS; document.head.append(style);
    s.glCanvas=document.createElement('canvas'); s.fx=document.createElement('canvas'); stage.append(s.glCanvas,s.fx);
    s.ctx=s.fx.getContext('2d');
    const shade=document.createElement('div'); shade.className='vs-shade'; shade.setAttribute('aria-hidden','true');
    s.menu=document.createElement('div'); s.menu.className='vs';
    s.menu.innerHTML='<div class="vs-content"><h2 class="vs-title" aria-label="VOID STRIKE"><span>VOID</span><span>STRIKE</span></h2><div class="vs-menu">'
      +Object.keys(SATS).map(id => `<button type="button" data-app="${id}">${id.toUpperCase()}<small></small></button>`).join('')+'</div></div>';
    bar.before(shade,s.menu);
    for (const row of s.menu.querySelectorAll('button')) s.rows[row.dataset.app]=row;
    s.lowPower=getStored('lowPower',false); s.menuHidden=getStored('menuHidden',false);
    desktop.dataset.menu=s.menuHidden ? 'hidden' : 'shown';
    s.glCanvas.addEventListener('webglcontextlost',event => { event.preventDefault(); s.lost=true; s.draw=null; });
    s.glCanvas.addEventListener('webglcontextrestored',() => { s.lost=false; startGL(); });
    touch.style.cursor='grab';
    startGL();
  },
  resize() {
    const s=orbitState, scale=Math.min(world.dpr,ORBIT.maxWidth/world.w,ORBIT.maxHeight/world.h);   // the game's resolution cap
    s.glCanvas.width=Math.round(world.w*scale); s.glCanvas.height=Math.round(world.h*scale);
    s.fx.width=Math.round(world.w*world.dpr); s.fx.height=Math.round(world.h*world.dpr);
    s.lastDraw=0;
  },
  frame(t,dt) {
    const s=orbitState;
    if (!REDUCED) s.elapsed+=dt;
    const blend=1-Math.exp(-dt*ORBIT.pointerResponse);
    s.px+=(s.tx-s.px)*blend; s.py+=(s.ty-s.py)*blend;
    if (!s.drag) { const ease=Math.exp(-dt/5); s.dragYaw*=ease; s.dragTilt*=ease; }      // the camera drifts back to its own path
    s.sun=sunAt(world.hour);
    if (!s.comet && !REDUCED && Math.random()<dt/420) sendComet();                       // about one comet every seven minutes
    syncMenu();
    if (s.lowPower && t-s.lastDraw<1/30-.004) return;
    s.lastDraw=t;
    setView(s.elapsed,s.px,s.py);
    if (s.draw && !s.lost) s.draw(s.view,s.sun,fragmentCount());
    drawOverlay(t,dt);
  },
  move(x,y) {
    const s=orbitState;
    s.tx=2*x/world.w-1; s.ty=2*y/world.h-1;
    if (s.drag) {
      s.moved+=Math.hypot(x-s.drag.x,y-s.drag.y);
      s.dragYaw-=(x-s.drag.x)/world.h*2.2; s.dragTilt=clamp(s.dragTilt+(y-s.drag.y)/world.h*1.6,-1,1);
      s.drag.x=x; s.drag.y=y;
    }
  },
  down(x,y,button) { if (button===0) { orbitState.drag={x,y}; orbitState.moved=0; touch.style.cursor='grabbing'; } },
  up(x,y) {
    const s=orbitState;
    if (s.drag && s.moved<6) {
      const a=-2.2-Math.random()*.6, far=Math.max(world.w,world.h)*.7;
      s.strikes.push({t0:world.time,x,y,fromX:x+Math.cos(a)*far,fromY:y+Math.sin(a)*far});
    }
    s.drag=null; touch.style.cursor='grab';
  },
  leave() { const s=orbitState; s.tx=s.ty=0; s.drag=null; touch.style.cursor='grab'; },
  app(id,kind) {
    if (kind==='open') announce(id+' satellite launched');
    else if (kind==='close') announce(id+' satellite leaves orbit');
  },
  action(id) {
    const s=orbitState;
    if (id==='comet') { sendComet(); announce('A comet crosses the sky'); }
    else if (id==='menu') { s.menuHidden=!s.menuHidden; store('menuHidden',s.menuHidden); desktop.dataset.menu=s.menuHidden ? 'hidden' : 'shown'; }
    else if (id==='power') { s.lowPower=!s.lowPower; store('lowPower',s.lowPower); }
  },
  skip(days) { announce(days+' days pass. The belt now holds '+fragmentCount()+' fragments'); },
};
