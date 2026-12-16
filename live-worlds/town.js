/* Hillside town: a small town on a hill, drawn like a table-top model and seen from a little above.
   The static parts (far shore, four terraces, the foreground) are cached in offscreen canvases and
   repainted only when the light, the growth or the size changes. People, the tram, lit windows,
   lamps and water are drawn over them every frame. All coordinates below are design units: the
   core of the town is 1000 x 650 and is scaled to fit the screen. */
const TOWN = {
  canvas:null, ctx:null, view:null, light:null, layers:[], shade:null, sprites:{}, icons:{}, haze:0, rev:0,
  rows:{A:[],B:[],C:[],D:[]}, lamps:{A:[],B:[],C:[],D:[]}, houses:[], shops:{}, tower:null, keeper:null,
  par:{x:0,y:0}, built:-1, pins:[], open:{}, tram:{x:152,v:0,target:152,dest:''}, bell:-99,
  people:[], pigeons:[], smoke:[], smokeAt:0, stars:[], clouds:[], boats:[], ripples:[], visits:[], fresh:[],
  lantern:{x:0,y:0,on:0,set:false}, battery:{api:null,force:null}, dim:1,
  rockets:[], bursts:[], showUntil:0, rocketAt:0, balloon:null, balloonDay:-1, fox:null, foxAt:60,
  festival:null, floats:[], floatAt:0, audio:null, skipped:false, press:null,
};
const HORIZON = 262, TOWN_PAD = 24;
const TOWN_LAYERS = [['far',0.5,2,HORIZON-70,9999],['A',1,4,36,332],['B',1,6,204,354],['C',1,8,300,464],['D',1,11,424,640],['front',0.25,18,0,0]];
const TOWN_HAZE = {far:0,A:0.15,B:0.09,C:0.04,D:0};
const SHOPS = [
  {id:'files',name:'ARCHIVE',color:[232,166,62]},
  {id:'notes',name:'PAPER',color:[98,166,110]},
  {id:'mail',name:'POST',color:[208,82,68]},
  {id:'music',name:'RECORDS',color:[152,110,194]},
  {id:'browser',name:'ATLAS',color:[72,136,204]},
];
/* Growth: the town gains one thing at each of these days. The next one stands in scaffolding. */
const STAGES = [
  {day:2,name:'a new house on the upper lane',site:['B',572,44,36]},
  {day:5,name:'a house by the quay',site:['D',664,48,40]},
  {day:7,name:'the stone bridge',site:['D',750,64,10,532]},
  {day:10,name:'a house on the east bank',site:['D',926,44,36,512]},
  {day:14,name:'the market square',site:['D',372,126,14,500]},
  {day:18,name:'the lighthouse',site:['D',868,20,44,506]},
  {day:21,name:'a fishing pier',site:['D',258,22,8,566]},
  {day:25,name:'a windmill on the hill',site:['A',546,22,30]},
  {day:28,name:'a fountain in the square',site:['D',428,22,8,532]},
  {day:35,name:'a house on the hilltop',site:['A',498,40,30]},
  {day:42,name:'a second house on the east bank',site:['D',984,46,34,511]},
  {day:49,name:'a sailing boat in the harbour',site:['D',380,26,6,588]},
  {day:56,name:'a chapel on the west ridge',site:['A',172,32,32]},
];
const WALLS = [[246,236,214],[250,246,238],[247,218,150],[240,182,154],[236,198,198],[186,210,228],[198,224,202],[230,208,172]];
const ROOFS = [[202,98,70],[174,76,62],[216,128,86],[96,114,148],[76,134,134],[152,104,76]];
const TRIMS = [[66,118,128],[58,98,150],[124,70,60],[76,128,88],[152,92,52],[92,92,114]];
/* row, x, width, height, roof, wall, roof colour, stages needed, base y (when not on the row line) */
const TOWN_HOUSES = [
  ['A',236,40,30,'gable',1,0,0],['A',286,44,33,'hip',2,3,0],['A',392,42,32,'gable',0,1,0],['A',446,38,29,'hip',3,5,0],['A',498,40,30,'gable',5,0,10],['A',172,32,32,'gable',1,3,13],
  ['B',-210,46,36,'hip',2,0,0],['B',-132,44,40,'gable',1,3,0],['B',-56,48,36,'hip',4,1,0],['B',20,44,38,'gable',6,0,0],['B',96,46,38,'gable',0,2,0],['B',160,50,36,'hip',3,0,0],
  ['B',232,42,42,'gable',5,1,0],['B',300,52,36,'hip',1,4,0],['B',372,44,40,'gable',2,0,0],['B',440,48,34,'hip',6,5,0],['B',512,42,40,'gable',0,1,0],['B',572,44,36,'hip',4,3,1],
  ['C',-204,48,38,'hip',1,1,0],['C',-124,46,40,'gable',3,0,0],['C',-44,50,36,'hip',5,2,0],['C',38,46,40,'gable',0,3,0],['C',662,44,40,'gable',2,1,0],['C',716,46,38,'hip',4,0,0],
  ['D',-216,48,40,'hip',0,0,0],['D',-136,46,42,'gable',2,3,0],['D',-58,50,38,'hip',5,1,0],['D',22,46,40,'gable',3,0,0],['D',96,48,40,'hip',1,2,0],['D',158,44,42,'gable',4,0,0],
  ['D',220,50,38,'hip',2,4,0],['D',290,46,42,'gable',0,1,0],['D',536,46,40,'gable',6,0,0],['D',598,50,38,'hip',3,3,0],['D',664,48,40,'gable',1,2,2],
  ['D',926,44,36,'gable',2,0,4,512],['D',984,46,34,'hip',0,3,11,511],
];
const WARM = [255,208,124];

function townRandom(seed) { let s=seed>>>0; return () => { s=(s+0x6D2B79F5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
const blend = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const css = (c,a=1) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;

/* ---------- Light ---------- */
/* The sun crosses behind the town from left to right, so shadows fall towards the viewer. */
function townLight(hour) {
  const phi=Math.PI*(hour-6)/12, raw=Math.sin(phi), sx=-Math.cos(phi), morning=sx<0;
  const power=smooth(-0.08,0.22,raw), night=smooth(0.02,-0.36,raw), high=smooth(0.02,0.5,raw), gold=(1-high)*(1-night);
  const sunTint=blend([255,150,84],[255,244,222],high);
  const sun=[sunTint[0]/255*0.64*power+0.05*night,sunTint[1]/255*0.64*power+0.07*night,sunTint[2]/255*0.64*power+0.13*night];
  const amb=blend(blend([0.52,0.55,0.62],morning ? [0.5,0.44,0.5] : [0.55,0.42,0.43],gold),[0.115,0.165,0.31],night);
  const twi=morning ? [[58,70,128],[178,134,164],[250,196,152]] : [[50,56,116],[198,116,124],[255,172,100]];
  const day=[[66,138,214],[128,186,234],[208,234,246]], dark=[[7,11,30],[15,24,56],[30,44,84]];
  const sky=[0,1,2].map(i => blend(blend(twi[i],day[i],high),dark[i],night));
  const side=night>0.5 ? -0.5 : sx, el=Math.max(raw,0.05)*1.15;
  return {raw,night,high,gold,power,side,sun,amb,sunTint,top:sky[0],mid:sky[1],low:sky[2],lamp:smooth(0.12,-0.1,raw),
    shadow:{ox:night>0.5 ? 0.5 : -sx*clamp(0.45/Math.tan(el),0,1.3),oy:0.3,alpha:0.36*power+0.2*night},
    expL:clamp(0.55-0.5*side,0.12,1.05),expR:clamp(0.55+0.5*side,0.12,1.05),expTop:0.82+0.2*high};
}
/* A surface colour under the current light. e is how much direct sun the surface gets. */
function lit(col,e=0.6) {
  const L=TOWN.light, z=TOWN.haze;
  let r=col[0]*(L.amb[0]+L.sun[0]*e), g=col[1]*(L.amb[1]+L.sun[1]*e), b=col[2]*(L.amb[2]+L.sun[2]*e);
  if (z) { r+=(L.low[0]-r)*z; g+=(L.low[1]-g)*z; b+=(L.low[2]-b)*z; }   // far terraces fade towards the sky
  return [Math.min(255,r),Math.min(255,g),Math.min(255,b)];
}
const tone = (col,e,a) => css(lit(col,e),a);

/* ---------- Ground shape ---------- */
function hill0(x) { return HORIZON-112*Math.exp(-(((x-340)/(x<340 ? 700 : 250))**2))+4*Math.sin(x*0.013)+2.5*Math.sin(x*0.031+1); }
const TOWN_TOPS = {
  A:x => hill0(x)+300*smooth(650,800,x),
  B:x => hill0(x)+64+300*smooth(710,850,x),
  C:x => 322+10*smooth(300,650,x)+300*smooth(800,930,x),
  bank:x => 500-34*smooth(812,880,x)-6*smooth(880,1100,x),
};
const TOWN_LOWS = {A:x => TOWN_TOPS.B(x)+4,B:x => TOWN_TOPS.C(x)+4,C:x => x<760 ? 448 : 453,bank:x => 500+46*smooth(812,850,x)};
function rowY(row,x) { return row==='A' ? hill0(x)+40 : row==='B' ? 300+12*smooth(300,650,x) : row==='C' ? 402 : 518; }
function bandPath(c,name,x0,x1) {
  const top=TOWN_TOPS[name], low=TOWN_LOWS[name];
  c.beginPath();
  for (let x=x0;x<=x1;x+=6) c.lineTo(x,top(x));
  for (let x=x1;x>=x0;x-=6) c.lineTo(x,Math.max(top(x),low(x)));
  c.closePath();
}
function townView() {
  const w=world.w, h=world.h, narrow=w/h<0.8, s=Math.min(w/(narrow ? 700 : 1000),h/650);
  const V=TOWN.view={s,ox:w/2-(narrow ? 470 : 500)*s,oy:(h-650*s)*(narrow ? 0.58 : 0.5)};
  V.x0=(-TOWN_PAD-V.ox)/s; V.x1=(w+TOWN_PAD-V.ox)/s; V.y0=(-TOWN_PAD-V.oy)/s; V.y1=(h+TOWN_PAD-V.oy)/s;
}

/* ---------- Layout: every object the town can ever have. Each one knows how many stages it needs. ---------- */
function fitHouse(b,rand) {
  b.gh=b.roof==='gable' ? b.w*0.3 : 0; b.rh=b.roof==='gable' ? 14 : 16+rand()*4;
  b.top=b.y-b.h-b.gh-b.rh;
  const cols=b.w>=46 ? 3 : 2, floors=b.h>=38 ? 2 : 1, ww=6.5, wh=floors===2 ? 8 : 9, pitch=(b.w-12-ww)/(cols-1), doorCol=Math.floor(rand()*cols);
  b.wins=[];
  for (let f=0;f<floors;f++) for (let i=0;i<cols;i++) {
    const ground=f===floors-1;
    if (ground && i===doorCol) continue;
    b.wins.push({x:b.x+6+i*pitch,y:ground ? b.y-10-wh : b.y-b.h+6,w:ww,h:wh,box:rand()<0.4,main:rand()<0.7});
  }
  b.wins[0].main=true;
  b.door={x:b.x+6+doorCol*pitch-0.5,y:b.y-14,w:7.5,h:14};
  b.chimney=rand()<0.6 ? 0.2+rand()*0.6 : 0;
}
function layoutTown() {
  const T=TOWN, rand=townRandom(11), rows=T.rows={A:[],B:[],C:[],D:[]}, lamps=T.lamps={A:[],B:[],C:[],D:[]};
  T.houses=[];
  TOWN_HOUSES.forEach(([row,x,w,h,roof,wall,rc,need,y],n) => {
    const b={kind:'house',id:row+x,row,x,w,h,roof,wall:WALLS[wall],rc:ROOFS[rc],trim:TRIMS[(n*5+wall)%TRIMS.length],need,y:y||rowY(row,x+w/2),lit:0,glow:0,wake:5.7+rand()*1.5,dusk:rand()*0.12,rank:rand()};
    fitHouse(b,rand); if (b.id==='A172') b.chapel=true;
    rows[row].push(b); T.houses.push(b);
  });
  /* Bedtimes are spread evenly so the windows go dark one by one. */
  [...T.houses].sort((a,b) => a.rank-b.rank).forEach((b,i,all) => { b.bed=21.7+i/all.length*3.1; });
  T.keeper=T.houses.find(b => b.id==='B372'); T.keeper.keeper=true;
  SHOPS.forEach((shop,i) => {
    const b={kind:'shop',row:'C',x:232+83*i,y:402,w:68,h:40,rh:18,need:0,shop,rc:ROOFS[i%2 ? 2 : 0],wall:blend(shop.color,[250,244,232],0.76)};
    b.top=b.y-b.h-b.rh-2; rows.C.push(b); T.shops[shop.id]=b;
  });
  T.tower={kind:'tower',row:'A',x:341,w:30,h:78,y:rowY('A',356)+2,need:0}; T.tower.top=T.tower.y-T.tower.h-58; rows.A.push(T.tower);
  rows.C.push({kind:'depot',row:'C',x:116,y:402,w:72,h:30,rh:19,need:0},{kind:'shelter',row:'C',x:764,y:405,w:28,h:15,need:0});
  rows.A.push({kind:'windmill',row:'A',x:548,w:18,h:38,y:rowY('A',557),need:8});
  rows.D.push({kind:'lighthouse',row:'D',x:872,w:13,h:54,y:506,need:6},{kind:'fountain',row:'D',x:428,y:532,w:22,h:5,need:9});
  [372,416,460].forEach((x,i) => rows.D.push({kind:'stall',row:'D',x,y:497,w:32,h:13,need:5,color:[[208,82,68],[72,136,204],[232,166,62]][i]}));
  /* Trees */
  for (const [row,step] of [['A',31],['B',23],['C',27],['D',38]]) for (let x=-720;x<850;x+=step) {
    const tx=x+rand()*step*0.8, kind=rand()<0.27 ? 'cypress' : 'tree', r=6.5+rand()*4.5, tint=rand();
    let y;
    if (row==='D') { if (tx>746 || (tx>350 && tx<526)) continue; y=468+rand()*26; }
    else { const top=TOWN_TOPS[row](tx), base=rowY(row,tx)-(row==='A' ? 8 : 6); if (base-top<14) continue; y=top+8+rand()*(base-top-10); }
    if (row==='A' && Math.abs(tx-356)<38) continue;
    rows[row].push({kind,row,x:tx,y,r,tint,need:0});
  }
  for (const [x,y,r] of [[902,486,7],[962,476,9],[1040,474,10],[1110,480,8],[1190,476,10],[1270,480,9]]) rows.D.push({kind:'tree',row:'D',x,y,r,tint:rand(),need:0});
  for (const [x,y,gone] of [[404,480,5],[470,484,5]]) rows.D.push({kind:'tree',row:'D',x,y,r:9,tint:0.6,need:0,gone});      // the empty lot before the market
  /* Lamps. On the tram street the wire poles carry them. */
  const lamp=(row,x,y,need=0) => { const o={kind:'lamp',row,x,y,h:17,need,lx:x,ly:y-17}; rows[row].push(o); lamps[row].push(o); };
  for (const x of [318,424]) lamp('A',x,rowY('A',x)+9);
  for (const x of [-90,62,148,290,430,562]) lamp('B',x,rowY('B',x)+11);
  for (const x of [-170,-60,36,120,200,284,348,528,630,720]) lamp('D',x,537);
  lamp('D',908,513,4); lamp('D',398,506,5); lamp('D',486,506,5);
  for (const x of [-190,-80,24,112,222,307.5,390.5,473.5,556.5,646,752]) { const o={kind:'pole',row:'C',x,y:439,h:36,need:0,lx:x+3.4,ly:439-30.5}; rows.C.push(o); lamps.C.push(o); }
  for (const row of 'ABCD') rows[row].sort((a,b) => a.y-b.y);
  /* Pigeons roost on the upper roofs and the tower. */
  T.pigeons=[];
  for (const b of T.houses) if ((b.row==='A' || b.row==='B') && b.x>80 && b.x<620 && !b.need) for (let k=0;k<(rand()<0.5 ? 2 : 1);k++)
    T.pigeons.push({row:b.row,x:b.x+b.w*(0.3+rand()*0.4),y:b.roof==='gable' ? b.top+b.rh-1 : b.top-0.5,ph:rand()*6.28,fly:null});
  for (const dx of [-12,14]) T.pigeons.push({row:'A',x:356+dx,y:T.tower.y-T.tower.h-22,ph:rand()*6.28,fly:null});
  /* People: nine regulars and three more for a festival. */
  const lanes={B:[92,616],C:[100,792],D:[92,742]};
  T.people=['C','D','C','B','D','C','B','D','C','C','D','D'].map((row,i) => {
    const [x0,x1]=lanes[row], x=mix(x0,x1,rand());
    return {row,x,tx:x,x0,x1,pause:rand()*6,sp:5+rand()*3,fade:0,wave:0,walk:rand()*9,dir:1,coat:[[196,84,72],[70,116,170],[232,186,84],[92,150,120],[150,104,168],[226,226,220],[60,70,96]][i%7],skin:i%3 ? [240,200,168] : [170,120,90],hair:[[60,44,36],[150,100,50],[40,40,48],[214,206,190]][i%4],hat:i%4===1};
  });
  T.stars=[]; for (let i=0;i<190;i++) T.stars.push({x:rand(),y:rand()**1.3,r:0.6+rand()*rand()*1.5,ph:rand()*6.28,sp:0.4+rand()*1.2});
  T.clouds=[]; for (let i=0;i<5;i++) T.clouds.push({x:i*0.29+rand()*0.12,y:0.16+rand()*0.5,s:0.7+rand()*0.7,sp:0.6+rand()*0.6,puffs:[0,1,2,3,4].map(k => [k*17-34+rand()*6,-rand()*7-(k===2 ? 7 : k%2 ? 4 : 0),10+rand()*5+(k===2 ? 4 : 0)])});
  T.ripples=[]; for (let i=0;i<54;i++) T.ripples.push({x:rand(),y:rand()**1.6,len:5+rand()*12,ph:rand()*6.28,sp:0.3+rand()*0.5});
  T.boats=[{x:150,y:571,kind:'row',color:[206,90,70],need:0},{x:602,y:575,kind:'fish',color:[70,120,160],need:0},{x:694,y:569,kind:'mast',color:[240,232,214],need:0},
    {x:240,y:585,kind:'row',color:[232,186,84],need:7},{x:298,y:581,kind:'fish',color:[92,150,120],need:7},{x:392,y:591,kind:'sail',color:[250,246,238],need:12}];
  T.boats.forEach((boat,i) => { boat.ph=i*1.9; });
}
function stageFor(days) { let n=0; while (n<STAGES.length && STAGES[n].day<=days) n++; return n; }
const townHas = o => (o.need||0)<=TOWN.built && !(o.gone && o.gone<=TOWN.built);
function townSite(stage) { const [row,x,w,h,y]=stage.site; return {row,x,w,h,y:y||rowY(row,x+w/2)}; }

/* ---------- Day rhythm of a house ---------- */
function houseState(b,hour) {
  const L=TOWN.light, hh=hour<4.5 ? hour+24 : hour;
  const awake=b.keeper ? 1 : smooth(b.wake,b.wake+0.25,hh)*smooth(b.bed+0.2,b.bed,hh);
  const dark=smooth(0.2+b.dusk,-0.04+b.dusk,L.raw);
  return {awake,want:b.pin ? 1 : awake*dark,shutters:b.pin || b.keeper ? 1 : smooth(b.wake+0.2,b.wake+0.6,hh)*smooth(b.bed+0.45,b.bed+0.15,hh)};
}

/* ---------- Static drawing ---------- */
function quad(c,x1,y1,x2,y2,x3,y3,x4,y4,fill) { c.fillStyle=fill; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.lineTo(x3,y3); c.lineTo(x4,y4); c.closePath(); c.fill(); }
function disc(c,x,y,r,fill) { if (fill) c.fillStyle=fill; c.beginPath(); c.arc(x,y,r,0,6.3); c.fill(); }
function hipRoof(c,b,rc) {
  const {x,y,w,h,rh}=b, inset=rh*0.5;
  quad(c,x-2.5,y-h+1,x+w+2.5,y-h+1,x+w+2.5-inset,y-h-rh,x-2.5+inset,y-h-rh,tone(rc,TOWN.light.expTop));
  c.strokeStyle='rgba(40,20,30,0.13)'; c.lineWidth=0.6; c.beginPath();
  for (const k of [0.34,0.67]) { c.moveTo(x-2.5+inset*k,y-h+1-(rh+1)*k); c.lineTo(x+w+2.5-inset*k,y-h+1-(rh+1)*k); }
  c.stroke();
  c.fillStyle=tone(rc,1.3); c.fillRect(x-2.5+inset,y-h-rh-0.6,w+5-inset*2,1.3);
  c.fillStyle=tone(rc,0.36); c.fillRect(x-2.5,y-h,w+5,1.7);
}
function drawHouse(c,b) {
  const L=TOWN.light, {x,y,w,h}=b, cx=x+w/2, wall=tone(b.wall,0.5), state=houseState(b,world.hour);
  if (b.roof==='gable') {
    const gh=b.gh, dk=b.rh;
    quad(c,x-2.5,y-h+1.6,cx,y-h-gh,cx,y-h-gh-dk,x-2.5,y-h-dk+1.6,tone(b.rc,L.expL));
    quad(c,x+w+2.5,y-h+1.6,cx,y-h-gh,cx,y-h-gh-dk,x+w+2.5,y-h-dk+1.6,tone(b.rc,L.expR));
    c.strokeStyle=tone(b.rc,1.3); c.lineWidth=0.9; c.beginPath(); c.moveTo(cx,y-h-gh); c.lineTo(cx,y-h-gh-dk); c.stroke();
    c.fillStyle=wall; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y-h); c.lineTo(cx,y-h-gh+1.2); c.lineTo(x+w,y-h); c.lineTo(x+w,y); c.fill();
    c.strokeStyle=tone(b.rc,0.36); c.lineWidth=2; c.beginPath(); c.moveTo(x-2.5,y-h+1.6); c.lineTo(cx,y-h-gh); c.lineTo(x+w+2.5,y-h+1.6); c.stroke();
    c.fillStyle=tone([70,90,116],0.8); disc(c,cx,y-h-gh*0.3,2.4); c.strokeStyle=tone([250,246,238],0.55); c.lineWidth=0.7; c.stroke();
  } else {
    c.fillStyle=wall; c.fillRect(x,y-h,w,h);
    hipRoof(c,b,b.rc);
    c.fillStyle='rgba(20,24,70,0.16)'; c.fillRect(x,y-h+1.7,w,2.2);
  }
  const shade=c.createLinearGradient(0,y-h,0,y); shade.addColorStop(0,'rgba(255,255,255,0.05)'); shade.addColorStop(0.6,'rgba(20,24,70,0)'); shade.addColorStop(1,'rgba(20,24,70,0.13)');
  c.fillStyle=shade; c.fillRect(x,y-h,w,h);
  c.fillStyle=tone(b.wall,0.28); c.fillRect(x,y-2,w,2);
  if (b.chimney) {
    const kx=x+w*b.chimney, ky=b.roof==='gable' ? y-h-b.gh*(1-Math.abs(b.chimney-0.5)*2)-b.rh*0.55 : y-h-b.rh*0.6;
    c.fillStyle=tone(b.wall,0.42); c.fillRect(kx-2.2,ky-8,4.4,8); c.fillStyle=tone(b.rc,0.5); c.fillRect(kx-2.9,ky-9.4,5.8,1.8);
    b.smokeAt=[kx,ky-10];
  }
  if (b.chapel) {                                       // a small spire and a cross on the chapel
    c.fillStyle=tone(b.wall,0.55); c.fillRect(cx-3.5,y-h-b.gh-13,7,13);
    quad(c,cx-4.6,y-h-b.gh-13,cx+4.6,y-h-b.gh-13,cx,y-h-b.gh-27,cx,y-h-b.gh-27,tone(b.rc,L.expTop));
    c.strokeStyle=tone([80,70,70],0.6); c.lineWidth=0.8; c.beginPath(); c.moveTo(cx,y-h-b.gh-27); c.lineTo(cx,y-h-b.gh-32); c.moveTo(cx-1.6,y-h-b.gh-30.4); c.lineTo(cx+1.6,y-h-b.gh-30.4); c.stroke();
  }
  /* Windows: frame, glass that mirrors the sky, shutters that open with the day */
  const frame=tone([252,248,240],0.55), glass=css(blend(lit([52,70,98],0.7),L.mid,0.28)), shutter=tone(b.trim,0.55), o=state.shutters, half=3.25;
  for (const win of b.wins) {
    c.fillStyle=frame; c.fillRect(win.x-0.8,win.y-0.8,win.w+1.6,win.h+1.6);
    c.fillStyle=glass; c.fillRect(win.x,win.y,win.w,win.h);
    c.fillStyle=frame; c.fillRect(win.x+win.w/2-0.3,win.y,0.6,win.h); c.fillRect(win.x,win.y+win.h*0.45,win.w,0.6);
    c.fillStyle=shutter; c.fillRect(win.x-o*(half+0.6),win.y-0.4,half,win.h+0.8); c.fillRect(win.x+win.w-half+o*(half+0.6),win.y-0.4,half,win.h+0.8);
    c.fillStyle='rgba(0,0,30,0.16)'; for (let k=1;k<4;k++) { c.fillRect(win.x-o*(half+0.6),win.y+win.h*k/4,half,0.4); c.fillRect(win.x+win.w-half+o*(half+0.6),win.y+win.h*k/4,half,0.4); }
    if (win.box) {
      c.fillStyle=tone([124,90,66],0.5); c.fillRect(win.x-1,win.y+win.h+0.6,win.w+2,1.6);
      c.fillStyle=tone([96,150,84],0.9); c.fillRect(win.x-0.6,win.y+win.h-0.6,win.w+1.2,1.4);
      c.fillStyle=tone([226,84,96],1); for (let k=0;k<3;k++) c.fillRect(win.x+0.6+k*2.3,win.y+win.h-1.1,1.1,1.1);
    }
  }
  const door=b.door;
  c.fillStyle=frame; c.fillRect(door.x-0.8,door.y-0.8,door.w+1.6,door.h+0.8);
  c.fillStyle=tone(b.trim,0.42); c.fillRect(door.x,door.y,door.w,door.h);
  c.fillStyle='rgba(255,255,255,0.14)'; c.fillRect(door.x+1.2,door.y+1.4,door.w-2.4,4.6);
  c.fillStyle=tone([236,200,120],0.9); c.fillRect(door.x+door.w-2,door.y+door.h*0.55,0.9,0.9);
  c.fillStyle=tone([226,216,198],0.9); c.fillRect(door.x-1.5,b.y-0.8,door.w+3,1.6);
}
function drawShop(c,b) {
  const {x,y,w,h}=b;
  c.fillStyle=tone(b.wall,0.5); c.fillRect(x,y-h,w,h);
  hipRoof(c,b,b.rc);
  c.fillStyle=tone(b.shop.color,0.5); c.fillRect(x,y-h+1.7,3,h-1.7); c.fillRect(x+w-3,y-h+1.7,3,h-1.7);
  c.fillStyle=tone(b.wall,0.28); c.fillRect(x,y-2,w,2);
}
function drawTower(c,b) {
  const L=TOWN.light, {x,y,w,h}=b, cx=x+w/2, stone=[234,224,206], by=y-h, sy=by-21.5, cap=[84,140,134];
  quad(c,x,y,x+w,y,x+w-2,by,x+2,by,tone(stone,0.52));
  quad(c,L.side>0 ? x : x+w-7,y,L.side>0 ? x+7 : x+w,y,L.side>0 ? x+8.6 : x+w-2,by,L.side>0 ? x+2 : x+w-8.6,by,'rgba(26,32,84,0.12)');   // the side away from the sun
  c.fillStyle=tone(stone,0.8); c.fillRect(x-0.4,y-h*0.42,w+0.8,1.6);
  c.fillStyle=tone(stone,0.3); c.fillRect(x,y-2.4,w,2.4);
  c.fillStyle=tone([98,70,56],0.5); c.beginPath(); c.roundRect(cx-4.2,y-13,8.4,13,[4.2,4.2,0,0]); c.fill();
  c.fillStyle=tone([64,76,104],0.6); c.fillRect(cx-1.2,y-h*0.36,2.4,7);
  disc(c,cx,y-h*0.68,8.2,tone([86,96,124],0.6)); disc(c,cx,y-h*0.68,6.9,css(blend(lit([252,248,238],0.75),[255,238,190],L.lamp*0.75)));
  c.fillStyle=tone([86,96,124],0.6); for (let k=0;k<12;k++) { const a=k*Math.PI/6; c.fillRect(cx+Math.sin(a)*5.7-0.35,y-h*0.68-Math.cos(a)*5.7-0.35,0.7,0.7); }
  c.fillStyle=tone(stone,0.56); c.fillRect(x-2,by-20,w+4,20);
  c.fillStyle=tone(stone,0.85); c.fillRect(x-3.6,by-1.4,w+7.2,2.4); c.fillRect(x-3.6,sy,w+7.2,2.4);
  c.fillStyle=tone([44,50,76],0.42); c.beginPath(); c.roundRect(cx-7,by-17.4,14,16,[7,7,0,0]); c.fill();
  quad(c,x-3.6,sy,cx,sy,cx,sy-30,cx,sy-30,tone(cap,L.expL)); quad(c,cx,sy,x+w+3.6,sy,cx,sy-30,cx,sy-30,tone(cap,L.expR));
  c.strokeStyle=tone([80,76,80],0.6); c.lineWidth=0.8; c.beginPath(); c.moveTo(cx,sy-30); c.lineTo(cx,sy-36); c.stroke(); disc(c,cx,sy-36.5,1.3,tone([240,200,110],1));
}
function drawThing(c,o) {
  const L=TOWN.light, {x,y}=o;
  if (o.kind==='house') return drawHouse(c,o);
  if (o.kind==='shop') return drawShop(c,o);
  if (o.kind==='tower') return drawTower(c,o);
  if (o.kind==='tree' || o.kind==='cypress') {
    const r=o.r, month=world.date.getMonth(), autumn=month>=8 && month<=10 && o.tint<0.55, blossom=month>=2 && month<=3 && o.tint<0.25;
    if (o.kind==='cypress') {
      c.fillStyle=tone([52,98,78],0.5); c.beginPath(); c.ellipse(x,y-r*1.5,r*0.42,r*1.5,0,0,6.3); c.fill();
      c.fillStyle=tone([84,136,98],0.95); c.beginPath(); c.ellipse(x+L.side*r*0.1,y-r*1.6,r*0.22,r*1.2,0,0,6.3); c.fill(); return;
    }
    const tones=autumn ? [[150,84,46],[214,128,58],[240,176,84]] : blossom ? [[170,110,130],[236,170,190],[250,214,224]] : [[58,108,74],[92+o.tint*18,148,84],[140,188,104]];
    c.strokeStyle=tone([112,86,66],0.5); c.lineWidth=1.6; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y-r); c.stroke();
    disc(c,x,y-r*1.3,r,tone(tones[0],0.45)); disc(c,x+L.side*r*0.2,y-r*1.46,r*0.74,tone(tones[1],0.95)); disc(c,x+L.side*r*0.36,y-r*1.66,r*0.38,tone(tones[2],1.15));
    return;
  }
  if (o.kind==='lamp') {
    c.strokeStyle=tone([52,58,76],0.5); c.lineWidth=1; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y-o.h+2); c.stroke();
    c.fillStyle=tone([52,58,76],0.5); c.fillRect(x-1.3,y-1.2,2.6,1.2); c.fillRect(x-2,y-o.h-1.6,4,1);
    disc(c,x,y-o.h+0.6,1.7,tone([236,232,214],0.8)); return;
  }
  if (o.kind==='pole') {
    c.strokeStyle=tone([52,58,76],0.5); c.lineWidth=1.1; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y-o.h); c.lineTo(x-6,y-o.h); c.moveTo(x,y-o.h+3); c.lineTo(x+3.4,y-o.h+3); c.lineTo(x+3.4,y-o.h+4.4); c.stroke();
    disc(c,x+3.4,y-o.h+5.6,1.6,tone([236,232,214],0.8)); return;
  }
  if (o.kind==='depot') {
    c.fillStyle=tone([206,152,124],0.5); c.fillRect(x,y-o.h,o.w,o.h); hipRoof(c,o,ROOFS[3]);
    c.fillStyle=tone([50,46,58],0.4); c.beginPath(); c.roundRect(x+10,y-22,30,22,[9,9,0,0]); c.fill();
    c.fillStyle=tone([250,244,232],0.6); c.fillRect(x+46,y-23,20,7); c.fillStyle=tone([60,64,84],0.6); c.font='700 4.6px Inter,system-ui,sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('TRAM',x+56,y-19.3);
    c.fillStyle=tone([70,90,116],0.8); c.fillRect(x+49,y-12,6,7); c.fillRect(x+58,y-12,6,7); return;
  }
  if (o.kind==='shelter') {
    c.strokeStyle=tone([60,66,86],0.5); c.lineWidth=1; c.beginPath(); c.moveTo(x+2,y); c.lineTo(x+2,y-o.h); c.moveTo(x+o.w-2,y); c.lineTo(x+o.w-2,y-o.h); c.stroke();
    c.fillStyle=tone([200,220,226],0.6,0.7); c.fillRect(x+2,y-o.h+2,o.w-4,o.h-6);
    quad(c,x-2,y-o.h+1,x+o.w+2,y-o.h+1,x+o.w,y-o.h-5,x,y-o.h-5,tone(ROOFS[4],L.expTop));
    c.fillStyle=tone([140,104,74],0.6); c.fillRect(x+6,y-4.4,o.w-12,1.4); return;
  }
  if (o.kind==='windmill') {
    const cx=x+o.w/2; quad(c,x,y,x+o.w,y,x+o.w-4,y-o.h,x+4,y-o.h,tone([248,244,236],0.55));
    c.fillStyle=tone([110,84,70],0.5); c.beginPath(); c.arc(cx,y-o.h,5.6,Math.PI,0); c.fill();
    c.fillStyle=tone([98,70,56],0.5); c.fillRect(cx-2.4,y-9,4.8,9); c.fillStyle=tone([70,90,116],0.8); c.fillRect(cx-1.6,y-24,3.2,4.4); return;
  }
  if (o.kind==='lighthouse') {
    const cx=x+o.w/2; quad(c,x,y,x+o.w,y,x+o.w-3,y-o.h,x+3,y-o.h,tone([250,246,240],0.55));
    for (const k of [0.2,0.56]) { const k2=k+0.18; quad(c,x+3*k,y-o.h*k,x+o.w-3*k,y-o.h*k,x+o.w-3*k2,y-o.h*k2,x+3*k2,y-o.h*k2,tone([206,76,64],0.55)); }
    c.fillStyle=tone([60,66,86],0.5); c.fillRect(x+0.5,y-o.h-1.6,o.w-1,1.8);
    c.fillStyle=css(blend(lit([200,220,230],0.8),[255,240,190],L.lamp)); c.fillRect(cx-3,y-o.h-8.4,6,7);
    quad(c,cx-4.4,y-o.h-8.4,cx+4.4,y-o.h-8.4,cx,y-o.h-14,cx,y-o.h-14,tone([206,76,64],L.expTop));
    c.fillStyle=tone([98,70,56],0.5); c.fillRect(cx-2,y-7,4,7); return;
  }
  if (o.kind==='stall') {
    c.strokeStyle=tone([124,96,72],0.5); c.lineWidth=0.9; c.beginPath(); c.moveTo(x+1.5,y); c.lineTo(x+1.5,y-o.h); c.moveTo(x+o.w-1.5,y); c.lineTo(x+o.w-1.5,y-o.h); c.stroke();
    c.fillStyle=tone([150,112,80],0.6); c.fillRect(x+1,y-6,o.w-2,2.2);
    for (let k=0;k<5;k++) disc(c,x+5+k*5.4,y-7,1.5,tone([[226,84,70],[240,186,70],[110,170,90],[236,140,60],[170,90,150]][k],1));
    for (let k=0;k<8;k++) quad(c,x-2+k*(o.w+4)/8,y-o.h+3.4,x-2+(k+1)*(o.w+4)/8,y-o.h+3.4,x+1+(k+1)*(o.w-2)/8,y-o.h-3.4,x+1+k*(o.w-2)/8,y-o.h-3.4,tone(k%2 ? [250,244,232] : o.color,L.expTop));
    return;
  }
  if (o.kind==='fountain') {
    const cx=x+o.w/2;
    c.fillStyle=tone([226,216,198],0.6); c.beginPath(); c.ellipse(cx,y,11,4.4,0,0,6.3); c.fill(); c.fillRect(cx-11,y-2.6,22,2.6);
    c.fillStyle=tone([236,228,212],0.95); c.beginPath(); c.ellipse(cx,y-2.6,11,4.4,0,0,6.3); c.fill();
    c.fillStyle=css(blend(lit([110,180,200],0.9),L.mid,0.35)); c.beginPath(); c.ellipse(cx,y-2.6,9,3.3,0,0,6.3); c.fill();
    c.fillStyle=tone([226,216,198],0.6); c.fillRect(cx-1.1,y-10,2.2,8); c.beginPath(); c.ellipse(cx,y-10,4,1.5,0,0,6.3); c.fill();
  }
}
function castShadow(c,o) {
  const S=TOWN.light.shadow;
  if (o.kind==='tree' || o.kind==='cypress') { const hgt=o.r*(o.kind==='tree' ? 1.5 : 2.2); c.beginPath(); c.ellipse(o.x+S.ox*hgt*0.6,o.y+S.oy*hgt*0.6,o.r*(o.kind==='tree' ? 1 : 0.5)+Math.abs(S.ox)*hgt*0.5,o.r*0.4,0,0,6.3); c.fill(); return; }
  if (o.kind==='lamp' || o.kind==='pole') { c.beginPath(); c.moveTo(o.x-0.6,o.y); c.lineTo(o.x+0.6,o.y); c.lineTo(o.x+S.ox*o.h+0.6,o.y+S.oy*o.h); c.lineTo(o.x+S.ox*o.h-0.6,o.y+S.oy*o.h); c.fill(); return; }
  if (o.kind==='fountain') return;
  const hgt=o.kind==='stall' ? o.h : o.h+(o.kind==='tower' ? 30 : 9), d=o.kind==='stall' ? 5 : 11, ox=S.ox*hgt, oy=S.oy*hgt, x=o.x, y=o.y, w=o.w;
  c.beginPath();
  if (ox>=0) { c.moveTo(x,y-d); c.lineTo(x+w,y-d); c.lineTo(x+w+ox,y-d+oy); c.lineTo(x+w+ox,y+oy); c.lineTo(x+ox,y+oy); c.lineTo(x,y); }
  else { c.moveTo(x+w,y-d); c.lineTo(x,y-d); c.lineTo(x+ox,y-d+oy); c.lineTo(x+ox,y+oy); c.lineTo(x+w+ox,y+oy); c.lineTo(x+w,y); }
  c.fill();
}
/* Work in progress at the next building site */
function drawScaffold(c,site) {
  const {x,y,w,h}=site, water=y>545;
  c.fillStyle=tone([214,190,160],0.5); if (!water) c.fillRect(x+2,y-h*0.45,w-4,h*0.45);
  c.strokeStyle=tone([176,136,92],0.75); c.lineWidth=0.9; c.beginPath();
  for (let px=x;px<=x+w+0.1;px+=w/Math.max(2,Math.round(w/11))) { c.moveTo(px,y+(water ? 6 : 0)); c.lineTo(px,y-h-3); }
  for (let k=1;k<=Math.max(2,Math.round(h/11));k++) { const py=y-(h+3)*k/Math.max(2,Math.round(h/11)); c.moveTo(x-1.5,py); c.lineTo(x+w+1.5,py); }
  c.moveTo(x,y); c.lineTo(x+w*0.5,y-h-3); c.stroke();
  if (!water) { c.fillStyle=tone([198,112,84],0.7); c.fillRect(x+w+3,y-3.4,7,3.4); c.fillStyle=tone([226,206,160],0.8); c.beginPath(); c.moveTo(x-11,y); c.lineTo(x-6.5,y-4.4); c.lineTo(x-2,y); c.fill(); }
}
function stairs(c,x,y0,y1,w) {
  c.fillStyle=tone([226,214,192],0.85); c.fillRect(x,y0,w,y1-y0);
  c.fillStyle='rgba(30,30,70,0.16)'; for (let y=y0+2;y<y1;y+=3) c.fillRect(x,y,w,0.8);
  c.fillStyle=tone([196,184,166],0.6); c.fillRect(x-1,y0,1,y1-y0); c.fillRect(x+w,y0,1,y1-y0);
}
function paintRow(layer) {
  const T=TOWN, c=layer.ctx, V=T.view, L=T.light, row=layer.name, x0=V.x0-12, x1=V.x1+12, rand=townRandom(row.charCodeAt(0)*17);
  const grass=[[140,178,112],[130,176,100],[122,172,92],[120,170,90]]['ABCD'.indexOf(row)], pave=[230,218,196], things=T.rows[row].filter(townHas);
  T.haze=TOWN_HAZE[row];
  /* Ground */
  if (row==='D') {
    c.fillStyle=tone(grass,0.85); c.fillRect(x0,444,748-x0,60);
    c.fillStyle=tone([204,190,170],0.5); c.fillRect(x0,444,748-x0,15);
    c.fillStyle='rgba(30,30,70,0.1)'; for (let x=Math.floor(x0/14)*14;x<748;x+=14) c.fillRect(x,446,0.7,13); c.fillRect(x0,451.5,748-x0,0.7);
    c.fillStyle=tone([240,230,212],0.95); c.fillRect(x0,443,748-x0,2.2);
    c.fillStyle=tone(pave,0.88); c.fillRect(x0,500,748-x0,40);
    if (T.built>=5) { c.fillRect(354,459,168,45); c.fillStyle='rgba(30,30,70,0.07)'; for (let x=360;x<522;x+=12) c.fillRect(x,459,0.7,80); for (let y=468;y<540;y+=9) c.fillRect(354,y,168,0.7); }
    stairs(c,340,444,500,12); stairs(c,524,444,500,10);
    c.fillStyle=tone([244,236,220],1); c.fillRect(x0,538.4,748-x0,2.6);
    c.fillStyle=tone([188,174,156],0.42); c.fillRect(x0,541,748-x0,11);
    c.fillStyle='rgba(30,30,70,0.12)'; for (let x=Math.floor(x0/18)*18;x<748;x+=18) c.fillRect(x,541,0.8,11);
    c.fillStyle=tone([60,66,86],0.5); for (let x=Math.floor(x0/60)*60+30;x<740;x+=60) { c.fillRect(x-1.2,535.6,2.4,3.2); }
    const dip=c.createLinearGradient(0,551,0,580); dip.addColorStop(0,'rgba(8,26,48,0.42)'); dip.addColorStop(1,'rgba(8,26,48,0)'); c.fillStyle=dip; c.fillRect(x0,551,748-x0,29);
    /* The east bank across the inlet */
    bandPath(c,'bank',812,x1); c.fillStyle=tone(grass,0.85); c.fill();
    c.save(); c.clip(); c.strokeStyle=tone([226,212,178],0.9); c.lineWidth=7; c.beginPath(); for (let x=806;x<=x1;x+=6) c.lineTo(x,TOWN_LOWS.bank(x)); c.stroke(); c.restore();
    c.fillStyle=tone([150,150,150],0.6); for (const [rx,ry,rr] of [[818,503,4],[826,522,5],[840,541,4.4],[872,546,3.6],[960,547,4.6],[1030,546,3.4]]) { c.beginPath(); c.ellipse(rx,ry,rr,rr*0.62,0,0,6.3); c.fill(); }
    if (T.built>=4) { c.strokeStyle=tone(pave,0.9); c.lineWidth=7; c.lineCap='round'; c.beginPath(); c.moveTo(822,513); c.quadraticCurveTo(880,520,x1,519); c.stroke(); }
    if (T.built>=3) {                                    // the bridge: far parapet, deck, then the near face with its arch
      const stone=[226,214,192];
      c.strokeStyle=tone(stone,0.6); c.lineWidth=3; c.lineCap='butt'; c.beginPath(); c.moveTo(742,513); c.quadraticCurveTo(783,499,824,507); c.stroke();
      c.strokeStyle=tone(pave,0.92); c.lineWidth=8; c.beginPath(); c.moveTo(740,520); c.quadraticCurveTo(783,506,826,514); c.stroke();
      c.fillStyle=tone(stone,0.5); c.beginPath(); c.moveTo(740,524); c.quadraticCurveTo(783,510,826,518); c.lineTo(826,551); c.lineTo(808,551); c.ellipse(784,551,24,24,0,0,Math.PI,true); c.lineTo(740,551); c.closePath(); c.fill();
      c.strokeStyle=tone([244,236,220],1); c.lineWidth=2; c.beginPath(); c.moveTo(740,523); c.quadraticCurveTo(783,509,826,517); c.stroke();
      c.strokeStyle='rgba(30,30,70,0.2)'; c.lineWidth=1.2; c.beginPath(); c.arc(784,551,25.6,Math.PI,0); c.stroke();
    }
    if (T.built>=7) {                                    // the pier runs out from the quay towards the viewer
      c.fillStyle=tone([92,72,58],0.4); for (const py of [560,578,596]) { c.fillRect(260,py,2.2,9); c.fillRect(276,py,2.2,9); }
      c.fillStyle=tone([186,150,112],0.85); c.fillRect(259,540,20,58);
      c.fillStyle='rgba(30,20,40,0.16)'; for (let y=544;y<598;y+=4) c.fillRect(259,y,20,0.7);
      c.fillStyle=tone([150,116,84],0.5); c.fillRect(259,597,20,2.4);
    }
  } else {
    bandPath(c,row,x0,x1); c.fillStyle=tone(grass,0.85); c.fill();
    c.save(); c.clip();
    for (let i=0;i<Math.round((x1-x0)/9);i++) {         // tufts break up the flat green
      const x=mix(x0,x1,rand()), y=TOWN_TOPS[row](x)+rand()*100; c.fillStyle=rand()<0.5 ? 'rgba(255,255,220,0.07)' : 'rgba(20,60,50,0.09)';
      c.beginPath(); c.ellipse(x,y,5+rand()*9,1.6+rand()*2.4,0,0,6.3); c.fill();
    }
    c.strokeStyle=tone([176,206,128],1.05); c.lineWidth=3.4; c.beginPath(); for (let x=x0;x<=x1;x+=6) c.lineTo(x,TOWN_TOPS[row](x)); c.stroke();
    c.restore();
    if (row==='C') {
      c.fillStyle=tone(pave,0.9); c.beginPath(); c.roundRect(x0,399,806-x0,39,[0,8,8,0]); c.fill();
      c.fillStyle=tone([214,204,190],0.82); c.beginPath(); c.roundRect(x0,415,804-x0,23,[0,3,7,0]); c.fill();
      c.fillStyle='rgba(30,30,70,0.14)'; c.fillRect(x0,414.4,804-x0,0.9);
      c.fillStyle=tone([92,96,112],0.6); c.fillRect(x0,428.2,790-x0,0.9); c.fillRect(x0,433.6,790-x0,0.9);
      c.fillStyle=tone([196,182,164],0.5); c.beginPath(); for (let x=748;x<=870;x+=6) c.lineTo(x,Math.max(TOWN_TOPS.C(x),448)); c.lineTo(870,455); c.lineTo(748,455); c.fill();   // embankment at the water
      stairs(c,204,TOWN_TOPS.C(204),400,11);
    } else {
      const from=row==='A' ? 150 : x0, to=row==='A' ? 536 : 636, wide=row==='A' ? 10 : 13;
      c.lineCap='round';
      c.strokeStyle=tone([200,186,166],0.5); c.lineWidth=wide; c.beginPath(); for (let x=from;x<=to;x+=6) c.lineTo(x,rowY(row,x)+7.5); c.stroke();
      c.strokeStyle=tone(pave,0.9); c.beginPath(); for (let x=from;x<=to;x+=6) c.lineTo(x,rowY(row,x)+4.5); c.stroke();
      if (row==='A') { c.fillStyle=tone(pave,0.9); c.beginPath(); c.ellipse(356,rowY('A',356)+7,40,9,0,0,6.3); c.fill(); }
      else stairs(c,356,TOWN_TOPS.B(361),rowY('B',361),10);
    }
  }
  /* Shadows are drawn small and scaled up, which softens their edges. They only land on this terrace. */
  const sc=T.shade.getContext('2d'), k=layer.res*world.dpr*0.25, sw=Math.ceil(layer.canvas.width/4), sh=Math.ceil(layer.canvas.height/4);
  sc.setTransform(1,0,0,1,0,0); sc.clearRect(0,0,sw+2,sh+2); sc.setTransform(k*V.s,0,0,k*V.s,k*(TOWN_PAD+V.ox),k*(V.oy-layer.top)); sc.fillStyle='rgb(14,22,64)';
  for (const o of things) if (o.x>x0-80 && o.x<x1+80) castShadow(sc,o);
  if (row==='D' && T.built>=3) { sc.beginPath(); sc.ellipse(784+L.shadow.ox*8,553,40,3,0,0,6.3); sc.fill(); }
  c.save(); c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='source-atop'; c.globalAlpha=L.shadow.alpha; c.drawImage(T.shade,0,0,sw,sh,0,0,sw*4,sh*4); c.restore();
  for (const o of things) if (o.x>x0-80 && o.x<x1+80) drawThing(c,o);
  if (row==='C') {                                       // the tram wire
    c.strokeStyle=tone([52,58,76],0.5,0.7); c.lineWidth=0.5; c.beginPath(); c.moveTo(x0,403); c.lineTo(790,403); c.stroke();
  }
  const next=STAGES[T.built];
  if (next && next.site[0]===row) drawScaffold(c,townSite(next));
}
function paintFar(layer) {
  const T=TOWN, c=layer.ctx, L=T.light, V=T.view, x0=V.x0-30, x1=V.x1+30;
  T.haze=0;
  const sea=c.createLinearGradient(0,HORIZON,0,HORIZON+340), far=blend(lit([92,166,182],0.9),L.low,0.52), near=blend(lit([28,100,132],0.9),L.mid,0.2);
  sea.addColorStop(0,css(far)); sea.addColorStop(0.3,css(blend(far,near,0.62))); sea.addColorStop(1,css(near));
  c.fillStyle=sea; c.fillRect(x0,HORIZON,x1-x0,V.y1-HORIZON+60);
  const ridge=(fn,fill) => { c.fillStyle=fill; c.beginPath(); c.moveTo(x0,HORIZON+0.5); for (let x=x0;x<=x1;x+=8) c.lineTo(x,HORIZON-Math.max(0,fn(x))); c.lineTo(x1,HORIZON+0.5); c.fill(); };
  T.haze=0.66; ridge(x => 17+13*Math.sin(x*0.0061+0.4)+7*Math.sin(x*0.017+2)+3*Math.sin(x*0.043),tone([112,132,164],0.7));
  T.haze=0.46; ridge(x => (32+18*Math.sin(x*0.004+2.2)+6*Math.sin(x*0.021))*smooth(560,-160,x)+24*Math.exp(-(((x-1030)/90)**2))+11*Math.exp(-(((x-940)/38)**2)),tone([104,134,140],0.7));
  T.haze=0.3; c.fillStyle=tone([250,246,238],0.8); c.fillRect(943,HORIZON-17,2.4,7);
  const mist=c.createLinearGradient(0,HORIZON-16,0,HORIZON+16); mist.addColorStop(0,css(L.low,0)); mist.addColorStop(0.5,css(L.low,0.5)); mist.addColorStop(1,css(L.low,0));
  c.fillStyle=mist; c.fillRect(x0,HORIZON-16,x1-x0,32);
  T.haze=0.2; c.fillStyle=tone([252,250,244],0.9); c.beginPath(); c.moveTo(896,HORIZON+25); c.lineTo(896,HORIZON+14); c.lineTo(902,HORIZON+25); c.fill(); c.fillStyle=tone([90,70,60],0.6); c.fillRect(892,HORIZON+25,11,1.6);
}
/* The foreground: out-of-focus leaves in the lower corners and a soft vignette, as if the model is seen past a plant. */
function paintFront(layer) {
  const c=layer.ctx, w=world.w, h=world.h, u=Math.min(w,h), rand=townRandom(99);
  TOWN.haze=0;
  for (const [cx,n,reach] of [[0,14,u*0.17],[w,7,u*0.1]]) for (let i=0;i<n;i++) {
    const a=rand()*Math.PI/2, d=(0.25+rand()*0.75)*reach, r=u*(0.028+rand()*0.04);
    disc(c,cx+(cx ? -1 : 1)*Math.cos(a)*d*1.5,h+u*0.02-Math.sin(a)*d*0.8,r,tone(i%3 ? [38,78,58] : [70,118,76],0.55,0.94));
  }
  const shade=c.createRadialGradient(w/2,h*0.46,u*0.42,w/2,h*0.46,Math.hypot(w,h)*0.62); shade.addColorStop(0,'rgba(6,10,34,0)'); shade.addColorStop(1,'rgba(6,10,34,0.36)');
  c.fillStyle=shade; c.fillRect(-TOWN_PAD,-TOWN_PAD,w+TOWN_PAD*2,h+TOWN_PAD*2);
}
function paintLayer(layer) {
  const V=TOWN.view, c=layer.ctx, k=layer.res*world.dpr;
  c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,layer.canvas.width,layer.canvas.height);
  if (layer.name==='front') { c.setTransform(k,0,0,k,k*TOWN_PAD,k*TOWN_PAD); paintFront(layer); return; }
  c.setTransform(k*V.s,0,0,k*V.s,k*(TOWN_PAD+V.ox),k*(V.oy-layer.top));
  if (layer.name==='far') paintFar(layer); else paintRow(layer);
}
/* Repaint what the light or the growth has made stale. One layer a frame is enough while the hour is moving. */
function refreshLayers() {
  const T=TOWN, key=Math.round(world.hour*40)+'|'+T.built+'|'+T.rev+'|'+world.date.getMonth(), started=performance.now();
  for (const layer of T.layers) {
    if (layer.key===key) continue;
    const first=!layer.key;
    layer.key=key; paintLayer(layer);
    if (!first && performance.now()-started>5) break;
  }
}

/* ---------- Things that move ---------- */
function glow(c,sprite,x,y,rx,ry,a) { if (a<0.005) return; c.globalAlpha=Math.min(1,a); c.drawImage(sprite,x-rx,y-ry,rx*2,ry*2); }
function glowSprite(rgb) {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'), g=c.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,css(rgb,1)); g.addColorStop(0.18,css(rgb,0.55)); g.addColorStop(0.5,css(rgb,0.16)); g.addColorStop(1,css(rgb,0));
  c.fillStyle=g; c.fillRect(0,0,96,96); return canvas;
}
function drawSky(c,t) {
  const T=TOWN, L=T.light, V=T.view, w=world.w, h=world.h, hy=V.oy+HORIZON*V.s, u=Math.min(w,h)/900;
  const sky=c.createLinearGradient(0,0,0,hy); sky.addColorStop(0,css(L.top)); sky.addColorStop(0.62,css(L.mid)); sky.addColorStop(1,css(L.low));
  c.fillStyle=sky; c.fillRect(0,0,w,hy+6);
  if (L.night>0.03) for (const star of T.stars) {
    const a=L.night*(REDUCED ? 0.8 : 0.62+0.38*Math.sin(t*star.sp+star.ph))*Math.min(1,star.r);
    c.fillStyle=`rgba(236,240,255,${a})`; c.fillRect(star.x*w,star.y*hy*0.96,star.r,star.r);
  }
  /* Sun and moon follow the hour across the sky */
  const phi=Math.PI*(world.hour-6)/12, sunX=w*(0.06+0.88*(world.hour-6)/12), sunY=hy-Math.sin(phi)*(hy-h*0.09)+8*u;
  T.sunX=(sunX-V.ox)/V.s;
  if (L.raw>-0.2) {
    c.globalCompositeOperation='lighter'; glow(c,T.sprites.sun,sunX,sunY,150*u*(1.5-L.high*0.5),150*u*(1.5-L.high*0.5),0.7*smooth(-0.2,0.05,L.raw)); c.globalCompositeOperation='source-over'; c.globalAlpha=1;
    disc(c,sunX,sunY,17*u,css(blend([255,186,120],[255,252,238],L.high)));
  }
  if (L.night>0.03) {
    const m=((world.hour+6)%24)/12, moonX=w*(0.1+0.8*m), moonY=hy-Math.sin(Math.PI*m)*(hy-h*0.12)+6*u;
    T.moonX=(moonX-V.ox)/V.s;
    c.globalCompositeOperation='lighter'; glow(c,T.sprites.white,moonX,moonY,90*u,90*u,0.3*L.night); c.globalCompositeOperation='source-over';
    c.globalAlpha=L.night; c.fillStyle='#eef0f8'; c.beginPath(); c.arc(moonX,moonY,13*u,-1.9,1.9+Math.PI*0.21); c.arc(moonX-7*u,moonY-3.4*u,12.6*u,1.36,-1.2,true); c.fill(); c.globalAlpha=1;
  }
  /* Clouds drift very slowly */
  const cloud=blend(blend([255,214,196],[255,255,255],L.high),[34,44,82],L.night), under=blend(cloud,L.mid,0.4);
  for (const cl of T.clouds) {
    const cx=((cl.x+(REDUCED ? 0 : t*0.0011*cl.sp))%1.5-0.25)*w, cy=hy*cl.y*0.82, s=cl.s*u*1.5;
    for (const pass of [0,1]) {
      c.fillStyle=css(pass ? cloud : under,0.92); c.beginPath();
      for (const [px,py,pr] of cl.puffs) { c.moveTo(cx+px*s+pr*s,cy+py*s-pass*2.2*s); c.arc(cx+px*s,cy+py*s-pass*2.2*s,pr*s,0,6.3); }
      c.roundRect(cx-46*s,cy-6*s-pass*2.2*s,92*s,11*s,5.5*s); c.fill();
    }
  }
}
function liveFar(c,t) {
  const T=TOWN, L=T.light;
  /* Glitter on the sea under a low sun or the moon */
  const moonlit=L.night>0.5, strength=moonlit ? 0.4*L.night : smooth(0.6,0.2,L.raw)*smooth(-0.12,0.03,L.raw), gx=moonlit ? T.moonX : T.sunX;
  if (strength>0.02) {
    c.fillStyle=css(moonlit ? [220,228,255] : L.sunTint);
    for (let i=0;i<30;i++) {
      const r1=(i*0.618)%1, r2=(i*0.377+0.2)%1, y=HORIZON+3+r1*r1*150, spread=5+(y-HORIZON)*0.3, len=3+r1*9;
      c.globalAlpha=strength*(REDUCED ? 0.6 : 0.5+0.5*Math.sin(t*(0.6+r2)+i*2.1))*(1-r1*0.5);
      c.fillRect(gx+(r2-0.5)*2*spread-len/2,y,len,1);
    }
    c.globalAlpha=1;
  }
  if (T.balloon) drawBalloon(c,t);
  /* Fireworks: rockets climb from behind the hill, then burst */
  if (T.rockets.length || T.bursts.length) {
    c.globalCompositeOperation='lighter'; c.lineCap='round';
    for (const rocket of T.rockets) { const k=rocket.t/rocket.dur, y=mix(rocket.y0,rocket.y1,1-(1-k)*(1-k)); c.strokeStyle='rgba(255,220,170,0.8)'; c.lineWidth=1; c.beginPath(); c.moveTo(rocket.x,y+7*(1-k)+1); c.lineTo(rocket.x,y); c.stroke(); }
    for (const burst of T.bursts) {
      const a=burst.t, fade=Math.max(0,1-a/burst.life)**1.4;
      glow(c,T.sprites.white,burst.x,burst.y,80,80,Math.max(0,0.45-a)*0.9); c.globalAlpha=fade;
      c.strokeStyle=css(burst.color); c.lineWidth=1.5; c.beginPath();
      for (const [ax,ay,sp] of burst.parts) { const d0=sp*(1-Math.exp(-2.3*Math.max(0,a-0.16)))/2.3, d1=sp*(1-Math.exp(-2.3*a))/2.3, drop=6*a*a; c.moveTo(burst.x+ax*d0,burst.y+ay*d0+drop*0.8); c.lineTo(burst.x+ax*d1,burst.y+ay*d1+drop+0.01); }
      c.stroke();
      c.fillStyle='#fff'; c.globalAlpha=fade*0.8; for (const [ax,ay,sp] of burst.parts) { const d1=sp*(1-Math.exp(-2.3*a))/2.3; c.fillRect(burst.x+ax*d1-0.6,burst.y+ay*d1+6*a*a-0.6,1.2,1.2); }
    }
    c.globalCompositeOperation='source-over'; c.globalAlpha=1;
  }
}
function drawBalloon(c,t) {
  const T=TOWN, L=T.light, b=T.balloon, V=T.view, x=mix(V.x0-40,V.x1+40,b.t/b.dur), y=b.y+(REDUCED ? 0 : Math.sin(t*0.45)*3)-18*Math.sin(Math.PI*b.t/b.dur);
  T.haze=0.12;
  c.save(); c.translate(x,y); c.scale(0.95,0.95);
  c.strokeStyle=tone([90,70,60],0.6); c.lineWidth=0.6; c.beginPath(); c.moveTo(-4,21); c.lineTo(-3,29); c.moveTo(4,21); c.lineTo(3,29); c.stroke();
  c.fillStyle=tone([150,104,70],0.6); c.fillRect(-3.6,29,7.2,5);
  c.beginPath(); c.moveTo(-4.4,22); c.bezierCurveTo(-25,6,-23,-23,0,-23); c.bezierCurveTo(23,-23,25,6,4.4,22); c.closePath();
  c.fillStyle=tone([214,84,70],L.expTop); c.fill(); c.save(); c.clip();
  c.fillStyle=tone([250,240,220],L.expTop); c.beginPath(); c.ellipse(0,0,13.5,26,0,0,6.3); c.fill();
  c.fillStyle=tone([232,166,62],L.expTop); c.beginPath(); c.ellipse(0,0,5.6,26,0,0,6.3); c.fill();
  const round=c.createLinearGradient(-22,0,22,0); round.addColorStop(L.side>0 ? 0 : 1,'rgba(20,24,70,0.22)'); round.addColorStop(0.5,'rgba(20,24,70,0)'); c.fillStyle=round; c.fillRect(-26,-26,52,52);
  c.restore();
  const flame=L.night*(0.5+0.5*Math.sin(t*0.8));
  if (flame>0.02) { c.globalCompositeOperation='lighter'; glow(c,T.sprites.warm,0,6,26,30,flame*0.6); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
  c.restore(); T.haze=0;
}
function drawPerson(c,p,t) {
  const L=TOWN.light, x=p.x, y=p.y, step=p.moving ? Math.sin(p.walk) : 0, wave=p.wave;
  c.globalAlpha=p.fade;
  c.fillStyle=`rgba(14,22,64,${L.shadow.alpha*0.8})`; c.beginPath(); c.ellipse(x+L.shadow.ox*4,y+0.5+L.shadow.oy*3,3,1.1,0,0,6.3); c.fill();
  c.strokeStyle=tone([58,62,84],0.6); c.lineWidth=1.3; c.lineCap='round'; c.beginPath(); c.moveTo(x-0.9,y-4.2); c.lineTo(x-0.9+step*1.3,y); c.moveTo(x+0.9,y-4.2); c.lineTo(x+0.9-step*1.3,y); c.stroke();
  c.fillStyle=tone(p.coat,0.75); c.beginPath(); c.roundRect(x-2,y-9.4,4,5.8,1.6); c.fill();
  c.strokeStyle=tone(p.coat,0.6); c.lineWidth=1.1; c.beginPath(); c.moveTo(x+1.7,y-8.4); c.lineTo(x+2.6+wave*(1.3+Math.sin(t*7)*0.9),y-4.9-wave*7.4); c.moveTo(x-1.7,y-8.4); c.lineTo(x-2.5,y-5); c.stroke();
  disc(c,x,y-11-wave*0.5,1.8,tone(p.skin,0.8));
  c.fillStyle=tone(p.hair,0.6); c.beginPath(); c.arc(x,y-11.3-wave*0.9,1.85,Math.PI*(1+wave*0.08),0); c.fill();
  if (p.hat) c.fillRect(x-2.6,y-11.6-wave*0.9,5.2,0.8);
  c.globalAlpha=1;
}
function drawShopFront(c,b,t) {
  const T=TOWN, L=T.light, {x,y,w,h}=b, open=T.open[b.shop.id]||0, color=b.shop.color, cx=x+w/2;
  const gx=x+6, gy=y-25, gw=w-27, gh=19, dx=x+w-18, dw=12;
  /* Inside: goods on a shelf, warm when the lamps are on */
  const inside=blend(lit([120,108,104],0.5),[255,222,154],open*(0.3+0.62*L.lamp));
  c.fillStyle=css(inside); c.fillRect(gx,gy,gw,gh); c.fillRect(dx,gy,dw,25);
  for (let k=0;k<5;k++) { c.fillStyle=css(blend(k%2 ? color : blend(color,[250,244,232],0.6),inside,0.25)); c.fillRect(gx+2.4+k*7.6,gy+gh-3.4-(k*5%7),5.2,3.4+(k*5%7)); }
  c.fillStyle=css(blend(lit(color,0.5),inside,0.3)); c.fillRect(dx+1.4,gy+9,dw-2.8,16);
  c.strokeStyle=tone([250,246,238],0.55); c.lineWidth=1; c.strokeRect(gx,gy,gw,gh); c.strokeRect(dx,gy,dw,25.4);
  /* Shutters lift when the app opens */
  const down=1-open;
  if (down>0.01) {
    c.fillStyle=tone([164,170,180],0.5);
    c.fillRect(gx-0.5,gy-0.5,gw+1,(gh+1)*down); c.fillRect(dx-0.5,gy-0.5,dw+1,25.5*down);
    c.fillStyle='rgba(20,24,70,0.16)'; for (let sy=gy+1.4;sy<gy+25*down;sy+=2.2) { if (sy<gy+(gh+0.5)*down) c.fillRect(gx-0.5,sy,gw+1,0.5); c.fillRect(dx-0.5,sy,dw+1,0.5); }
  }
  /* Awning rolls out */
  const ext=2+7*open, n=9;
  for (let k=0;k<n;k++) quad(c,x+3+k*(w-6)/n,y-28,x+3+(k+1)*(w-6)/n,y-28,x+1+(k+1)*(w-2)/n,y-28+ext,x+1+k*(w-2)/n,y-28+ext,tone(k%2 ? [250,244,232] : color,0.65+0.2*open));
  c.fillStyle='rgba(20,24,70,0.14)'; c.fillRect(x+1,y-28+ext,w-2,1.2*open);
  /* The name board and the round sign light up */
  const glowing=open*(0.35+0.65*L.lamp);
  c.fillStyle=css(blend(lit([40,48,68],0.5),blend(color,[30,34,50],0.72),open)); c.fillRect(x+3,y-h+2.6,w-6,8.4);
  c.fillStyle=css(blend(lit([200,196,186],0.5),[255,240,196],glowing)); c.font='700 5.2px Inter,system-ui,sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(b.shop.name,cx,y-h+7.1);
  const my=y-h-9.5;
  c.fillStyle=tone([60,66,86],0.5); c.fillRect(cx-0.6,my+7,1.2,3.4);
  disc(c,cx,my,8.6,css(blend(lit(blend(color,[150,150,150],0.6),0.5),color,0.25+0.75*open*(0.5+0.5*L.lamp))));
  disc(c,cx,my,6.9,css(blend(lit([236,232,224],0.5),[255,250,232],glowing)));
  const path=T.icons[b.shop.id]||(T.icons[b.shop.id]=new Path2D(ICONS[b.shop.id]));
  c.save(); c.translate(cx-5.1,my-5.1); c.scale(0.425,0.425); c.lineWidth=2.1; c.lineCap='round'; c.lineJoin='round'; c.strokeStyle=css(blend(lit(blend(color,[70,70,80],0.5),0.5),blend(color,[30,30,40],0.3),open)); c.stroke(path); c.restore();
  if (glowing>0.4 && L.lamp>0.05) { c.globalCompositeOperation='lighter'; glow(c,T.sprites.warm,cx,my,24,24,(glowing-0.4)*L.lamp*0.75); glow(c,T.sprites.warm,cx,y-8,34,12,(glowing-0.4)*L.lamp*0.5); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
}
function drawTram(c,t) {
  const T=TOWN, L=T.light, tr=T.tram, x=tr.x, y=432.4, dest=T.shops[tr.dest];
  c.fillStyle=`rgba(14,22,64,${L.shadow.alpha})`; c.beginPath(); c.ellipse(x+L.shadow.ox*9,y+1.6,31,3,0,0,6.3); c.fill();
  c.strokeStyle=tone([58,62,80],0.6); c.lineWidth=0.8; c.beginPath(); c.moveTo(x-5,y-22); c.lineTo(x,y-29.2); c.lineTo(x+5,y-22); c.moveTo(x-4,y-29.2); c.lineTo(x+4,y-29.2); c.stroke();
  c.fillStyle=tone([52,124,130],0.64); c.beginPath(); c.roundRect(x-29,y-13.4,58,11.4,[1,1,3.4,3.4]); c.fill();
  c.fillStyle=tone([248,238,214],0.64); c.beginPath(); c.roundRect(x-29,y-21,58,8.6,[3.6,3.6,0,0]); c.fill();
  c.fillStyle=tone([224,210,184],L.expTop); c.beginPath(); c.roundRect(x-27,y-23,54,3,1.5); c.fill();
  c.fillStyle=css(blend(lit([60,84,112],0.8),[255,224,156],L.lamp*0.92)); for (let i=0;i<6;i++) c.fillRect(x-26.4+i*8.95,y-19.4,7.4,6);
  c.fillStyle=tone([248,238,214],0.64); c.fillRect(x-29,y-12.8,58,1);
  c.fillStyle=css(dest ? blend(dest.shop.color,[255,255,255],0.1) : lit([200,200,200],0.5)); c.fillRect(x-5,y-25.6,10,2.6);
  for (const wx of [-19,-12,12,19]) disc(c,x+wx,y-1.6,2.2,tone([38,42,56],0.5));
  if (L.lamp>0.05) { c.globalCompositeOperation='lighter'; glow(c,T.sprites.warm,x,y-15,40,13,L.lamp*0.35); glow(c,T.sprites.warm,x+(tr.v<0 ? -31 : 31),y-6,12,6,L.lamp*0.6); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
}
function drawBoat(c,boat,t) {
  const L=TOWN.light, bob=REDUCED ? 0 : Math.sin(t*0.7+boat.ph);
  c.save(); c.translate(boat.x,boat.y+bob*0.6); c.rotate(bob*0.016);
  c.fillStyle='rgba(8,26,48,0.24)'; c.beginPath(); c.ellipse(0,3.6,12,2.4,0,0,6.3); c.fill();
  c.fillStyle=tone(boat.color,0.6); c.beginPath(); c.moveTo(-11,-3); c.lineTo(11,-3); c.lineTo(7.4,2.4); c.lineTo(-7.4,2.4); c.closePath(); c.fill();
  c.fillStyle=tone(blend(boat.color,[255,255,255],0.5),1); c.fillRect(-11,-3.6,22,1.4);
  if (boat.kind==='row') { c.fillStyle=tone([150,112,80],0.6); c.fillRect(-4,-3.2,1.4,1.6); c.fillRect(3,-3.2,1.4,1.6); }
  if (boat.kind==='fish') { c.fillStyle=tone([250,246,238],0.6); c.fillRect(-2,-9.6,7,6); c.fillStyle=css(blend(lit([60,84,112],0.8),WARM,L.lamp*0.8)); c.fillRect(-0.8,-8.4,4.6,2.6); c.strokeStyle=tone([90,70,60],0.6); c.lineWidth=0.7; c.beginPath(); c.moveTo(-6,-3); c.lineTo(-6,-15); c.stroke(); }
  if (boat.kind==='mast' || boat.kind==='sail') {
    c.strokeStyle=tone([90,70,60],0.6); c.lineWidth=0.8; c.beginPath(); c.moveTo(0,-3); c.lineTo(0,-27); c.moveTo(0,-6); c.lineTo(9,-6); c.stroke();
    if (boat.kind==='sail') { c.fillStyle=tone([252,248,238],0.9); c.beginPath(); c.moveTo(1,-26); c.lineTo(1,-7); c.lineTo(10,-7); c.fill(); c.fillStyle=tone([232,166,62],0.9); c.beginPath(); c.moveTo(-1,-23); c.lineTo(-1,-7); c.lineTo(-7,-7); c.fill(); }
    else { c.fillStyle=tone([250,244,232],0.8); c.fillRect(0.4,-7.4,8.4,1.6); }
  }
  c.restore();
}
function drawFox(c,t) {
  const T=TOWN, fox=T.fox, L=T.light, x=fox.x, y=531.5, d=fox.dir, run=fox.state==='run', leg=run ? Math.sin(fox.walk) : 0, body=blend(lit([222,116,50],0.9),[222,116,50],0.3), pale=blend(lit([250,240,226],0.9),[250,240,226],0.3);
  c.fillStyle=`rgba(14,22,64,${L.shadow.alpha})`; c.beginPath(); c.ellipse(x,y+0.6,7,1.4,0,0,6.3); c.fill();
  c.save(); c.translate(x,y); c.scale(d,1);
  c.strokeStyle=css(blend(body,[40,30,30],0.5)); c.lineWidth=1.1; c.lineCap='round'; c.beginPath();
  if (run) { c.moveTo(-4,-3); c.lineTo(-4-leg*2,0); c.moveTo(-2.6,-3); c.lineTo(-2.6+leg*2,0); c.moveTo(3,-3); c.lineTo(3+leg*2,0); c.moveTo(4.4,-3); c.lineTo(4.4-leg*2,0); }
  else { c.moveTo(3.4,-3); c.lineTo(3.4,0); c.moveTo(4.6,-3); c.lineTo(4.6,0); }
  c.stroke();
  c.strokeStyle=css(body); c.lineWidth=2.6; c.beginPath(); c.moveTo(-5,-4.4); c.quadraticCurveTo(-9,-5-(run ? leg : Math.sin(t*1.6))*1.2,-11.4,-3.4); c.stroke();
  disc(c,-11.6,-3.4,1.3,css(pale));
  c.fillStyle=css(body); c.beginPath(); if (run) c.ellipse(0,-4.6,6,2.5,0,0,6.3); else c.ellipse(-1,-3.6,4.6,3.3,-0.5,0,6.3); c.fill();
  const hx=6.4, hy=run ? -6.6 : -8;
  disc(c,hx,hy,2.5,css(body)); c.beginPath(); c.moveTo(hx-2.2,hy-1.4); c.lineTo(hx-1.4,hy-5); c.lineTo(hx,hy-2); c.moveTo(hx+0.2,hy-2); c.lineTo(hx+1.6,hy-5); c.lineTo(hx+2.2,hy-1.2); c.fill();
  c.fillStyle=css(pale); c.beginPath(); c.moveTo(hx+1,hy-0.4); c.lineTo(hx+4.4,hy+1); c.lineTo(hx+1,hy+2); c.fill();
  c.restore();
}
function drawStrings(c,row,t) {
  const T=TOWN, L=T.light, lines=row==='C' ? [[[112,404],[222,404],[307.5,404],[390.5,404],[473.5,404],[556.5,404],[646,404],[752,404]],5] : [[[120,521],[200,521],[284,521],[348,521],[398,508],[486,508],[528,521],[630,521],[720,521]],6];
  const [pts,sag]=lines, tones=[[228,70,62],[242,150,60],[248,208,92],[232,112,146]], spots=[];
  c.strokeStyle=tone([60,56,70],0.5,0.8); c.lineWidth=0.4; c.beginPath();
  for (let i=0;i<pts.length-1;i++) {
    const [ax,ay]=pts[i], [bx,by]=pts[i+1], n=Math.max(3,Math.round((bx-ax)/11));
    c.moveTo(ax,ay); c.quadraticCurveTo((ax+bx)/2,(ay+by)/2+sag*2,bx,by);
    for (let k=1;k<n;k++) { const u=k/n; spots.push([mix(ax,bx,u)+(REDUCED ? 0 : Math.sin(t*1.1+ax+k)*0.35),mix(ay,by,u)+sag*4*u*(1-u)+1.6,(i*3+k)%4]); }
  }
  c.stroke();
  for (const [x,y,k] of spots) { c.fillStyle=css(blend(lit(tones[k],0.8),tones[k],0.35+0.65*L.lamp)); c.beginPath(); c.ellipse(x,y,1.5,2,0,0,6.3); c.fill(); }
  if (L.lamp>0.05) { c.globalCompositeOperation='lighter'; for (const [x,y] of spots) glow(c,T.sprites.warm,x,y,6,6,L.lamp*0.42); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
}
/* Everything that changes each frame on one terrace */
function liveRow(c,row,t) {
  const T=TOWN, L=T.light, V=T.view, things=T.rows[row];
  if (row==='C') for (const id in T.shops) drawShopFront(c,T.shops[id],t);
  /* Lit windows */
  for (const b of things) {
    if (b.kind!=='house' || b.lit<0.02 || !townHas(b) || b.x>V.x1 || b.x+b.w<V.x0) continue;
    const only=b.keeper && !b.pin ? b.awake : 1;
    b.wins.forEach((win,i) => {
      const a=b.lit*(i ? only : 1)*(win.main || b.pin ? 1 : 0); if (a<0.02) return;
      c.fillStyle=css(WARM,a); c.fillRect(win.x,win.y,win.w,win.h);
      c.fillStyle=`rgba(120,70,40,${a*0.7})`; c.fillRect(win.x+win.w/2-0.3,win.y,0.6,win.h); c.fillRect(win.x,win.y+win.h*0.45,win.w,0.6);
    });
  }
  /* A door opens and someone steps out to wave */
  for (const visit of T.visits) {
    const b=visit.b; if (b.row!==row) continue;
    const a=visit.t, door=b.door, out=smooth(0.4,1.2,a)*smooth(5,4.2,a);
    c.fillStyle=css(blend([70,50,40],WARM,0.25+0.75*Math.max(L.lamp,b.lit)),smooth(0,0.4,a)*smooth(5.4,4.9,a)); c.fillRect(door.x,door.y,door.w,door.h);
    drawPerson(c,{x:door.x+door.w/2,y:b.y-1+out*5.5,fade:smooth(0.3,0.7,a)*smooth(5.1,4.7,a),wave:smooth(1.2,1.6,a)*smooth(4.2,3.8,a),moving:false,walk:0,coat:b.trim,skin:[240,200,168],hair:[70,50,40],hat:false},t);
  }
  if (row==='A') {
    /* The clock shows the town's hour. The bell swings after a ring. */
    const tw=T.tower, cx=tw.x+tw.w/2, cy=tw.y-tw.h*0.68, hr=world.hour/12*Math.PI*2, mn=(world.hour%1)*Math.PI*2, since=t-T.bell, swing=since<10 ? 0.6*Math.exp(-since*0.45)*Math.sin(since*5.4) : 0;
    c.strokeStyle=css(blend(lit([50,56,80],0.6),[50,40,40],L.lamp)); c.lineCap='round'; c.lineWidth=1; c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx+Math.sin(hr)*3.4,cy-Math.cos(hr)*3.4); c.stroke();
    c.lineWidth=0.7; c.beginPath(); c.moveTo(cx,cy); c.lineTo(cx+Math.sin(mn)*5.3,cy-Math.cos(mn)*5.3); c.stroke();
    c.save(); c.translate(cx,tw.y-tw.h-16.4); c.rotate(swing);
    c.fillStyle=tone([214,160,70],0.8); c.beginPath(); c.moveTo(-1.6,0); c.quadraticCurveTo(-2.4,6,-4.8,9.6); c.lineTo(4.8,9.6); c.quadraticCurveTo(2.4,6,1.6,0); c.fill();
    disc(c,-swing*3,10.4,1.1,tone([120,90,50],0.7)); c.restore();
    const mill=things.find(o => o.kind==='windmill');
    if (townHas(mill)) {
      const mx=mill.x+mill.w/2, my=mill.y-mill.h+1, turn=REDUCED ? 0.5 : t*0.22;
      c.strokeStyle=tone([110,84,70],0.6); c.lineWidth=0.9;
      for (let k=0;k<4;k++) { const a=turn+k*Math.PI/2, ca=Math.cos(a), sa=Math.sin(a); c.beginPath(); c.moveTo(mx,my); c.lineTo(mx+ca*23,my+sa*23); c.stroke(); quad(c,mx+ca*7,my+sa*7,mx+ca*23,my+sa*23,mx+ca*23-sa*4.6,my+sa*23+ca*4.6,mx+ca*7-sa*4.6,my+sa*7+ca*4.6,tone([250,244,232],0.8,0.92)); }
      disc(c,mx,my,1.6,tone([90,70,60],0.6));
    }
  }
  if (T.festival && (row==='C' || row==='D')) drawStrings(c,row,t);
  for (const p of T.people) if (p.row===row && p.fade>0.02) drawPerson(c,p,t);
  if (row==='C') drawTram(c,t);
  if (row==='D') {
    if (T.fox) drawFox(c,t);
    /* Water: slow glints by day, lamp and window light streaking down at night */
    const y0=556, y1=V.y1, shine=blend(L.low,[255,255,255],0.3);
    c.fillStyle=css(shine);
    for (const rip of T.ripples) {
      const x=mix(V.x0,V.x1,(rip.x+(REDUCED ? 0 : t*0.004*rip.sp))%1), y=mix(y0,y1,rip.y);
      c.globalAlpha=(0.1+0.12*(REDUCED ? 0.5 : Math.sin(t*rip.sp+rip.ph)))*(1-L.night*0.6); c.fillRect(x,y,rip.len,0.8);
    }
    c.globalAlpha=1;
    for (const boat of T.boats) if (townHas(boat)) drawBoat(c,boat,t);
    if (L.lamp>0.03) {
      c.globalCompositeOperation='lighter';
      for (const lamp of T.lamps.D) if (townHas(lamp) && lamp.x<748) for (let j=0;j<5;j++)
        glow(c,T.sprites.warm,lamp.x+(REDUCED ? 0 : Math.sin(t*0.9+j*1.7+lamp.x)*1.3),558+j*11,3.4,9,L.lamp*T.dim*(0.5-j*0.07));
      for (const b of things) if (b.kind==='house' && b.lit>0.1 && townHas(b) && b.x<748) for (let j=0;j<3;j++)
        glow(c,T.sprites.warm,b.x+b.w/2+(REDUCED ? 0 : Math.sin(t*0.8+j*2.1+b.x)*1.6),560+j*12,7,9,b.lit*L.night*(0.2-j*0.05));
      for (const burst of T.bursts) if (burst.t<1.4) glow(c,T.sprites.white,burst.x,590,90,44,(1.4-burst.t)*0.16);
      c.globalCompositeOperation='source-over'; c.globalAlpha=1;
    }
    const house=things.find(o => o.kind==='lighthouse');
    if (townHas(house) && L.lamp>0.03) { c.globalCompositeOperation='lighter'; glow(c,T.sprites.white,house.x+house.w/2,house.y-house.h-5,46,46,L.lamp*(REDUCED ? 0.5 : 0.35+0.3*Math.sin(t*0.9))); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
  }
  /* Smoke from a few chimneys */
  for (const puff of T.smoke) if (puff.row===row) { c.globalAlpha=Math.max(0,1-puff.t/8)*0.34*smooth(0,0.8,puff.t); disc(c,puff.x,puff.y,1.6+puff.t*0.8,tone([236,236,242],0.8)); }
  c.globalAlpha=1;
  /* Street lamps and the glow of lit houses. Lamps dim on battery. */
  if (L.lamp>0.02) {
    const power=L.lamp*T.dim;
    for (const lamp of T.lamps[row]) if (townHas(lamp)) disc(c,lamp.lx,lamp.ly+(lamp.kind==='pole' ? 5.6 : 0.6),1.7,css(blend([120,110,90],[255,236,186],T.dim),L.lamp));
    c.globalCompositeOperation='lighter';
    for (const lamp of T.lamps[row]) if (townHas(lamp) && lamp.x>V.x0-30 && lamp.x<V.x1+30) { glow(c,T.sprites.warm,lamp.lx,lamp.ly+2,17,17,power*0.8); glow(c,T.sprites.warm,lamp.lx,lamp.kind==='pole' ? lamp.y-4 : lamp.y+1,24,7,power*0.42); }
    for (const b of things) if (b.kind==='house' && b.lit>0.05 && townHas(b)) glow(c,T.sprites.warm,b.x+b.w/2,b.y-b.h*0.5,b.w*0.8,b.h*0.75,b.lit*L.lamp*(b.keeper ? 0.3 : 0.2));
    c.globalCompositeOperation='source-over'; c.globalAlpha=1;
  }
  /* A soft pulse on what was just built */
  for (const site of T.fresh) if (site.row===row) { const u=(t-site.at)/5; c.globalCompositeOperation='lighter'; glow(c,T.sprites.white,site.x+site.w/2,site.y-site.h/2,site.w*1.2+20,site.h+26,Math.sin(Math.PI*clamp(u,0,1))*0.5); c.globalCompositeOperation='source-over'; c.globalAlpha=1; }
}
/* Pigeons and paper lanterns float in front of every terrace */
function drawFlyers(c,t) {
  const T=TOWN, L=T.light, V=T.view;
  c.save(); c.translate(V.ox,V.oy); c.scale(V.s,V.s); T.haze=0.08;
  const body=tone([232,234,240],0.8), wing=tone([120,126,146],0.7);
  for (const bird of T.pigeons) {
    const fly=bird.fly; let x=bird.x, y=bird.y, k=0;
    if (fly) {
      const u=(t-fly.at)/fly.dur; k=smooth(0,0.16,u)*smooth(1,0.8,u);
      const a=fly.ph+u*fly.turns; x=mix(bird.x,fly.cx+Math.cos(a)*fly.rx,k); y=mix(bird.y,fly.cy+Math.sin(a)*fly.ry,k);
      if (REDUCED) { c.globalAlpha=1-k; x=bird.x; y=bird.y; k=0; }
    }
    if (k>0.03) {
      const flap=Math.sin(t*13+bird.ph)*2.6;
      c.strokeStyle=wing; c.lineWidth=1.3; c.lineCap='round'; c.beginPath(); c.moveTo(x-4.4,y-flap); c.lineTo(x,y); c.lineTo(x+4.4,y-flap); c.stroke(); disc(c,x,y,1.3,body);
    } else { c.fillStyle=body; c.beginPath(); c.ellipse(x,y-1.2,1.9,1.3,0,0,6.3); c.fill(); disc(c,x+1.5,y-2.4,0.9,wing); }
    c.globalAlpha=1;
  }
  if (T.floats.length) {
    for (const f of T.floats) { c.globalAlpha=smooth(0,2,f.t)*smooth(-60,40,f.y-V.y0); c.fillStyle=css(blend([255,170,80],[255,226,150],0.5)); c.beginPath(); c.roundRect(f.x-2.2,f.y-3,4.4,5.6,[2,2,0.8,0.8]); c.fill(); }
    c.globalCompositeOperation='lighter'; for (const f of T.floats) glow(c,T.sprites.warm,f.x,f.y,11,11,smooth(0,2,f.t)*smooth(-60,40,f.y-V.y0)*0.6); c.globalCompositeOperation='source-over'; c.globalAlpha=1;
  }
  c.restore(); T.haze=0;
}
/* The lantern that floats under the pointer */
function drawLantern(c,t,dt) {
  const T=TOWN, L=T.light, ln=T.lantern, p=world.pointer, want=p.inside ? 1 : 0;
  ln.on+=(want-ln.on)*Math.min(1,dt*4);
  if (p.inside) { const tx=p.x, ty=p.y+34; if (!ln.set || REDUCED) { ln.x=tx; ln.y=ty; ln.set=true; } else { ln.x+=(tx-ln.x)*Math.min(1,dt*7); ln.y+=(ty-ln.y)*Math.min(1,dt*7); } }
  if (ln.on<0.02) { ln.set=false; return; }
  const x=ln.x+(REDUCED ? 0 : Math.sin(t*1.3)*1.6), y=ln.y+(REDUCED ? 0 : Math.sin(t*1.9)*2.2), r=mix(60,130,L.night);
  c.globalCompositeOperation='lighter'; glow(c,T.sprites.warm,x,y,r,r,ln.on*(0.2+0.5*L.night)); c.globalCompositeOperation='source-over'; c.globalAlpha=ln.on;
  c.strokeStyle='rgba(60,40,30,0.55)'; c.lineWidth=1; c.beginPath(); c.moveTo(p.x,p.y+8); c.quadraticCurveTo((p.x+x)/2,p.y+18,x,y-11); c.stroke();
  const paper=c.createRadialGradient(x,y,1,x,y,11); paper.addColorStop(0,'#fff3c4'); paper.addColorStop(0.6,'#ffc76a'); paper.addColorStop(1,'#ef8f3c');
  c.fillStyle=paper; c.beginPath(); c.roundRect(x-7.5,y-9,15,18,6.5); c.fill();
  c.strokeStyle='rgba(170,80,30,0.4)'; c.lineWidth=0.8; c.beginPath(); for (const k of [-3,3]) { c.moveTo(x-7.5,y+k); c.quadraticCurveTo(x,y+k+1.6,x+7.5,y+k); } c.stroke();
  c.fillStyle='#5a3324'; c.beginPath(); c.roundRect(x-4.5,y-11.4,9,3,1.2); c.roundRect(x-4.5,y+8.4,9,3,1.2); c.fill();
  c.strokeStyle='#c2452f'; c.lineWidth=1.2; c.beginPath(); c.moveTo(x,y+11.4); c.lineTo(x+(REDUCED ? 0 : Math.sin(t*2.1)*1.2),y+18); c.stroke();
  c.globalAlpha=1;
}
function drawTown(t,dt) {
  const T=TOWN, c=T.ctx, V=T.view, P=T.par;
  c.setTransform(world.dpr,0,0,world.dpr,0,0);
  drawSky(c,t);
  for (const layer of T.layers) {
    /* Nearer layers shift more with the pointer. Offsets snap to device pixels so the cached art stays sharp. */
    const ox=Math.round(-P.x*layer.par*world.dpr)/world.dpr, oy=Math.round(-P.y*layer.par*0.3*world.dpr)/world.dpr;
    if (layer.name==='front') drawFlyers(c,t);
    c.drawImage(layer.canvas,-TOWN_PAD+ox,layer.top+oy,layer.cssW,layer.cssH);
    if (layer.name==='front') continue;
    c.save(); c.translate(V.ox+ox,V.oy+oy); c.scale(V.s,V.s);
    T.haze=TOWN_HAZE[layer.name];
    if (layer.name==='far') liveFar(c,t); else liveRow(c,layer.name,t);
    c.restore();
  }
  T.haze=0;
  drawLantern(c,t,dt);
}

/* ---------- Simulation ---------- */
function stepTown(t,dt) {
  const T=TOWN, L=T.light, V=T.view, p=world.pointer, hour=world.hour, hh=hour<4.5 ? hour+24 : hour;
  const px=p.inside && !REDUCED && !TOUCH ? (p.x/world.w-0.5)*2 : 0, py=p.inside && !REDUCED && !TOUCH ? (p.y/world.h-0.5)*2 : 0;
  T.par.x+=(px-T.par.x)*Math.min(1,dt*3); T.par.y+=(py-T.par.y)*Math.min(1,dt*3);
  T.dim+=((townOnBattery() ? 0.28 : 1)-T.dim)*Math.min(1,dt*1.6);
  for (const b of T.houses) { const state=houseState(b,hour); b.awake=state.awake; b.lit+=(state.want-b.lit)*Math.min(1,dt*2.4); }
  for (const shop of SHOPS) { const want=world.apps.running.has(shop.id) ? 1 : 0, now=T.open[shop.id]||0; T.open[shop.id]=clamp(now+Math.sign(want-now)*dt*0.75,0,1); }
  /* The tram eases towards its stop */
  const tr=T.tram, gap=tr.target-tr.x, wantV=Math.sign(gap)*Math.min(REDUCED ? 34 : 52,Math.sqrt(2*30*Math.abs(gap)));
  tr.v+=clamp(wantV-tr.v,-60*dt,60*dt); if (Math.abs(gap)<0.3 && Math.abs(tr.v)<4) { tr.v=0; tr.x=tr.target; } else tr.x+=tr.v*dt;
  /* People: out by day, home at night. Near the pointer they stop, look up and wave. */
  const busy=smooth(5.8,8,hh)*smooth(25,20.5,hh), count=Math.round(9*busy);
  T.people.forEach((person,i) => {
    const active=i<9 ? i<count : T.festival && busy>0.15;
    person.fade+=((active ? 1 : 0)-person.fade)*Math.min(1,dt*0.7);
    if (person.fade<0.02) { if (!active && !REDUCED) person.x=person.tx=mix(person.x0,person.x1,(i*0.37+t*0.01)%1); return; }
    person.y=person.row==='B' ? rowY('B',person.x)+8 : person.row==='C' ? 409.5 : 529;
    const sx=V.ox+person.x*V.s, sy=V.oy+(person.y-7)*V.s, near=p.inside && Math.hypot(sx-p.x,sy-p.y)<88;
    person.wave+=((near ? 1 : 0)-person.wave)*Math.min(1,dt*5);
    person.moving=false;
    if (REDUCED || person.wave>0.15) return;
    if (person.pause>0) { person.pause-=dt; return; }
    const d=person.tx-person.x;
    if (Math.abs(d)<0.6) { person.pause=2+Math.random()*7; person.tx=clamp(person.x+(Math.random()-0.5)*220,person.x0,person.x1); return; }
    person.dir=Math.sign(d); person.x+=person.dir*person.sp*dt; person.walk+=dt*person.sp*1.1; person.moving=true;
  });
  for (const visit of T.visits) visit.t+=dt; T.visits=T.visits.filter(v => v.t<5.5);
  T.fresh=T.fresh.filter(site => t-site.at<5);
  for (const bird of T.pigeons) if (bird.fly && t-bird.fly.at>bird.fly.dur) bird.fly=null;
  /* Chimney smoke in the morning and evening */
  if (!REDUCED && t>T.smokeAt && ((hour>6 && hour<9.5) || (hour>17 && hour<22.5))) {
    T.smokeAt=t+1.5;
    const smokers=T.houses.filter(b => b.smokeAt && b.awake>0.5 && townHas(b) && b.rank<0.34 && b.x>V.x0 && b.x<V.x1);
    if (smokers.length) { const b=smokers[Math.floor(Math.random()*smokers.length)]; T.smoke.push({row:b.row,x:b.smokeAt[0],y:b.smokeAt[1],t:0}); }
  }
  for (const puff of T.smoke) { puff.t+=dt; puff.y-=dt*3.4; puff.x+=dt*(1.4+puff.t*0.3); } T.smoke=T.smoke.filter(puff => puff.t<8);
  stepEvents(t,dt,hour);
}
function stepEvents(t,dt,hour) {
  const T=TOWN, L=T.light, V=T.view, date=world.date, late=hour>=23.5 || hour<4;
  /* Fireworks: on New Year's Eve night and New Year's Day, or from the panel */
  const newYear=(date.getMonth()===11 && date.getDate()===31 && hour>=21) || (date.getMonth()===0 && date.getDate()===1 && (hour<2 || hour>=20));
  if ((newYear || t<T.showUntil) && t>T.rocketAt && T.rockets.length+T.bursts.length<(REDUCED ? 2 : 5)) {
    T.rocketAt=t+(t<T.showUntil ? 0.7+Math.random()*1.3 : 1.6+Math.random()*3);
    T.rockets.push({x:mix(Math.max(V.x0+40,60),Math.min(V.x1-40,940),Math.random()),y0:HORIZON+10,y1:Math.max(V.y0+50,36)+Math.random()*90,t:0,dur:1.1+Math.random()*0.4});
  }
  for (const rocket of T.rockets) {
    rocket.t+=dt; if (rocket.t<rocket.dur) continue;
    const color=[[255,120,100],[255,206,110],[140,220,255],[190,150,255],[150,255,180],[255,160,210]][Math.floor(Math.random()*6)], parts=[], ring=Math.random()<0.3;
    for (let i=0;i<(REDUCED ? 26 : 50);i++) { const a=i/50*Math.PI*2+Math.random()*0.2; parts.push([Math.cos(a),Math.sin(a),ring ? 120 : 50+Math.random()*90]); }
    T.bursts.push({x:rocket.x,y:rocket.y1,t:0,life:2.3,color,parts}); rocket.done=true;
  }
  T.rockets=T.rockets.filter(rocket => !rocket.done);
  for (const burst of T.bursts) burst.t+=dt; T.bursts=T.bursts.filter(burst => burst.t<burst.life);
  /* A balloon on about one morning in four */
  if (!T.balloon && !REDUCED && T.balloonDay!==world.days && hour>7 && hour<9.5 && world.mode!=='lapse') { T.balloonDay=world.days; if (townRandom(world.days*31+5)()<0.27) startBalloon(false); }
  if (T.balloon) { T.balloon.t+=dt; if (T.balloon.t>T.balloon.dur) T.balloon=null; }
  /* A fox on the quay late at night */
  if (!T.fox && !REDUCED && late && t>T.foxAt) { T.foxAt=t+240+Math.random()*420; if (Math.random()<0.6) startFox(false); }
  const fox=T.fox;
  if (fox) {
    if (fox.state==='look') { fox.t-=dt; if (fox.t<=0) fox.state='run'; }
    else {
      fox.x+=fox.dir*24*dt; fox.walk+=dt*13;
      if (!fox.looked && fox.x>fox.stop) { fox.looked=true; fox.state='look'; fox.t=3.6; }
      if (fox.dir>0 && fox.x>736) { fox.dir=-1; fox.state='look'; fox.t=1.6; }          // the quay ends at the inlet, so it turns back
      if (fox.x<V.x0-20) T.fox=null;
    }
  }
  /* Festival: every thirtieth day, or from the panel. Paper lanterns rise at night. */
  const auto=world.days>0 && world.days%30===0;
  T.festival=T.festivalForce ?? auto;
  if (T.festival && !REDUCED && L.night>0.6 && t>T.floatAt && T.floats.length<7) { T.floatAt=t+3.5+Math.random()*4; T.floats.push({x:380+Math.random()*150,y:505,vx:(Math.random()-0.3)*3,sw:Math.random()*6,t:0}); }
  for (const f of T.floats) { f.t+=dt; f.y-=dt*6.5; f.x+=dt*(f.vx+Math.sin(f.t*0.6+f.sw)*1.6); } T.floats=T.floats.filter(f => f.y>V.y0-20);
}
function startBalloon(told) { TOWN.balloon={t:0,dur:REDUCED ? 60 : 95,y:118}; if (told) announce('A hot-air balloon drifts over the bay'); }
function startFox(told) {
  const T=TOWN; T.fox={x:Math.max(T.view.x0-14,-40),dir:1,state:'run',walk:0,stop:300+Math.random()*200,looked:false,t:0};
  if (told) { announce('A fox trots along the quay'); if (T.light.night<0.5) showNotice('A fox trots along the quay. It normally comes out after midnight.',6); }
}
function ringBell() {
  const T=TOWN, t=world.time;
  T.bell=t;
  for (const bird of T.pigeons) bird.fly={at:t+Math.random()*0.5,dur:7+Math.random()*4,ph:Math.random()*6.28,turns:(Math.random()<0.5 ? -1 : 1)*(5+Math.random()*3),cx:356+(Math.random()-0.5)*60,cy:104+(Math.random()-0.5)*30,rx:70+Math.random()*90,ry:22+Math.random()*26};
  announce('The bell rings and the pigeons scatter');
  /* A struck bell: a few partials that are not quite harmonic, each fading at its own rate */
  try {
    const AC=window.AudioContext||window.webkitAudioContext; if (!AC) return;
    const audio=T.audio||(T.audio=new AC()); if (audio.state==='suspended') audio.resume();
    const now=audio.currentTime+0.02, out=audio.createGain(); out.gain.value=0.13; out.connect(audio.destination);
    for (const [ratio,level,decay] of [[0.5,0.45,5.5],[1,1,4],[1.19,0.5,3],[1.5,0.36,2.2],[2,0.42,1.8],[2.51,0.2,1.2],[3.01,0.14,0.9],[4.1,0.08,0.5]]) {
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.type='sine'; osc.frequency.value=370*ratio;
      gain.gain.setValueAtTime(0.0001,now); gain.gain.exponentialRampToValueAtTime(level,now+0.012); gain.gain.exponentialRampToValueAtTime(0.0001,now+decay);
      osc.connect(gain); gain.connect(out); osc.start(now); osc.stop(now+decay+0.1);
    }
  } catch {}
}
function knockHouse(b) {
  const T=TOWN;
  b.pin=!b.pin; T.pins=T.houses.filter(h => h.pin).map(h => h.id); store('pins',T.pins);
  T.visits=T.visits.filter(v => v.b!==b); T.visits.push({b,t:0});
  T.rev++;                                               // the shutters of this house change, so its terrace is repainted
  announce(b.pin ? 'A window lights and someone steps out to wave' : 'Someone steps out to wave. The house goes back to its own hours');
}
function townOnBattery() { const B=TOWN.battery; return B.force ?? (B.api ? !B.api.charging : false); }
function tellBattery() { const on=townOnBattery(); announce(on ? 'On battery. The street lamps dim to save power' : 'Plugged in. The street lamps are back to full'); showNotice(on ? 'On battery: the street lamps dim to save power.' : 'Plugged in: the street lamps are back to full.',5); }
/* The town under a screen point: the nearest terrace wins */
function townHit(px,py) {
  const T=TOWN, V=T.view;
  for (let i=T.layers.length-1;i>=0;i--) {
    const layer=T.layers[i], things=T.rows[layer.name]; if (!things) continue;
    const x=(px-V.ox+T.par.x*layer.par)/V.s, y=(py-V.oy+T.par.y*layer.par*0.3)/V.s;
    for (let k=things.length-1;k>=0;k--) { const o=things[k]; if (o.top!==undefined && townHas(o) && x>o.x-2 && x<o.x+o.w+2 && y>o.top && y<o.y) return o; }
  }
  return null;
}
/* Growth: compare what the days allow with what stands, and say what was built */
function checkGrowth(t) {
  const T=TOWN, now=stageFor(world.days);
  if (T.built<0) {
    const seen=getStored('built',null);
    T.built=now; store('built',now);
    if (seen!==null && seen<now) tellBuilt(STAGES.slice(seen,now),'While you were away');
    return;
  }
  if (now!==T.built) {
    const fresh=STAGES.slice(T.built,now);
    T.built=now; store('built',now);
    for (const stage of fresh) T.fresh.push({...townSite(stage),at:t});
    if (fresh.length) tellBuilt(fresh,'Built');
  } else if (T.skipped) {
    const next=STAGES[T.built];
    showNotice(next ? `Work goes on at <b>${next.name}</b>. ${next.day-world.days} more day${next.day-world.days===1 ? '' : 's'}.` : 'The town is complete. Nothing new was built.',6);
  }
  T.skipped=false;
}
function tellBuilt(stages,lead) {
  let names=stages.map(stage => stage.name);
  if (names.length>4) names=[...names.slice(0,3),(names.length-3)+' more'];
  const text=names.length>1 ? names.slice(0,-1).join(', ')+' and '+names[names.length-1] : names[0];
  showNotice(`${lead}: <b>${text}</b>.`,9);
  setTimeout(() => announce(`${lead}: ${text}`),700);     // after the shell has said how many days passed
}

const SCENE = {
  id:'hillside-town', name:'Hillside town', icon:'M3 20h18M5 20v-9l5-4 5 4v9M15 20v-6h4v6M9 20v-4h2v4M10 7V4',
  theme:{accent:'#f4bb6a',panel:'#1b2032',ink:'#f5f0e6',soft:'#aab1c6',line:'#f4bb6a45',chip:'#2e3550d9'},
  hint:TOWN_HINT(),
  tips:['<b>Move</b> and a lantern floats under the pointer. People near it look up and wave.','<b>Click a house</b> to light its window. <b>Click the bell tower</b> to ring the bell.','<b>Open an app</b> and its shop lifts its shutters. The tram runs to the app you switch to.','Late at night the houses go dark one by one. One window stays lit with you.','The town grows over about two months. <b>Skip a week</b> to watch it.'],
  status:[
    {label:'Buildings',value:() => String(TOWN.houses.filter(townHas).length+8+[3,5,6,7,8,9].filter(n => TOWN.built>=n).length)},
    {label:'People',value:() => String(Math.round(TOWN.houses.filter(townHas).length*3.4))},
    {label:'Shops open',value:() => SHOPS.filter(shop => world.apps.running.has(shop.id)).length+' of 5'},
    {label:'Windows lit',value:() => String(TOWN.houses.filter(b => townHas(b) && b.lit>0.5).length)},
    {label:'Being built',value:() => { const next=STAGES[Math.max(0,TOWN.built)]; return next ? next.name.replace(/^(a|an|the) /,'')+', '+Math.max(1,next.day-world.days)+' d' : 'Nothing, the town is complete'; }},
  ],
  actions:[{id:'battery',label:'On battery',pressed:() => townOnBattery()},{id:'bell',label:'Ring the bell'},{id:'balloon',label:'Balloon'},{id:'fireworks',label:'Fireworks'},{id:'festival',label:'Festival',pressed:() => Boolean(TOWN.festival)},{id:'fox',label:'Fox'}],
  init() {
    const T=TOWN;
    T.canvas=document.createElement('canvas'); stage.append(T.canvas); T.ctx=T.canvas.getContext('2d',{alpha:false});
    T.shade=document.createElement('canvas');
    T.sprites={warm:glowSprite([255,190,110]),white:glowSprite([236,240,255]),sun:glowSprite([255,214,150])};
    T.light=townLight(world.hour);
    layoutTown();
    T.pins=getStored('pins',[]); for (const b of T.houses) b.pin=T.pins.includes(b.id);
    T.layers=TOWN_LAYERS.map(([name,res,par,y0,y1]) => { const canvas=document.createElement('canvas'); return {name,res,par,y0,y1,canvas,ctx:canvas.getContext('2d'),key:''}; });
    navigator.getBattery?.().then(battery => { T.battery.api=battery; battery.addEventListener('chargingchange',() => { T.battery.force=null; tellBattery(); refreshPanel(); }); }).catch(() => {});
  },
  resize() {
    const T=TOWN, w=world.w, h=world.h;
    townView();
    T.canvas.width=Math.round(w*world.dpr); T.canvas.height=Math.round(h*world.dpr);
    let most=[1,1];
    for (const layer of T.layers) {
      /* Each terrace only needs the band of the screen it can cover */
      const V=T.view, top=layer.name==='front' ? -TOWN_PAD : Math.max(-TOWN_PAD,Math.floor(V.oy+layer.y0*V.s)-8), bottom=layer.name==='front' ? h+TOWN_PAD : Math.min(h+TOWN_PAD,Math.ceil(V.oy+layer.y1*V.s)+8);
      layer.top=top; layer.cssW=w+TOWN_PAD*2; layer.cssH=Math.max(1,bottom-top);
      layer.canvas.width=Math.round(layer.cssW*world.dpr*layer.res); layer.canvas.height=Math.max(1,Math.round(layer.cssH*world.dpr*layer.res)); layer.key='';
      most=[Math.max(most[0],layer.canvas.width),Math.max(most[1],layer.canvas.height)];
    }
    T.shade.width=Math.ceil(most[0]/4)+2; T.shade.height=Math.ceil(most[1]/4)+2;
    T.tram.x=T.tram.target; T.lantern.set=false;
  },
  frame(t,dt) {
    const T=TOWN;
    T.light=townLight(world.hour);
    checkGrowth(t); stepTown(t,dt); refreshLayers(); drawTown(t,dt);
  },
  move(x,y) { const hit=townHit(x,y); touch.style.cursor=hit && (hit.kind==='house' || hit.kind==='tower') ? 'pointer' : 'default'; },
  down(x,y,button) { if (button===0) TOWN.press={x,y}; },
  up(x,y,button) {
    const press=TOWN.press; TOWN.press=null;
    if (!press || button!==0 || Math.hypot(x-press.x,y-press.y)>12) return;
    const hit=townHit(x,y);
    if (hit?.kind==='tower') ringBell(); else if (hit?.kind==='house') knockHouse(hit);
  },
  leave() { TOWN.press=null; },
  app(id,kind) {
    const T=TOWN, shop=T.shops[id]; if (!shop) return;
    if (kind==='close') {
      announce(`The ${shop.shop.name.toLowerCase()} shop closes its shutters`);
      if (T.tram.dest===id) { T.tram.dest=''; T.tram.target=152; }       // back to the depot
      return;
    }
    T.tram.dest=id; T.tram.target=shop.x+shop.w/2;
    announce(kind==='open' ? `The ${shop.shop.name.toLowerCase()} shop opens and the tram heads there` : `The tram runs to the ${shop.shop.name.toLowerCase()} shop`);
  },
  action(id) {
    const T=TOWN;
    if (id==='battery') { T.battery.force=!townOnBattery(); tellBattery(); }
    else if (id==='bell') ringBell();
    else if (id==='balloon') { if (!T.balloon) startBalloon(true); }
    else if (id==='fireworks') { T.showUntil=world.time+24; T.rocketAt=0; announce('Fireworks over the harbour'); if (T.light.night<0.5) showNotice('Fireworks. They show best after dark: try the time slider.',6); }
    else if (id==='festival') { T.festivalForce=!T.festival; T.festival=T.festivalForce; announce(T.festival ? 'Festival: paper lanterns hang along the streets' : 'The festival is over'); if (T.festival && T.light.night<0.5) showNotice('Festival. After dark the lanterns glow and some float up.',6); }
    else if (id==='fox') { if (!T.fox) startFox(true); }
  },
  skip() { TOWN.skipped=true; },
};
function TOWN_HINT() {
  return matchMedia('(pointer: coarse)').matches
    ? '<b>Tap a house</b> to light its window · <b>tap the bell tower</b> · open an app and its shop opens · the <b>house button</b> has time and events'
    : '<b>Move</b> and a lantern follows · <b>click a house</b> or the <b>bell tower</b> · open an app and its shop opens · the <b>house button</b> has time and events';
}
