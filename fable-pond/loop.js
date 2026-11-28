
/* ---------- The frame loop ---------- */
/* The desktop wallpaper stops the pond while nothing can see it and holds the frame rate down on battery.
   On the web page neither is used. */
const loop = {paused:false,fpsCap:0,painted:0};
let frameRate = 0;
function queueFrame() {
  if (!frame && !document.hidden && !loop.paused) frame=requestAnimationFrame(paint);
}
function paint(now) {
  frame=0;
  if (!width || !height || loop.paused) return;
  if (loop.fpsCap && now-loop.painted<1000/loop.fpsCap-4) { queueFrame(); return; }
  loop.painted=now;
  const gap=now-lastFrame, delta=limit(gap/1000,0,.047);
  if (gap>0 && gap<250) frameRate+=(1000/gap-frameRate)*(frameRate ? .05 : 1);
  lastFrame=now;
  const busy=pond.pellets.length || pond.bubbles.length || pond.touch || pond.grab || pond.splashes.length || pond.stones.some(stone => stone.phase!=='rest') || pond.school.some(koi => koi.flee>0 || koi.mouth>.01);
  drawPond(now,motion.matches && !busy ? 0 : delta);
  /* Keep ticking while the pond is still being prepared, even when motion is reduced. */
  if (!motion.matches || busy || !(pondGL.programs || pondGL.failed)) queueFrame();
}
new ResizeObserver(entries => {
  const priorW=width, priorH=height;
  ({width,height}=entries[0].contentRect);
  dpr=Math.min(window.devicePixelRatio||1,2);
  pond.anchors=null; pond.pads=[];
  if (priorW && priorH) {
    const things=[...pond.school.flatMap(koi => [koi,koi.goal,...koi.joints]),...pond.pellets,...pond.fry,...pond.leaves,...pond.lamps,...pond.flies,...pond.bubbles,...pond.stones,...pond.splashes,pond.fryGoal,pond.dragonfly];
    for (const item of things) { if (item) { item.x*=width/priorW; item.y*=height/priorH; } }
  } else seedFish();
  placeInlet();
  queueFrame();
}).observe(desktop);
document.addEventListener('visibilitychange',queueFrame);
motion.addEventListener('change',queueFrame);
fishImage.addEventListener('load',queueFrame);
shubunkinImage.addEventListener('load',queueFrame);
