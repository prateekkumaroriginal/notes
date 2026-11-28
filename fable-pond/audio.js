
/* ---------- Sound: everything is synthesized, nothing is loaded. It stays silent until switched on. ---------- */
const audio = {ctx:null,on:false,master:null,noise:null,beds:null,trickle:0,chirp:0};
function audioStart() {
  if (audio.ctx) return true;
  const Context=window.AudioContext || window.webkitAudioContext;
  if (!Context) return false;
  const ctx=audio.ctx=new Context(), master=audio.master=ctx.createGain(), squash=ctx.createDynamicsCompressor();
  master.gain.value=0;
  master.connect(squash).connect(ctx.destination);
  const length=ctx.sampleRate*3, buffer=audio.noise=ctx.createBuffer(1,length,ctx.sampleRate), samples=buffer.getChannelData(0);
  for (let i=0;i<length;i++) samples[i]=Math.random()*2-1;
  const bed=(type,frequency,q) => {
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=buffer; source.loop=true; source.loopStart=Math.random();
    filter.type=type; filter.frequency.value=frequency; filter.Q.value=q;
    gain.gain.value=0;
    source.connect(filter).connect(gain).connect(master);
    source.start(0,Math.random()*2);
    return {filter,gain};
  };
  audio.beds={water:bed('lowpass',300,.3),breeze:bed('bandpass',650,.45),rain:bed('highpass',2200,.2),patter:bed('bandpass',520,.5),stream:bed('bandpass',2400,.9)};
  return true;
}
function setSound(on) {
  if (on && !audioStart()) on=false;
  audio.on=on;
  store('sound',on);
  if (!audio.ctx) return;
  const ctx=audio.ctx, t=ctx.currentTime;
  if (on) ctx.resume();
  audio.master.gain.cancelScheduledValues(t);
  audio.master.gain.setTargetAtTime(on ? .8 : 0,t,on ? .5 : .12);
  if (!on) setTimeout(() => { if (!audio.on) ctx.suspend(); },700);
  queueFrame();
}
const audible = () => audio.on && audio.ctx?.state==='running';
function panned(x) {
  const pan=audio.ctx.createStereoPanner();
  pan.pan.value=limit((x/Math.max(1,width))*2-1,-1,1)*.75;
  pan.connect(audio.master);
  return pan;
}
/* A sine that slides in pitch and dies away: the sound of a bubble, a drop or a gulp. */
function blip(x,from,to,length,level,delay=0) {
  if (!audible()) return;
  const ctx=audio.ctx, t=ctx.currentTime+delay, tone=ctx.createOscillator(), gain=ctx.createGain();
  tone.frequency.setValueAtTime(from,t); tone.frequency.exponentialRampToValueAtTime(to,t+length);
  gain.gain.setValueAtTime(0,t); gain.gain.linearRampToValueAtTime(level,t+.004); gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  tone.connect(gain).connect(panned(x));
  tone.start(t); tone.stop(t+length+.03);
}
/* A burst of filtered noise: spray. */
function hiss(x,frequency,q,length,level,delay=0) {
  if (!audible()) return;
  const ctx=audio.ctx, t=ctx.currentTime+delay, source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
  source.buffer=audio.noise;
  filter.type='bandpass'; filter.frequency.setValueAtTime(frequency,t); filter.frequency.exponentialRampToValueAtTime(frequency*.45,t+length); filter.Q.value=q;
  gain.gain.setValueAtTime(0,t); gain.gain.linearRampToValueAtTime(level,t+.006); gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  source.connect(filter).connect(gain).connect(panned(x));
  source.start(t,Math.random()*2,length+.05);
}
const sfx = {
  plop(x,k=1) { blip(x,rand(380,460),rand(950,1250),.09,.13*k); hiss(x,2600,.8,.06,.04*k); },
  gulp(x) { blip(x,270,105,.12,.2); blip(x,520,930,.06,.06,.1); },
  nibble(x) { blip(x,rand(650,800),rand(1200,1500),.035,.035); },
  pad(x) { blip(x,180,85,.13,.2); hiss(x,900,1,.05,.035); },
  drip(x) { const f=rand(1700,4200); blip(x,f,f*1.4,.03,rand(.012,.03)); },
  splash(x,k=1) {
    hiss(x,1500,.5,.5,.3*k); blip(x,150,55,.18,.3*k);
    for (let i=0;i<4;i++) blip(x,rand(350,700),rand(900,1700),.07,.07*k,.12+i*rand(.05,.11));
  },
  chime(x) { [587,880,1174].forEach((f,i) => blip(x,f,f*.995,1.5-i*.3,.05-i*.012,i*.07)); },
};
/* The beds follow the weather and the hour; the spout trickles; crickets take over after dark. */
function audioTick(now) {
  if (!audible()) return;
  const ctx=audio.ctx, t=ctx.currentTime, beds=audio.beds, night=sky.atm.night, wet=sky.wet, seconds=now/1000;
  const gustiness=.5+.5*Math.sin(seconds*.21)*Math.sin(seconds*.083+1);
  beds.water.gain.gain.setTargetAtTime(.05+.012*Math.sin(seconds*.5),t,.3);
  beds.breeze.gain.gain.setTargetAtTime((.006+.02*gustiness)*(1-.5*night),t,.6);
  beds.breeze.filter.frequency.setTargetAtTime(520+420*gustiness,t,.8);
  beds.rain.gain.gain.setTargetAtTime(.075*wet*wet,t,.5);
  beds.patter.gain.gain.setTargetAtTime(.1*wet*wet,t,.5);
  beds.stream.gain.gain.setTargetAtTime(pond.inlet ? .012 : 0,t,.5);
  if (pond.inlet) {
    if (audio.trickle<t) audio.trickle=t;
    while (audio.trickle<t+.12) {
      const f=rand(900,3400);
      blip(pond.inlet.hit.x,f,f*rand(1.2,1.5),rand(.02,.06),rand(.004,.017),audio.trickle-t);
      audio.trickle+=rand(.012,.06);
    }
  }
  if (night>.35 && wet<.4) {
    if (audio.chirp<t) audio.chirp=t+rand(.1,.6);
    while (audio.chirp<t+.4) {
      const side=Math.random()<.5 ? width*.08 : width*.9, f=side<width/2 ? 4350 : 4700;
      for (let i=0;i<3;i++) blip(side,f,f*1.01,.022,.011*night,audio.chirp-t+i*.036);
      audio.chirp+=Math.random()<.12 ? rand(1,2.4) : rand(.42,.6);
    }
  }
}
