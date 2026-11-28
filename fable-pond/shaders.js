
/* ---------- Rendering ---------- */
const pondGL = {gl:null,failed:false,key:'',programs:null,targets:null,flip:0,accumulator:0,time:0,waves:null,mesh:null};
const GLSL_COMMON = `#version 300 es
precision highp float;
uniform vec2 u_size;
uniform float u_ppm;
uniform float u_shore;
uniform vec4 u_pads[8];
uniform vec4 u_padTilt[8];
uniform vec4 u_domain;
vec2 surfUV(vec2 p){return (p-u_domain.xy)/(u_domain.zw-u_domain.xy);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash2(vec2 p){float n=hash(p);return vec2(n,hash(p+n+17.17));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
float sdSeg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
float shelf(vec2 p){vec2 s=p/u_size;return smoothstep(0.,1.,clamp((s.x+.16*sin(s.y*3.1+1.3)+.07*sin(s.y*8.3+.4)-.1*s.y-.28)/.58,0.,1.));}
/* How far a point reaches into the bank along the right edge, in short screen sides. */
float bankT(vec2 p){
  float u=min(u_size.x,u_size.y),xr=(u_size.x-p.x)/u,yt=p.y/u;
  return .15+.045*sin(yt*4.1+.7)+.022*sin(yt*11.3+2.)+.24*exp(-yt*yt*7.)-xr;
}
float baseDepth(vec2 p){
  float d=1.3-.96*shelf(p);
  if(u_shore>.5)d-=.78*smoothstep(-.2,.12,bankT(p));
  return d;
}
vec2 padLocal(vec2 p,int i){vec4 d=u_pads[i];vec2 q=p-d.xy;float c=cos(-d.w),s=sin(-d.w);return vec2(c*q.x-s*q.y,s*q.x+c*q.y);}
float padEdge(float a,float id){
  return .975+.073*cos(2.*a+.4*sin(id))+.032*sin(3.*a+id*2.1)
             +.024*sin(6.*a+id*3.7)+.014*cos(10.*a+id);
}
/* Two rounded lobes meet at the petiole. Use the same silhouette for the water and its shadow. */
float padCover(vec2 p,int i){
  float r=u_pads[i].z,id=float(i);
  vec2 d=p-u_pads[i].xy;
  if(dot(d,d)>(1.13*r+1.)*(1.13*r+1.))return 0.;
  vec2 q=padLocal(p,i);float a=atan(q.y,q.x),l=length(q);
  float inside=r*padEdge(a,id)-l;
  float x=q.x/r-.16;
  if(x>0.){
    float bend=.085*x*(1.-x)*sin(id*2.+.7);
    float opening=x*(.016+.055*hash(vec2(id,4.)))+.21*smoothstep(.57,1.,x)*x;
    float slit=(abs(q.y/r-bend)-opening)*r;
    float rounding=.14*r;
    float blend=max(rounding-abs(slit-inside),0.)/rounding;
    inside=min(inside,slit)-rounding*.25*blend*blend;
  }
  float c=clamp(inside+.5,0.,1.);
  if(hash(vec2(id,9.))>.35){
    for(int k=0;k<3;k++){vec2 h=hash2(vec2(id*7.+float(k),11.));float ha=h.x*6.2832,hd=mix(.25,.85,h.y);
      vec2 hc=vec2(cos(ha),sin(ha))*hd*r;float hr=mix(.018,.04,hash(h))*r;
      c*=clamp(length(q-hc)-hr+.5,0.,1.);}
  }
  if(hash(vec2(id,13.))>.6){float ba=hash(vec2(id,14.))*4.+1.1;vec2 bc=vec2(cos(ba),sin(ba))*r*1.04;
    c*=clamp(length(q-bc)-.13*r*(1.+.15*sin(atan(q.y-bc.y,q.x-bc.x)*9.))+.5,0.,1.);}
  return c;
}
float padsCover(vec2 p){float c=0.;for(int i=0;i<8;i++)c=max(c,padCover(p,i));return c;}
`;
/* The two shaders that bake the pond bed use fbm in a dozen places, and a compiler that sees a fixed
   five-octave loop pastes five copies of the noise into each one. That alone made them take seconds to
   compile. They run once, so here the octave count is written in a way the compiler cannot fold, and it
   keeps the loop. The per-frame shaders keep the fixed loop, which runs faster. */
const GLSL_BAKE = GLSL_COMMON.replace('for(int i=0;i<5;i++){s+=a*noise(p);','for(int i=0,n=5+int(min(u_ppm,0.));i<n;i++){s+=a*noise(p);');
/* Branches overhang two corners of the pond. This is the share of direct sun that gets through them to a
   point on the surface; the gaps between the leaves sway, so the light on the water and the bed dapples. */
const GLSL_SHADE = `
uniform vec3 u_sun;uniform float u_time,u_shade;
float leafShade(vec2 p){
  if(u_shade<=0.)return 1.;
  vec2 q=p-u_sun.xy/max(-u_sun.z,.2)*1.1*u_ppm,s=q/u_size;
  float a=1.-smoothstep(0.,.64,length((s-vec2(-.05,-.08))*vec2(1.,1.5)));
  float b=1.-smoothstep(0.,.44,length((s-vec2(1.05,1.08))*vec2(1.3,1.)));
  float reach=max(a,b);
  if(reach<=0.)return 1.;
  vec2 sway=vec2(sin(u_time*.7)+.4*sin(u_time*1.9),cos(u_time*.53)+.3*sin(u_time*1.4))*.014*u_ppm;
  float leaves=fbm((q+sway)/(.17*u_ppm))*.6+noise((q+sway*1.7)/(.05*u_ppm))*.4;
  return 1.-u_shade*smoothstep(.4,.62,reach*1.15+leaves*.8-.42);
}
`;
const VERT_SCREEN = `#version 300 es
layout(location=0) in vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.,1.);}`;

const FRAG_SIM = GLSL_COMMON+`
uniform sampler2D u_state;uniform vec2 u_grid;uniform vec4 u_drops[32];uniform int u_dropCount;
out vec4 o;
void main(){
  vec2 t=1./u_grid,uv=gl_FragCoord.xy*t;
  vec4 c=texture(u_state,uv);
  float avg=(texture(u_state,uv-vec2(t.x,0)).r+texture(u_state,uv+vec2(t.x,0)).r+texture(u_state,uv-vec2(0,t.y)).r+texture(u_state,uv+vec2(0,t.y)).r)*.25;
  c.g+=(avg-c.r)*2.;
  vec2 p=uv*u_size;
  float edge=smoothstep(0.,70.,min(min(p.x,u_size.x-p.x),min(p.y,u_size.y-p.y)));
  float pad=padsCover(p);
  /* Waves run up the bank and die there. */
  float beach=u_shore>.5?smoothstep(.05,-.03,baseDepth(p)):0.;
  c.g*=mix(.9,.9965,edge)*(1.-pad*.25)*(1.-beach*.5);
  c.r+=c.g;
  c.r*=mix(.97,.9993,edge)*(1.-pad*.08)*(1.-beach*.3);
  for(int i=0;i<32;i++){if(i>=u_dropCount)break;vec4 d=u_drops[i];float l=length(p-d.xy);
    if(l<d.z)c.r-=d.w*(.5+.5*cos(3.14159265*l/d.z));}
  o=c;
}`;

const FRAG_SURFACE = GLSL_COMMON+`
uniform sampler2D u_state;uniform vec2 u_grid,u_out,u_gust;uniform float u_cell,u_time;uniform vec4 u_waves[28];uniform float u_phases[28];
out vec4 o;
void main(){
  vec2 t=1./u_grid,p=mix(u_domain.xy,u_domain.zw,gl_FragCoord.xy/u_out),uv=p/u_size,m=p/u_ppm;
  float inside=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  float hl=texture(u_state,uv-vec2(t.x,0)).r,hr=texture(u_state,uv+vec2(t.x,0)).r;
  float hu=texture(u_state,uv-vec2(0,t.y)).r,hd=texture(u_state,uv+vec2(0,t.y)).r;
  vec2 slope=vec2(hr-hl,hd-hu)/(2.*u_cell);
  float h=texture(u_state,uv).r*inside;slope*=inside;
  float gust=.3+.7*smoothstep(.38,.72,fbm(m*.55-u_gust))*(.65+.35*sin(u_time*.17+m.x*.25));
  float calm=1.-padsCover(p);
  if(u_shore>.5)calm*=smoothstep(-.02,.22,baseDepth(p));
  vec2 ws=vec2(0);float wh=0.;
  for(int i=0;i<28;i++){vec4 w=u_waves[i];float th=dot(w.xy,m)+u_phases[i];wh+=w.z*sin(th);ws+=w.z*cos(th)*w.xy*.001;}
  o=vec4(slope+ws*gust*calm,h+wh*gust*calm,0.);
}`;

/* The pond bed is baked once, in two steps. This first one lays out the relief: for every pixel, how high
   the bed stands there and which stone (if any) it belongs to. The second step only reads that back, so
   the costly stone layout is compiled and run once per pixel rather than once per neighbour looked at. */
const FRAG_HEIGHT = GLSL_BAKE+`
uniform vec2 u_res;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
float stones(vec2 m,float cell,float density,float rmin,float rmax,float hs,float seed,out vec3 info){
  vec2 g=m/cell,i=floor(g);float best=0.;info=vec3(0,0,1);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=i+vec2(x,y)+seed;
    if(hash(c+3.7)>density)continue;
    vec2 center=c-seed+.2+.6*hash2(c);
    float r=mix(rmin,rmax,hash(c+9.1)),ang=hash(c+5.3)*6.2832,asp=mix(.62,1.,hash(c+2.2));
    vec2 d=g-center;d=vec2(cos(ang)*d.x-sin(ang)*d.y,sin(ang)*d.x+cos(ang)*d.y);d.y/=asp;
    float q=length(d)/r*(1.+.12*(noise(d*5.+c*3.1)-.5));
    if(q<1.){float h=pow(1.-q*q,.6)*r*cell*hs;if(h>best){best=h;info=vec3(hash(c+1.3),hash(c+7.7),q);}}
  }
  return best;
}
/* Boulders along the waterline. Whether a cell holds one is decided at the boulder's own centre, so none
   is cut in half where the bank fades out. */
float boulders(vec2 m,out vec3 info){
  float cell=.34;vec2 g=m/cell,i=floor(g);float best=0.;info=vec3(0,0,1);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 c=i+vec2(x,y)+53.;
    vec2 center=c-53.+.25+.5*hash2(c);
    float t=bankT(center*cell*u_ppm);
    if(hash(c+3.7)>.95*smoothstep(-.3,-.1,t)*(1.-.45*smoothstep(.04,.2,t)))continue;
    float r=mix(.26,.5,pow(hash(c+9.1),1.6)),ang=hash(c+5.3)*6.2832,asp=mix(.6,1.,hash(c+2.2));
    vec2 d=g-center;d=vec2(cos(ang)*d.x-sin(ang)*d.y,sin(ang)*d.x+cos(ang)*d.y);d.y/=asp;
    float q=length(d)/r*(1.+.18*(noise(d*4.+c*3.1)-.5));
    if(q<1.){float h=pow(1.-q*q,.5)*r*cell*1.15;if(h>best){best=h;info=vec3(hash(c+1.3),hash(c+7.7),q);}}
  }
  return best;
}
float floorHeight(vec2 p,out vec3 info,out float kind){
  vec2 m=p/u_ppm;float sh=shelf(p);
  vec3 a,b,c;
  float big=stones(m,.24,mix(.12,.38,sh),.33,.45,.5,0.,a);
  float mid=stones(m,.065,.98,.47,.57,.55,31.,b);
  float grit=stones(m,.02,.9,.38,.55,.5,77.,c);
  float silt=fbm(m*2.2)*mix(.03,.008,sh)+fbm(m*14.)*.003;
  float mud=smoothstep(.62,.9,fbm(m*1.3+3.)+(1.-sh)*.5);
  float h=silt+mud*.02;kind=0.;info=vec3(fbm(m*5.),0,1);
  if(grit*(1.-mud)>h){h=grit*(1.-mud);kind=1.;info=c;}
  if(mid*(1.-mud*.85)+.002>h){h=mid*(1.-mud*.85)+.002;kind=1.;info=b;}
  if(big+.004>h){h=big+.004;kind=2.;info=a;}
  if(u_shore>.5){
    /* Up the bank, moss and soil swell over the smaller stones. */
    float land=smoothstep(-.02,.1,bankT(p));
    float moss=land*(.03+.045*fbm(m*3.1+20.)+.012*fbm(m*17.));
    if(moss>h){h=moss;kind=3.;info=vec3(fbm(m*4.+9.),fbm(m*19.+4.),1.);}
    vec3 e;float rock=boulders(m,e);
    if(rock+.006>h){h=rock+.006;kind=2.;info=e;}
  }
  return h;
}
void main(){
  vec3 info;float kind;
  float h=floorHeight(gl_FragCoord.xy/u_res*u_size,info,kind);
  o0=vec4(h,kind,0.,1.);
  o1=vec4(info,1.);
}`;

const FRAG_FLOOR = GLSL_BAKE+`
uniform sampler2D u_height,u_info;uniform vec3 u_sun;uniform vec2 u_res;uniform float u_season;
layout(location=0) out vec4 o0;
layout(location=1) out vec4 o1;
float heightAt(vec2 p){return texture(u_height,p/u_size).r;}
vec3 rockColor(vec3 info,vec2 m){
  float x=info.x;
  vec3 c=vec3(.085,.085,.08);
  c=mix(c,vec3(.13,.1,.068),smoothstep(.3,.36,x));
  c=mix(c,vec3(.03,.03,.028),smoothstep(.55,.6,x));
  c=mix(c,vec3(.17,.16,.14),smoothstep(.8,.84,x));
  c=mix(c,vec3(.12,.062,.035),smoothstep(.92,.95,x));
  c*=.75+.5*info.y;
  return c*(.72+.56*fbm(m*70.+info.y*20.))*(1.-.35*info.z*info.z);
}
void main(){
  vec2 p=gl_FragCoord.xy/u_res*u_size,m=p/u_ppm;
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec4 here=texelFetch(u_height,px,0);
  float h=here.r,kind=here.g;vec3 info=texelFetch(u_info,px,0).rgb;
  float e=.004*u_ppm;
  float hx=(heightAt(p+vec2(e,0))-heightAt(p-vec2(e,0)))/.008;
  float hy=(heightAt(p+vec2(0,e))-heightAt(p-vec2(0,e)))/.008;
  vec3 n=normalize(vec3(-hx,-hy,1.));
  float occl=0.;
  for(int i=0;i<8;i++){float a=float(i)*.785+.3,rad=i<4?.014:.04;
    occl+=max(0.,heightAt(p+vec2(cos(a),sin(a))*rad*u_ppm)-h)/rad;}
  float ao=clamp(1.-occl*.22,.12,1.);
  float sh=shelf(p);
  vec3 stone=rockColor(info,m);
  vec3 alb=kind<.5 ? mix(vec3(.018,.016,.01),vec3(.034,.03,.017),info.x)*(.7+.6*fbm(m*9.)) : stone;
  float algae=smoothstep(.4,.78,fbm(m*2.6+7.))*(.3+.7*n.z)*mix(.9,.45,sh);
  alb=mix(alb,vec3(.03,.05,.014)*(.7+.6*fbm(m*30.)),algae*.8);
  vec2 lg=m/.33,li=floor(lg);
  if(hash(li+41.)<.22*(1.-sh)){vec2 c=li+.25+.5*hash2(li+5.);vec2 d=lg-c;float an=hash(li+8.)*6.2832;
    d=vec2(cos(an)*d.x-sin(an)*d.y,sin(an)*d.x+cos(an)*d.y);float w=.11*(1.-pow(abs(d.x)/.3,2.));
    if(abs(d.x)<.3&&abs(d.y)<w)alb=mix(alb,vec3(.11,.06,.025)*(.7+.6*noise(d*40.)),.85);}
  alb*=mix(.6,1.,sh);
  float depth=baseDepth(p)-h;
  /* Out of the water the same stones are dry and pale, with lichen on their tops, moss between them
     and the season's fallen leaves lying about. */
  float dry=u_shore>.5?smoothstep(.012,-.025,depth):0.;
  if(dry>0.){
    vec3 rock=stone*1.7+.012;rock=rock/(1.+rock*1.6);rock=mix(rock,vec3(dot(rock,vec3(.333)))*vec3(1.02,1.,.95),.55);
    rock*=.8+.4*fbm(m*26.+info.x*9.);float vein=fbm(m*11.+info.y*30.);rock*=1.-.3*smoothstep(.6,.7,vein)*smoothstep(.75,.6,vein);
    float lichen=smoothstep(.5,.72,fbm(m*5.+31.))*smoothstep(.6,.97,n.z);
    rock=mix(rock,vec3(.05,.08,.022)*(.7+.6*fbm(m*40.)),lichen*.85);
    vec3 moss=mix(vec3(.018,.036,.01),vec3(.042,.064,.017),info.x)*(.4+1.1*info.y);
    moss=mix(moss,vec3(.075,.055,.032)*(.7+.6*noise(m*60.)),smoothstep(.52,.75,fbm(m*2.4+50.))*.75);
    vec3 land=kind>2.5?moss:kind<.5?vec3(.07,.055,.04)*(.7+.6*fbm(m*30.)):rock;
    vec2 tg=m/.075,ti=floor(tg);
    if(hash(ti+61.)<mix(.05,.24,u_season)*(.4+1.2*fbm(m*1.7+70.))){vec2 c=ti+.25+.5*hash2(ti+15.);vec2 d=tg-c;float an=hash(ti+18.)*6.2832;
      d=vec2(cos(an)*d.x-sin(an)*d.y,sin(an)*d.x+cos(an)*d.y);float w=.2*(1.-pow(abs(d.x)/.42,2.));
      if(abs(d.x)<.42&&abs(d.y)<w){
        vec3 lc=mix(mix(vec3(.3,.03,.012),vec3(.42,.15,.02),hash(ti+2.)),vec3(.46,.33,.04),step(.62,hash(ti+4.)));
        lc=mix(vec3(.1,.065,.03),lc,u_season);
        land=mix(land,lc*.62*(.75+.5*noise(d*30.))*(1.-.4*smoothstep(.03,0.,abs(d.y))),.92);}}
    alb=mix(alb,land,dry);
  }
  /* Each stone throws a short shadow away from the sun. */
  vec3 L=-refract(u_sun,vec3(0,0,1),.75);
  vec2 toSun=normalize(L.xy);float gain=L.z/length(L.xy)*.6,lit=1.;
  for(int i=1;i<=7;i++){float dist=.006*float(i)+.005*float(i*i);
    float hq=heightAt(p+toSun*dist*u_ppm);
    lit=min(lit,1.-smoothstep(0.,.012+dist*.2,hq-h-dist*gain));}
  o0=vec4(alb,depth);
  o1=vec4(max(dot(n,L),0.)*mix(.22,1.,lit),ao,sh,1.);
}`;

/* Cache the flower in two views: down the sun ray (height and footprint),
   then down the camera axis. Both use the same folded petal surfaces. */
const VERT_LILY = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_folded;
layout(location=1) in vec3 a_open;
layout(location=2) in vec2 a_uv;
layout(location=3) in vec4 a_organ; // kind, variation, inward rank, atlas cell
uniform float u_open,u_shadowView,u_cells;
uniform vec3 u_sun;
out vec3 v_pos;
out vec2 v_uv;
flat out vec4 v_organ;
vec2 lilyUV(vec2 p,float cell){return vec2((cell+.5+p.x/3.)/u_cells,.5+p.y/3.);}
void main(){
  float spread=clamp(u_open+(a_organ.z-.5)*.20*u_open*(1.-u_open),0.,1.);
  v_pos=mix(a_folded,a_open,spread);
  v_uv=a_uv;v_organ=a_organ;
  vec2 p=v_pos.xy+u_shadowView*v_pos.z*u_sun.xy/(-u_sun.z);
  gl_Position=vec4(lilyUV(p,a_organ.w)*2.-1.,.8-v_pos.z,1.);
}`;
const FRAG_LILY = `#version 300 es
precision highp float;
in vec3 v_pos;
in vec2 v_uv;
flat in vec4 v_organ;
uniform sampler2D u_height;
uniform float u_cells,u_shadowView,u_open;
uniform vec3 u_sun;
out vec4 o;
void main(){
  if(u_shadowView>.5){o=vec4(v_pos.z*.65,0.,0.,1.);return;}
  vec3 n=normalize(cross(dFdx(v_pos),dFdy(v_pos)));
  if(n.z<0.)n=-n;
  float u=v_uv.x,t=v_uv.y,kind=v_organ.x,id=v_organ.y,rank=v_organ.z;
  vec2 sp=v_pos.xy+v_pos.z*u_sun.xy/(-u_sun.z);
  vec2 uv=vec2((v_organ.w+.5+sp.x/3.)/u_cells,.5+sp.y/3.);
  vec2 texel=1./vec2(textureSize(u_height,0));
  float lit=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    float z=texture(u_height,uv+vec2(x,y)*texel*1.35).r/.65;
    lit+=1.-smoothstep(.014,.070,z-v_pos.z);
  }
  lit/=9.;
  vec3 alb;
  float wave=u*(1.+.11*t)+.014*sin(t*9.+id*9.);
  float rib=exp(-abs(wave)*48.);
  float veins=.5+.5*cos(wave*(22.+id*9.)+.5*sin(t*6.+id));
  if(kind<.5){
    // Longitudinal ribs in the leathery outer sepals; a little anthocyanin at their margins.
    alb=mix(vec3(.026,.051,.012),vec3(.135,.162,.054),.17+.50*t+.21*veins+.11*rib);
    float rose=smoothstep(.42,1.02,t+.30*abs(u)+.16*id);
    alb=mix(alb,vec3(.26,.081,.086),rose*.76);
  }else if(kind<1.5){
    float blush=clamp((1.-rank)*.37+.24*t+.27*id+.13*rib+.10*veins
                      +.26*(1.-u_open)+.17*u*t-.11,0.,1.);
    vec3 ivory=vec3(.52,.435,.38),pink=vec3(.42,.082,.15);
    alb=mix(ivory,pink,blush);
    alb=mix(alb,vec3(.47,.297,.104),.63*rank*(1.-smoothstep(.05,.54,t)));
    alb*=(.86+.14*veins-.065*rib)*(.84+.16*smoothstep(.16,.82,t));
  }else if(kind<2.5){
    alb=mix(vec3(.24,.068,.009),vec3(.69,.34,.024),smoothstep(.1,.77,t));
    alb=mix(alb,vec3(.74,.48,.083),.75*smoothstep(.66,.9,t));
  }else{
    alb=mix(vec3(.27,.089,.011),vec3(.55,.24,.024),.5+.5*cos(u*44.));
  }
  float facing=dot(n,-u_sun),thin=(kind>.5 && kind<1.5)?1.:0.;
  float direct=(.12+.83*max(facing,0.)+thin*.13*max(-facing,0.))*(.31+.69*lit);
  float sky=.10+.07*n.z+.06*t;
  vec3 c=alb*(sky+direct)*(.76+.24*smoothstep(0.,.64,t));
  c+=vec3(.025,.020,.017)*lit*pow(max(dot(n,normalize(-u_sun+vec3(0,0,1))),0.),23.);
  o=vec4(c,1.);
}`;

/* Things on and over the water shade the bed below them: pads, flowers, lanterns, the spout, and the
   fish, whose silhouettes arrive in a mask already slid to where their shadows enter the surface. */
const VERT_CAUSTIC = GLSL_COMMON+GLSL_SHADE+`
layout(location=0) in vec2 a_pos;
uniform sampler2D u_surface,u_floor,u_mask;
uniform vec4 u_blooms[4];uniform int u_bloomCount;
uniform vec4 u_lamps[6];uniform int u_lampCount;
uniform vec4 u_inlet,u_inletFx;
out vec2 v_old,v_new;out float v_light;
void main(){
  vec2 p=mix(u_domain.xy,u_domain.zw,a_pos);
  /* Light from surface point p lands on the floor about one depth along the slanted sun ray. Shaping it
     with the ripple directly above where it lands keeps each ripple's caustic under the ripple instead
     of a hand's width down-sun; shadows below still follow the true ray. */
  vec3 r0=refract(u_sun,vec3(0,0,1),.75);
  vec2 dir0=r0.xy/(-r0.z)*u_ppm;
  float d0=max(baseDepth(p+dir0*max(baseDepth(p),0.)),0.);
  vec4 s=textureLod(u_surface,surfUV(p+dir0*d0),0.);
  vec3 N=normalize(vec3(-s.x,-s.y,1.));
  vec3 r=refract(u_sun,N,.75);
  vec2 dir=r.xy/(-r.z)*u_ppm;
  float d=max(textureLod(u_floor,(p+dir*.8)/u_size,0.).a,0.);
  d=max(textureLod(u_floor,(p+dir*d)/u_size,0.).a,0.);
  vec2 hit=p+dir*d;
  vec4 m=textureLod(u_mask,a_pos,1.5);
  float fishDepth=m.a>.02?m.r/m.a*1.5:.4;
  float fish=textureLod(u_mask,a_pos,clamp(d-fishDepth,0.,1.)*2.5).a;
  float light=(1.-padsCover(p)*.96)*(1.-fish*.9)*leafShade(p);
  // The bed receives a diffuse shadow, with a smaller footprint as the flower folds.
  for(int i=0;i<u_bloomCount;i++){
    vec4 b=u_blooms[i];vec2 q=(p-b.xy)/b.z;
    light*=1.-.88*(1.-smoothstep(.48,1.,dot(q,q)));
  }
  for(int i=0;i<u_lampCount;i++){vec4 l=u_lamps[i];vec2 q=abs(p-l.xy)/l.z;light*=1.-.9*smoothstep(1.4,1.2,max(q.x,q.y));}
  if(u_inletFx.x>.5){vec2 off=u_sun.xy/max(-u_sun.z,.2)*.16*u_ppm;light*=1.-.8*smoothstep(.034,.024,sdSeg(p-off,u_inlet.xy,u_inlet.zw)/u_ppm);}
  v_light=light;
  v_old=p;v_new=hit;
  gl_Position=vec4(hit/u_size*2.-1.,0.,1.);
}`;
const FRAG_CAUSTIC = `#version 300 es
precision highp float;
in vec2 v_old,v_new;in float v_light;out vec4 o;
void main(){
  vec2 a=dFdx(v_old),b=dFdy(v_old),c=dFdx(v_new),d=dFdy(v_new);
  float before=abs(a.x*b.y-a.y*b.x),after=abs(c.x*d.y-c.y*d.x);
  o=vec4(min(before/max(after,1e-7),14.)*v_light,0.,0.,1.);
}`;

/* All the fish are drawn into one layer, each carrying its own depth. A second pass draws the same shapes
   into the shadow mask, slid up-sun by their depth so the mask lines up with the water surface. */
const VERT_FISH = `#version 300 es
layout(location=0) in vec2 a_pos;layout(location=1) in vec2 a_uv;layout(location=2) in float a_depth;
uniform vec2 u_size,u_shadowDir;uniform vec4 u_domain;uniform float u_toMask;
out vec2 v_uv;out float v_depth;
void main(){
  v_uv=a_uv;v_depth=a_depth;
  vec2 p=a_pos-u_shadowDir*a_depth*u_toMask;
  vec2 uv=u_toMask>.5?(p-u_domain.xy)/(u_domain.zw-u_domain.xy):p/u_size;
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const fragFish = mask => `#version 300 es
precision highp float;
${mask ? '#define MASK' : ''}
uniform sampler2D u_koi;uniform vec4 u_mouth,u_dyeW,u_dyeR,u_dyeK;uniform float u_kind;
in vec2 v_uv;in float v_depth;
#ifdef MASK
out vec4 o;
#else
layout(location=0) out vec4 o;
layout(location=1) out vec4 o1;
#endif
void main(){
  vec4 c;
  if(u_kind>1.5){
    /* A pebble under the water (kind 2) and the puff of silt it raises where it lands (kind 3). Each quad
       carries its own seed and fade in the whole part of its coordinates. */
    float sd=floor((v_uv.x+2.)/4.),row=floor((v_uv.y+2.)/4.),fade=row/100.;
    vec2 q=vec2(v_uv.x-sd*4.,v_uv.y-row*4.);
    float l=length(q),an=atan(q.y,q.x);
    if(u_kind>2.5){
      float a=clamp(exp(-l*l*3.2)*(.8+.22*sin(an*5.+sd)+.16*sin(an*9.-sd*2.))*fade*smoothstep(1.,.7,l),0.,1.);
      c=vec4(vec3(.5,.44,.33)*a,a);
    }else{
      float e=l*1.12/(1.+.09*sin(3.*an+sd*5.)+.06*sin(5.*an+sd*9.));
      float a=smoothstep(1.,.86,e)*fade;
      vec3 n=normalize(vec3(q,sqrt(max(1.-e*e,0.))*.9+.15));
      vec3 base=mix(vec3(.5,.49,.46),vec3(.66,.58,.46),fract(sd*.37))*(.9+.1*sin(q.x*5.+q.y*3.+sd));
      c=vec4(base*(.5+.5*max(dot(n,normalize(vec3(-.5,-.62,1.))),0.))*a,a);
    }
  }else if(u_kind>.5){
    /* A fry from above: a slim olive back, a pale flank line, a forked wisp of tail. */
    float x=v_uv.x,y=abs(v_uv.y-.5)*2.;
    float w=x<.2?mix(.5,.13,x/.2):.13+.8*sin(3.14159*pow((x-.2)/.8,.72));
    float a=smoothstep(w,w-.22,y)*smoothstep(1.,.96,x);
    vec3 back=mix(vec3(.1,.11,.075),vec3(.3,.29,.2),smoothstep(.35,1.,y/max(w,.01)));
    c=vec4(back*a*(x<.2?.75:1.),a*(x<.2?.6:1.));
  }else{
    c=texture(u_koi,v_uv);
    /* One photographed skin, several fish: its white, red and black areas can each be dyed. */
    vec3 b=c.rgb/max(c.a,.001);
    float lum=dot(b,vec3(.3,.59,.11));
    float red=smoothstep(.12,.34,b.r-max(b.g,b.b));
    float black=smoothstep(.45,.22,lum)*(1.-red);
    float white=max(1.-red-black,0.);
    b=mix(b,b*u_dyeW.rgb,white*u_dyeW.a);
    b=mix(b,u_dyeR.rgb*(.5+.62*b.r),red*u_dyeR.a);
    b=mix(b,u_dyeK.rgb*(.82+.4*lum),black*u_dyeK.a);
    float edge=abs(v_uv.y-.5)*2.;
    c=vec4(b*c.a*(1.-.22*edge*edge),c.a);
    /* A koi feeding at the surface pushes its mouth up into a round "O": pale lips around a dark throat at the
       snout tip. u_mouth: snout position along the skin, how open (0-1), body length in pixels. */
    float r=.032*u_mouth.z*u_mouth.y;
    if(r>.4){
      vec2 q=vec2((v_uv.x-u_mouth.x)*u_mouth.z+r*.9,(v_uv.y-.5)*u_mouth.z/3.);
      float l=length(q*vec2(1.12,1.))/r;
      float lip=smoothstep(1.3,1.02,l),hole=smoothstep(.72,.5,l);
      vec3 lips=vec3(.86,.73,.68)*(.8+.2*smoothstep(1.1,.75,l));
      vec3 m=mix(lips,vec3(.05,.018,.02),hole);
      c=vec4(c.rgb*(1.-lip)+m*lip,c.a+(1.-c.a)*lip);
    }
  }
#ifdef MASK
  o=vec4(v_depth/1.5*c.a,0.,0.,c.a);
#else
  o=c;o1=vec4(v_depth/1.5*c.a,0.,0.,c.a);
#endif
}`;

const FRAG_POND = GLSL_COMMON+GLSL_SHADE+`
uniform sampler2D u_surface,u_floor,u_floorLight,u_caustics,u_fish,u_fishDepth;
uniform vec2 u_res;
uniform vec3 u_sunCol,u_amb,u_low,u_up,u_cloudCol,u_canopyCol,u_tint;
uniform vec4 u_skyFx; /* cloud cover, stars, moon, how crisp the sunlight is */
uniform vec4 u_fx;    /* season (0 spring, 1 autumn), night, exposure, rain */
uniform vec4 u_pellets[24],u_pelletInfo[24],u_bubbles[16];uniform int u_pelletCount,u_bubbleCount;
uniform vec4 u_leaves[12],u_leafInfo[12];uniform int u_leafCount;
uniform vec4 u_blooms[4];uniform int u_bloomCount;
uniform vec4 u_bloomInfo[4]; // local rotation, cell center, reciprocal cell count
uniform sampler2D u_lilyShadow;
uniform vec4 u_lamps[6],u_lampInfo[6];uniform int u_lampCount;
uniform sampler2D u_lilyColor;
uniform float u_flyShow;
uniform vec4 u_flies[12],u_flyInfo[12];uniform int u_flyCount;
uniform vec4 u_dfly,u_dflyFx,u_inlet,u_inletFx;
uniform vec4 u_splashes[3];uniform int u_splashCount;
out vec4 o;
#define SUNLIGHT u_sunCol
#define SKYLIGHT u_amb
#define TINT u_tint
const vec3 SIGMA=vec3(1.5,.46,.86);
const vec3 LAMP=vec3(1.,.5,.16);
float canopy(vec2 q){
  vec2 s=q/u_size;
  float a=1.-smoothstep(0.,.46,length((s-vec2(-.05,-.08))*vec2(1.,1.55)));
  float b=1.-smoothstep(0.,.32,length((s-vec2(1.05,1.08))*vec2(1.35,1.)));
  if(max(a,b)<.13)return 0.;
  vec2 sway=vec2(sin(u_time*.7)+.4*sin(u_time*1.9),cos(u_time*.53)+.3*sin(u_time*1.4))*.01*u_ppm;
  float leaves=fbm((q+sway)/(.2*u_ppm))*.65+fbm((q+sway*1.7)/(.05*u_ppm))*.35;
  return smoothstep(.42,.72,max(a,b)*1.3+leaves*.75-.5);
}
/* What the water mirrors: sky and drifting cloud by day, stars and a moon by night, branches at the corners. */
vec3 sky(vec3 R,vec2 p){
  vec2 q=p+R.xy/max(R.z,.25)*2.6*u_ppm;
  vec3 c=mix(u_low,u_up,smoothstep(.85,1.,R.z));
  float cloud=smoothstep(.55,.85,fbm(q/(2.2*u_ppm)+vec2(u_time*.004,0))+(u_skyFx.x-.5)*.7);
  c=mix(c,u_cloudCol,cloud*mix(.5,.92,u_skyFx.x));
  if(u_skyFx.y>.01){
    vec2 g=q/(.07*u_ppm),id=floor(g);float h=hash(id);
    if(h>.8){vec2 d=fract(g)-.5-(hash2(id+3.)-.5)*.6;
      c+=vec3(.8,.9,1.)*u_skyFx.y*(1.-cloud)*smoothstep(.085,0.,length(d))*(.6+.4*sin(u_time*(1.+h*3.)+h*40.))*46.*(h-.8)/.2;}
    /* The moon sits low enough that the ripples only bend its disc instead of scattering it. */
    vec2 mq=(p+R.xy/max(R.z,.25)*.2*u_ppm-u_size*vec2(.15,.44))/(.05*u_ppm);float ml=length(mq);
    float moon=u_skyFx.z*u_skyFx.z;
    if(ml<4.)c+=vec3(1.,.95,.84)*moon*(smoothstep(1.,.9,ml)*11.*(.3+.7*smoothstep(.3,.62,fbm(mq*1.5+3.)))*(1.-.3*ml*ml)+exp(-ml*ml*.5)*.6)*(1.-.8*cloud);
  }
  return mix(c,u_canopyCol,canopy(q));
}
vec3 towardSun(){return -u_sun;}
float causticAt(vec2 p,float spread){
  return mix(1.,textureLod(u_caustics,p/u_size,log2(max(spread,1.))).r,u_skyFx.w);
}
/* Candle light from the floating lanterns reaching a point this many metres under the surface. */
/* Lantern light on anything at the surface under this pixel, worked out once per pixel. */
vec3 surfaceLamp;
vec3 lampLight(vec2 q,float depth){
  vec3 sum=vec3(0);
  for(int i=0;i<u_lampCount;i++){
    vec4 l=u_lamps[i];vec2 d=(q-l.xy)/u_ppm;float h=max(depth,0.)+.07,r2=dot(d,d)+h*h;
    if(r2>1.3)continue;
    sum+=LAMP*l.w*.05/(r2+.05)*(.45+.55*h/sqrt(r2))*exp(-SIGMA*max(depth,0.)*1.4);
  }
  return sum;
}
/* The blade gathers into a cup at its stem. Each rib folds the neighbouring tissue,
   so the wax catches the sky on just one side of the fold. */
vec3 padColor(vec2 p,int i){
  float id=float(i),r=u_pads[i].z,turn=u_pads[i].w;
  vec2 u=padLocal(p,i)/r,stem=u-vec2(.16,0.);
  float a=atan(stem.y,stem.x),rho=length(stem);
  vec2 radial=stem/max(rho,.001),tangent=vec2(-radial.y,radial.x);
  float e=length(u)/padEdge(atan(u.y,u.x),id);
  float age=hash(vec2(id,2.)),seed=id*6.73+3.;
  float mottling=fbm(u*3.1+seed),grain=noise(u*49.+seed);
  float rays=10.+floor(4.*hash(vec2(id,6.)));
  float sweep=a+.075*sin(3.*a+seed)+.05*sin(5.*a-id)
                +rho*(.14*sin(2.*a+id)+.085*(mottling-.5));
  float phase=sweep*rays;
  float lane=abs(fract(phase/6.283185+.5)-.5)*6.283185;
  float furrow=exp(-lane*lane*9.);
  float fork=lane-(.10+2.35*smoothstep(.29,.99,rho)+.25*sin(a*4.+seed));
  float branch=exp(-fork*fork*26.)*smoothstep(.29,.54,rho);
  float ribs=(exp(-lane*lane*90.)+.85*branch)
            *smoothstep(.035,.18,rho)*(1.-smoothstep(.87,1.02,e));
  float pleat=sin(phase)*(.13+.085*cos(3.*a+seed))+.057*sin(2.*phase);
  float lip=smoothstep(.84,1.01,e)*(.35+.65*pow(.5+.5*sin(5.*a+seed),2.));
  vec2 slope=tangent*pleat*smoothstep(.025,.20,rho)
            -radial*(.22*exp(-rho*4.)+.47*lip)
            +vec2(.16*sin(u.y*4.+seed)+.08*cos(u.x*5.+seed),.16*cos(u.x*3.-u.y*2.+seed))
            +tangent*(fork*branch*.36*sign(sin(phase)))
            +(vec2(noise(u*12.+seed),noise(u*12.-seed))-.5)*.094;
  mat2 toWorld=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec3 n=normalize(vec3(toWorld*slope+u_padTilt[i].xy,1.));
  vec3 light=towardSun(),h=normalize(light+vec3(0,0,1));
  float shade=mix(1.,leafShade(p),u_skyFx.w);
  vec3 pigment=mix(vec3(.0038,.014,.0043),vec3(.017,.041,.0085),
                   clamp((mottling-.25)*1.7+.12*age,0.,1.));
  pigment*=(1.-.21*furrow)*(1.-.30*ribs)*(.91+.18*grain);
  float marginNoise=noise(u*7.+seed)*.65+noise(u*28.+seed)*.35;
  float weather=smoothstep(.65,1.,e)*(.35+.56*age)+.3*u_fx.x*smoothstep(.3,1.,e);
  float rust=smoothstep(.72,.97,marginNoise*.80+weather*.54+.09*ribs+.12*(grain-.4));
  float edge=smoothstep(.978-.022*marginNoise,1.,e);
  pigment=mix(pigment,mix(vec3(.017,.007,.0035),vec3(.043,.018,.009),grain),
              max(rust,.78*edge));
  float hub=1.-smoothstep(.012,.041,rho);
  pigment=mix(pigment,vec3(.033,.037,.004)*(.45+smoothstep(.002,.017,rho)),hub);
  float nh=max(dot(n,h),0.);
  vec3 c=pigment*(SKYLIGHT+SUNLIGHT*max(dot(n,light),0.)*shade+surfaceLamp*1.5);
  float wax=(.002+.027*pow(nh,35.)+.041*pow(nh,120.))
            *(.42+.79*mottling+.23*grain)*(1.-.62*rust);
  c+=mix(u_low,u_up,smoothstep(.85,1.,reflect(vec3(0,0,-1),n).z))*wax
    +SUNLIGHT*.021*pow(nh,78.)*shade*(.5+.65*mottling);

  /* Two sizes of beads. The displaced contact shadow, sky window and lower
     transmitted light stay aligned to the pond light as the leaf rotates. */
  vec2 localLight=transpose(toWorld)*normalize(light.xy);
  for(int k=0;k<2;k++){
    float layer=float(k),grid=mix(4.1,13.,layer);
    vec2 g=u*grid+vec2(seed,seed*2.)+layer*5.3,cell=floor(g);
    float pick=hash(cell+seed+layer*21.);
    if(pick<mix(.37,.29,layer)){
      vec2 delta=fract(g)-.5-(hash2(cell+seed+14.)-.5)*.50;
      float radius=mix(.09,.25,pow(hash(cell-seed+2.),1.2));
      vec2 b=delta/radius;
      b.x*=.94+.12*pick;
      b.y*=1.+.07*b.x;
      float dist=length(b),aa=clamp(.45*grid/(r*radius),.04,.65);
      float shadow=1.-smoothstep(.79-aa,1.02+aa,length(b+localLight*.24));
      float cover=1.-smoothstep(.93-aa,1.+aa,dist);
      vec3 leaf=c;
      c*=1.-.53*shadow;
      if(cover>0.){
        float rim=smoothstep(.53,.98,dist);
        float window=exp(-6.*dot(b-localLight*.39,b-localLight*.39));
        float focus=exp(-12.*dot(b+localLight*.61,b+localLight*.61));
        vec3 bead=leaf*(1.05-.57*rim)+SKYLIGHT*.75*window
                 +vec3(.072,.091,.042)*focus*(SUNLIGHT*.28)+vec3(.30)*exp(-36.*dot(b-localLight*.49,b-localLight*.49))*shade*SUNLIGHT*.28;
        c=mix(c,bead,cover);
      }
    }
  }
  return c;
}
vec3 addFish(vec3 col,vec2 p,vec2 dir,vec3 Lw){
  float depth=.4;
  vec4 m=texture(u_fishDepth,(p+dir*depth)/u_size);
  if(m.a>.02)depth=m.r/m.a*1.5;
  vec2 kp=p+dir*depth;
  vec4 f=textureLod(u_fish,kp/u_size,depth*1.4);
  if(f.a<=.003)return col;
  m=texture(u_fishDepth,kp/u_size);
  if(m.a>.02)depth=m.r/m.a*1.5;
  vec3 alb=pow(f.rgb/f.a,vec3(2.2))*.75;
  vec3 lit=alb*(SKYLIGHT+SUNLIGHT*.85*mix(1.,causticAt(kp,6.),.6)+lampLight(kp,depth)*1.5);
  lit=lit*exp(-SIGMA*depth*(1.+1./Lw.z))+TINT*(1.-exp(-1.5*depth));
  return mix(col,lit,f.a);
}
/* A floating petal (kind 0) or maple leaf (kind 1) in its own unit frame; returns how much it covers. */
float leafCover(vec2 q,float kind,float seed,out vec3 alb){
  float l=length(q),a=atan(q.y,q.x);
  if(kind<.5){
    float w=.6*sqrt(max(1.-q.x*q.x,0.))*(1.+.24*q.x);
    float d=min(w-abs(q.y),length(q-vec2(1.04,0.))-.2);
    alb=mix(vec3(.6,.26,.33),vec3(.8,.66,.68),smoothstep(-1.,.7,q.x))*(.86+.14*cos(q.y*6.));
    return smoothstep(0.,.14,d)*step(abs(q.x),1.);
  }
  float lobes=0.,vein=1.;
  for(int k=-2;k<=2;k++){
    float c=float(k)*.95,len=k==0?1.:abs(k)==1?.88:.58;
    float da=atan(sin(a-c),cos(a-c));
    lobes=max(lobes,len*pow(max(cos(da*2.6),0.),1.5));
    vein=min(vein,abs(da)*l);
  }
  float r=max(lobes,.3)*(1.+.07*sin(a*23.+seed));
  alb=mix(mix(vec3(.3,.022,.01),vec3(.44,.13,.014),fract(seed*1.7)),vec3(.47,.3,.03),step(.66,fract(seed*3.1)));
  alb*=(.7+.3*smoothstep(0.,.8,l))*(1.-.3*smoothstep(.035,0.,vein));
  float stem=smoothstep(.05,.01,abs(q.y))*step(q.x,-.15)*step(-.95,q.x);
  if(stem>.5)alb=vec3(.16,.06,.02);
  return max(smoothstep(r,r-.16,l),stem);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_res*u_size;
  vec4 s=texture(u_surface,surfUV(p));
  vec3 N=normalize(vec3(-s.x,-s.y,1.)),V=vec3(0,0,-1),Ls=towardSun();
  vec4 here=texture(u_floor,p/u_size);
  /* Metres of water over this point. It is negative up the bank, and the ripples move the waterline. */
  float level=here.a+s.z*.001;
  float water=u_shore>.5?smoothstep(-.004,.004,level):1.;
  /* Share of direct sun around here: less under the branches, the pads and a passing cloud. */
  float direct=mix(1.,clamp(textureLod(u_caustics,p/u_size,5.).r,0.,1.),u_skyFx.w);
  surfaceLamp=u_lampCount>0?lampLight(p,0.):vec3(0);
  vec3 col=vec3(0);
  if(water>0.){
    /* The wind waves are steepened so their caustics focus at this depth; looking through them at the
       full slope would bend the deep floor so far that each stone shows up several times. */
    vec3 T=refract(V,normalize(vec3(-s.xy/1.6,1.)),.75);
    vec2 dir=T.xy/(-T.z)*u_ppm;
    vec3 Lw=-refract(u_sun,vec3(0,0,1),.75);
    float d=max(here.a,0.);
    vec2 fp=p+dir*d;d=max(texture(u_floor,fp/u_size).a,0.);fp=p+dir*d;
    vec4 fl=texture(u_floor,fp/u_size),li=texture(u_floorLight,fp/u_size);
    d=max(fl.a,0.);
    vec3 floorColor=fl.rgb*(SKYLIGHT*li.g+SUNLIGHT*li.r*causticAt(fp,.8+d*2.2)+lampLight(fp,d)*(.35+.65*li.g));
    col=floorColor*exp(-SIGMA*d*(1.+1./Lw.z))+TINT*(1.-exp(-1.5*d))*(.55+.45*direct);
    col=addFish(col,p,dir,Lw);
    vec3 R=reflect(V,N);
    float F=.02+.98*pow(1.-N.z,5.);
    col=col*(1.-F)+sky(R,p)*F;
    col+=SUNLIGHT*pow(max(dot(R,Ls),0.),2200.)*1400.*F*direct;
    /* Under a flat grey sky nothing focuses on the bed, so the rain rings show as a sheen on their flanks instead. */
    if(u_fx.w>.01)col=max(col+u_up*u_fx.w*.05*clamp(dot(N.xy,vec2(-.6,-.8))*4.,-1.,1.),0.);
    /* Lantern light catches on the flank of every ripple that faces it. */
    for(int i=0;i<u_lampCount;i++){
      vec4 l=u_lamps[i];vec2 to=(l.xy-p)/u_ppm;float r2=dot(to,to);
      if(r2>1.4)continue;
      col+=LAMP*l.w*(pow(clamp(dot(N.xy,to/sqrt(r2+1e-4))*9.-.2,0.,1.),3.)*.32/(1.+r2*9.)+.007/(r2+.04)*exp(-r2*2.5));
    }
    if(u_shore>.5&&level<.014)col+=u_up*.07*smoothstep(.014,0.,level);
  }
  if(water<1.){
    vec4 li=texture(u_floorLight,p/u_size);
    float wet=smoothstep(-.07,-.004,level);
    vec3 alb=here.rgb*mix(1.,.42,wet);
    vec3 land=alb*(SKYLIGHT*li.g*1.5+SUNLIGHT*li.r*causticAt(p,2.)+surfaceLamp*(.4+.6*li.g));
    land+=u_up*.03*wet*li.g;
    col=mix(land,col,water);
  }
  float openWater=1.;
  for(int i=0;i<8;i++){
    vec2 delta=p-u_pads[i].xy;
    float reach=1.13*u_pads[i].z+.008*u_ppm+1.;
    if(dot(delta,delta)>reach*reach)continue;
    float cover=padCover(p,i);
    openWater*=1.-cover;
    if(cover<1.)col*=1.-.48*padCover(p+Ls.xy*.008*u_ppm,i);
    if(cover>0.)col=mix(col,padColor(p,i),cover);
  }
  /* The projected footprint shades the pad or water beneath the tethered flower. */
  for(int i=0;i<u_bloomCount;i++){
    vec4 b=u_blooms[i],info=u_bloomInfo[i];
    vec2 q=(p-b.xy)/b.z;
    if(dot(q,q)>2.25)continue;
    q=mat2(info.x,-info.y,info.y,info.x)*q;
    vec2 uv=vec2(info.z+q.x*info.w/3.,.5+q.y/3.);
    float shadow=textureLod(u_lilyShadow,uv,1.9).a;
    col*=1.-shadow*(.23+.38*u_skyFx.w);
    float lod=max(0.,log2(64./(b.z*u_res.x/u_size.x)));
    vec4 flower=textureLod(u_lilyColor,uv,lod);
    if(flower.a>0.){
      float shade=mix(1.,leafShade(p),u_skyFx.w);
      vec3 light=SKYLIGHT*1.45+SUNLIGHT*.59*shade+surfaceLamp*1.4;
      col=col*(1.-flower.a)+flower.rgb*light;
      openWater*=1.-flower.a;
    }
  }
  for(int i=0;i<u_leafCount;i++){
    vec4 f=u_leaves[i],fi=u_leafInfo[i];
    vec2 dd=p-f.xy;float size=f.z*(1.+fi.w*.8);
    vec2 off=u_sun.xy*fi.w*f.z*5.;
    if(dot(dd,dd)>size*size*2.2+dot(off,off)*1.5)continue;
    float cs=cos(f.w),sn=sin(f.w);vec3 alb,none;
    vec2 qs=(dd-off)/f.z;qs=vec2(cs*qs.x+sn*qs.y,-sn*qs.x+cs*qs.y);
    col*=1.-leafCover(qs*(1.-.1*fi.w),fi.y,fi.x,none)*fi.z*mix(.42,.14,fi.w);
    vec2 q=dd/size;q=vec2(cs*q.x+sn*q.y,-sn*q.x+cs*q.y);
    float cover=leafCover(q,fi.y,fi.x,alb)*fi.z;
    openWater*=1.-cover;
    if(cover>0.){
      vec3 nl=normalize(vec3(.3*sin(q.x*3.+fi.x),.3*cos(q.y*2.5+fi.x*2.),1.));
      vec3 lc=alb*(SKYLIGHT*1.2+SUNLIGHT*.5*max(dot(nl,Ls),0.)*direct+surfaceLamp)+u_up*.012;
      col=mix(col,lc,cover);
    }
  }
  for(int i=0;i<24;i++){
    if(i>=u_pelletCount)break;
    vec4 q=u_pellets[i],info=u_pelletInfo[i];vec2 dd=(p-q.xy)/q.z;
    /* Koi pellets: lumpy, slightly oval, speckled, in a mixed bag of colours (wheat, ochre, red, spirulina),
       darkening as they soak. A meniscus rings each one where it floats. Kind 4 is a pebble on its way down. */
    float ang=atan(dd.y,dd.x),sd=info.x;
    float lump=1.+.07*sin(3.*ang+sd*5.)+.05*sin(5.*ang+sd*9.)+.035*sin(8.*ang+sd*3.);
    vec2 e=vec2(cos(sd),sin(sd));dd=vec2(dot(dd,e)*1.12,dot(dd,vec2(-e.y,e.x)));
    float l=length(dd)/lump;
    /* A falling pebble is drawn bigger the higher it is, and its shadow on the water closes in under it. */
    if(info.z>3.5){
      vec2 shadow=(p-q.xy-u_sun.xy/max(-u_sun.z,.2)*info.w*u_ppm)/q.z*(1.+2.2*info.w);
      col*=1.-.45*q.w*(1.-.8*info.w)*smoothstep(1.2+info.w,.55-info.w*.5,length(shadow));
    }
    if(l<1.45){
      int k=int(info.z+.5);
      float ring=exp(-pow((l-1.1)*7.,2.))*.16*q.w*(k==4?0.:1.);col*=1.-ring;
      col+=SKYLIGHT*exp(-pow((l-1.3)*7.,2.))*.25*q.w*max(dot(normalize(dd),-Ls.xy*3.),0.)*(k==4?0.:1.);
      if(l<1.){
        vec3 n=normalize(vec3(dd*1.1,sqrt(max(1.-l*l,0.))*.85));
        vec3 base=k==0?vec3(.2,.105,.04):k==1?vec3(.23,.13,.03):k==2?vec3(.22,.055,.025):k==3?vec3(.085,.1,.035):vec3(.17,.16,.145);
        float speck=noise(dd*3.2+sd*7.)*.5+noise(dd*7.+sd*3.)*.5;
        vec3 alb=base*(.65+.6*speck)*mix(1.,.6,info.y)*(.55+.45*smoothstep(1.,.35,l));
        float lit=max(dot(n,Ls),0.)*direct;
        vec3 pc=alb*(SKYLIGHT*1.4+SUNLIGHT*lit+surfaceLamp)+SUNLIGHT*pow(max(dot(reflect(V,n),Ls),0.),mix(28.,60.,info.y))*mix(.18,.45,info.y)*direct;
        col=mix(col,pc,smoothstep(1.,.86,l)*q.w);
      }
    }
  }
  for(int i=0;i<16;i++){
    if(i>=u_bubbleCount)break;
    vec4 b=u_bubbles[i];vec2 dd=(p-b.xy)/b.z;float l=length(dd);
    if(l<1.25){
      /* A bubble resting on the surface: a clear dome that lenses what's under it, a bright rim and a sun glint. */
      float rim=smoothstep(.72,.97,l)*smoothstep(1.12,.97,l);
      col=mix(col,col*1.18+SKYLIGHT*.35,smoothstep(1.,.9,l)*.35*b.w);
      col*=1.-.12*smoothstep(.85,1.,l)*smoothstep(1.15,1.,l)*b.w;
      col+=(SKYLIGHT*1.2+SUNLIGHT*.08)*rim*.3*b.w;
      col+=SUNLIGHT*.6*exp(-dot(dd+Ls.xy*1.1,dd+Ls.xy*1.1)*22.)*b.w*direct;
    }
  }
  /* A pebble's splash: a ragged crown of spray racing outward, froth in the hole it punched, and the jet
     that leaps back up out of it a moment later. */
  for(int i=0;i<u_splashCount;i++){
    vec4 sp=u_splashes[i];vec2 dd=(p-sp.xy)/u_ppm;float l=length(dd),t=sp.z;
    if(l>.33)continue;
    vec2 ray=dd/max(l,1e-4);
    float R=.025+.17*(1.-exp(-t*5.));
    float rag=noise(ray*5.+sp.xy*.013)*.55+noise(ray*13.+t*1.5)*.45,finger=smoothstep(.42,.72,rag);
    float crown=exp(-pow((l-R*(.9+.3*finger))/(.006+.02*t+.014*finger),2.))*exp(-t*6.)*(.35+.65*finger);
    float froth=exp(-l*l/(R*R*.3))*exp(-t*4.5)*smoothstep(.3,.75,noise(dd*36.+t*3.)*.6+noise(dd*15.-t*2.)*.4)*.6;
    float jet=exp(-l*l/(.0004+.0014*t))*smoothstep(.06,.16,t)*exp(-max(t-.16,0.)*5.5);
    col*=1.-.5*exp(-l*l/(R*R*.2))*exp(-t*9.)*sp.w;
    float white=clamp(crown*1.25+froth+jet*1.3,0.,1.)*sp.w;
    col=mix(col,vec3(.8,.86,.9)*(SKYLIGHT*2.4+SUNLIGHT*.32*direct+surfaceLamp),white);
  }
  /* The bamboo spout: its shadow, the thread of water falling from its mouth, the foam where that lands. */
  if(u_inletFx.x>.5){
    vec2 a=u_inlet.xy,b=u_inlet.zw,hit=u_inletFx.yz,ba=normalize(b-a),side=vec2(-ba.y,ba.x);
    float w=.027*u_ppm,len=length(b-a);
    vec2 off=u_sun.xy/max(-u_sun.z,.2)*.16*u_ppm;
    col*=1.-.4*smoothstep(w+3.,w-3.,sdSeg(p-off,a,b))*u_skyFx.w;
    float fr=length(p-hit)/(.04*u_ppm);
    if(fr<3.){
      float foam=smoothstep(1.,.15,fr)*(.4+.6*noise(p*.5+vec2(u_time*9.,-u_time*7.)));
      col=mix(col,vec3(.6,.66,.7)*(SKYLIGHT*2.+SUNLIGHT*.2*direct+surfaceLamp),foam*.65);
      float sw=.008*u_ppm*(1.+.25*sin(u_time*33.+p.x*.5));
      float fall=smoothstep(sw+1.,sw-1.,sdSeg(p,b,hit));
      col=mix(col,col*.5+(u_up*.2+vec3(.5,.56,.6)*(SKYLIGHT*1.6+SUNLIGHT*.12*direct)),fall*.8);
    }
    float along=dot(p-a,ba),across=dot(p-a,side);
    float pipe=smoothstep(w+1.,w-1.,abs(across))*smoothstep(-1.,1.,along)*smoothstep(len+1.,len-1.,along);
    if(pipe>0.){
      float u=clamp(across/w,-1.,1.);
      vec3 nb=normalize(vec3(side*u,sqrt(max(1.-u*u,0.))));
      float node=abs(fract(along/(.2*u_ppm)+.3)-.5)*2.;
      vec3 alb=mix(vec3(.2,.18,.06),vec3(.3,.24,.085),noise(vec2(along*.03,u*2.)))*(.82+.18*noise(vec2(along*.3,u*4.)));
      alb*=1.-.6*smoothstep(.9,.97,node);
      vec3 pc=alb*(SKYLIGHT*1.3+SUNLIGHT*max(dot(nb,Ls),0.)*direct+surfaceLamp)
             +SUNLIGHT*.05*pow(max(dot(reflect(V,nb),Ls),0.),24.)*direct;
      pc=mix(pc,vec3(.012,.014,.012)+u_up*.03,smoothstep(.82,.6,abs(u))*smoothstep(len-w*.85,len-w*.35,along));
      col=mix(col,pc,pipe);
    }
  }
  /* Lanterns: a square of lit paper on a wooden float, a hot point where the candle is, a soft halo around. */
  for(int i=0;i<u_lampCount;i++){
    vec4 l=u_lamps[i];vec2 dd=(p-l.xy)/l.z;
    float l2=dot(dd,dd);
    if(l2>400.)continue;
    col+=LAMP*l.w*(.22*exp(-l2*.35)+.03*exp(-l2*.05));
    if(l2>4.)continue;
    float an=u_lampInfo[i].x,cs=cos(an),sn=sin(an);
    vec2 q=abs(vec2(cs*dd.x+sn*dd.y,-sn*dd.x+cs*dd.y));
    float box=max(q.x,q.y);
    col*=1.-.35*smoothstep(1.7,1.3,box);
    float base=smoothstep(1.36,1.3,box),paper=smoothstep(1.02,.96,box);
    openWater*=1.-base;
    vec3 wood=vec3(.05,.03,.014)*(SKYLIGHT*1.4+SUNLIGHT*.6*direct)+LAMP*l.w*.05;
    col=mix(col,wood,base);
    float frame=max(smoothstep(.86,.95,box),smoothstep(.07,.03,min(q.x,q.y))*.5);
    vec3 glow=vec3(.6,.54,.42)*(SKYLIGHT*1.3+SUNLIGHT*.34*direct)
             +LAMP*l.w*(.55+1.7*exp(-l2*2.2))+vec3(1.,.82,.55)*l.w*3.*exp(-l2*18.);
    col=mix(col,glow*(1.-.5*frame),paper);
  }
  /* The dragonfly and the shadow it throws on the water. */
  if(u_dflyFx.z>.01){
    vec2 off=u_sun.xy/max(-u_sun.z,.2)*u_dfly.w*u_ppm;
    for(int k=0;k<2;k++){
      vec2 dd=(p-u_dfly.xy-(k==0?off:vec2(0)))/u_dflyFx.x;
      if(dot(dd,dd)>.5)continue;
      float cs=cos(u_dfly.z),sn=sin(u_dfly.z);vec2 q=vec2(cs*dd.x+sn*dd.y,-sn*dd.x+cs*dd.y);
      float soft=k==0?.03+u_dfly.w*.22:.014;
      float body=min(min(sdSeg(q,vec2(-.5,0.),vec2(.08,0.))-.02,length((q-vec2(.17,0.))*vec2(1.,1.45))-.085),length(q-vec2(.31,0.))-.052);
      float wing=1e3;
      for(int j=0;j<4;j++){
        float sy=j<2?1.:-1.,fore=j%2==0?1.:0.;
        float th=sy*mix(2.02,1.46,fore),wl=mix(.42,.46,fore),ww=mix(.1,.085,fore)*(1.+1.3*u_dflyFx.y);
        vec2 ax=vec2(cos(th),sin(th)),ct=vec2(mix(.1,.2,fore),0.)+ax*wl*.5,r=q-ct;
        wing=min(wing,(length(vec2(dot(r,ax)/(wl*.5),dot(r,vec2(-ax.y,ax.x))/ww))-1.)*ww);
      }
      float bodyCover=smoothstep(soft,-soft,body),wingCover=smoothstep(soft,-soft,wing)*mix(.8,.42,u_dflyFx.y);
      if(k==0)col*=1.-.42*max(bodyCover,wingCover*.5)*u_dflyFx.z*direct*u_skyFx.w;
      else{
        col=mix(col,col*.6+u_up*.07+vec3(.1,.12,.13)*(SKYLIGHT*2.+SUNLIGHT*.35*direct),wingCover*u_dflyFx.z);
        vec3 alb=q.x<.08?vec3(.02,.17,.5)*(.5+.5*step(.45,fract(q.x*8.5))):q.x<.26?vec3(.03,.1,.17):vec3(.03,.06,.03);
        vec3 bc=alb*(SKYLIGHT*1.6+SUNLIGHT*.8*direct)+SUNLIGHT*.06*smoothstep(.012,0.,abs(q.y-.012))*direct;
        col=mix(col,bc,bodyCover*u_dflyFx.z);
      }
    }
  }
  /* Tiny elytra separate over the hindwings. The light is carried on the last
     abdominal segments; only the low flashes cast a noticeable pool of light. */
  for(int i=0;i<u_flyCount;i++){
    vec4 f=u_flies[i],info=u_flyInfo[i];
    vec2 d=(p-f.xy)/u_ppm;
    float d2=dot(d,d);
    if(d2>.13*.13)continue;
    vec2 axis=info.xy,side=vec2(-axis.y,axis.x);
    float size=max(.014,2.35/u_ppm);
    vec2 q=vec2(dot(d,axis),dot(d,side))/size;
    vec2 tail=d+axis*(.66*size);
    float flash=f.z,h=f.w;
    vec3 emission=mix(vec3(.62,.90,.13),vec3(1.,.74,.126),info.w);
    if(flash>.002){
      float reach=1.-smoothstep(.088,.13,sqrt(d2));
      // At pond scale the sky reflection is broken into short moving glints by the waves.
      vec2 reflected=tail+2.*N.xy*h;
      float glint=exp(-dot(reflected,reflected)/(.000014+h*.00023));
      float pool=h*.000145/pow(dot(tail,tail)+h*h,1.5);
      vec3 bounce=(vec3(.052)+min(col,vec3(.55))*2.8)*pool;
      /* The flash blooms a little in the damp air, enough to pick it out from across the pond. */
      col+=emission*flash*reach*(bounce+vec3(.42*glint*water*openWater+.06*exp(-dot(tail,tail)/.001)));
    }
    if(dot(q,q)>12.)continue;
    float aa=.64/(size*u_ppm);
    float dusk=u_flyShow;
    vec2 wing=vec2(q.x+.08,abs(q.y));
    vec2 wingAxis=normalize(vec2(-.67,info.z));
    vec2 wc=wing-vec2(.18,.08)-wingAxis*.70;
    float wingDist=length(vec2(dot(wc,wingAxis)/.74,dot(wc,vec2(-wingAxis.y,wingAxis.x))/.24));
    float wingMask=(1.-smoothstep(1.-aa*2.,1.+aa*2.,wingDist))*dusk;
    col=mix(col,col*.71+vec3(.032,.039,.043)*(1.+flash*1.25),wingMask*.71);
    float body=1.-smoothstep(1.-aa,1.+aa,length((q+vec2(.01,0.))*vec2(1.16,3.45)));
    float head=1.-smoothstep(.21-aa,.21+aa,length(q-vec2(.86,0.)));
    float seam=exp(-abs(q.y)*18.);
    vec3 chitin=mix(vec3(.021,.017,.009),vec3(.048,.034,.014),
                    (.5+.45*clamp(-q.y*3.,-1.,1.))*(1.-seam));
    chitin=mix(chitin,vec3(.093,.044,.012),smoothstep(.28,.44,q.x)*(1.-smoothstep(.52,.68,q.x)));
    chitin=mix(chitin,vec3(.009,.012,.008),head);
    col=mix(col,chitin*(.61+.55*dusk+.21*flash),max(body,head)*dusk);
    vec2 lantern=(q+vec2(.65,0.))*vec2(2.8,4.2);
    float core=1.-smoothstep(.76-aa,1.1+aa,length(lantern));
    float halo=exp(-dot(tail,tail)/(.00013+.00008*flash));
    col+=emission*flash*(.24*halo+core*(2.2+flash*3.));
  }
  vec2 vq=(p/u_size-.5)*vec2(1.,.92);
  col*=1.1*u_fx.z*(1.-.3*smoothstep(.36,.86,length(vq)));
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;
