/* ---------- one ash column, five settings of its sliders ---------- */
/* every slider runs 0..100. 50 on Amount, Rise, Spread, Swirl, Detail, Darkness, Glow and Cursor is the volcano page as it is */
const SL=[['amount','Amount','How much smoke leaves the crater: a thin stream or a thick column'],['rise','Rise speed','How fast the smoke climbs'],['spread','Spread','How much the smoke swells sideways as it climbs'],['swirl','Swirl','How much the smoke rolls and curls'],['detail','Detail','Soft and blurry, or crisp with small lumps'],['dark','Darkness','Colour of the ash: white, grey or black'],['fade','Fade out','How soon the smoke thins away; at 0 it stays thick'],['glow','Lava glow','How strongly the lava lights the smoke near the crater'],['hand','Cursor push','How hard your cursor moves the smoke; at 0 it does nothing']];
/* numbers carry on from the first round, so an old number never means something new */
const P9=(amount,rise,spread,swirl,detail,dark,fade,glow)=>({amount,rise,spread,swirl,detail,dark,fade,glow,hand:50});
const KIND=[
 {n:1,name:'Ash tower',p:P9(50,50,50,50,50,50,0,50)},
 {n:6,name:'Real eruption',p:P9(68,44,42,48,80,72,6,30)},
 {n:7,name:'Quiet day',p:P9(20,26,42,40,64,30,30,34)},
 {n:8,name:'Black column',p:P9(66,76,20,46,82,96,0,58)},
 {n:9,name:'Fire storm',p:P9(56,60,42,66,72,80,4,100)},
 {n:10,name:'CS2 style',cs:1,p:P9(78,30,52,38,56,30,2,40)}].filter(K=>typeof ONLY==='undefined'||ONLY.includes(K.n));
const model=p=>{const x=k=>p[k]/50,hi=(v,a,b)=>v<1?mix(a,1,v):mix(1,b,v-1);return{
 dens:hi(x('amount'),.22,1.7),vent:min(2.95,2.15*hi(x('amount'),.5,1.36)),
 jet:hi(x('rise'),.3,1.9),rise:hi(x('rise'),.3,1.9),swell:hi(x('spread'),.05,2.3),
 turb:10*hi(x('swirl'),.08,2.3),con:hi(x('swirl'),.15,2),grn:hi(x('detail'),.25,1.55),edg:hi(x('detail'),.52,.17),
 dkn:p.dark/100,wane:pow(p.fade/100,1.4)*1.5,glo:pow(x('glow'),1.6),hand:x('hand')}};
/* one scene, passed to whichever card is being looked at; the others hold their last picture */
const VOLC=SCENES.pop();let eng=null,cv=null,own=null,sw=0,sh_=0;const CARDS=[];
const FE={get W(){return own.E.W},get H(){return own.E.H},D:min(devicePixelRatio||1,2),get hour(){return own.E.hour},get ptr(){return own.E.ptr},get stage(){return own.E.stage},get snd(){return own.E.snd},canvas(){cv=own.E.canvas();return cv},later:(a,b)=>own.E.later(a,b)};
function still(c){const s=c.still;if(!s||!cv||c.age<30)return;s.width=cv.width;s.height=cv.height;s.getContext('2d').drawImage(cv,0,0)}
function take(c){if(own===c)return;const was=own;if(was&&eng){eng.frame(was.t,1e-4);still(was);was.still.classList.remove('off')}
 own=c;SM=c.sm;c.age=0;if(!eng)eng=VOLC.make(FE);else c.E.stage.prepend(cv);c.E.stage.prepend(cv);
 if(sw!==FE.W||sh_!==FE.H){sw=FE.W;sh_=FE.H;eng.resize()}eng.restart()}
KIND.forEach((K,i)=>{SCENES.push({name:K.name,n:K.n,bed:VOLC.bed,make(E){const c={K,E,i,p:{...K.p},age:0,ratio:0,t:0,still:document.createElement('canvas')};c.sm={...model(c.p),cs:K.cs||0};CARDS[i]=c;c.still.className='still off';
  if(POST[i]){c.still.width=1280;c.still.height=800;const im=new Image;im.onload=()=>{if(c.still.width===1280&&own!==c||c.age<22)c.still.getContext('2d').drawImage(im,0,0,1280,800)};im.src=POST[i];c.still.classList.remove('off')}
  E.stage.append(c.still);
  return{resize(){if(own===c&&eng){sw=E.W;sh_=E.H;eng.resize()}},
   restart(){if(own===c)eng.restart(),c.age=0},
   frame(t,dt){c.t=t;if(own!==c){if(!wants(c))return;take(c)}eng.frame(t,dt);if(++c.age===24)c.still.classList.add('off')},
   click(x,y){own===c&&eng.click(x,y)}}}})});
/*----*/
/* which card is live: the one full screen, else the one last touched while it is in view, else the one most in view */
let hot=null;
function wants(c){if(fullOne)return fullOne===W5[c.i];const r=W5.map(o=>o.ratio||0);if(hot!=null&&r[hot]>.35)return hot===c.i;let b=0;r.forEach((v,i)=>{if(v>r[b]+.02)b=i});return b===c.i}
{const io2=new IntersectionObserver(es=>es.forEach(e=>{const o=W5.find(o=>o.stage===e.target);o.ratio=e.intersectionRatio}),{threshold:Array.from({length:21},(_,i)=>i/20)});W5.forEach(o=>io2.observe(o.stage));addEventListener('scroll',()=>{if(hot!=null&&(W5[hot].ratio||0)<.6)hot=null},{passive:true})}
const TUNE='M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.500v5',BACK='M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5',COPY='M8 8h11v11H8zM5 15V5h10',OK='M5 12.500l4.500 4.500L19 7.500',svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
W5.forEach((o,i)=>{const K=KIND[i];o.boot();const c=CARDS[i];o.stage.addEventListener('pointerenter',()=>{hot=i});o.stage.addEventListener('pointerdown',()=>{hot=i});
 const el=document.createElement('div');el.className='mix ctl';el.innerHTML=`<div class="sl">${SL.map(([k,n,d])=>`<label title="${K.cs&&k==='hand'?'How big the holes are that your cursor shoots; at 0 there are none':d}"><span>${n}</span><input type="range" min="0" max="100" step="1" data-k="${k}"><output></output></label>`).join('')}</div><div class="row"><button class="rs" title="Put these sliders back">${svg(BACK)}Reset</button><button class="cp" title="Copy these slider settings">${svg(COPY)}Copy settings</button></div>`;o.stage.after(el);
 const draw=()=>{for(const s of el.querySelectorAll('input')){const v=c.p[s.dataset.k];s.value=v;s.style.setProperty('--p',v+'%');s.nextElementSibling.textContent=v}
  el.querySelector('.rs').disabled=SL.every(([k])=>K.p[k]===c.p[k])};
 c.apply=(p)=>{Object.assign(c.p,p);const m=model(c.p);Object.assign(c.sm,m);draw()};
 el.addEventListener('input',e=>{hot=i;c.apply({[e.target.dataset.k]:+e.target.value})});
 el.addEventListener('pointerup',e=>e.target.matches('input')&&e.target.blur());
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;hot=i;if(b.className==='rs')c.apply(K.p);else navigator.clipboard?.writeText(`${K.n} ${K.name}: `+SL.map(([k,n])=>`${n} ${c.p[k]}`).join(', ')).then(()=>{b.innerHTML=svg(OK)+'Copied';setTimeout(()=>{b.innerHTML=svg(COPY)+'Copy settings'},1400)}).catch(()=>{b.lastChild.textContent='Could not copy'})});
 /* in full screen the sliders sit behind a button */const t=document.createElement('button');t.className='tune';t.title='Smoke sliders';t.setAttribute('aria-label','Smoke sliders');t.setAttribute('aria-pressed','false');t.innerHTML=svg(TUNE);t.onclick=()=>{const v=!o.el.classList.contains('tuned');W5.forEach(q=>{q.el.classList.toggle('tuned',v);q.el.querySelector('.tune').setAttribute('aria-pressed',v)})};o.el.querySelector('header .ctl').append(t);
 c.draw=draw});
CARDS.forEach(c=>c.draw());
/* daylight shows smoke best; the clock button still follows the real time */
G.hour=12;W5.forEach(o=>o.set('hour',12));drawG();
