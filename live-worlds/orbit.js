/* Void Strike orbit: the backdrop of the game's title screen ("Silver Orbit") as a live wallpaper, taken
   toward realism. The scene, its camera, cloud flow and ring layout come from bullet-hell-game
   (src/renderer/src/components/game/screens/orbit). Here it is lit in linear light with air scattering,
   single-scattering rings, bloom and film tone mapping, and it is kept alive: the pointer drags wakes
   through the rings, a click brings a meteor down where it points, the sky sends meteors of its own,
   and the planet has lightning, aurora, moon shadows and glinting ring ice. */
let glCanvas = null;
const pondGL = {renderer:''};
const ORBIT = {
  pointerResponse:3, seed:4021, multiplier:16807, modulus:2147483647, noiseSize:512,
  maxPixels:3024*1964,                              // the most pixels drawn; larger displays are scaled up from this
  dustCount:245, dustOrbit:2.18, beltWidth:.53, beltHeight:.19, beltOffset:-.06, dustSize:.0015, dustRange:.014, dustExponent:4,
  rockAngles:[-.58,.39,1.6,2.68,4.1,4.86,5.21], rockOrbit:2.36, rockHeight:.08, rockSize:.032, rockRange:.017,
  dustPerDay:18, dustMax:1500,                       // fragments the belt gains each day, and the cap
  bloomLevels:6,
};
const CAMERA = {
  yaw:.46, yawRate:.147, yawPointer:.08, tilt:.33, tiltRange:.19, tiltRate:.24, tiltPointer:.056,
  roll:.47, rollRange:.15, rollRate:.2, rollPointer:.045, distance:4.24, distanceRange:.51, distanceRate:.201, phase:.33,
  centerX:.28, centerY:.022, drift:.04, horizontalRate:.19, verticalRate:.27, pointerX:.025, pointerY:.019, zoom:1.58,
  designAspect:1280/720,
};
const SUN_HEIGHT = .55, SUN_REACH = .835;            // at 19:18 this is the game's fixed sun, (-0.79, 0.55, -0.27)

/* The scene is drawn in linear light into a half-float target, then bloomed, tone mapped and grained. */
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
const vec3 SUNLIGHT = vec3(1., .955, .9) * 3.4;
const vec3 SKYLIGHT = vec3(.22, .46, 1.);            // what the planet's air scatters

// 0 in the planet's shadow, 1 in sunlight, with a soft edge.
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
layout(location=1) in vec3 normal;
layout(location=2) in vec4 orbit;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 offset;
uniform float zoom;
uniform vec2 size;
uniform float t;
out vec3 vNormal;
out vec3 vPoint;
out vec3 vCenter;
out float vSeed;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float a=orbit.x+t*RING_SPEED*pow(2.45/orbit.y,1.5);
 vec3 center=vec3(sin(a)*orbit.y,orbit.z,cos(a)*orbit.y);
 vec3 p=point;vec3 n=normal;
 mat2 A=spin(orbit.x*27.+t*.37),B=spin(t*.68+orbit.z*76.);
 p.xy=A*p.xy;n.xy=A*n.xy;p.yz=B*p.yz;n.yz=B*n.yz;
 vec3 v=transpose(basis)*(center+p*orbit.w-eye);
 vec2 uv=zoom*v.xy/(-v.z)+offset;
 gl_Position=vec4(uv*vec2(2. * size.y / size.x,2.)*(-v.z),(-v.z)*.45-1.,-v.z);
 vNormal=n; vPoint=point; vCenter=center; vSeed=fract(orbit.x*7.31)*400.;
}`;
const ROCK_FRAG = `#version 300 es
precision highp float;
${LIGHTING}
uniform sampler2D grain;
in vec3 vNormal;
in vec3 vPoint;
in vec3 vCenter;
in float vSeed;
out vec4 frag;
float noiseAt(vec2 p){ return textureLod(grain,p/512.,0.).r; }
void main(){
 // Grit: the surface normal is roughened by noise fixed to the rock.
 vec3 q=vPoint*52.+vSeed;
 vec3 grit=vec3(noiseAt(q.yz),noiseAt(q.zx+31.),noiseAt(q.xy+67.))-.5;
 vec3 coarse=vec3(noiseAt(q.yz*.23+9.),noiseAt(q.zx*.23+40.),noiseAt(q.xy*.23+71.))-.5;
 vec3 n=normalize(vNormal+grit*.42+coarse*.5);
 float mottle=noiseAt(vPoint.xy*19.+vSeed)*.55+noiseAt(vPoint.yz*83.+vSeed)*.45;
 vec3 albedo=mix(vec3(.028,.026,.025),vec3(.17,.155,.14),mottle);
 vec3 light=normalize(SUN);
 float direct=max(0.,dot(n,light))*smoothstep(-.05,.2,dot(normalize(vNormal),light));
 vec3 col=albedo*SUNLIGHT*direct*planetLight(vCenter);
 // Planetshine: the planet's day side lights the rock from below.
 vec3 toPlanet=-normalize(vCenter);
 float phase=.5-.5*dot(toPlanet,light);
 col+=albedo*vec3(.5,.62,.85)*.5*phase*max(0.,dot(n,toPlanet))/dot(vCenter,vCenter);
 col+=albedo*.004;
 frag=vec4(col,1.);
}`;
const PLANET_FRAG = `#version 300 es
precision highp float;
${LIGHTING}
uniform sampler2D grain;
uniform vec2 size;
uniform float t;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 offset;
uniform float zoom;
uniform vec4 wake[8];                                // ring disturbances: radius, angle, birth time, strength
uniform vec4 scar[4];                                // meteor strikes on the planet: where on the clouds, birth time
uniform vec4 meteorFrom[2];                          // meteors in flight: start, birth time
uniform vec4 meteorTo[2];                            // end, seconds of flight
out vec4 frag;

const float FAR = 1000.;
const vec3 WARM = vec3(1., .58, .32);                // sunlight after a long path through the air

float noiseAt(vec2 p) {
  return textureLod(grain, p / 512., 0.).r;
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

float henyey(float c, float g) {
  return (1.-g*g) / pow(1.+g*g-2.*g*c, 1.5);
}

// The ring's radial density. It sets both what the ring scatters and the shadow it casts.
float density(float r, float blur) {
  if (r < INNER_RING || r > OUTER_RING) return 0.;
  float a = smoothstep(INNER_RING, 1.37, r) * (1.-smoothstep(2.11, OUTER_RING, r));
  a *= .26 + .74*smoothstep(1.395, 1.42, r);
  a *= 1. - .95*gap(r, 1.78, 1.85, blur);
  a *= 1. - .86*gap(r, 2.007, 2.021, blur);
  a *= 1. - .46*gap(r, 1.52, 1.56, blur);
  float bands = .48 + .32*noiseAt(vec2(r*54., 12.)) + .18*noiseAt(vec2(r*146., 28.));
  float fine = textureLod(grain, vec2(r*1.3, .43), max(0., log2(blur*620.))).r;
  float micro = textureLod(grain, vec2(r*5.3, .71), max(0., log2(blur*2700.))).r;
  return max(0., a * (bands + (fine-.5)*.36 + (micro-.5)*.24));
}

// Cloud colour in rgb, cloud-top height in a.
vec4 weatherAt(float lat, float longitude) {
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
  float filaments = cloud(streams*vec2(11., 13.) + 5.*wisps + 3.*eddies);
  float y = belt + .048*(eddies-.5) + .012*(wisps-.5);
  float band = .49*noiseAt(vec2(11., y*15.)) + .28*noiseAt(vec2(1., y*66.))
             + .15*noiseAt(vec2(3., y*165.)) + .08*noiseAt(vec2(23., y*320.));
  float value = band + .44*(eddies-.5) + .35*(wisps-.5) + .16*(filaments-.5) + .075*sin(27.*y);
  value += .15*swirl*cos(radius*66. + 3.*wisps);
  float tone = .36+.28*sin(y*16.) + .3*(noiseAt(vec2(41., y*9.))-.5);
  vec3 low = mix(vec3(.17,.27,.42), vec3(.5,.41,.33), clamp(tone, 0., 1.));
  float height = smoothstep(.13, .92, value);
  vec3 color = mix(low, vec3(.985,.97,.94), height);
  float hood = smoothstep(1., 1.42, abs(lat));                                       // the polar hoods, which also hide the pinch of the cloud map
  color = mix(color, vec3(.2,.3,.45)*(.9+.2*band), .55*hood + .4*hood*hood);
  height = mix(height, .45, hood*hood);
  return vec4(color, height);
}

// The cloud map does not repeat round the planet, so its two ends are cross-faded where they meet.
vec4 weather(vec3 p) {
  const float PI = 3.14159265, FADE = .3;
  float lat = asin(clamp(p.y, -1., 1.));
  float longitude = mod(atan(p.x, p.z) - t*CLOUD_SPEED + PI, 2.*PI) - PI;
  vec4 here = weatherAt(lat, longitude);
  float near = PI - abs(longitude);
  if (near < FADE) here = mix(weatherAt(lat, longitude - sign(longitude)*2.*PI), here, .5+.5*near/FADE);
  return here;
}

// A moon's centre in xyz and its radius in w.
vec4 moonAt(int j) {
  float a = j==0 ? t*MOON_SPEED-.45 : t*MOON_SPEED*2.4+2.69;
  float inclination = j==0 ? .14 : -.26;
  float orbit = j==0 ? OUTER_MOON_ORBIT : INNER_MOON_ORBIT;
  return vec4(orbit*vec3(sin(a), cos(a)*sin(inclination), cos(a)*cos(inclination)), j==0 ? OUTER_MOON_RADIUS : INNER_MOON_RADIUS);
}

// 0 where a moon stands between the point and the sun.
float moonShade(vec3 p, vec3 light) {
  float shade = 1.;
  for (int j=0;j<2;j++) {
    vec4 moon = moonAt(j);
    vec3 o = p-moon.xyz;
    float b = dot(o, light);
    if (b < 0.) shade *= smoothstep(moon.w*.5, moon.w*1.4, sqrt(max(0., dot(o,o)-b*b)));
  }
  return shade;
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
  vec2 small = floor(uv*3.7);
  vec2 d2 = fract(uv*3.7)-.5 + .3*(vec2(noiseAt(small+7.),noiseAt(small+53.))-.5);
  float r2 = length(d2) / (.1+.25*noiseAt(small+11.));
  float wall2 = smoothstep(.5, .9, r2) - smoothstep(.9, 1.2, r2);
  vec3 n = normalize(normal + vec3(slope*2.4-delta*wall*1.65-d2*wall2*.8, 0.));
  float direct = max(0., dot(n, light)) * smoothstep(-.1,.14,dot(normal,light));
  vec3 albedo = vec3(.3,.29,.275)*(.45+rock*.75)*(.9+.2*wall);
  float planetshine = max(0., dot(normal, -normalize(center))) * (.5-.5*dot(-normalize(center), light));
  return albedo*(SUNLIGHT*direct*planetLight(center) + vec3(.5,.62,.85)*.45*planetshine/dot(center,center) + .003);
}

// Gas and dust lanes for one flat view of the sky.
vec2 nebula(vec2 at) {
  vec2 fog = at*4.+vec2(10.2,13.7);
  float gas = cloud(fog*2.+cloud(fog*5.)*.9);
  return vec2(gas, cloud(fog*3.1+vec2(31.,7.)+gas*2.4));
}

// The whole sphere of sky, so it holds up wherever the camera is dragged. pixel is one pixel in radians.
vec3 starfield(vec3 ray, float pixel) {
  // The gas is three flat views blended by how squarely each faces the ray, which leaves no seam or pole.
  vec3 weight = pow(abs(ray), vec3(4.));
  weight /= weight.x+weight.y+weight.z;
  vec2 mist = vec2(0.);
  float used = 0.;
  if (weight.z > .02) { mist += weight.z*nebula(ray.xy*.8); used += weight.z; }
  if (weight.x > .02) { mist += weight.x*nebula(ray.yz*.8+3.3); used += weight.x; }
  if (weight.y > .02) { mist += weight.y*nebula(ray.zx*.8+7.7); used += weight.y; }
  mist /= used;
  float gas = mist.x, lanes = mist.y;
  // The galaxy: a band of unresolved stars round the whole sky, cut by dust lanes.
  float off = dot(ray, vec3(-.318,.937,.14)) - .09;
  float band = exp(-off*off*6.4);
  float lane = smoothstep(.42,.7,lanes);
  vec3 col = vec3(.0006,.0009,.0018);
  col += mix(vec3(.075,.115,.21), vec3(.24,.185,.14), smoothstep(.35,.75,lanes)) * pow(gas,3.) * (.12+band*1.15) * (1.-.82*band*lane);
  col += vec3(.012,.016,.028)*band*(1.-.8*lane);
  float crowd = (1.+1.6*band)*(1.-.7*band*lane);
  // Stars sit in the cells of a grid on each face of a cube round the camera.
  vec3 size3 = abs(ray);
  vec3 cube; vec2 uv; mat3 lift; float face;
  if (size3.z >= size3.x && size3.z >= size3.y) { cube = ray/size3.z; uv = cube.xy; lift = mat3(1.,0.,0., 0.,1.,0., 0.,0.,0.); face = ray.z < 0. ? 0. : 1.; }
  else if (size3.x >= size3.y) { cube = ray/size3.x; uv = cube.yz; lift = mat3(0.,1.,0., 0.,0.,1., 0.,0.,0.); face = ray.x < 0. ? 2. : 3.; }
  else { cube = ray/size3.y; uv = cube.zx; lift = mat3(0.,0.,1., 1.,0.,0., 0.,0.,0.); face = ray.y < 0. ? 4. : 5.; }
  for (int i=0;i<3;i++) {
    float scale = i==0 ? 27. : i==1 ? 70. : 163.;
    vec2 g = uv*scale + float(i)*17.3 + face*41.7;
    vec4 seed = texelFetch(grain, ivec2(floor(g)) & 511, 0);
    vec2 shift = (.2+.6*seed.gb-fract(g))/scale;                              // from this pixel to the cell's star, on the cube face
    float d = length(normalize(cube+lift*vec3(shift,0.))-ray)/pixel;           // and in pixels, measured on the sphere so stars stay round
    float magnitude = pow(seed.r, i==0 ? 14. : i==1 ? 10. : 6.);
    float power = (i==0 ? 14. : i==1 ? 1.1 : .12) * magnitude * crowd;
    vec3 tint = mix(mix(vec3(1.,.62,.38), vec3(1.), smoothstep(0.,.45,seed.a)), vec3(.62,.76,1.), smoothstep(.55,1.,seed.a));
    col += tint*power*exp(-d*d*1.5);
  }
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy-.5*size)/size.y-offset;
  vec3 ray = normalize(basis*vec3(uv,-zoom));
  vec3 light = normalize(SUN);
  vec3 scaledRay = ray*POLAR_SCALE;
  vec2 planet = hit(eye*POLAR_SCALE, normalize(scaledRay), 1.);
  float depth = planet.x/length(scaledRay);
  vec3 col;
  if (depth < FAR*.5) {
    vec3 p = eye + depth*ray;
    vec3 normal = normalize(p*POLAR_SCALE*POLAR_SCALE);
    vec3 cloudAt = normalize(p*POLAR_SCALE);
    vec4 sky = weather(cloudAt);
    vec3 albedo = pow(sky.rgb, vec3(2.2));
    float height = sky.a;
    // Meteor strikes: a fireball, a shock front running out through the clouds, and a dark scar that drifts with them.
    vec3 fire = vec3(0.);
    for (int i=0;i<4;i++) {
      float age = t-scar[i].w;
      if (age > 0. && age < 300.) {
        float turn = CLOUD_SPEED*age;
        vec3 s = scar[i].xyz;
        float d = length(cloudAt-vec3(s.x*cos(turn)+s.z*sin(turn), s.y, s.z*cos(turn)-s.x*sin(turn)));
        float size = .03+.045*smoothstep(0., 50., age);
        float ragged = d*(1.+.7*(noiseAt(cloudAt.xy*140.+cloudAt.z*60.)-.5));
        float burn = exp(-ragged*ragged/(size*size))*smoothstep(300., 140., age)*smoothstep(.15, 1.6, age);
        albedo = mix(albedo, albedo*vec3(.15,.11,.09), .88*burn);
        albedo *= 1.+.9*exp(-pow((d-age*.05)/.012, 2.)-age*.4);
        fire += vec3(1.,.6,.28)*(140.*exp(-d*d/.0005-age*4.5) + 5.*exp(-d*d/.005-age*1.1));
      }
    }
    float facing = dot(normal, light);
    float mu = max(0., dot(normal, -ray));
    float mu0 = clamp(facing + (height-.5)*.06, 0., 1.);                   // tall cloud tops catch the light a little past the terminator
    float shadowRadius = length((p-light*p.y/light.y).xz);
    float shadow = p.y*light.y < 0. ? density(shadowRadius,.016) : 0.;
    float ringShade = exp(-2.5*shadow);
    // Sunlight reddens and fades as it crosses more air toward the terminator.
    vec3 sun = SUNLIGHT * mix(WARM, vec3(1.), smoothstep(-.04,.24,facing)) * smoothstep(-.1,.1,facing+(height-.5)*.06) * moonShade(p, light);
    float diffuse = mu0*(.62+.38/(mu0+mu+.32));
    float occlusion = mix(.56, 1., smoothstep(.12,.85,height));           // deep cloud lanes sit in their neighbours' shade
    col = albedo*sun*diffuse*occlusion*ringShade;
    // The air in front of the clouds: blue haze thickening to the limb, lit only where the sun reaches.
    float rim = 1.-mu;
    float day = smoothstep(-.2,.28,facing);
    vec3 haze = SKYLIGHT*(.07*rim + .2*pow(rim,3.) + 1.15*pow(rim,7.))*day;
    haze = mix(haze, WARM*dot(haze,vec3(.4)), .4*(1.-smoothstep(-.05,.25,facing)));
    col = col*(1.-.5*pow(rim,4.)) + haze*(.35+.65*ringShade)*1.5;
    col += albedo*vec3(.0035,.005,.009);                                  // ring and moon light on the night side
    col += fire;
    float latitude = asin(clamp(cloudAt.y, -1., 1.)), longitude = atan(cloudAt.x, cloudAt.z);
    // Lightning in the storm belts, seen on the night side.
    float night = 1.-smoothstep(-.3,.02,facing);
    if (night > 0.) {
      float tick = floor(t*6.);
      vec2 cell = vec2((longitude-t*CLOUD_SPEED)*7., latitude*9.);
      vec4 strike = texelFetch(grain, ivec2(floor(cell)+vec2(tick*37.,tick*91.)) & 511, 0);
      float stormy = texelFetch(grain, ivec2(floor(cell)+53.) & 511, 0).r;
      if (strike.r > .986 && stormy > .5) {
        vec2 away = fract(cell)-(.25+.5*strike.gb);
        col += vec3(.5,.65,1.)*night*(.5+strike.a)*2.4*exp(-dot(away,away)*30.)*(.35+height);
      }
    }
    // Aurora: a wavering oval of curtains round each pole.
    vec2 round = vec2(cos(longitude), sin(longitude))*5.;
    float curtain = cloud(round*3.+vec2(t*.21,-t*.13));
    float oval = 1.2+.03*sin(longitude*3.+t*.11)+.018*sin(longitude*7.-t*.17);
    float glowAt = exp(-pow((abs(latitude)-oval)/.04, 2.));
    col += mix(vec3(.12,1.,.4), vec3(.5,.28,1.), smoothstep(.45,.78,curtain))*glowAt*pow(curtain, 2.)*(2.6-2.2*day);
  } else {
    col = starfield(ray, 1./(zoom*size.y*(1.+dot(uv+offset,uv+offset)/(zoom*zoom))));   // a pixel spans less of the sky toward the screen's edge
    // The air beyond the limb, strongest where the sun is behind it.
    float edge = max(0., planet.y-1.);
    vec3 nearest = normalize(eye - ray*dot(eye,ray));
    float facing = dot(nearest, light);
    float day = smoothstep(-.32,.2,facing);
    float forward = pow(max(0., dot(ray,light)), 5.);
    vec3 glow = SKYLIGHT*(2.1*exp(-edge*150.) + .3*exp(-edge*30.) + .04*exp(-edge*7.))*day*(.55+7.*forward);
    col += mix(glow, WARM*dot(glow,vec3(.45)), .6*(1.-smoothstep(-.1,.4,facing)));
  }

  for(int j=0;j<2;j++) {
    vec4 body = moonAt(j);
    vec3 center = body.xyz;
    vec2 moon = hit(eye-center,ray,body.w);
    // A miss comes back as FAR. Along the ring plane's horizon the sky's own depth rounds to just past FAR,
    // so a miss has to be ruled out by name or it draws a line of stray moon pixels across the sky.
    if(moon.x<FAR*.5 && moon.x<depth) {
      depth=moon.x;
      col=moonSurface(normalize(eye+ray*depth-center),center,light);
    }
  }

  // The rings, as a thin sheet of ice grains that scatter sunlight once.
  float plane = -eye.y/(abs(ray.y) < .0001 ? -.0001 : ray.y);
  vec3 ringPoint = eye+plane*ray;
  float r = length(ringPoint.xz);
  float footprint = clamp(fwidth(r),.001,.04);
  if(plane>0. && plane<depth && r>INNER_RING && r<OUTER_RING) {
    float a = density(r,footprint);
    float angle = atan(ringPoint.x,ringPoint.z), turning = RING_SPEED*pow(2.45/r,1.5);
    // Wakes: whatever stirs the grains leaves ripples that the ring's own shear winds into a spiral.
    float swell = 0., puff = 0.;
    for (int i=0;i<8;i++) {
      float age = t-wake[i].z;
      if (age > 0. && age < 18.) {
        float turn = angle-turning*age-wake[i].y;
        float across = atan(sin(turn), cos(turn))*r, along = r-wake[i].x;
        float reach = .045+.03*age, span = .06+.045*age;
        float force = wake[i].w*exp(-along*along/(reach*reach)-across*across/(span*span)-age*.28);
        swell += force*sin(along*75.-age*7.+across*24.);
        puff += force*max(0., wake[i].w-1.)*exp(-age*2.2);
      }
    }
    a = max(0., a*(1.+.9*swell));
    float clump = noiseAt(vec2(angle*227.-t*19./pow(r,1.5),r*426.));
    float tau = a*2.8*(.9+.2*clump);
    float mu = max(abs(ray.y),.045), mu0 = abs(light.y);
    float through = exp(-tau/mu);
    float c = dot(ray,light);
    float phase = .78*henyey(c,-.28) + .22*henyey(c,.72);
    float lit;
    if (eye.y*light.y > 0.) {                                             // the sunlit face: reflected light
      lit = mu0/(mu0+mu)*(1.-exp(-tau*.2*(1./mu0+1./mu)))*(1.+.35*a);
    } else {                                                              // the far face: light that came through
      float gap = mu0-mu;
      lit = abs(gap) < .02 ? tau/mu0*exp(-tau/mu0) : mu0/gap*(exp(-tau/mu0)-exp(-tau/mu));
    }
    vec3 ice = mix(vec3(.3,.26,.22), vec3(.9,.87,.83), clamp(a*1.1,0.,1.));
    ice *= .86+.28*noiseAt(vec2(r*23.,91.));
    float sunlit = planetLight(ringPoint)*moonShade(ringPoint, light);
    vec3 ring = ice*SUNLIGHT*phase*.2*lit*(.012+.988*sunlit)*(1.+.55*swell);
    // Glints: now and then a grain's flat face catches the sun.
    vec2 grainAt = vec2((angle-turning*t)*r*150., r*240.);
    vec4 glint0 = texelFetch(grain, ivec2(floor(grainAt)) & 511, 0);
    vec2 offCentre = fract(grainAt)-.5;
    float flash = step(.968, glint0.r)*pow(max(0., sin(t*(1.2+3.6*glint0.g)+glint0.b*50.)), 26.)*exp(-dot(offCentre,offCentre)*16.);
    ring += ice*SUNLIGHT*flash*a*sunlit*3.2*smoothstep(.012, .003, footprint)*step(0., eye.y*light.y);
    ring += vec3(1.,.9,.75)*puff*3.*sunlit;
    ring += ice*vec3(.5,.62,.85)*.05*(1.-through)*(.5+.5*dot(normalize(ringPoint),light))/(r*r);   // planetshine
    col = col*through + ring;
    if(through<.62)depth=plane;
  }

  // Meteors: a hot head and the trail behind it, brightening as it meets the planet's air.
  for (int i=0;i<2;i++) {
    float age = t-meteorFrom[i].w, flight = meteorTo[i].w;
    if (age > 0. && age < flight) {
      float k = age/flight;
      // The trail is one unbroken streak: the nearest point of the path flown so far to this pixel's ray.
      float behind = max(0., k-.26);
      vec3 tailAt = mix(meteorFrom[i].xyz, meteorTo[i].xyz, behind*behind) - eye;
      vec3 headAt = mix(meteorFrom[i].xyz, meteorTo[i].xyz, k*k) - eye;
      vec3 run = headAt-tailAt;
      vec3 tailFlat = tailAt-ray*dot(tailAt,ray), runFlat = run-ray*dot(run,ray);
      float u = clamp(-dot(tailFlat,runFlat)/max(dot(runFlat,runFlat),1e-9), 0., 1.);
      vec3 at = tailAt+run*u;
      float along = dot(at, ray);
      if (along > 0. && along < depth) {
        vec3 across = tailFlat+runFlat*u;
        float off2 = dot(across,across);
        float heat = smoothstep(2.4, 1.02, length(headAt+eye));
        float streak = pow(u, 2.5)*(2.2*exp(-off2/(1.2e-5*(.25+u)))+.12*exp(-sqrt(off2)*90.));
        vec3 toHead = headAt-ray*dot(headAt,ray);
        float h2 = dot(toHead,toHead);
        float head = dot(headAt,ray)<depth ? 30.*exp(-h2/3e-5)+.5*exp(-sqrt(h2)*38.) : 0.;
        col += mix(vec3(.7,.85,1.), vec3(1.,.68,.36), heat)*(.35+3.2*heat)*(streak+head);
      }
    }
  }

  // A sliver of the sun's disc refracted round the limb when the planet stands in front of it.
  vec2 sunDir = normalize((transpose(basis)*light).xy);
  float limb = zoom/sqrt(dot(eye,eye)-1.);
  vec2 glint = uv - sunDir*limb*(.99+.045*sin(t*.22));
  float flare = length(glint);
  float behind = smoothstep(.12,.6,-dot(normalize(eye),light));
  float visible = smoothstep(.965,1.02,planet.y)*behind;
  col += vec3(1.,.93,.84)*visible*(.35*exp(-flare*16.)+7.*exp(-flare*130.)+90.*exp(-flare*flare*90000.));
  // Match the asteroid projection so depth clipping never stretches a triangle.
  gl_FragDepth = depth>FAR*.5 ? 1. : min(1.,.725-.5/max(.01,depth*dot(ray,-basis[2])));
  frag=vec4(col,1.);
}`;
const DOWN_FRAG = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 texel;                                  // one pixel of the target
uniform float first;
out vec4 frag;
vec3 pick(vec2 uv) {
  vec3 c = min(texture(source,uv).rgb, vec3(40.));
  if (first > .5) { float peak = max(c.r,max(c.g,c.b)); c *= smoothstep(.85,2.4,peak); }   // only what is brighter than white blooms
  return c;
}
void main() {
  vec2 uv = gl_FragCoord.xy*texel, h = texel*.5;
  frag = vec4((pick(uv)*4.+pick(uv+h)+pick(uv-h)+pick(uv+vec2(h.x,-h.y))+pick(uv-vec2(h.x,-h.y)))/8.,1.);
}`;
const UP_FRAG = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 texel;                                  // one pixel of the target
uniform vec2 step;                                   // half a pixel of the source
out vec4 frag;
void main() {
  vec2 uv = gl_FragCoord.xy*texel, h = step;
  vec3 c = texture(source,uv+vec2(-h.x*2.,0.)).rgb + texture(source,uv+vec2(h.x*2.,0.)).rgb
         + texture(source,uv+vec2(0.,h.y*2.)).rgb + texture(source,uv+vec2(0.,-h.y*2.)).rgb
         + 2.*(texture(source,uv+h).rgb + texture(source,uv-h).rgb + texture(source,uv+vec2(h.x,-h.y)).rgb + texture(source,uv-vec2(h.x,-h.y)).rgb);
  frag = vec4(c/12.,1.);
}`;
const FINAL_FRAG = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform sampler2D bloom;
uniform sampler2D grain;
uniform vec2 texel;
uniform float exposure;
uniform float t;
out vec4 frag;
vec3 film(vec3 x) { return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }      // ACES fit
void main() {
  vec2 uv = gl_FragCoord.xy*texel, c = uv-.5;
  float r2 = dot(c,c);
  vec2 fringe = c*r2*.007;                                                              // a lens's colour fringe toward the corners
  vec3 col = vec3(texture(source,uv+fringe).r, texture(source,uv).g, texture(source,uv-fringe).b);
  col += texture(bloom,uv).rgb*.085;
  col *= exposure*mix(1.,.7,smoothstep(.12,.55,r2));
  col = pow(film(col), vec3(1./2.2));
  col += (texture(grain,gl_FragCoord.xy/512.+fract(t*vec2(7.13,3.71))).g-.5)*.014;
  frag = vec4(col,1.);
}`;

/* ---------- generated assets ---------- */
function makeRock(random) {
  // A sphere of triangles, pushed out into lumps and cut by flat fracture planes.
  const unit=v => { const n=Math.hypot(...v); return v.map(x => x/n); };
  const g=(1+Math.sqrt(5))/2;
  let points=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(unit);
  let faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for (let level=0;level<3;level++) {
    const middle=new Map(), next=[];
    const mid=(a,b) => { const key=a<b ? a+':'+b : b+':'+a; if (!middle.has(key)) { middle.set(key,points.length); points.push(unit(points[a].map((x,i) => x+points[b][i]))); } return middle.get(key); };
    for (const [a,b,c] of faces) { const ab=mid(a,b), bc=mid(b,c), ca=mid(c,a); next.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]); }
    faces=next;
  }
  const direction=() => unit([random()*2-1,random()*2-1,random()*2-1]);
  const lumps=Array.from({length:14},() => ({at:direction(),size:(random()-.42)*.34,spread:3+random()*9}));
  const cuts=Array.from({length:9},() => ({normal:direction(),at:.6+random()*.32}));
  const dot=(a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const shaped=points.map(p => {
    let radius=1;
    for (const lump of lumps) radius+=lump.size*Math.exp(-(1-dot(p,lump.at))*lump.spread);
    for (const cut of cuts) { const d=dot(p,cut.normal); if (d>0) radius=Math.min(radius,cut.at/d); }
    return [p[0]*radius*.9,p[1]*radius*.9*.71,p[2]*radius*.9*.8];
  });
  const normals=shaped.map(() => [0,0,0]);
  for (const face of faces) {
    const [a,b,c]=face.map(i => shaped[i]), u=b.map((x,i) => x-a[i]), v=c.map((x,i) => x-a[i]);
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if (dot(n,a)<0) n=n.map(x => -x);
    for (const i of face) for (let k=0;k<3;k++) normals[i][k]+=n[k];
  }
  const vertices=[];
  for (const face of faces) for (const i of face) vertices.push(...shaped[i],...unit(normals[i]));
  return new Float32Array(vertices);
}
function makeOrbitAssets() {
  let seed=ORBIT.seed;
  const random=() => { seed=(seed*ORBIT.multiplier)%ORBIT.modulus; return seed/ORBIT.modulus; };
  // Four channels of noise. The first is the game's own, so the clouds and rings keep their shapes.
  const count=ORBIT.noiseSize**2, noise=new Uint8Array(count*4);
  for (let channel=0;channel<4;channel++) for (let i=0;i<count;i++) noise[i*4+channel]=random()*256;
  const rock=makeRock(random);
  const orbits=[];
  const dust=() => orbits.push(random()*Math.PI*2,ORBIT.dustOrbit+random()*ORBIT.beltWidth,random()*ORBIT.beltHeight+ORBIT.beltOffset,ORBIT.dustSize+ORBIT.dustRange*random()**ORBIT.dustExponent);
  for (let i=0;i<ORBIT.dustCount;i++) dust();
  for (const angle of ORBIT.rockAngles) orbits.push(angle,ORBIT.rockOrbit,ORBIT.rockHeight,ORBIT.rockSize+random()*ORBIT.rockRange);
  for (let i=ORBIT.dustCount;i<ORBIT.dustMax;i++) dust();        // fragments the belt gains over the days
  return {noise,rock,orbits:new Float32Array(orbits)};
}

function createOrbitRenderer(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('No half-float render targets');
  function program(vertex,fragment,names) {
    const handle=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader); gl.attachShader(handle,shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle) || 'Shader link failed');
    const pass={handle};
    for (const name of names) pass[name]=gl.getUniformLocation(handle,name);
    return pass;
  }
  const view3d=['t','size','basis','eye','offset','zoom','SUN','grain','wake','scar','meteorFrom','meteorTo'];
  const planet=program(FULLSCREEN_VERT,PLANET_FRAG,view3d), debris=program(ROCK_VERT,ROCK_FRAG,view3d);
  const down=program(FULLSCREEN_VERT,DOWN_FRAG,['source','texel','first']), up=program(FULLSCREEN_VERT,UP_FRAG,['source','texel','step']);
  const final=program(FULLSCREEN_VERT,FINAL_FRAG,['source','bloom','grain','texel','exposure','t']);
  const {noise,rock,orbits}=makeOrbitAssets();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());       // unit 0 keeps the noise
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,ORBIT.noiseSize,ORBIT.noiseSize,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const upload=data => { gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW); };
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  upload(rock);
  for (const index of [0,1]) { gl.enableVertexAttribArray(index); gl.vertexAttribPointer(index,3,gl.FLOAT,false,24,index*12); }
  upload(orbits);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(2,1);
  gl.bindVertexArray(null);

  let scene=null, levels=[], width=0, height=0;
  function target(w,h,depth) {
    const texture=gl.createTexture(), buffer=gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
    for (const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,name,value);
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    let render=null;
    if (depth) {
      render=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,render);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,render);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('Render target unavailable');
    return {texture,buffer,render,w,h};
  }
  function resize(w,h) {
    if (w===width && h===height) return;
    for (const old of [scene,...levels]) if (old) { gl.deleteTexture(old.texture); gl.deleteFramebuffer(old.buffer); if (old.render) gl.deleteRenderbuffer(old.render); }
    width=w; height=h; scene=target(w,h,true); levels=[];
    for (let i=0;i<ORBIT.bloomLevels;i++) { w=Math.max(1,w>>1); h=Math.max(1,h>>1); levels.push(target(w,h,false)); }
  }
  function blit(pass,from,to) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,to.buffer); gl.viewport(0,0,to.w,to.h);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,from.texture);
    gl.uniform1i(pass.source,1); gl.uniform2f(pass.texel,1/to.w,1/to.h);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return function draw(view,sun,fragments,exposure,events) {
    resize(gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER,scene.buffer); gl.viewport(0,0,width,height);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    for (const pass of [planet,debris]) {
      gl.useProgram(pass.handle);
      gl.uniform1f(pass.t,view.t); gl.uniform2f(pass.size,width,height); gl.uniform1f(pass.zoom,view.zoom);
      gl.uniformMatrix3fv(pass.basis,false,view.basis);
      gl.uniform3f(pass.eye,view.eye[0],view.eye[1],view.eye[2]);
      gl.uniform2f(pass.offset,view.offsetX,view.offsetY);
      gl.uniform3f(pass.SUN,sun[0],sun[1],sun[2]);
      gl.uniform1i(pass.grain,0);
      if (pass===planet) {
        gl.uniform4fv(pass.wake,events.wake); gl.uniform4fv(pass.scar,events.scar);
        gl.uniform4fv(pass.meteorFrom,events.meteorFrom); gl.uniform4fv(pass.meteorTo,events.meteorTo);
        gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES,0,3); }   // also writes depth for the planet, rings and moons
      else { gl.depthFunc(gl.LESS); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES,0,rock.length/6,fragments); gl.bindVertexArray(null); }
    }
    gl.disable(gl.DEPTH_TEST);
    // Bloom: shrink the bright parts step by step, then add each step back into the one above.
    gl.useProgram(down.handle);
    for (let i=0;i<levels.length;i++) { gl.uniform1f(down.first,i ? 0 : 1); blit(down,i ? levels[i-1] : scene,levels[i]); }
    gl.useProgram(up.handle); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    for (let i=levels.length-2;i>=0;i--) { gl.uniform2f(up.step,.5/levels[i+1].w,.5/levels[i+1].h); blit(up,levels[i+1],levels[i]); }
    gl.disable(gl.BLEND);
    gl.useProgram(final.handle);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,width,height);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,scene.texture);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,levels[0].texture);
    gl.uniform1i(final.source,1); gl.uniform1i(final.bloom,2); gl.uniform1i(final.grain,0);
    gl.uniform2f(final.texel,1/width,1/height); gl.uniform1f(final.exposure,exposure); gl.uniform1f(final.t,view.t);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}


/* ---------- wallpaper state ---------- */
const state = {
  draw:null, lost:false, elapsed:0, px:0, py:0, tx:0, ty:0,
  dragYaw:0, dragTilt:0, drag:null, moved:0, held:false, kept:19.3,
  view:{t:0,zoom:1,basis:new Float32Array(9),eye:[0,0,1],offsetX:0,offsetY:0},
  sun:[-.79,.55,-.27], exposure:0,
  // What the pointer and the sky have done to the scene, in the form the shader reads.
  events:{wake:new Float32Array(32).fill(-1e4),scar:new Float32Array(16).fill(-1e4),meteorFrom:new Float32Array(8).fill(-1e4),meteorTo:new Float32Array(8).fill(1)},
  nextWake:0, nextScar:0, nextMeteor:0, lastWake:0, falling:[], nextVisitor:20,
};
const POLAR=.946, INNER_RING=1.21, OUTER_RING=2.19;
/* The eye adapts: the exposure opens up as the planet's lit face turns away. */
function exposureNow(dt) {
  const b=state.view.basis, s=state.sun, facing=b[6]*s[0]+b[7]*s[1]+b[8]*s[2], k=clamp((facing+.55)/1.3,0,1);
  const wanted=mix(1.5,.36,k*k*(3-2*k));
  state.exposure+=(wanted-state.exposure)*(state.exposure ? 1-Math.exp(-dt/1.5) : 1);
  return state.exposure;
}
function sunAt(hour) {
  const a=(hour-12)/24*Math.PI*2, x=-SUN_REACH*Math.sin(a), z=SUN_REACH*Math.cos(a), n=Math.hypot(x,SUN_HEIGHT,z);
  return [x/n,SUN_HEIGHT/n,z/n];
}
function fragmentCount() { return Math.min(ORBIT.dustMax,ORBIT.dustCount+Math.max(0,world.days)*ORBIT.dustPerDay)+ORBIT.rockAngles.length; }
function setView(t,dx,dy) {
  const view=state.view, basis=view.basis, {cos,sin}=Math;
  const yaw=CAMERA.yaw*sin(CAMERA.yawRate*t)+CAMERA.yawPointer*dx+state.dragYaw;
  const tilt=clamp(CAMERA.tilt+CAMERA.tiltRange*sin(t*CAMERA.tiltRate)+CAMERA.tiltPointer*dy+state.dragTilt,-1.2,1.2);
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
/* What lies under a point of the screen: the planet's clouds, the rings, or open sky. */
function lookAt(x,y) {
  const v=state.view, b=v.basis, eye=v.eye, ux=(x-world.w/2)/world.h-v.offsetX, uy=(world.h/2-y)/world.h-v.offsetY;
  let ray=[b[0]*ux+b[3]*uy-b[6]*v.zoom,b[1]*ux+b[4]*uy-b[7]*v.zoom,b[2]*ux+b[5]*uy-b[8]*v.zoom];
  const n=Math.hypot(...ray); ray=ray.map(c => c/n);
  // The planet is a flattened ball, so it is met in the stretched space where it is round.
  const o=[eye[0],eye[1]/POLAR,eye[2]], s=[ray[0],ray[1]/POLAR,ray[2]], sn=Math.hypot(...s), d=s.map(c => c/sn);
  const bb=o[0]*d[0]+o[1]*d[1]+o[2]*d[2], h=1-(o[0]*o[0]+o[1]*o[1]+o[2]*o[2]-bb*bb);
  const planetAt=h>0 ? (-bb-Math.sqrt(h))/sn : Infinity;
  const plane=Math.abs(ray[1])>1e-4 ? -eye[1]/ray[1] : -1;
  if (plane>0 && plane<planetAt) {
    const px=eye[0]+plane*ray[0], pz=eye[2]+plane*ray[2], r=Math.hypot(px,pz);
    if (r>INNER_RING && r<OUTER_RING) return {kind:'ring',r,angle:Math.atan2(px,pz),ray};
  }
  if (h>0) { const ts=-bb-Math.sqrt(h); return {kind:'planet',clouds:[o[0]+d[0]*ts,o[1]+d[1]*ts,o[2]+d[2]*ts],ray}; }
  return {kind:'sky',ray};
}
function stirRing(at,strength) {
  const e=state.events.wake, i=state.nextWake++%8*4;
  e[i]=at.r; e[i+1]=at.angle; e[i+2]=state.elapsed; e[i+3]=strength;
}
function scarPlanet(clouds) {
  const e=state.events.scar, i=state.nextScar++%4*4;
  e[i]=clouds[0]; e[i+1]=clouds[1]; e[i+2]=clouds[2]; e[i+3]=state.elapsed;
}
/* Send a meteor from a point in space to a point on the clouds. It scars them when it lands. */
function sendMeteor(from,clouds) {
  const e=state.events, i=state.nextMeteor++%2*4, seconds=1.1+Math.random()*.5;
  e.meteorFrom.set([...from,state.elapsed],i);
  e.meteorTo.set([clouds[0],clouds[1]*POLAR,clouds[2],seconds],i);
  state.falling.push({lands:state.elapsed+seconds,clouds});
}
const unit3=v => { const n=Math.hypot(...v) || 1; return v.map(c => c/n); };
/* A meteor nobody asked for, onto the side of the planet that faces the camera. */
function visitor() {
  const toEye=unit3(state.view.eye), clouds=unit3(toEye.map(c => c+(Math.random()*2-1)*.85));
  const side=unit3([Math.random()*2-1,Math.random()*.8-.1,Math.random()*2-1]);
  sendMeteor(clouds.map((c,i) => c+toEye[i]*1.1+side[i]*2.2),clouds);
}
/* A click: a strike wherever it points. Open sky sends a meteor in from there. */
function strikeAt(x,y) {
  const at=lookAt(x,y), eye=state.view.eye, toEye=unit3(eye);
  if (at.kind==='ring') stirRing(at,3);
  else if (at.kind==='planet') { const side=unit3([Math.random()*2-1,Math.random()*.6,Math.random()*2-1]); sendMeteor(at.clouds.map((c,i) => c+toEye[i]*1.3+side[i]*1.1),at.clouds); }
  else {
    const reach=Math.max(1.5,-(eye[0]*at.ray[0]+eye[1]*at.ray[1]+eye[2]*at.ray[2])), from=eye.map((c,i) => c+at.ray[i]*reach), out=unit3(from);
    sendMeteor(from,unit3(out.map((c,i) => c*.75+toEye[i]*.65)));
  }
}
function startGL() {
  try {
    const gl=glCanvas.getContext('webgl2',{alpha:false,antialias:false,depth:true});
    if (!gl) throw new Error('WebGL 2 unavailable');
    state.draw=createOrbitRenderer(gl);
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    pondGL.renderer=String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch (error) {
    console.warn('Void Strike orbit unavailable',error); state.draw=null;
    showNotice('This browser cannot draw the planet: it needs <b>WebGL 2</b> with half-float render targets.',20);
  }
}
function pointerMove(x,y) {
  state.tx=2*x/world.w-1; state.ty=2*y/world.h-1;
  if (state.drag) {
    state.moved+=Math.hypot(x-state.drag.x,y-state.drag.y);
    state.dragYaw-=(x-state.drag.x)/world.h*2.2; state.dragTilt=clamp(state.dragTilt+(y-state.drag.y)/world.h*1.6,-1,1);
    state.drag.x=x; state.drag.y=y;
  } else if (state.elapsed-state.lastWake>.08) {          // the pointer drags a wake through the rings
    const at=lookAt(x,y);
    if (at.kind==='ring') { stirRing(at,.6); state.lastWake=state.elapsed; }
  }
}
function pointerDown(x,y) { state.drag={x,y}; state.moved=0; }
function pointerUp(x,y) {
  if (state.drag && state.moved<6) strikeAt(x,y);
  state.drag=null;
}
function pointerLeave() { state.tx=state.ty=0; state.drag=null; state.held=false; }


function litLabel() {
  const b=state.view.basis, s=state.sun, facing=b[6]*s[0]+b[7]*s[1]+b[8]*s[2], lit=Math.round((1+facing)*50);
  return (lit>88 ? 'Full' : lit>60 ? 'Gibbous' : lit>40 ? 'Half' : lit>12 ? 'Crescent' : 'Backlit')+', '+lit+'% lit';
}
const SCENE = {
  id:'void-strike-orbit', name:'Void Strike orbit',
  icon:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM3.2 15.6c-1.6-1.4 2.2-4.6 7.6-6.6s10-2 10 .2c0 1.2-1.6 2.7-4 4.1',
  theme:{accent:'#e5ebf5',panel:'#0b1220',ink:'#eef2f8',soft:'#9daabd',line:'#e5ebf540',chip:'#1c2638d9'},
  hint:'<b>Sweep</b> the pointer across the rings, <b>click</b> anywhere for a meteor strike, <b>drag</b> to fly around the planet',
  tips:[
    '<b>Sweep</b> the pointer across the rings: it drags a wake that the ring winds into a spiral.',
    '<b>Click the planet</b>: a meteor comes down there, with a fireball, a shock front and a scar that drifts with the clouds.',
    '<b>Click the rings</b> for an impact in the ice. <b>Click open sky</b> and a meteor flies in from that point.',
    '<b>Drag</b> to fly around the planet. Let go and the camera drifts back.',
    '<b>Left alone</b> it keeps going: meteors arrive by themselves, lightning flickers on the night side, aurora circles the poles, moons cast shadows and ring ice glints.',
    '<b>Open an app</b> and a meteor answers. <b>Time of day</b> moves the sun; each day the belt gains 18 fragments.',
  ],
  status:[
    {label:'Planet',value:litLabel},
    {label:'Belt',value:() => fragmentCount()+' fragments'},
    {label:'Meteor strikes',value:() => String(state.nextScar)},
  ],
  actions:[
    {id:'meteor',label:'Send a meteor'},
    {id:'power',label:'Low power (30 fps)',pressed:() => state.lowPower},
  ],
  init() {
    glCanvas=document.createElement('canvas'); stage.append(glCanvas);
    state.lowPower=getStored('lowPower',false); state.lastDraw=0;
    glCanvas.addEventListener('webglcontextlost',event => { event.preventDefault(); state.lost=true; state.draw=null; });
    glCanvas.addEventListener('webglcontextrestored',() => { state.lost=false; startGL(); });
    touch.style.cursor='crosshair';
    startGL();
  },
  resize() {
    const scale=Math.min(world.dpr,Math.sqrt(ORBIT.maxPixels/(world.w*world.h)));
    glCanvas.width=Math.round(world.w*scale); glCanvas.height=Math.round(world.h*scale);
    state.lastDraw=0;
  },
  frame(t,dt) {
    if (state.lowPower && t-state.lastDraw<1/30-.004) return;
    if (state.lowPower) dt=Math.min(.1,t-state.lastDraw || dt);
    state.lastDraw=t;
    if (!REDUCED) state.elapsed+=dt;
    const blend=1-Math.exp(-dt*ORBIT.pointerResponse);
    state.px+=(state.tx-state.px)*blend; state.py+=(state.ty-state.py)*blend;
    if (!state.drag) { const ease=Math.exp(-dt/5); state.dragYaw*=ease; state.dragTilt*=ease; }      // the camera drifts back to its own path
    state.sun=sunAt(world.hour);
    for (const meteor of state.falling) if (state.elapsed>=meteor.lands) scarPlanet(meteor.clouds);
    state.falling=state.falling.filter(meteor => state.elapsed<meteor.lands);
    if (!REDUCED && state.elapsed>state.nextVisitor) { visitor(); state.nextVisitor=state.elapsed+25+Math.random()*45; }   // the sky sends its own, so the scene is never still
    setView(state.elapsed,state.px,state.py);
    if (state.draw && !state.lost) state.draw(state.view,state.sun,fragmentCount(),exposureNow(dt),state.events);
  },
  move(x,y) { pointerMove(x,y); },
  down(x,y,button) { if (button===0) { pointerDown(x,y); touch.style.cursor='grabbing'; } },
  up(x,y) { pointerUp(x,y); touch.style.cursor='crosshair'; },
  leave() { pointerLeave(); touch.style.cursor='crosshair'; },
  app(id,kind) { if (kind==='open' && state.view.eye[2]!==1) { visitor(); announce('A meteor answers '+id); } },
  action(id) {
    if (id==='meteor') { visitor(); announce('A meteor is on its way'); }
    else if (id==='power') { state.lowPower=!state.lowPower; store('lowPower',state.lowPower); }
  },
  skip(days) { announce(days+' days pass. The belt now holds '+fragmentCount()+' fragments'); },
};
