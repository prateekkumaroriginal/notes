/*cut [["[[[.46,-.006,0],[.36,0,0],.020,.058,0,.03,.62,0],[[.36,0,0],[.12,.004,0],.060,.092,0,.05,.55,0],[[.12,.004,0],[-.10,.004,0],.092,.076,1,.05,.55,0],[[-.10,.004,0],[-.30,.004,0],.076,.038,2,.05,.55,0],[[-.30,.004,0],[-.44,.004,0],.038,.028,3,.04,.5,0]", "[[[.445,-.006,0],[.40,-.003,0],.024,.044,0,.012,.60,0],[[.40,-.003,0],[.32,0,0],.044,.066,0,.010,.58,0],[[.32,0,0],[.20,.003,0],.066,.087,0,.008,.56,0],[[.20,.003,0],[.06,.004,0],.087,.0935,1,.006,.55,0],[[.06,.004,0],[-.10,.004,0],.0935,.077,1,.006,.55,0],[[-.10,.004,0],[-.22,.004,0],.077,.053,2,.008,.55,0],[[-.22,.004,0],[-.33,.004,0],.053,.035,2,.010,.53,0],[[-.33,.004,0],[-.44,.004,0],.035,.028,3,.012,.50,0]"]]*/
/* Mountain lake: deer, big cats, birds and trout, driven by the scene's own gaits (stepQ, wing, finny) and drawn with its own coats */
const deer=k=>({k,motions:['Walk','Stand','Graze','Drink','Look around','Trot','Run','Turn'],r:k===2?.20:k===1?.42:.33,c:[0,k===2?.19:k===1?.40:.33,0],yaw:.75,ground:1});
const big=k=>({cat:1,k,motions:['Walk','Stand','Stalk','Run','Leap','Drink','Roar','Shake off water','Turn'],r:.36,c:[0,.23,0],yaw:.7,ground:1});
const bird=(k,s,o)=>({bird:1,k,s,motions:['Fly','Glide','Turn',...(o||[])],r:s*.52,c:[0,1,0],yaw:.6,pitch:.42});
const assets=[
 {id:'tiger',name:'Tiger',...big(0)},{id:'lioness',name:'Lioness',...big(1)},
 {id:'stag',name:'Red deer stag',...deer(1)},{id:'hind',name:'Red deer hind',...deer(0)},{id:'calf',name:'Red deer calf',...deer(2)},
 {id:'goose',name:'Greylag goose',...bird(2,.62)},{id:'osprey',name:'Osprey',...bird(3,.62,['Dive','Carry a fish'])},{id:'owl',name:'Barn owl',...bird(4,.56)},
 {id:'trout',name:'Trout',fish:1,motions:['Swim','Dart','Turn','Leap'],r:.095,c:[0,1,0],yaw:.45,pitch:.18}];
/*----*/
let o=null,A=null,sm=null,blank=null,out=null,mt=0,ready=false,scroll=[0,0];
function init(){ready=true;const need=[['doe',()=>deerMesh(false)],['stag',()=>deerMesh(true)],['cat',catMesh],['goose',()=>birdMesh({neck:.115,fat:1,nr:.016,hr:.026,beak:.035,prim:.33,sec:.165,sweep:.42,fan:.5,tail:.095})],['osp',()=>birdMesh({neck:.03,fat:.86,nr:.034,hr:.031,beak:.022,hook:.012,prim:.36,sec:.17,sweep:.30,fan:.62,tail:.17,slot:1})],['owl',()=>birdMesh({neck:.02,fat:.95,nr:.042,hr:.045,beak:.004,prim:.32,sec:.19,sweep:.40,fan:.55,tail:.12})],['fish',fishMesh]];
 D.get=k=>D[k]||(D[k]=need.find(n=>n[0]===k)[1]());sm=slim(2048,2048,'R32F','RED',true);blank=X.fbo(4,4,16)}
const meshOf=a=>D.get(a.fish?'fish':a.cat?'cat':a.bird?{2:'goose',3:'osp',4:'owl'}[a.k]:a.k===1?'stag':'doe');
function start(a){if(!ready)init();A=a;mt=0;const m=meshOf(a);
 if(a.cat){coatOf(m,a.k?6:1,a.k,0);o={k:a.k,s:.46,x:0,z:20,y:0,hd:0,v:0,vt:0,ph:0,head:0,yaw:0,cr:0,tw:0,mw:[0,0,0],p:[0,0,0,0],gy:()=>0}}
 else if(a.bird){coatOf(m,a.k,0,NK[a.k]);o={k:a.k,s:a.s,p:[0,1,0],y:0,ph:0,g:0,rl:0,pt:0,tuck:0}}
 else if(a.fish)o={p:[0,1,0],y:0,s:.22,ph:0,am:.25,pt:0,rl:0};
 else{coatOf(m,0,a.k,0);o=mkDeer(a.k,0,20,0);o.gy=()=>0;o.idl=undefined}
 for(let i=0;i<40;i++)move('Stand',i/60,1/60)}
const NK={2:.115,3:.03,4:.02};
const ease=(k,to,dt,r)=>{o[k]=(o[k]||0)+(to-(o[k]||0))*min(1,dt*r)};
/* legs step after the body as in the scene; the body is then put back in the middle, and the ground runs under it instead */
function recentre(){const dx=o.x,dz=o.z-20;o.x=0;o.z=20;scroll[0]+=dx;scroll[1]+=dz;for(const f of o.ft||[]){f.x-=dx;f.x0-=dx;f.z-=dz;f.z0-=dz;if(f.tx!==undefined){f.tx-=dx;f.tz-=dz}}}
function move(m,t,dt){mt+=dt;
 if(A.cat){const c=o,s=c.s;let cr=0,head=0,yaw=0,rate=2.4,jaw=0;c.air=c.hop=c.hr=c.tws=0;c.vt=0;c.brt=.004*sin(t*2.4);c.tw=.55*sin(t*1.25)+.25*sin(t*2.9);
  if(m==='Walk'){c.vt=.56;yaw=.25*sin(t*.5)}
  else if(m==='Stand'){yaw=.6*sin(t*.45);jaw=.05*max(0,sin(t*.7))}
  else if(m==='Stalk'){const go=sin(mt*.9)>-.55;cr=1;c.vt=go?.32:0;c.tw=.5*sin(t*4.6)*(.5+.5*sin(t*.9))}
  else if(m==='Run')c.vt=3.7;
  else if(m==='Leap'){const p=mt%1.9,u=(p-1.3)/.46;c.vt=u>0&&u<1?3.1:3.4;if(u>0&&u<1){c.hop=.15*4*u*(1-u);c.air=pow(sin(PI*u),.7);jaw=.35*c.air}}
  else if(m==='Drink'){head=1;if(c.head>.93)jaw=.10+.09*sin(t*23)}
  else if(m==='Roar'){const p=mt%4;jaw=p<1.6?.38*sin(PI*p/1.6):.04;c.roar=p<1.6?1.6-p:0;yaw=.15*sin(t*.6)}
  else if(m==='Shake off water'){const p=mt%2.6;if(p<1.1){const k=sin(p/1.1*PI);c.tws=.16*k*sin(p*44);c.hr=.42*k*sin(p*44+1)}}
  else if(m==='Turn'){c.vt=.56;c.hd+=dt*.75}
  if(m!=='Roar')c.roar=0;ease('cr',cr,dt,2.6);ease('head',head,dt,1.7);ease('yaw',yaw,dt,rate);c.jaw=jaw;c.nod=0;c.my=m==='Drink'?.0:.05;if(m!=='Turn')c.hd+=clamp(angd(0,c.hd),-1,1)*min(1,dt*2);stepQ(c,dt,TJ,true);recentre()}
 else if(A.bird){const b=o;const w={2:9,3:9,4:8.5}[b.k];let g=0,rl=0,pt=0,tk=0;const cyc=mt%7;
  if(m==='Fly')g=b.k===4&&sin(t*1.1)>.55?1:0;else if(m==='Glide'){g=1;rl=.12*sin(t*.8)}else if(m==='Turn'){g=sin(t*.8)>.2?1:0;b.y+=dt*.8;rl=.42}
  else if(m==='Dive'){const p=mt%4.2;if(p<2.2){g=1;tk=.75*smooth(0,.6,p);pt=-1.0*smooth(0,.8,p)}else{g=0;pt=.45*smooth(4.2,3.4,p)}}else if(m==='Carry a fish')g=sin(t*.6)>.6?1:0;else g=1;
  ease('g',g,dt,4);ease('rl',rl,dt,3);ease('pt',pt,dt,4);ease('tuck',tk,dt,4);b.ph+=dt*w*(m==='Dive'?1.4:1);if(m!=='Turn'){b.y+=angd(0,b.y)*min(1,dt*2)}
  b.p[1]=1+.012*sin(t*1.3);wing(b);if(m==='Carry a fish'){const f=b.fish||(b.fish={p:[0,0,0],y:0,s:.26,ph:0,am:.35});f.p=V.add(b.p,[0,-.085,0]);f.y=b.y;f.ph+=dt*16;finny(f)}else b.fish=null}
 else if(A.fish){const f=o;let am=.24,w=6;f.p[1]=1;f.p[0]=0;f.pt=f.rl=0;if(m==='Dart'){const p=mt%2.4,k=p<.7?1-p/.7:0;am=.18+.34*k;w=5+26*k}else if(m==='Turn')f.y+=dt*1.1;else if(m==='Leap'){const p=(mt%1.5)/1.0;am=.5;w=24;if(p<1){f.p[1]=1+.16*4*p*(1-p)-.08;f.p[0]=(p-.5)*.16;f.pt=mix(1.0,-1.0,p);f.rl=.6*sin(PI*p)}else{f.p[1]=.92;f.pt=mix(-1,1,smooth(1,1.5,p))}}
  if(m!=='Turn')f.y+=angd(0,f.y)*min(1,dt*3);ease('am',am,dt,6);f.ph+=dt*w;finny(f)}
 else{const d=o,s=d.s;let head=0,yaw=0,up=0,flag=0;d.vt=0;
  if(m==='Walk'){d.vt=1.0*s;yaw=.2*sin(t*.5)}else if(m==='Stand'){yaw=.35*sin(t*.4)}else if(m==='Graze'){head=1;yaw=.38*sin(t*.55)+.14*sin(t*1.7);if(d.head>.9&&mt%5<.7)d.vt=.13}else if(m==='Drink')head=1;
  else if(m==='Look around'){up=1;yaw=1.15*sin(t*.7);flag=.35}else if(m==='Trot')d.vt=2.8*s;else if(m==='Run'){d.vt=2.9;up=1;flag=1}else if(m==='Turn'){d.vt=1.0*s;d.hd+=dt*.8}
  ease('head',head,dt,head?1.5:2.6);ease('yaw',yaw,dt,3);ease('flag',flag,dt,4);d.up=up;if(rnd()<dt*.5)d.e1=.7;if(rnd()<dt*.5)d.e2=-.7;d.e1*=exp(-dt*5);d.e2*=exp(-dt*5);if(rnd()<dt*.35)d.tk=1;d.tk=max(0,(d.tk||0)-dt*1.6);d.tw=.5*sin(t*22)*d.tk;d.brt=.0035*sin(t*2.1);
  const ch=m==='Graze'&&d.head>.9?.5+.5*sin(t*7):0;d.jaw=.16*ch;d.jz=ch?.05*cos(t*9):0;d.my=m==='Drink'?-.004/s:.05+.02*sin(t*5);if(m!=='Turn')d.hd+=clamp(angd(0,d.hd),-1,1)*min(1,dt*2);stepQ(d,dt,DJ,false);recentre()}}
function frame(S){move(S.motion,S.t,max(S.dt,1e-4));if(!out||out.w!==S.W||out.h!==S.H){out&&out.free();out=X.msaa(S.W,S.H,4);C.size(S.W,S.H)}
 const zo=A.ground?20:0,eye=V.add(S.cam.e,[0,0,zo]),B=S.cam.m,R=[S.W,S.H],L=S.sun,x=V.norm(V.cross([0,1,0],L)),y=V.cross(L,x);
 const g={g0:blank,g1:blank,g2:blank,g3:blank,sh:blank,avm:blank,avf:blank,hm:blank,smp:sm,R,B,eye,fov:S.fov,T:S.t,sun:L,sunC:V.mul([1,.955,.89],3.7),moon:[0,1,0],zen:[.30,.36,.48],hor:[.52,.56,.62],glow:[0,0,0],ngt:0,aur:0,mist:0,sX:x,sY:y,sL:L,sC:[S.c[0],S.c[1],S.c[2]+zo],srad:A.r*1.9,mir:1,yk:1,clipD:S.cam.f,under:0,shine:0,NECK:0,tint:0};
 const L1=[[meshOf(A),o.M,A.fish?{kind:5}:A.cat?{kind:A.k?6:1,tint:A.k}:A.bird?{kind:A.k,NECK:NK[A.k]}:{kind:0,tint:A.k}]];if(o.fish)L1.push([D.get('fish'),o.fish.M,{kind:5}]);
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);X.to(sm);gl.clearColor(-99,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);for(const[m,M,k]of L1){pCast.use({...g,smp:blank,shd:1,M,...k});m.draw(1)}
 X.to(out);const bg=S.bgLin(1);gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(A.ground)S.floor(X,{...g,bg,scroll,grid:S.grid,rad:A.r*3.2,zo});
 for(const[m,M,k]of L1){const hy=m.nh?1:0;pLife.use({...g,shd:0,M,...k,hairy:hy});m.draw(1)}
 for(const[m,M,k]of L1)if(m.nh){const fea=k.kind>1&&k.kind<5?1:0,s=hypot(M[0],M[1],M[2]),z=max(.3,V.dot(V.sub([M[12],M[13],M[14]],eye),S.cam.f)),px=z*S.fov/S.H,w=(fea?.006:.0019)*s,q=min(1,w/(px*(fea?1.1:.42)));pHair.use({...g,shd:0,M,...k,fea,det:.22+.78*smooth(.7,2.3,w/(px*.42)),ct:m.coats[k.kind+'_'+(k.tint||0)].tex,thin:.42*S.fov/S.H*(fea?1:max(1,min(1.8,1/sqrt(q))))});m.hair.draw(ceil(m.nh*(fea?max(.25,q):max(.10,min(1,q*1.1)))),gl.TRIANGLE_STRIP)}
 gl.disable(gl.DEPTH_TEST);out.resolve();C.out(out.out,S.t,S.film)}
return{assets,start,frame};
