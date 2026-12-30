/* ---------- five kinds of smoke, one volcano ---------- */
/* every slider runs 0..100. 50 on Amount, Rise, Spread, Swirl, Detail, Darkness, Glow and Cursor is the volcano page as it is */
const SL=[['amount','Amount'],['rise','Rise speed'],['spread','Spread'],['swirl','Swirl'],['detail','Detail'],['dark','Darkness'],['fade','Fade out'],['glow','Lava glow'],['hand','Cursor push']];
const KIND=[
 {name:'Ash tower',p:{amount:50,rise:50,spread:50,swirl:50,detail:50,dark:50,fade:0,glow:50,hand:50}},
 {name:'Umbrella',cap:31,jet:1.5,vent:.82,p:{amount:62,rise:66,spread:34,swirl:34,detail:55,dark:58,fade:0,glow:55,hand:50}},
 {name:'White steam',dens:.42,vent:.95,thk:.42,p:{amount:50,rise:38,spread:72,swirl:62,detail:58,dark:12,fade:46,glow:40,hand:50}},
 {name:'Cannon shots',pulse:1.7,jet:1.5,dens:1.7,vent:1.05,p:{amount:54,rise:46,spread:52,swirl:64,detail:66,dark:52,fade:14,glow:66,hand:50}},
 {name:'Spill over',spill:.5,lid:2.4,jet:.4,heat:.25,thk:.5,p:{amount:46,rise:24,spread:44,swirl:50,detail:62,dark:26,fade:10,glow:58,hand:50}}];
const PRE=[['Faint',{amount:-28,rise:-20,spread:-16,swirl:-14,detail:-8,fade:24,glow:-12}],['Calm',{amount:-8,rise:-24,spread:-6,swirl:-26,detail:-14}],['Normal',{}],['Heavy',{amount:32,rise:4,spread:22,swirl:6,detail:8,dark:16}],['Furious',{amount:26,rise:36,spread:14,swirl:38,detail:22,dark:8,glow:36}]];
const preset=(K,i)=>Object.fromEntries(SL.map(([k])=>[k,clamp(K.p[k]+(PRE[i][1][k]||0),0,100)]));
const model=(K,p)=>{const x=k=>p[k]/50,hi=(v,a,b)=>v<1?mix(a,1,v):mix(1,b,v-1);return{
 dens:(K.dens||1)*hi(x('amount'),.22,1.7),vent:min(2.95,2.15*(K.vent||1)*hi(x('amount'),.5,1.36)),
 jet:(K.jet||1)*hi(x('rise'),.3,1.9),rise:hi(x('rise'),.3,1.9),heat:K.heat||1,dcy:K.spill?mix(.62,.10,clamp(p.amount/85)):0,swell:hi(x('spread'),.05,2.3),
 turb:10*hi(x('swirl'),.08,2.3),con:hi(x('swirl'),.15,2),grn:hi(x('detail'),.25,1.55),edg:hi(x('detail'),.52,.17),
 dkn:p.dark/100,wane:pow(p.fade/100,1.4)*1.5,glo:pow(x('glow'),1.6),hand:x('hand'),thk:K.thk||1,
 cap:K.cap||99,lid:K.lid||0,pulse:K.pulse?K.pulse/hi(x('rise'),.6,1.5):0,spill:K.spill?K.spill*hi(x('amount'),.4,1.7):0}};
/* one scene, passed to whichever card is being looked at; the others hold their last picture */
const VOLC=SCENES.pop();let eng=null,cv=null,own=null,sw=0,sh_=0;const CARDS=[];
const FE={get W(){return own.E.W},get H(){return own.E.H},D:min(devicePixelRatio||1,2),get hour(){return own.E.hour},get ptr(){return own.E.ptr},get stage(){return own.E.stage},get snd(){return own.E.snd},canvas(){cv=own.E.canvas();return cv},later:(a,b)=>own.E.later(a,b)};
function still(c){const s=c.still;if(!s||!cv||c.age<30)return;s.width=cv.width;s.height=cv.height;s.getContext('2d').drawImage(cv,0,0)}
function take(c){if(own===c)return;const was=own;if(was&&eng){eng.frame(was.t,1e-4);still(was);was.still.classList.remove('off')}
 own=c;SM=c.sm;c.age=0;if(!eng)eng=VOLC.make(FE);else c.E.stage.prepend(cv);c.E.stage.prepend(cv);
 if(sw!==FE.W||sh_!==FE.H){sw=FE.W;sh_=FE.H;eng.resize()}eng.restart()}
KIND.forEach((K,i)=>{SCENES.push({name:K.name,n:i+1,bed:VOLC.bed,make(E){const c={K,E,i,p:preset(K,2),age:0,ratio:0,t:0,still:document.createElement('canvas')};c.sm=model(K,c.p);CARDS[i]=c;c.still.className='still off';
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
const TUNE='M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.500v5',COPY='M8 8h11v11H8zM5 15V5h10',OK='M5 12.500l4.500 4.500L19 7.500',svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const chips=(lab)=>`<div class="chips" role="group" aria-label="${lab}">${PRE.map(([n],i)=>`<button data-p="${i}">${n}</button>`).join('')}</div>`;
W5.forEach((o,i)=>{const K=KIND[i];o.boot();const c=CARDS[i];o.stage.addEventListener('pointerenter',()=>{hot=i});o.stage.addEventListener('pointerdown',()=>{hot=i});
 const el=document.createElement('div');el.className='mix ctl';el.innerHTML=`<div class="row">${chips(K.name+' presets')}<button class="cp" title="Copy settings" aria-label="Copy settings">${svg(COPY)}</button></div><div class="sl">${SL.map(([k,n])=>`<label><span>${n}</span><input type="range" min="0" max="100" step="1" data-k="${k}"><output></output></label>`).join('')}</div>`;o.stage.after(el);
 const draw=()=>{for(const s of el.querySelectorAll('input')){const v=c.p[s.dataset.k];s.value=v;s.style.setProperty('--p',v+'%');s.nextElementSibling.textContent=v}
  el.querySelectorAll('[data-p]').forEach(b=>{const q=preset(K,+b.dataset.p);b.setAttribute('aria-pressed',SL.every(([k])=>k==='hand'||q[k]===c.p[k]))});markAll()};
 c.apply=(p)=>{Object.assign(c.p,p);const m=model(K,c.p);Object.assign(c.sm,m);draw()};c.preset=j=>{const q=preset(K,j);delete q.hand;c.apply(q)};
 el.addEventListener('input',e=>{hot=i;c.apply({[e.target.dataset.k]:+e.target.value})});
 el.addEventListener('pointerup',e=>e.target.matches('input')&&e.target.blur());
 el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;hot=i;if(b.dataset.p)c.preset(+b.dataset.p);else{const j=PRE.findIndex((_,j)=>el.querySelector(`[data-p="${j}"]`).getAttribute('aria-pressed')==='true');
   navigator.clipboard?.writeText(`${i+1} ${K.name}${j<0?'':', '+PRE[j][0]}: `+SL.map(([k,n])=>`${n} ${c.p[k]}`).join(', ')).then(()=>{b.innerHTML=svg(OK);b.title='Copied';setTimeout(()=>{b.innerHTML=svg(COPY);b.title='Copy settings'},1400)}).catch(()=>{b.title='Could not copy'})}});
 /* in full screen the sliders sit behind a button */const t=document.createElement('button');t.className='tune';t.title='Smoke sliders';t.setAttribute('aria-label','Smoke sliders');t.setAttribute('aria-pressed','false');t.innerHTML=svg(TUNE);t.onclick=()=>{const v=!o.el.classList.contains('tuned');W5.forEach(q=>{q.el.classList.toggle('tuned',v);q.el.querySelector('.tune').setAttribute('aria-pressed',v)})};o.el.querySelector('header .ctl').append(t);
 c.draw=draw});
const all=document.getElementById('all');all.insertAdjacentHTML('beforeend',chips('Preset for all'));all.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)CARDS.forEach(c=>c.preset(+b.dataset.p))});
function markAll(){const n=document.querySelectorAll('.mix').length;document.querySelectorAll('#all [data-p]').forEach(b=>b.setAttribute('aria-pressed',n===5&&document.querySelectorAll(`.mix [data-p="${b.dataset.p}"][aria-pressed=true]`).length===5))}
CARDS.forEach(c=>c.draw());
/* daylight shows smoke best; the clock button still follows the real time */
G.hour=12;W5.forEach(o=>o.set('hour',12));drawG();
