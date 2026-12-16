/* True sky: the real sky for a place and a minute, above a dark ridge.
   Stars, planets, sun and moon are computed, not drawn by hand. Four canvases: the sky (redrawn only
   when the sky has turned), an effects layer (twinkle, lines, meteors, aurora, cloud, rain: every
   frame), and two ridge layers that shift with the pointer.

   Data, in sky-data.json (built from the d3-celestial data files, https://github.com/ofrohn/d3-celestial,
   Copyright (c) 2015 Olaf Frohn, BSD 3-Clause licence):
   - stars to magnitude 6 (stars.6.json): XHIP, An Extended Hipparcos Compilation, Anderson and Francis 2012, VizieR V/137D.
     Kept as right ascension, declination, magnitude and B-V colour index, all times 100, J2000, brightest first.
   - star names (starnames.json): IAU proper names and Bayer or Flamsteed designations.
   - constellation figures (constellations.lines.json): IAU figures, each corner snapped to a catalogue star.
   Planet orbits: JPL "Approximate Positions of the Planets", table 1 (Standish, valid 1800 to 2050).
   Moon: Paul Schlyter's low precision series. Meteor showers: IMO working list peaks and radiants. */
const SKY_DATA = [/*@FILE:sky-data.json@*/][0];
const RAD = Math.PI/180;
const SKY = {
  sky:null, fx:null, far:null, near:null, sc:null, fc:null, mw:null, noise:null,
  n:0, unit:null, mag:null, tone:null, tone0:null, size:null, base:null, names:{}, figs:[],
  sx:null, sy:null, sa:null, vis:[], named:[], twinkle:[], twinkleBy:null, buckets:[],
  K:1000, cx:0, hy:0, V:null, M:null, lst:0, jd:0, ms:0, skyKey:'', lightKey:'',
  place:{lat:30,lon:0,real:false}, facing:180, faceTo:180, faceIndex:0,
  sun:null, moon:null, bodies:[], limit:6.5, daylight:0, colors:null,
  ox:0, oy:0, px:0, py:0, hover:null, hoverAlpha:0, press:null, drag:null, tapAt:-9,
  lines:[], night:'', meteors:[], apps:{}, shower:null, showerKey:'', burst:null,
  cover:0, rain:0, demo:0, real:null, weatherAt:0, weatherBusy:false, clouds:[], cloudArt:[], cloudTint:[], drift:0,
  music:{on:false,ac:null,level:0,next:0,meter:null,buf:null}, aurora:0, glow:[], ray:null, moonArt:null, moonKey:'',
  land:null, fxClean:false,
};
const SKY_PAD = 8, FAR_PAD = 18, NEAR_PAD = 32;
const FACES = [[180,'south'],[270,'west'],[0,'north'],[90,'east']];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const STAR_TONES = [[160,190,255],[190,210,255],[222,232,255],[248,247,255],[255,244,225],[255,226,180],[255,205,145],[255,178,120]];
/* JPL approximate elements at J2000 and their change per century: a (au), e, I, L, longitude of perihelion, node (degrees). */
const ORBITS = {
  Mercury:[0.38709927,0.20563593,7.00497902,252.25032350,77.45779628,48.33076593, 0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081],
  Venus:[0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255, 0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],
  Earth:[1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0, 0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0],
  Mars:[1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891, 0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],
  Jupiter:[5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909, -0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],
  Saturn:[9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448, -0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794],
};
/* name, brightness at 1 au, dimming per degree of phase angle, colour. Schlyter's magnitude formulas, with the constants for Venus and Jupiter nudged to agree with JPL Horizons. */
const PLANETS = [['Mercury',-0.36,0.027,[226,214,200]],['Venus',-4.42,0.013,[255,250,236]],['Mars',-1.51,0.016,[255,160,110]],['Jupiter',-9.45,0.014,[255,236,204]],['Saturn',-9.0,0.044,[246,224,166]]];
/* Major annual showers: name, peak month and day, radiant right ascension and declination, hourly rate at the peak. */
const SHOWERS = [['Quadrantids',1,3,230,49,110],['Lyrids',4,22,271,34,18],['Eta Aquariids',5,6,338,-1,50],['Delta Aquariids',7,30,340,-16,25],['Perseids',8,12,48,58,100],
  ['Draconids',10,8,262,54,10],['Orionids',10,21,95,16,20],['Leonids',11,17,152,22,15],['Geminids',12,14,112,33,150],['Ursids',12,22,217,76,10]];
/* The figure each app would like, in order. If none of them is up, the best figure in view is used. */
const APP_FIGURES = {files:['Ori','Leo','Sco','Peg','Cen'],notes:['Cyg','Cas','Gem','Vir','Cru'],mail:['Aql','Tau','Boo','CMa','Gru'],music:['Lyr','Del','CrB','Lep','Ara'],browser:['UMa','Per','Aur','Sgr','Car']};
const APP_TINTS = {files:[255,214,150],notes:[170,236,190],mail:[160,200,255],music:[244,176,224],browser:[150,232,240]};
const DEMO_WEATHER = [null,{cover:0.4,rain:0,label:'some cloud'},{cover:0.97,rain:0,label:'overcast'},{cover:1,rain:0.8,label:'rain'}];

function skyRandom(seed) { let s=seed>>>0; return () => { s=(s+0x6D2B79F5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
const turn360 = a => ((a%360)+360)%360;
const blend = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const paint = (c,a=1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
/* Interpolate along a table of [x, value...] rows. */
function along(table,x,col) {
  if (x<=table[0][0]) return table[0][col];
  for (let i=1;i<table.length;i++) if (x<=table[i][0]) {
    const a=table[i-1], b=table[i], t=(x-a[0])/(b[0]-a[0]);
    return typeof a[col]==='number' ? a[col]+(b[col]-a[col])*t : blend(a[col],b[col],t);
  }
  return table[table.length-1][col];
}

/* ---------- Astronomy ---------- */
const julian = ms => ms/864e5+2440587.5;
function sidereal(jd) { const d=jd-2451545, T=d/36525; return turn360(280.46061837+360.98564736629*d+0.000387933*T*T); }   // Greenwich mean sidereal time, degrees
/* Rotation from J2000 to the equator of the date, so catalogue places match today's pole. */
function precession(T) {
  const sec=RAD/3600, zeta=(2306.2181*T+0.30188*T*T+0.017998*T*T*T)*sec, z=(2306.2181*T+1.09468*T*T+0.018203*T*T*T)*sec, theta=(2004.3109*T-0.42665*T*T-0.041833*T*T*T)*sec;
  const cz=Math.cos(zeta), sz=Math.sin(zeta), ca=Math.cos(z), sa=Math.sin(z), ct=Math.cos(theta), st=Math.sin(theta);
  return [cz*ct*ca-sz*sa,-sz*ct*ca-cz*sa,-st*ca, cz*ct*sa+sz*ca,-sz*ct*sa+cz*ca,-st*sa, cz*st,-sz*st,ct];
}
function multiply(a,b) { const m=[]; for (let r=0;r<3;r++) for (let c=0;c<3;c++) m.push(a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]); return m; }
const rotate = (m,v) => [m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
/* Equator of the date to the view: x to the right, y up, z into the screen. */
function viewMatrix(lstDeg,latDeg,faceDeg) {
  const l=lstDeg*RAD, p=latDeg*RAD, a=faceDeg*RAD, sl=Math.sin(l), cl=Math.cos(l), sp=Math.sin(p), cp=Math.cos(p), sa=Math.sin(a), ca=Math.cos(a);
  const north=[-sp*cl,-sp*sl,cp], east=[-sl,cl,0], up=[cp*cl,cp*sl,sp];
  return [...[0,1,2].map(i => -north[i]*sa+east[i]*ca),...up,...[0,1,2].map(i => north[i]*ca+east[i]*sa)];
}
function kepler(M,e) { let E=M+e*Math.sin(M); for (let i=0;i<6;i++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E)); return E; }
/* Heliocentric place in the J2000 ecliptic, in au. */
function heliocentric(name,T) {
  const o=ORBITS[name], a=o[0]+o[6]*T, e=o[1]+o[7]*T, I=(o[2]+o[8]*T)*RAD, L=o[3]+o[9]*T, peri=o[4]+o[10]*T, node=o[5]+o[11]*T;
  const E=kepler(((turn360(L-peri)+180)%360-180)*RAD,e), xp=a*(Math.cos(E)-e), yp=a*Math.sqrt(1-e*e)*Math.sin(E);
  const w=(peri-node)*RAD, O=node*RAD, cw=Math.cos(w), sw=Math.sin(w), cO=Math.cos(O), sO=Math.sin(O), ci=Math.cos(I), si=Math.sin(I);
  return [(cw*cO-sw*sO*ci)*xp+(-sw*cO-cw*sO*ci)*yp,(cw*sO+sw*cO*ci)*xp+(-sw*sO+cw*cO*ci)*yp,sw*si*xp+cw*si*yp];
}
const toEquator = (v,tilt) => { const c=Math.cos(tilt*RAD), s=Math.sin(tilt*RAD); return [v[0],v[1]*c-v[2]*s,v[1]*s+v[2]*c]; };
/* Sun and planets as J2000 equatorial vectors from the Earth's centre (au), with planet magnitudes. */
function solarSystem(jd) {
  const T=(jd-2451545)/36525, earth=heliocentric('Earth',T), R=Math.hypot(...earth);
  const sun=toEquator(earth.map(v => -v),23.43928);
  const planets=PLANETS.map(([name,H,slope,tone]) => {
    const h=heliocentric(name,T), g=[h[0]-earth[0],h[1]-earth[1],h[2]-earth[2]], r=Math.hypot(...h), dist=Math.hypot(...g);
    const phase=Math.acos(clamp((r*r+dist*dist-R*R)/(2*r*dist),-1,1))/RAD;
    let mag=H+5*Math.log10(r*dist)+slope*phase; if (name==='Venus') mag+=4.2e-7*phase**3; if (name==='Mercury') mag+=2.2e-13*phase**6;
    if (name==='Saturn') {                              // the rings add up to a magnitude when they are tilted toward us
      const lon=Math.atan2(g[1],g[0]), lat=Math.asin(g[2]/dist), node=(169.51+3.82e-5*(jd-2451543.5))*RAD, tilt=Math.sin(lat)*Math.cos(28.06*RAD)-Math.cos(lat)*Math.sin(28.06*RAD)*Math.sin(lon-node);
      mag+=-2.6*Math.abs(tilt)+1.2*tilt*tilt;
    }
    return {name,kind:'planet',tone,mag,vec:toEquator(g,23.43928)};
  });
  return {sun,planets,sunDistance:R};
}
/* The moon from the Earth's centre: a vector in Earth radii on the equator of the date, with its phase. */
function moonPlace(jd) {
  const d=jd-2451543.5, N=(125.1228-0.0529538083*d)*RAD, i=5.1454*RAD, w=(318.0634+0.1643573223*d)*RAD, a=60.2666, e=0.0549, M=turn360(115.3654+13.0649929509*d)*RAD;
  const ws=282.9404+4.70935e-5*d, Ms=turn360(356.0470+0.9856002585*d)*RAD, Ls=turn360(ws+Ms/RAD)*RAD;
  const E=kepler(M,e), xv=a*(Math.cos(E)-e), yv=a*Math.sqrt(1-e*e)*Math.sin(E), v=Math.atan2(yv,xv), r0=Math.hypot(xv,yv);
  const xh=r0*(Math.cos(N)*Math.cos(v+w)-Math.sin(N)*Math.sin(v+w)*Math.cos(i)), yh=r0*(Math.sin(N)*Math.cos(v+w)+Math.cos(N)*Math.sin(v+w)*Math.cos(i)), zh=r0*Math.sin(v+w)*Math.sin(i);
  const Lm=N+w+M, D=Lm-Ls, F=Lm-N, s=Math.sin, c=Math.cos;
  const lon=Math.atan2(yh,xh)/RAD-1.274*s(M-2*D)+0.658*s(2*D)-0.186*s(Ms)-0.059*s(2*M-2*D)-0.057*s(M-2*D+Ms)+0.053*s(M+2*D)+0.046*s(2*D-Ms)+0.041*s(M-Ms)-0.035*s(D)-0.031*s(M+Ms)-0.015*s(2*F-2*D)+0.011*s(M-4*D);
  const lat=Math.atan2(zh,Math.hypot(xh,yh))/RAD-0.173*s(F-2*D)-0.055*s(M-F-2*D)-0.046*s(M+F-2*D)+0.033*s(F+2*D)+0.017*s(2*M+F);
  const r=r0-0.58*c(M-2*D)-0.46*c(2*D);
  const sunLon=Ls/RAD+1.915*s(Ms)+0.02*s(2*Ms), age=turn360(lon-sunLon);
  const apart=Math.acos(c(age*RAD)*c(lat*RAD)), phase=Math.PI-apart-0.00257*s(apart), lit=(1+c(phase))/2;
  const vec=toEquator([r*c(lat*RAD)*c(lon*RAD),r*c(lat*RAD)*s(lon*RAD),r*s(lat*RAD)],23.4393-3.563e-7*d);
  return {vec,lit,age,lon,lat};
}
function moonName(age) { return age<7 || age>353 ? 'New moon' : age<83 ? 'Waxing crescent' : age<97 ? 'First quarter' : age<173 ? 'Waxing gibbous' : age<187 ? 'Full moon' : age<263 ? 'Waning gibbous' : age<277 ? 'Last quarter' : 'Waning crescent'; }
/* Refraction lifts things near the horizon by about half a degree. Takes and returns the sine of the altitude. */
function refract(y) {
  const alt=Math.asin(y)/RAD;
  return Math.sin((alt+1.02/Math.tan((alt+10.3/(alt+5.11))*RAD)/60)*RAD);
}
const airmass = y => 1/(Math.max(y,0)+0.025*Math.exp(-11*Math.max(y,0)));
/* View vector to screen: a stereographic chart centred on the horizon straight ahead, so the horizon is a level line and shapes keep their form. */
function chart(v) {
  let [x,y,z]=v;
  if (y>-0.03 && y<0.5) { const lifted=refract(y), k=Math.sqrt((1-lifted*lifted)/Math.max(1e-9,1-y*y)); x*=k; z*=k; y=lifted; }
  if (z<-0.55) return null;
  return {x:SKY.cx+SKY.K*x/(1+z),y:SKY.hy-SKY.K*y/(1+z),up:y,z};
}
/* The moment the sky is drawn for: the shell's date with its time of day replaced by the shell's hour. */
function skyMoment() { const d=new Date(world.date); d.setHours(0,0,0,0); return d.getTime()+world.hour*36e5; }
const nightOf = ms => new Date(ms-432e5).toDateString();          // a night runs from noon to noon
function findShower(ms) {
  const night=new Date(ms-432e5), year=night.getFullYear(), today=Date.UTC(year,night.getMonth(),night.getDate());
  let active=null, next=null;
  for (const [name,month,day,ra,dec,rate] of SHOWERS) for (const y of [year-1,year,year+1]) {
    const away=Math.round((Date.UTC(y,month-1,day)-today)/864e5);
    if (Math.abs(away)<=2 && (!active || Math.abs(away)<Math.abs(active.away))) active={name,month,day,ra,dec,rate,away,share:[1,0.5,0.2][Math.abs(away)]};
    if (away>0 && (!next || away<next.away)) next={name,month,day,away};
  }
  return {active,next};
}
function radiantView(shower) { const d=shower.dec*RAD, a=shower.ra*RAD; return rotate(SKY.M,[Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)]); }

const LIMIT_BY_SUN = [[-18,6.5],[-15,5.8],[-12,4.8],[-9,3.2],[-6,1.2],[-4,-0.5],[0,-3.2],[5,-5.5]];
const SKY_BY_SUN = [[-18,[2,4,11],[6,10,24],[17,26,48]],[-12,[4,7,18],[10,17,40],[26,38,70]],[-7,[8,17,42],[22,40,82],[70,78,118]],[-3,[18,36,80],[52,80,138],[150,140,160]],
  [1,[40,78,146],[104,146,204],[206,196,200]],[8,[44,100,182],[112,168,226],[204,222,236]],[25,[36,100,196],[96,162,232],[186,218,244]],[90,[30,96,200],[88,158,234],[180,214,244]]];

/* Work out where everything is for one moment, and which stars can be seen. */
function updateSky(ms) {
  const S=SKY, jd=julian(ms), T=(jd-2451545)/36525, lst=turn360(sidereal(jd)+S.place.lon);
  S.ms=ms; S.jd=jd; S.lst=lst;
  S.V=viewMatrix(lst,S.place.lat,S.facing); S.M=multiply(S.V,precession(T));
  const solar=solarSystem(jd), moon=moonPlace(jd), lat=S.place.lat*RAD, l=lst*RAD;
  const body=(info,view) => { const up=Math.asin(clamp(view[1],-1,1))/RAD; return {...info,view,alt:up,az:turn360(S.facing+Math.atan2(view[0],view[2])/RAD),at:chart(view)}; };
  S.sun=body({name:'Sun',kind:'sun'},rotate(S.M,solar.sun.map(v => v/solar.sunDistance)));
  /* The moon is close enough that where you stand on the Earth moves it by up to a degree. */
  const stand=[Math.cos(lat)*Math.cos(l),Math.cos(lat)*Math.sin(l),Math.sin(lat)], seen=moon.vec.map((v,i) => v-stand[i]), far=Math.hypot(...seen);
  S.moon=body({name:'Moon',kind:'moon',lit:moon.lit,age:moon.age},rotate(S.V,seen.map(v => v/far)));
  const sunAlt=S.sun.alt, moonUp=smooth(-2,12,S.moon.alt)*moon.lit;
  S.daylight=smooth(-8,6,sunAlt);
  S.limit=along(LIMIT_BY_SUN,sunAlt,1)-1.3*moonUp*smooth(-12,-18,sunAlt)-0.3*moonUp;
  S.colors={top:along(SKY_BY_SUN,sunAlt,1),mid:along(SKY_BY_SUN,sunAlt,2),low:along(SKY_BY_SUN,sunAlt,3)};
  if (moonUp>0) for (const key of ['top','mid','low']) S.colors[key]=blend(S.colors[key],[60,84,130],0.1*moonUp*(1-S.daylight));
  S.bodies=solar.planets.map(p => { const view=rotate(S.M,p.vec.map(v => v/Math.hypot(...p.vec))), b=body(p,view); b.show=b.at && b.at.up>0 ? clamp((S.limit-(p.mag+0.22*(airmass(b.at.up)-1)))/1.5,0,1) : 0; return b; });
  S.bodies.push(S.moon,S.sun);

  const {n,unit,mag,sx,sy,sa}=S, M=S.M, K=S.K, cx=S.cx, hy=S.hy, w=world.w, limit=S.limit;
  S.vis.length=0; S.named.length=0; S.twinkle.length=0;
  for (let i=0;i<n;i++) {
    const ux=unit[i*3], uy=unit[i*3+1], uz=unit[i*3+2];
    let z=M[6]*ux+M[7]*uy+M[8]*uz;
    if (z<-0.55) { sx[i]=NaN; sa[i]=0; continue; }
    let x=M[0]*ux+M[1]*uy+M[2]*uz, y=M[3]*ux+M[4]*uy+M[5]*uz;
    if (y>-0.03 && y<0.5) { const lifted=refract(y), k=Math.sqrt((1-lifted*lifted)/Math.max(1e-9,1-y*y)); x*=k; z*=k; y=lifted; }
    const px=cx+K*x/(1+z), py=hy-K*y/(1+z);
    sx[i]=px; sy[i]=py;
    if (y<=0 || px<-12 || px>w+12 || py<-12) { sa[i]=0; continue; }
    const lost=0.22*(airmass(y)-1), a=clamp((limit-mag[i]-lost)/1.5,0,1);       // thick air near the horizon dims and reddens
    sa[i]=a;
    if (a<=0.02) continue;
    S.size[i]=0.52+1.9*Math.pow(10,-0.16*(mag[i]+lost)); S.tone[i]=Math.min(7,S.tone0[i]+Math.floor(lost*0.9));
    S.vis.push(i);
    if (a>0.14 && S.names[i]) S.named.push(i);
    if (mag[i]<3.6) { S.twinkle.push(i); S.twinkleBy[i]=0.14+0.5*clamp(1-y/0.6,0,1); }
  }
}

/* ---------- Drawing: the sky layer ---------- */
function glowSprite(tone) {
  const size=64, canvas=document.createElement('canvas'); canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'), g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,paint(tone,1)); g.addColorStop(0.1,paint(tone,0.5)); g.addColorStop(0.28,paint(tone,0.16)); g.addColorStop(0.6,paint(tone,0.04)); g.addColorStop(1,paint(tone,0));
  c.fillStyle=g; c.fillRect(0,0,size,size); return canvas;
}
function buildArt() {
  const S=SKY;
  S.glow=STAR_TONES.map(glowSprite); S.soft=glowSprite([214,224,255]); S.warm=glowSprite([255,232,206]);
  /* Fine grain hides the banding that dark gradients show on a screen. */
  S.noise=document.createElement('canvas'); S.noise.width=S.noise.height=128;
  const nc=S.noise.getContext('2d'), grain=nc.createImageData(128,128), rand=skyRandom(7);
  for (let k=0;k<grain.data.length;k+=4) { const v=rand()<0.5 ? 0 : 255; grain.data[k]=grain.data[k+1]=grain.data[k+2]=v; grain.data[k+3]=Math.floor(rand()*6); }
  nc.putImageData(grain,0,0);
  S.ray=document.createElement('canvas'); S.ray.width=8; S.ray.height=256;
  const rc=S.ray.getContext('2d'), r=rc.createLinearGradient(0,256,0,0);
  r.addColorStop(0,'rgba(120,255,170,0)'); r.addColorStop(0.06,'rgba(120,255,170,0.9)'); r.addColorStop(0.3,'rgba(70,235,170,0.5)'); r.addColorStop(0.62,'rgba(110,130,255,0.22)'); r.addColorStop(0.85,'rgba(190,90,220,0.1)'); r.addColorStop(1,'rgba(190,90,220,0)');
  rc.fillStyle=r; rc.fillRect(0,0,8,256);
  const side=rc.createLinearGradient(0,0,8,0); side.addColorStop(0,'#000'); side.addColorStop(0.5,'rgba(0,0,0,0)'); side.addColorStop(1,'#000');
  rc.globalCompositeOperation='destination-out'; rc.fillStyle=side; rc.fillRect(0,0,8,256);
  /* Clouds: a heap of discs, blurred into one soft outline by shrinking and enlarging it, with the underside cut level. */
  for (let k=0;k<6;k++) {
    const canvas=document.createElement('canvas'), W=canvas.width=560, H=canvas.height=240, c=canvas.getContext('2d'), rnd=skyRandom(90+k*13), floor=H*0.74, lobes=2+k%3, puffs=[];
    const heap=document.createElement('canvas'), small=document.createElement('canvas'); heap.width=W; heap.height=H; small.width=W/7; small.height=H/7;
    const hc=heap.getContext('2d'); hc.fillStyle='#fff';
    for (let p=0;p<46;p++) {
      const u=rnd()*2-1, hill=0.4+0.6*Math.abs(Math.cos(u*lobes*1.2+k)), dome=Math.pow(1-u*u,0.6)*hill;
      const size=(16+rnd()*26)*(0.5+0.5*dome), x=W/2+u*W*0.38, y=floor-size*0.4-rnd()*dome*H*0.4;
      hc.beginPath(); hc.arc(x,y,size,0,6.3); hc.fill(); if (size>22) puffs.push([x/W,y/H,size/W]);
    }
    small.getContext('2d').drawImage(heap,0,0,small.width,small.height);
    c.imageSmoothingQuality='high'; c.drawImage(small,0,0,W,H); c.globalAlpha=0.55; c.drawImage(heap,0,0); c.globalAlpha=1;
    const cut=c.createLinearGradient(0,floor-18,0,floor+12); cut.addColorStop(0,'rgba(0,0,0,0)'); cut.addColorStop(1,'#000');
    c.globalCompositeOperation='destination-out'; c.fillStyle=cut; c.fillRect(0,floor-18,W,H);
    canvas.puffs=puffs; S.cloudArt.push(canvas); S.cloudTint.push(document.createElement('canvas'));
  }
  const rnd=skyRandom(5);
  for (let k=0;k<34;k++) { const depth=rnd(); S.clouds.push({u:rnd(),depth,art:k%6,size:0.7+rnd()*0.7,speed:0.6+rnd()*0.8,rank:k/34,alpha:0,flip:rnd()<0.5}); }
  S.clouds.sort((a,b) => a.depth-b.depth);
  /* The Milky Way: soft patches scattered about the galactic plane, densest toward the centre in Sagittarius. */
  const G=[-0.0548755604,0.4941094279,-0.8676661490,-0.8734370902,-0.4448296300,-0.1980763734,-0.4838350155,0.7469822445,0.4559837762], mr=skyRandom(21);
  const normal=() => Math.sqrt(-2*Math.log(1-mr()))*Math.cos(6.2832*mr());
  S.way=[];
  for (let k=0;k<2400;k++) {
    const core=k%3===0, l=mr()*360, off=(l+180)%360-180, bulge=Math.exp(-((off/38)**2));
    const weight=0.22+0.78*Math.exp(-((off/52)**2))+0.3*Math.exp(-(((l-76)/16)**2))+0.3*Math.exp(-(((l-287)/18)**2));
    const b=normal()*(core ? 2.2+2.5*bulge : 5+6.5*bulge), dark=!core && k%7===0 && off>-8 && off<78;
    const cb=Math.cos((dark ? 1.5+mr()*3 : b)*RAD), sb=Math.sin((dark ? 1.5+mr()*3 : b)*RAD);
    S.way.push({vec:rotate(G,[cb*Math.cos(l*RAD),cb*Math.sin(l*RAD),sb]),size:core ? 3+mr()*3.5 : 6.5+mr()*7,weight:weight*(core ? 0.75 : 0.55),dark,warm:bulge>0.4});
  }
}
function drawWay(c,strength) {
  const S=SKY, m=S.mw, mc=m.getContext('2d'), k=0.25, perDegree=S.K/2*RAD;
  mc.setTransform(1,0,0,1,0,0); mc.clearRect(0,0,m.width,m.height); mc.setTransform(k,0,0,k,0,0);
  for (const pass of [0,1]) {
    mc.globalCompositeOperation=pass ? 'destination-out' : 'lighter';
    for (const blob of S.way) {
      if (blob.dark!==!!pass) continue;
      const p=chart(rotate(S.M,blob.vec)); if (!p || p.up<0 || p.x<-140 || p.x>world.w+140 || p.y<-140) continue;
      const size=blob.size*perDegree/(1+p.z)*2, fade=Math.pow(10,-0.4*0.22*(airmass(p.up)-1));
      mc.globalAlpha=clamp((pass ? 0.13 : 0.06*blob.weight)*fade,0,1);
      mc.drawImage(pass ? S.soft : blob.warm ? S.warm : S.soft,p.x-size,p.y-size,size*2,size*2);
    }
  }
  mc.globalAlpha=1; mc.globalCompositeOperation='source-over';
  c.globalCompositeOperation='lighter'; c.globalAlpha=strength; c.imageSmoothingEnabled=true;
  c.drawImage(m,0,0,m.width,m.height,0,0,m.width/k,m.height/k);
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
}
/* The moon's lit part, turned so the bright limb faces the sun. Drawn larger than life so the phase can be read. */
function drawMoon(c) {
  const S=SKY, moon=S.moon, p=moon.at; if (!p || p.up<-0.02 || p.x<-80 || p.x>world.w+80) return;
  const r=S.discSize, dim=Math.pow(10,-0.4*0.2*(airmass(p.up)-1)), tone=blend([255,186,120],[244,242,232],clamp(dim*1.15,0,1)), night=1-S.daylight;
  /* Step a little way toward the sun on the sky and see which way that is on the screen. The chart keeps angles, so this is the true tilt. */
  const toward=chart(moon.view.map((v,i) => v+0.02*S.sun.view[i]).map((v,i,all) => v/Math.hypot(...all))), tilt=toward ? Math.atan2(toward.y-p.y,toward.x-p.x) : 0;
  const halo=r*(5+9*moon.lit), g=c.createRadialGradient(p.x,p.y,r*0.6,p.x,p.y,halo), shine=(0.05+0.3*moon.lit)*night*clamp(dim*1.4,0.15,1);
  for (const [at,a] of [[0,1],[0.12,0.5],[0.3,0.2],[0.55,0.06],[1,0]]) g.addColorStop(at,paint(tone,shine*a));
  c.globalCompositeOperation='lighter'; c.fillStyle=g; c.fillRect(p.x-halo,p.y-halo,halo*2,halo*2); c.globalCompositeOperation='source-over';
  c.save(); c.translate(p.x,p.y);
  if (night>0.3) { c.fillStyle=paint([70,84,112],0.3*night); c.beginPath(); c.arc(0,0,r,0,6.3); c.fill(); }        // earthshine on the dark part
  c.rotate(tilt);
  c.beginPath(); c.arc(0,0,r,-Math.PI/2,Math.PI/2); c.ellipse(0,0,Math.max(0.01,r*Math.abs(1-2*moon.lit)),r,0,Math.PI/2,-Math.PI/2,moon.lit<0.5); c.closePath();
  c.fillStyle=paint(tone,mix(0.8,1,night)); c.fill(); c.clip(); c.rotate(-tilt);
  c.fillStyle=paint([120,124,136],0.3);                                                                             // the seas
  for (const [x,y,rx,ry] of [[-0.32,-0.36,0.3,0.24],[0.2,-0.4,0.22,0.2],[0.38,-0.08,0.2,0.24],[-0.45,0.1,0.22,0.34],[0.1,0.3,0.16,0.14]]) { c.beginPath(); c.ellipse(x*r,y*r,rx*r,ry*r,0.4,0,6.3); c.fill(); }
  c.restore();
}
function drawSun(c) {
  const S=SKY, p=S.sun.at; if (!p || p.up<-0.03 || p.x<-300 || p.x>world.w+300) return;
  const r=S.discSize, dim=Math.pow(10,-0.4*0.18*(airmass(Math.max(p.up,0))-1)), tone=blend([255,120,60],[255,250,232],clamp(dim*1.2,0,1));
  const halo=r*(12+22*clamp(dim*1.5,0,1)), g=c.createRadialGradient(p.x,p.y,r*0.5,p.x,p.y,halo);
  for (const [at,a] of [[0,0.95],[0.05,0.6],[0.11,0.34],[0.2,0.18],[0.34,0.085],[0.55,0.03],[0.78,0.008],[1,0]]) g.addColorStop(at,paint(tone,a));
  c.globalCompositeOperation='lighter'; c.fillStyle=g; c.fillRect(p.x-halo,p.y-halo,halo*2,halo*2); c.globalCompositeOperation='source-over';
  c.fillStyle=paint(blend(tone,[255,255,250],0.6)); c.beginPath(); c.arc(p.x,p.y,r,0,6.3); c.fill();
}
/* Four fine rays, as the eye gives the brightest stars. */
function flare(c,x,y,long,tone,alpha) {
  c.globalAlpha=1; c.lineWidth=0.7;
  for (const [dx,dy] of [[1,0],[0,1]]) {
    const g=c.createLinearGradient(x-dx*long,y-dy*long,x+dx*long,y+dy*long); g.addColorStop(0,paint(tone,0)); g.addColorStop(0.5,paint(tone,alpha)); g.addColorStop(1,paint(tone,0));
    c.strokeStyle=g; c.beginPath(); c.moveTo(x-dx*long,y-dy*long); c.lineTo(x+dx*long,y+dy*long); c.stroke();
  }
}
function drawSky() {
  const S=SKY, c=S.sc, w=world.w, h=world.h, pad=SKY_PAD, sun=S.sun;
  c.setTransform(world.dpr,0,0,world.dpr,pad*world.dpr,pad*world.dpr);
  const g=c.createLinearGradient(0,-pad,0,S.hy+h*0.04);
  g.addColorStop(0,paint(S.colors.top)); g.addColorStop(0.55,paint(S.colors.mid)); g.addColorStop(1,paint(S.colors.low));
  c.fillStyle=g; c.fillRect(-pad,-pad,w+pad*2,h+pad*2);
  /* Twilight colour gathers at the horizon under the sun. */
  const warmth=smooth(-15,-3,sun.alt)*(1-smooth(3,16,sun.alt))*smooth(-0.5,0.2,sun.view[2]);
  if (warmth>0.01 && sun.at) {
    const tone=along([[-12,[150,60,70]],[-5,[250,116,62]],[0,[255,160,84]],[8,[255,214,150]]],sun.alt,1), reach=Math.max(w,h)*0.85;
    c.save(); c.translate(sun.at.x,Math.min(Math.max(sun.at.y,S.hy-h*0.02),S.hy+h*0.12)); c.scale(1,0.42);
    const glow=c.createRadialGradient(0,0,0,0,0,reach); glow.addColorStop(0,paint(tone,0.9*warmth)); glow.addColorStop(0.35,paint(tone,0.42*warmth)); glow.addColorStop(1,paint(tone,0));
    c.fillStyle=glow; c.fillRect(-reach,-reach,reach*2,reach*2); c.restore();
  }
  c.save(); c.setTransform(1,0,0,1,0,0); c.fillStyle=c.createPattern(S.noise,'repeat'); c.fillRect(0,0,S.sky.width,S.sky.height); c.restore();     // grain in real pixels
  const dark=smooth(3.6,6.2,S.limit);
  if (dark>0.01) drawWay(c,dark);
  /* Stars, batched by colour and brightness so the canvas changes state only a few dozen times. */
  const {sx,sy,sa,size,base,tone,mag,buckets}=S;
  for (const bucket of buckets) bucket.length=0;
  for (const i of S.vis) {
    let a=sa[i]*base[i]; if (!REDUCED && mag[i]<3.6) a*=1-0.5*S.twinkleBy[i];
    buckets[tone[i]*5+Math.min(4,Math.floor(a*5))].push(i);
  }
  for (let b=0;b<buckets.length;b++) {
    const bucket=buckets[b]; if (!bucket.length) continue;
    c.fillStyle=paint(STAR_TONES[Math.floor(b/5)]); c.globalAlpha=(b%5+0.6)/5; c.beginPath();
    for (const i of bucket) { const r=size[i]; if (r<0.95) c.rect(sx[i]-r*0.9,sy[i]-r*0.9,r*1.8,r*1.8); else { c.moveTo(sx[i]+r,sy[i]); c.arc(sx[i],sy[i],r,0,6.3); } }
    c.fill();
  }
  c.globalCompositeOperation='lighter';
  for (const i of S.twinkle) {
    if (mag[i]>2.7) continue;
    const r=size[i]*(8.5-mag[i]*1.6); c.globalAlpha=sa[i]*0.62; c.drawImage(S.glow[tone[i]],sx[i]-r,sy[i]-r,r*2,r*2);
    if (size[i]>2.1) flare(c,sx[i],sy[i],size[i]*(3.2+size[i]),STAR_TONES[tone[i]],sa[i]*0.34);
  }
  for (const body of S.bodies) {
    if (body.kind!=='planet' || !body.show) continue;
    const r=0.6+1.9*Math.pow(10,-0.16*body.mag), reach=r*(8.5-body.mag*1.6);
    c.globalAlpha=body.show*0.6; c.drawImage(S.warm,body.at.x-reach,body.at.y-reach,reach*2,reach*2);
    if (r>2.1) flare(c,body.at.x,body.at.y,r*(3.2+r),body.tone,body.show*0.34);
    c.globalAlpha=body.show; c.fillStyle=paint(body.tone); c.beginPath(); c.arc(body.at.x,body.at.y,r,0,6.3); c.fill();
  }
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
  drawMoon(c); drawSun(c);
}

/* ---------- Drawing: the ridges ---------- */
function farLine(x) { const u=x/world.w, h=world.h; return SKY.hy-h*(0.012+0.04*Math.pow(0.5+0.5*Math.sin(u*2.6+0.9),1.6)+0.014*Math.sin(u*6.1+0.4)+0.006*Math.sin(u*14+2)+0.003*Math.sin(u*31)); }
function nearLine(x) {
  const u=x/world.w, h=world.h, hump=(at,wide,tall) => tall*Math.exp(-(((u-at)/wide)**2));
  return h*(0.925-0.016*Math.sin(u*3.1+0.6)-0.008*Math.sin(u*7.3+2)-hump(0.13,0.16,0.075)-hump(0.9,0.14,0.06)-hump(0.56,0.2,0.012));
}
function buildLand() {
  const rnd=skyRandom(33), h=world.h, w=world.w, trees=[];
  const spots=w<700 ? [[0.1,0.15],[0.2,0.11],[0.88,0.13],[0.78,0.09]] : [[0.045,0.1],[0.085,0.135],[0.118,0.17],[0.16,0.12],[0.2,0.085],[0.262,0.06],[0.79,0.07],[0.835,0.1],[0.872,0.15],[0.91,0.115],[0.955,0.09]];
  for (const [u,tall] of spots) {
    const tiers=[], count=7+Math.floor(rnd()*3), height=tall*h*(0.9+rnd()*0.25);
    for (let k=1;k<=count;k++) tiers.push([k/count,0.8+rnd()*0.45,0.8+rnd()*0.45,rnd()*0.5]);
    trees.push({x:u*w,height,tiers,lean:(rnd()-0.5)*0.05});
  }
  const far=[]; for (let x=-FAR_PAD;x<=w+FAR_PAD;x+=3) far.push([x,farLine(x)-rnd()*2.4*h/900]);       // a ragged edge reads as distant forest
  SKY.land={trees,far};
}
function pine(c,tree) {
  const x=tree.x, foot=nearLine(x)+4, H=tree.height, wide=H*0.2;
  c.beginPath(); c.moveTo(x+tree.lean*H,foot-H);
  for (const side of [-1,1]) {
    const tiers=side<0 ? tree.tiers : [...tree.tiers].reverse();
    for (const [k,l,r,droop] of tiers) {
      const y=foot-H*(1-k*0.9), reach=wide*Math.pow(k,0.85)*(side<0 ? l : r), mid=x+tree.lean*H*(1-k);
      if (side<0) { c.lineTo(mid-reach,y+droop*H*0.02); c.lineTo(mid-reach*0.42,y-H*0.012); }
      else { c.lineTo(mid+reach*0.42,y-H*0.012); c.lineTo(mid+reach,y+droop*H*0.02); }
    }
    if (side<0) { c.lineTo(x-H*0.012,foot-H*0.1); c.lineTo(x-H*0.014,foot); c.lineTo(x+H*0.014,foot); c.lineTo(x+H*0.012,foot-H*0.1); }
  }
  c.closePath(); c.fill();
}
function drawLand() {
  const S=SKY, w=world.w, h=world.h, top=S.landTop, sunAlt=S.sun.alt, grey=S.cover*0.5, moonlit=smooth(-2,12,S.moon.alt)*S.moon.lit*(1-S.daylight);
  const table=[[-14,[5,8,16],[12,18,33],[2,3,7]],[-5,[22,24,44],[52,50,76],[7,8,15]],[1,[46,50,70],[112,98,104],[13,16,22]],[10,[44,70,82],[98,130,142],[14,26,28]],[30,[42,74,84],[104,140,150],[15,29,30]]];
  let ridge=along(table,sunAlt,1), haze=along(table,sunAlt,2), front=along(table,sunAlt,3);
  ridge=blend(ridge,[ridge[1],ridge[1],ridge[1]*1.05],grey); haze=blend(haze,[haze[1]*0.8,haze[1]*0.82,haze[1]*0.86],grey);
  if (moonlit) { ridge=blend(ridge,[30,40,62],0.25*moonlit); haze=blend(haze,[44,58,88],0.3*moonlit); }
  let c=S.far.getContext('2d'); c.setTransform(world.dpr,0,0,world.dpr,FAR_PAD*world.dpr,-top*world.dpr); c.clearRect(-FAR_PAD,top,w+FAR_PAD*2,h-top+FAR_PAD);
  const g=c.createLinearGradient(0,S.hy-h*0.04,0,h*0.93); g.addColorStop(0,paint(ridge)); g.addColorStop(1,paint(haze));
  c.fillStyle=g; c.beginPath(); c.moveTo(-FAR_PAD,h+FAR_PAD); for (const [x,y] of S.land.far) c.lineTo(x,y); c.lineTo(w+FAR_PAD,h+FAR_PAD); c.closePath(); c.fill();
  c=S.near.getContext('2d'); c.setTransform(world.dpr,0,0,world.dpr,NEAR_PAD*world.dpr,-top*world.dpr); c.clearRect(-NEAR_PAD,top,w+NEAR_PAD*2,h-top+NEAR_PAD);
  c.fillStyle=paint(front); c.beginPath(); c.moveTo(-NEAR_PAD,h+NEAR_PAD); for (let x=-NEAR_PAD;x<=w+NEAR_PAD;x+=6) c.lineTo(x,nearLine(x)); c.lineTo(w+NEAR_PAD,h+NEAR_PAD); c.closePath(); c.fill();
  for (const tree of S.land.trees) pine(c,tree);
}
function tintClouds() {
  const S=SKY, sunAlt=S.sun.alt, moonlit=smooth(-2,12,S.moon.alt)*S.moon.lit, heavy=smooth(0.55,1,S.cover);
  const table=[[-14,[34,42,62],[13,17,28]],[-5,[96,84,110],[40,40,64]],[0,[255,190,150],[120,90,116]],[7,[255,238,220],[160,160,182]],[20,[255,255,255],[168,184,208]]];
  let top=along(table,sunAlt,1), under=along(table,sunAlt,2);
  if (S.daylight<0.5) { top=blend(top,[70,84,112],0.35*moonlit); under=blend(under,[24,30,46],0.3*moonlit); }
  const grey=(under[0]+under[1]+under[2])/3; top=blend(top,[grey*1.12,grey*1.14,grey*1.2],0.7*heavy); under=blend(under,[grey*0.6,grey*0.63,grey*0.7],heavy);
  S.cloudTop=top; S.cloudUnder=under;
  S.cloudArt.forEach((art,k) => {
    const canvas=S.cloudTint[k], c=canvas.getContext('2d'); canvas.width=art.width; canvas.height=art.height;
    c.drawImage(art,0,0); c.globalCompositeOperation='source-in';
    const g=c.createLinearGradient(0,art.height*0.1,0,art.height*0.76); g.addColorStop(0,paint(blend(top,under,0.25))); g.addColorStop(1,paint(under));
    c.fillStyle=g; c.fillRect(0,0,art.width,art.height);
    c.globalCompositeOperation='source-atop';                       // each big puff catches light on its upper side
    for (const [u,v,size] of art.puffs) {
      const x=u*art.width, y=v*art.height, r=size*art.width, lit=c.createRadialGradient(x-r*0.2,y-r*0.4,0,x-r*0.2,y-r*0.4,r*1.15);
      lit.addColorStop(0,paint(top,0.6-0.35*heavy)); lit.addColorStop(1,paint(top,0)); c.fillStyle=lit; c.fillRect(x-r*1.4,y-r*1.6,r*2.6,r*2.6);
    }
  });
}

/* ---------- Things that come and go ---------- */
function throwMeteor(x,y,dx,dy,length) {
  const far=Math.hypot(dx,dy)||1;
  SKY.meteors.push({x,y,dx:dx/far,dy:dy/far,length,speed:length/(0.34+Math.random()*0.2),t:0,span:0.75+Math.random()*0.35,width:1.2+Math.random()*1.1});
  if (SKY.meteors.length>24) SKY.meteors.shift();
}
function showerMeteor(shower) {
  const S=SKY, view=radiantView(shower), x=Math.random()*world.w, y=Math.random()*S.hy*0.8;
  const behind=view[2]<-0.3, p=chart(behind ? view.map(v => -v) : view); if (!p) return;    // a radiant behind you sends its meteors toward the point opposite it
  const dx=behind ? p.x-x : x-p.x, dy=behind ? p.y-y : y-p.y, far=Math.hypot(dx,dy);
  throwMeteor(x,y,dx,dy,clamp(far*0.3,50,world.w*0.2));
}
function figureView(figure) {
  const S=SKY, margin=world.h*0.07; let seen=0;
  for (const i of figure.stars) if (S.sx[i]>16 && S.sx[i]<world.w-16 && S.sy[i]>8 && S.sy[i]<S.hy-margin) seen++;
  return seen/figure.stars.length;
}
/* A real constellation that is in view right now for an app: its favourite if that is up, else the grandest one in view. */
function chooseFigure(id) {
  const S=SKY, taken=new Set(Object.values(S.apps).map(a => a.figure.name));
  let best=null, bestScore=-1;
  for (const code of APP_FIGURES[id]||[]) { const figure=S.figs.find(f => f.code===code); if (figure && !taken.has(figure.name) && figureView(figure)>=0.85) return figure; }
  for (const figure of S.figs) {
    if (taken.has(figure.name)) continue;
    const view=figureView(figure), score=view>=0.85 ? 10-figure.third-(figure.stars.length<4 ? 2 : 0) : view;
    if (score>bestScore) { bestScore=score; best=figure; }
  }
  return best;
}
function starNear(x,y,reach) {
  const S=SKY; let best=-1, bestScore=reach;
  for (const i of S.vis) { const d=Math.hypot(S.sx[i]+S.ox-x,S.sy[i]+S.oy-y); if (d<reach) { const score=d+S.mag[i]*2.5-6; if (score<bestScore) { bestScore=score; best=i; } } }
  return best;
}
function saveLines() { store('lines',{night:SKY.night,segs:SKY.lines}); }
function weatherTarget() { const S=SKY; return S.demo ? DEMO_WEATHER[S.demo] : S.real || {cover:0,rain:0}; }
function placeText() { const p=SKY.place; return `${Math.abs(p.lat).toFixed(1)} ${p.lat<0 ? 'S' : 'N'}, ${Math.abs(p.lon).toFixed(1)} ${p.lon<0 ? 'W' : 'E'}`; }
/* The only request this page makes, and only after "Use my location". It carries the rounded latitude and longitude and nothing else. */
function fetchWeather() {
  const S=SKY; if (!S.place.real || S.weatherBusy) return;
  S.weatherBusy=true; S.weatherAt=Date.now();
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.place.lat}&longitude=${S.place.lon}&current=cloud_cover,precipitation,weather_code`)
    .then(reply => reply.json())
    .then(data => { const now=data.current, wet=now.precipitation||0; S.real={cover:clamp((now.cloud_cover||0)/100,0,1),rain:wet>0 ? clamp(wet/2,0.3,1) : 0,wet,percent:Math.round(now.cloud_cover||0)}; })
    .catch(() => { S.real=null; S.weatherFailed=true; })
    .finally(() => { S.weatherBusy=false; });
}
function useLocation() {
  const S=SKY;
  if (S.place.real) {
    S.place={lat:30,lon:-new Date().getTimezoneOffset()/4,real:false}; S.real=null; store('place',null); S.skyKey='';
    showNotice('Location forgotten. The sky is back to latitude 30 N on your time zone.'); return;
  }
  if (!navigator.geolocation) { showNotice('This browser has no location service.'); return; }
  navigator.geolocation.getCurrentPosition(found => {
    S.place={lat:Math.round(found.coords.latitude*100)/100,lon:Math.round(found.coords.longitude*100)/100,real:true};
    store('place',S.place); S.skyKey=''; S.weatherFailed=false; fetchWeather();
    showNotice(`This is now the sky over <b>${placeText()}</b>, with its weather from Open-Meteo.`); announce('The sky now matches your location'); refreshPanel();
  },() => showNotice('No location was given, so the sky stays where it was.'),{maximumAge:6e5,timeout:20000});
}
/* Soft generated tones. Nothing is recorded or listened to: the level that moves the aurora is read from the page's own sound. */
function startMusic() {
  const M=SKY.music, AudioKind=window.AudioContext||window.webkitAudioContext;
  if (!AudioKind) { showNotice('This browser cannot make sound.'); return; }
  const ac=M.ac=new AudioKind(), out=M.out=ac.createGain(), tone=ac.createBiquadFilter(), echo=ac.createDelay(1), back=ac.createGain();
  out.gain.value=0; out.gain.linearRampToValueAtTime(0.55,ac.currentTime+2.5);
  tone.type='lowpass'; tone.frequency.value=1400; echo.delayTime.value=0.47; back.gain.value=0.4;
  M.bus=ac.createGain(); M.bus.connect(tone); tone.connect(out); tone.connect(echo); echo.connect(back); back.connect(echo); back.connect(out);
  M.meter=ac.createAnalyser(); M.meter.fftSize=512; M.buf=new Uint8Array(512); out.connect(M.meter); out.connect(ac.destination);
  for (const [pitch,rate] of [[73.42,0.07],[110,0.05]]) {                       // a low drone that swells slowly
    const voice=ac.createOscillator(), level=ac.createGain(), slow=ac.createOscillator(), depth=ac.createGain();
    voice.frequency.value=pitch; level.gain.value=0.09; slow.frequency.value=rate; depth.gain.value=0.05;
    slow.connect(depth); depth.connect(level.gain); voice.connect(level); level.connect(M.bus); voice.start(); slow.start();
  }
  M.on=true; M.next=ac.currentTime+0.3;
  if (SKY.daylight>0.6) showNotice('Music is playing. The aurora shows once the sky is dark.');
  announce('Music is playing');
}
function stopMusic() {
  const M=SKY.music, ac=M.ac; M.on=false; M.meter=null;
  if (ac) { M.out.gain.cancelScheduledValues(ac.currentTime); M.out.gain.setTargetAtTime(0,ac.currentTime,0.3); setTimeout(() => ac.close(),1500); M.ac=null; }
}
function playNote() {
  const M=SKY.music, ac=M.ac, scale=[146.83,164.81,185,220,246.94,293.66,329.63,369.99,440,493.88], pitch=scale[Math.floor(Math.random()*scale.length)], now=ac.currentTime;
  const level=ac.createGain(); level.gain.setValueAtTime(0.0001,now); level.gain.exponentialRampToValueAtTime(0.16,now+0.7+Math.random()); level.gain.exponentialRampToValueAtTime(0.0001,now+6.5); level.connect(M.bus);
  for (const [times,share,kind] of [[1,1,'sine'],[2,0.16,'triangle'],[1.004,0.5,'sine']]) {
    const voice=ac.createOscillator(), part=ac.createGain(); voice.type=kind; voice.frequency.value=pitch*times; part.gain.value=share;
    voice.connect(part); part.connect(level); voice.start(now); voice.stop(now+7);
  }
}
function hearMusic(dt) {
  const S=SKY, M=S.music; let level=0;
  if (M.on && M.ac) {
    if (M.ac.currentTime>M.next) { playNote(); M.next=M.ac.currentTime+1.3+Math.random()*2.6; }
    M.meter.getByteTimeDomainData(M.buf);
    let sum=0; for (let k=0;k<M.buf.length;k++) { const v=(M.buf[k]-128)/128; sum+=v*v; }
    level=clamp(Math.sqrt(sum/M.buf.length)*7,0,1);
  }
  M.level+=(level-M.level)*Math.min(1,dt*(level>M.level ? 6 : 1.2));
  S.aurora+=((M.on ? 1 : 0)-S.aurora)*Math.min(1,dt*0.9);
}

/* ---------- Drawing: the effects layer ---------- */
function drawAurora(c,t) {
  const S=SKY, w=world.w, h=world.h, power=S.aurora*(1-smooth(0.05,0.5,S.daylight))*(1-smooth(0.5,0.95,S.cover)); if (power<0.01) return;
  const level=S.music.level, move=REDUCED ? 0 : t;
  c.globalCompositeOperation='lighter';
  for (const [shift,lift,pace] of [[0,0.1,1],[2.1,0.2,0.7]]) for (let x=-10;x<w+10;x+=7) {
    const u=x/w*6+shift, wave=Math.sin(u*1.3+move*0.11*pace)+0.6*Math.sin(u*2.9-move*0.17*pace+level*2)+0.3*Math.sin(u*6.1+move*0.31);
    const fold=0.5+0.5*Math.sin(u*4.2+wave*1.6+move*0.23*pace), bright=Math.pow(fold,2.2)*(0.5+0.5*Math.sin(u*0.9+move*0.05+shift));
    const tall=h*(0.2+0.2*fold+0.3*level)*(0.7+0.3*Math.sin(u*0.7+shift)), foot=S.hy-h*(lift+0.045*wave+0.03*level*Math.sin(u*3+move*2));
    c.globalAlpha=clamp(power*(0.1+0.9*bright)*(0.4+0.9*level),0,1);
    c.drawImage(S.ray,x-9,foot-tall,18,tall);
  }
  c.globalAlpha=1; c.globalCompositeOperation='source-over';
}
function drawLine(c,x0,y0,x1,y1,tone,alpha,width) {
  c.lineCap='round'; c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1);
  c.strokeStyle=paint(tone,alpha*0.16); c.lineWidth=width*5; c.stroke();
  c.strokeStyle=paint(tone,alpha*0.8); c.lineWidth=width; c.stroke();
}
function drawFigures(c,t,dt) {
  const S=SKY, sx=S.sx, sy=S.sy, shown=mix(0.9,0.55,S.daylight);
  c.font='600 12px Inter, system-ui, sans-serif'; c.textAlign='center';
  for (const [id,app] of Object.entries(S.apps)) {
    app.grown=Math.min(1,app.grown+dt/2.6); app.pulse=Math.max(0,app.pulse-dt/1.6);
    if (app.leaving) { app.fade-=dt/1.5; if (app.fade<=0) { delete S.apps[id]; continue; } }
    const segs=app.figure.segs, upTo=app.grown*segs.length, alpha=app.fade*shown, tone=APP_TINTS[id];
    let sumX=0, low=-1e9, count=0;
    segs.forEach(([a,b],k) => {
      if (k>=upTo || !(sx[a]===sx[a]) || !(sx[b]===sx[b])) return;
      const part=Math.min(1,upTo-k), glow=k+1>upTo ? 1 : 0;                       // the segment being drawn is the brightest
      drawLine(c,sx[a],sy[a],mix(sx[a],sx[b],part),mix(sy[a],sy[b],part),tone,alpha*(0.5+0.5*app.pulse+0.4*glow),1.1+app.pulse*0.9);
    });
    for (const i of app.figure.stars) {
      if (!(sx[i]===sx[i]) || sy[i]>S.hy) continue;
      sumX+=sx[i]; low=Math.max(low,sy[i]); count++;
      const r=(S.size[i]+1.2)*(4+3*app.pulse); c.globalCompositeOperation='lighter'; c.globalAlpha=alpha*app.grown*(0.35+0.5*app.pulse); c.drawImage(S.glow[S.tone[i]],sx[i]-r,sy[i]-r,r*2,r*2); c.globalAlpha=1; c.globalCompositeOperation='source-over';
    }
    if (count) { c.fillStyle=paint(tone,alpha*smooth(0.5,1,app.grown)*0.92); c.fillText(`${app.figure.name} · ${APPS[id]}`,clamp(sumX/count,70,world.w-70),Math.min(low+24,S.hy-world.h*0.075)); }
  }
  c.textAlign='left';
}
function drawClouds(c,t,dt) {
  const S=SKY, w=world.w, h=world.h, heavy=smooth(0.6,1,S.cover), want=Math.round(S.cover*S.clouds.length*1.1);
  if (heavy>0.01) {                       // a full deck of cloud
    const g=c.createLinearGradient(0,0,0,S.hy+h*0.04); g.addColorStop(0,paint(S.cloudUnder,heavy*0.95)); g.addColorStop(1,paint(blend(S.cloudUnder,S.cloudTop,0.45),heavy*0.9));
    c.fillStyle=g; c.fillRect(0,0,w,h);
    c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha=heavy; c.fillStyle=c.createPattern(S.noise,'repeat'); c.fillRect(0,0,S.fx.width,S.fx.height); c.restore();
  }
  for (const cloud of S.clouds) {
    cloud.alpha+=((cloud.rank*S.clouds.length<want ? 1 : 0)-cloud.alpha)*Math.min(1,dt*0.7);
    if (cloud.alpha<0.01) continue;
    const near=cloud.depth, wide=w*(0.15+0.3*near)*cloud.size*(world.w<700 ? 1.7 : 1), tall=wide*0.43, span=w+wide*2;
    const x=((cloud.u*span+S.drift*cloud.speed*(0.4+near))%span+span)%span-wide*1.5+S.px*(-6-12*near), y=S.hy*(0.66-0.6*near)-tall*0.6+S.py*(-3-6*near);
    c.globalAlpha=cloud.alpha*mix(0.98,0.7,heavy);
    if (cloud.flip) { c.save(); c.translate(x+wide,y); c.scale(-1,1); c.drawImage(S.cloudTint[cloud.art],0,0,wide,tall); c.restore(); } else c.drawImage(S.cloudTint[cloud.art],x,y,wide,tall);
  }
  c.globalAlpha=1;
}
function drawRain(c,t) {
  const S=SKY, w=world.w, h=world.h, count=Math.round(260*S.rain*(w*h/1.3e6)), move=REDUCED ? 0 : t;
  c.strokeStyle=paint(blend([150,170,200],[226,234,244],S.daylight),0.2+0.14*S.daylight); c.lineWidth=1; c.beginPath();
  for (let k=0;k<count;k++) {
    const a=Math.sin(k*91.7)*43758.5, b=Math.sin(k*17.3)*24634.6, speed=1.5+(b-Math.floor(b))*0.9, long=14+speed*9;
    const y=(((a-Math.floor(a))+move*speed)%1)*(h+60)-30, x=(b-Math.floor(b))*(w+160)-80-y*0.16;
    c.moveTo(x,y); c.lineTo(x-long*0.16,y+long);
  }
  c.stroke();
}
function drawFx(t,dt) {
  const S=SKY, c=S.fc, w=world.w, h=world.h, pointer=world.pointer, sx=S.sx, sy=S.sy, sa=S.sa;
  const busy=S.twinkle.length && !REDUCED || S.meteors.length || S.cover>0.005 || S.rain>0.005 || S.aurora>0.01 || S.lines.length || S.drag || S.hoverAlpha>0.01 || pointer.inside || Object.keys(S.apps).length;
  if (!busy) { if (!S.fxClean) { c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,S.fx.width,S.fx.height); S.fxClean=true; } return; }
  S.fxClean=false;
  c.setTransform(world.dpr,0,0,world.dpr,0,0); c.clearRect(0,0,w,h);
  drawAurora(c,t);
  c.save(); c.translate(S.ox,S.oy);                      // everything pinned to the stars shares their small shift
  if (!REDUCED) for (const i of S.twinkle) {
    const by=S.twinkleBy[i], n=Math.sin(t*(6.1+i%5)+i)*Math.sin(t*(2.3+i%3)*1.31+i*2.1), add=by*(0.5+0.5*n), low=by>0.45;
    const shade=clamp(S.tone[i]+(low && n>0.45 ? -2 : low && n<-0.45 ? 2 : 0),0,7), r=S.size[i]*(0.92+0.22*n);
    c.globalAlpha=clamp(sa[i]*S.base[i]*add,0,1); c.fillStyle=paint(STAR_TONES[shade]); c.beginPath(); c.arc(sx[i],sy[i],r,0,6.3); c.fill();
  }
  c.globalAlpha=1;
  /* Stars near the pointer brighten. */
  if (pointer.inside && S.limit>-2) {
    const mx=pointer.x-S.ox, my=pointer.y-S.oy, reach=TOUCH ? 90 : 120;
    c.globalCompositeOperation='lighter';
    for (const i of S.vis) {
      const dx=sx[i]-mx, dy=sy[i]-my; if (dx>reach || dx<-reach || dy>reach || dy<-reach) continue;
      const near=1-Math.hypot(dx,dy)/reach; if (near<=0) continue;
      const r=(S.size[i]+0.5)*(2.2+3.2*near); c.globalAlpha=clamp(near*near*(0.45+0.55*sa[i]),0,1); c.drawImage(S.glow[S.tone[i]],sx[i]-r,sy[i]-r,r*2,r*2);
      c.fillStyle=paint(STAR_TONES[S.tone[i]]); c.globalAlpha=clamp(near*1.2,0,1)*sa[i]; c.beginPath(); c.arc(sx[i],sy[i],S.size[i]*(1+0.35*near),0,6.3); c.fill();
    }
    c.globalAlpha=1; c.globalCompositeOperation='source-over';
  }
  drawFigures(c,t,dt);
  /* The visitor's own lines */
  const mine=[206,226,255], lineAlpha=mix(0.75,0.4,S.daylight);
  for (const [a,b] of S.lines) if (sx[a]===sx[a] && sx[b]===sx[b]) drawLine(c,sx[a],sy[a],sx[b],sy[b],mine,lineAlpha,1.2);
  if (S.drag) {
    const from=S.drag.from, to=S.drag.to, ex=to>=0 ? sx[to] : S.drag.x-S.ox, ey=to>=0 ? sy[to] : S.drag.y-S.oy;
    c.setLineDash(to>=0 ? [] : [5,6]); drawLine(c,sx[from],sy[from],ex,ey,mine,0.85,1.2); c.setLineDash([]);
    for (const i of [from,to]) if (i>=0) { c.strokeStyle=paint(mine,0.8); c.lineWidth=1; c.beginPath(); c.arc(sx[i],sy[i],S.size[i]+5,0,6.3); c.stroke(); }
  }
  c.restore();
  /* Meteors */
  c.lineCap='round';
  for (const m of S.meteors) {
    m.t+=dt; const k=m.t/m.span, gone=Math.min(1,k*1.25), head=m.length*(1-(1-gone)*(1-gone)), tail=Math.max(0,head-m.length*0.55*(1-0.5*k)), fade=Math.sin(Math.PI*clamp(k,0,1))**0.7*mix(1,0.45,S.daylight);
    const hx=m.x+m.dx*head, hy=m.y+m.dy*head, tx=m.x+m.dx*tail, ty=m.y+m.dy*tail;
    if (fade>0.01 && head-tail>0.5) {
      const g=c.createLinearGradient(tx,ty,hx,hy); g.addColorStop(0,'rgba(190,214,255,0)'); g.addColorStop(1,`rgba(255,252,240,${fade})`);
      c.strokeStyle=g; c.lineWidth=m.width; c.beginPath(); c.moveTo(tx,ty); c.lineTo(hx,hy); c.stroke();
      c.globalCompositeOperation='lighter'; c.globalAlpha=fade*0.9; c.drawImage(S.soft,hx-9,hy-9,18,18); c.globalAlpha=1; c.globalCompositeOperation='source-over';
    }
  }
  S.meteors=S.meteors.filter(m => m.t<m.span);
  if (S.cover>0.005) drawClouds(c,t,dt);
  if (S.rain>0.005) drawRain(c,t);
  drawHover(c,dt);
}
/* The name of the nearest real star or planet, beside the pointer. */
function findHover() {
  const S=SKY, pointer=world.pointer, mx=pointer.x-S.ox, my=pointer.y-S.oy; let best=null, bestScore=TOUCH ? 52 : 44;
  if (my>S.hy) return null;
  for (const i of S.named) {
    const d=Math.hypot(S.sx[i]-mx,S.sy[i]-my), plain=S.names[i][0]==='~', score=d*(plain ? 1.5 : 1)+S.mag[i]*2;
    if (d<44 && score<bestScore) { bestScore=score; best={key:'s'+i,name:plain ? S.names[i].slice(1) : S.names[i],note:'Magnitude '+S.mag[i].toFixed(1).replace('-','−'),x:S.sx[i],y:S.sy[i],r:S.size[i]}; }
  }
  for (const body of S.bodies) {
    if (!body.at || body.at.up<0 || (body.kind==='planet' && body.show<0.1)) continue;
    const big=body.kind!=='planet', d=Math.hypot(body.at.x-mx,body.at.y-my), score=d*0.6-8;
    if (d<(big ? 40+S.discSize : 44) && score<bestScore) {
      bestScore=score;
      const note=body.kind==='moon' ? `${moonName(body.age)}, ${Math.round(body.lit*100)}% lit` : body.kind==='sun' ? `${Math.round(body.alt)}° above the horizon` : 'Planet, magnitude '+body.mag.toFixed(1).replace('-','−');
      best={key:body.name,name:body.name,note,x:body.at.x,y:body.at.y,r:big ? S.discSize : 3};
    }
  }
  return best;
}
function drawHover(c,dt) {
  const S=SKY, pointer=world.pointer, found=(pointer.inside || world.time-S.tapAt<3) && !S.drag ? findHover() : null;
  if (found && (!S.hover || S.hover.key!==found.key)) { if (S.hover && S.hoverAlpha>0.3) S.hoverAlpha=0.3; S.hover=found; announce(found.name); }
  else if (found) S.hover=found;
  S.hoverAlpha=clamp(S.hoverAlpha+(found ? dt*6 : -dt*3),0,1);
  const hover=S.hover; if (!hover || S.hoverAlpha<=0.01) return;
  const x=hover.x+S.ox, y=hover.y+S.oy, a=S.hoverAlpha, cloudy=1-smooth(0.7,1,S.cover)*0.5;
  c.strokeStyle=`rgba(255,255,255,${0.55*a})`; c.lineWidth=1; c.beginPath(); c.arc(x,y,hover.r+6,0,6.3); c.stroke();
  c.font='600 14px Inter, system-ui, sans-serif'; const wide=Math.max(c.measureText(hover.name).width,90), left=x+hover.r+14+wide>world.w-8;
  const tx=left ? x-hover.r-14 : x+hover.r+14, ty=clamp(y,24,S.hy-10); c.textAlign=left ? 'right' : 'left';
  c.shadowColor='rgba(0,0,0,0.7)'; c.shadowBlur=6;
  c.fillStyle=`rgba(255,255,255,${0.96*a*cloudy})`; c.fillText(hover.name,tx,ty-1);
  c.font='11px Inter, system-ui, sans-serif'; c.fillStyle=`rgba(214,224,244,${0.8*a*cloudy})`; c.fillText(hover.note,tx,ty+14);
  c.shadowBlur=0; c.textAlign='left';
}

const SCENE = {
  id:'true-sky', name:'True sky', icon:'M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  theme:{accent:'#a9c6ff',panel:'#131826',ink:'#eef2fb',soft:'#a3aec4',line:'#a9c6ff40',chip:'#262f45d9'},
  hint:SKY_HINT(),
  tips:['<b>Move</b> over the sky to name a star or planet. <b>Drag</b> from star to star to draw your own figures. They stay for the night.',
    '<b>Click</b> empty sky for a meteor. <b>Open an app</b> and a real constellation that is up right now lights for it.',
    'Stars, planets, sun and moon are worked out for this place and minute. With no location, the place is latitude 30 N on your time zone, under a clear sky. The sun and moon are drawn larger than life.',
    '<b>Use my location</b> asks your browser where you are. Only then, your latitude and longitude, rounded to about a kilometre, go to Open-Meteo for cloud and rain. Press it again to forget.',
    'The music is made in the page. Nothing is recorded and the microphone is never used.'],
  status:[
    {label:'Looking',value:() => `${FACES[SKY.faceIndex][1][0].toUpperCase()+FACES[SKY.faceIndex][1].slice(1)} from ${placeText()}`},
    {label:'Moon',value:() => { const m=SKY.moon; if (!m) return ''; const name=moonName(m.age); return `${name==='Full moon' ? 'Full moon tonight' : name}, ${Math.round(m.lit*100)}% lit, ${m.alt>0 ? 'up' : 'down'}`; }},
    {label:'Planets up',value:() => SKY.bodies.filter(b => b.kind==='planet' && b.alt>0).map(b => b.name).join(', ') || 'None right now'},
    {label:'Meteors',value:() => { const s=SKY.shower; if (!s) return ''; if (s.active) return `${s.active.name}, ${s.active.away===0 ? 'peak tonight' : s.active.away>0 ? 'peak in '+s.active.away+(s.active.away>1 ? ' nights' : ' night') : 'just past the peak'}`; return `Next: ${s.next.name}, ${s.next.day} ${MONTHS[s.next.month-1]}`; }},
    {label:'Weather',value:() => { const S=SKY; if (S.demo) return 'Demo: '+DEMO_WEATHER[S.demo].label; if (S.real) return (S.real.percent<10 ? 'Clear' : S.real.percent+'% cloud')+(S.real.wet>0 ? `, rain ${S.real.wet} mm` : '')+' (Open-Meteo)'; return S.place.real ? (S.weatherFailed ? 'No forecast, shown clear' : 'Asking Open-Meteo') : 'Clear, no forecast without a location'; }},
  ],
  actions:[
    {id:'place',label:'Use my location',pressed:() => SKY.place.real},
    {id:'face',get label() { return 'Facing '+FACES[SKY.faceIndex][1]; }},
    {id:'weather',get label() { return SKY.demo ? 'Demo weather: '+DEMO_WEATHER[SKY.demo].label : 'Demo weather'; },pressed:() => SKY.demo>0},
    {id:'music',label:'Play music',pressed:() => SKY.music.on},
    {id:'shower',label:'Meteor shower'},
    {id:'clear',label:'Clear my lines'},
  ],
  init() {
    const S=SKY, data=SKY_DATA, n=S.n=data.stars.length/4;
    for (const key of ['sky','fx','far','near']) { S[key]=document.createElement('canvas'); stage.append(S[key]); }
    S.sc=S.sky.getContext('2d',{alpha:false}); S.fc=S.fx.getContext('2d'); S.mw=document.createElement('canvas');
    S.unit=new Float32Array(n*3); S.mag=new Float32Array(n); S.size=new Float32Array(n); S.base=new Float32Array(n); S.tone=new Uint8Array(n); S.tone0=new Uint8Array(n);
    S.sx=new Float32Array(n); S.sy=new Float32Array(n); S.sa=new Float32Array(n); S.twinkleBy=new Float32Array(n);
    for (let i=0;i<n;i++) {
      const ra=data.stars[i*4]/100*RAD, dec=data.stars[i*4+1]/100*RAD, mag=data.stars[i*4+2]/100, color=data.stars[i*4+3]/100;
      S.unit[i*3]=Math.cos(dec)*Math.cos(ra); S.unit[i*3+1]=Math.cos(dec)*Math.sin(ra); S.unit[i*3+2]=Math.sin(dec);
      S.mag[i]=mag; S.size[i]=0.52+1.9*Math.pow(10,-0.16*mag); S.base[i]=clamp(1.3-0.13*mag,0.45,1);
      S.tone0[i]=S.tone[i]=color<-0.1 ? 0 : color<0.1 ? 1 : color<0.3 ? 2 : color<0.5 ? 3 : color<0.75 ? 4 : color<1.05 ? 5 : color<1.4 ? 6 : 7;
    }
    S.names=data.names;
    S.figs=data.cons.map(([code,name,lines]) => {
      const segs=[], stars=new Set();
      for (const line of lines) for (let k=1;k<line.length;k++) { segs.push([line[k-1],line[k]]); stars.add(line[k-1]); stars.add(line[k]); }
      const list=[...stars].sort((a,b) => a-b);                 // the catalogue is brightest first, so this is too
      return {code,name,segs,stars:list,third:S.mag[list[Math.min(2,list.length-1)]]};
    }).filter(f => f.segs.length);
    for (let k=0;k<40;k++) S.buckets.push([]);
    buildArt();
    const saved=getStored('place',null);                        // set only by "Use my location"
    S.place=saved && saved.real ? saved : {lat:30,lon:-new Date().getTimezoneOffset()/4,real:false};
    S.faceIndex=clamp(getStored('facing',0),0,3); S.facing=S.faceTo=FACES[S.faceIndex][0];
    const lines=getStored('lines',null); S.night=nightOf(skyMoment());
    if (lines && lines.night===S.night) S.lines=lines.segs.filter(seg => seg[0]<n && seg[1]<n);
    if (S.place.real) fetchWeather();
    touch.style.cursor='default';
  },
  resize() {
    const S=SKY, w=world.w, h=world.h, d=world.dpr;
    const fit=(canvas,pad,top=0) => { canvas.width=Math.round((w+pad*2)*d); canvas.height=Math.round((h-top+pad*(top ? 1 : 2))*d); canvas.style.inset='auto'; canvas.style.left=-pad+'px'; canvas.style.top=(top || -pad)+'px'; canvas.style.width=w+pad*2+'px'; canvas.style.height=h-top+pad*(top ? 1 : 2)+'px'; };
    S.landTop=Math.floor(h*0.6);
    fit(S.sky,SKY_PAD); fit(S.far,FAR_PAD,S.landTop); fit(S.near,NEAR_PAD,S.landTop);
    S.fx.width=Math.round(w*d); S.fx.height=Math.round(h*d);
    S.mw.width=Math.ceil(w/4); S.mw.height=Math.ceil(h/4);
    /* 130 degrees of horizon across a wide screen, and never more than 75 degrees of height on a tall one. */
    S.cx=w/2; S.hy=h*0.82; S.K=2*Math.max(w/2/(2*Math.tan(32.5*RAD)),S.hy/(2*Math.tan(37.5*RAD)));
    S.discSize=clamp(Math.min(w,h)*0.013,8,16);
    buildLand(); S.skyKey=''; S.lightKey=''; S.fxClean=false;
  },
  frame(t,dt) {
    const S=SKY, ms=skyMoment(), pointer=world.pointer;
    /* Depth: each layer follows the pointer by a different small amount. */
    const tx=pointer.inside && !REDUCED ? pointer.x/world.w-0.5 : 0, ty=pointer.inside && !REDUCED ? pointer.y/world.h-0.5 : 0;
    S.px+=(tx-S.px)*Math.min(1,dt*4); S.py+=(ty-S.py)*Math.min(1,dt*4);
    S.ox=-S.px*8; S.oy=-S.py*5;
    S.sky.style.transform=`translate3d(${S.ox.toFixed(2)}px,${S.oy.toFixed(2)}px,0)`;
    S.far.style.transform=`translate3d(${(-S.px*22).toFixed(2)}px,${(-S.py*8).toFixed(2)}px,0)`;
    S.near.style.transform=`translate3d(${(-S.px*46).toFixed(2)}px,${(-S.py*14).toFixed(2)}px,0)`;
    const swing=((S.faceTo-S.facing+540)%360)-180;
    if (swing) S.facing=Math.abs(swing)<0.05 || REDUCED ? S.faceTo : turn360(S.facing+swing*Math.min(1,dt*3.2));
    const target=weatherTarget();
    S.cover+=(target.cover-S.cover)*Math.min(1,dt*0.9); S.rain+=(target.rain-S.rain)*Math.min(1,dt*0.9);
    if (!REDUCED) S.drift+=dt*world.w*0.006;
    hearMusic(dt);
    /* The sky turns a pixel in a few seconds, so by the real clock it is redrawn every two seconds. In a timelapse every frame differs. */
    const key=[Math.floor(ms/2000),S.facing.toFixed(2),S.place.lat,S.place.lon,world.w,world.h].join();
    if (key!==S.skyKey) {
      S.skyKey=key; updateSky(ms); drawSky();
      const night=nightOf(ms);
      if (night!==S.night) { S.night=night; if (S.lines.length) { S.lines=[]; saveLines(); } }       // your own figures last one night
      if (night!==S.showerKey) { S.showerKey=night; S.shower=findShower(ms); }
    }
    const light=[Math.round(S.sun.alt*5),Math.round(S.cover*12),Math.round(S.moon.alt/3),Math.round(S.moon.lit*8),world.w,world.h].join();
    if (light!==S.lightKey) { S.lightKey=light; drawLand(); tintClouds(); }
    /* Showers: on the right nights, meteors from the radiant at about the true rate. A timelapse packs the night's worth in. */
    const dark=S.sun.alt<-9 && S.cover<0.7;
    if (S.shower?.active && dark && !REDUCED) {
      const up=radiantView(S.shower.active)[1], rate=S.shower.active.rate*S.shower.active.share*Math.max(0,up)/3600*(world.mode==='lapse' ? 240 : 2);
      if (Math.random()<Math.min(rate,2)*dt) showerMeteor(S.shower.active);
    }
    if (S.burst) { if (t>S.burst.until) S.burst=null; else if (Math.random()<dt*1.6) showerMeteor(S.burst.shower); }
    if (S.place.real && !S.weatherBusy && Date.now()-S.weatherAt>18e5) fetchWeather();
    drawFx(t,dt);
  },
  move(x,y) {
    const S=SKY;
    if (S.press) { S.press.moved+=Math.hypot(x-S.press.lx,y-S.press.ly); S.press.lx=x; S.press.ly=y; }
    if (S.drag) { S.drag.x=x; S.drag.y=y; const to=starNear(x,y,TOUCH ? 40 : 28); S.drag.to=to!==S.drag.from ? to : -1; return; }
    if (!TOUCH) touch.style.cursor=y<S.hy && starNear(x,y,22)>=0 ? 'crosshair' : 'default';
  },
  down(x,y,button) {
    const S=SKY; if (button!==0) return;
    S.press={x,y,lx:x,ly:y,moved:0};
    const from=y<S.hy ? starNear(x,y,TOUCH ? 40 : 26) : -1;
    if (from>=0) S.drag={from,to:-1,x,y};
  },
  up(x,y) {
    const S=SKY, press=S.press, drag=S.drag; S.press=null; S.drag=null;
    if (drag && drag.to>=0) {
      if (!S.lines.some(([a,b]) => a===drag.from && b===drag.to || a===drag.to && b===drag.from)) S.lines.push([drag.from,drag.to]);
      if (S.lines.length>160) S.lines.shift();
      saveLines(); announce('A line joins two stars'); return;
    }
    if (!press || press.moved>=6) return;
    if (TOUCH && (S.tapAt=world.time,findHover())) return;          // on a touch screen a tap on a star names it
    if (y<S.hy) { const lean=(Math.random()<0.5 ? -1 : 1)*(0.35+Math.random()*0.9); throwMeteor(x,y,Math.sin(lean),0.35+Math.cos(lean)*0.65,world.w*(0.14+Math.random()*0.1)); announce('A meteor'); }
  },
  leave() { SKY.drag=null; SKY.press=null; },
  app(id,kind) {
    const S=SKY, app=S.apps[id];
    if (kind==='open') {
      const figure=chooseFigure(id); if (!figure) return;
      S.apps[id]={figure,grown:REDUCED ? 1 : 0,fade:1,pulse:0,leaving:false};
      announce(`${figure.name} lights up for ${APPS[id]}`);
    } else if (kind==='focus' && app) { app.pulse=1; }
    else if (kind==='close' && app) { app.leaving=true; }
  },
  action(id) {
    const S=SKY;
    if (id==='place') useLocation();
    else if (id==='face') { S.faceIndex=(S.faceIndex+1)%4; S.faceTo=FACES[S.faceIndex][0]; store('facing',S.faceIndex); announce('Facing '+FACES[S.faceIndex][1]); }
    else if (id==='weather') { S.demo=(S.demo+1)%4; }
    else if (id==='music') { if (S.music.on) stopMusic(); else startMusic(); }
    else if (id==='clear') { S.lines=[]; saveLines(); announce('Your lines are cleared'); }
    else if (id==='shower') {
      /* Show the shower whose radiant stands highest right now, so the meteors come from a true direction. */
      let best=null, high=-2; for (const row of SHOWERS) { const shower={name:row[0],month:row[1],day:row[2],ra:row[3],dec:row[4]}, up=radiantView(shower)[1]; if (up>high) { high=up; best=shower; } }
      S.burst={shower:best,until:world.time+22};
      showNotice(`A burst of <b>${best.name}</b>. The real ones peak around ${best.day} ${MONTHS[best.month-1]}.`,7);
    }
  },
  skip() { SKY.skyKey=''; },
};
function SKY_HINT() {
  return matchMedia('(pointer: coarse)').matches
    ? '<b>Tap</b> a star for its name · <b>drag</b> star to star to draw · <b>tap</b> empty sky for a meteor · the <b>star button</b> has place, weather and music'
    : '<b>Move</b> to name a star · <b>drag</b> star to star to draw · <b>click</b> for a meteor · open an app and its constellation lights · the <b>star button</b> has place, weather and music';
}
