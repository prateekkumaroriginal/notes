
/* Programs are compiled in two steps so the page never waits on the graphics driver. pondLaunch hands
   the sources over and returns at once; pondProgram collects the result once the driver is done. */
function pondLaunch(gl,vertex,fragment) {
  const shaders=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([type,source]) => {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    return shader;
  });
  const program=gl.createProgram();
  shaders.forEach(shader => gl.attachShader(program,shader));
  gl.linkProgram(program);
  return {program,shaders};
}
function pondProgram(gl,{program,shaders}) {
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error([...shaders.map(shader => gl.getShaderInfoLog(shader)),gl.getProgramInfoLog(program)].filter(Boolean).join('\n'));
  const u={};
  for (let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) {
    const info=gl.getActiveUniform(program,i);
    u[info.name.replace(/\[0\]$/,'')]=gl.getUniformLocation(program,info.name);
  }
  return {program,u};
}
function pondUniforms(gl,program,values) {
  gl.useProgram(program.program);
  for (const [key,value] of Object.entries(values)) {
    const at=program.u[key];
    if (!at) continue;
    if (typeof value==='number') gl.uniform1f(at,value);
    else if (value.unit!==undefined) gl.uniform1i(at,value.unit);
    else if (value.int!==undefined) gl.uniform1i(at,value.int);
    else if (value.vec4) gl.uniform4fv(at,value.vec4);
    else if (value.floats) gl.uniform1fv(at,value.floats);
    else if (value.length===2) gl.uniform2fv(at,value);
    else if (value.length===3) gl.uniform3fv(at,value);
    else if (value.length===4) gl.uniform4fv(at,value);
  }
}
function pondTexture(gl,w,h,internal,format,type,{filter=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE,mipmap=false}={}) {
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,type,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmap ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}
function pondTarget(gl,textures,w,h) {
  const framebuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  textures.forEach((texture,i) => gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,texture,0));
  if (textures.length>1) gl.drawBuffers(textures.map((_,i) => gl.COLOR_ATTACHMENT0+i));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete pond framebuffer');
  return {framebuffer,textures,w,h};
}
const FISH_STRIP = (KOI_JOINTS+1)*2;
function pondSetup() {
  if (pondGL.programs || pondGL.failed) return Boolean(pondGL.programs);
  try {
    if (!pondGL.gl) pondStart();
    const gl=pondGL.gl, parallel=pondGL.parallel, building=Object.entries(pondGL.building);
    /* Until every program has finished compiling in the background, there is nothing to draw with. */
    if (parallel && !building.every(([,item]) => gl.getProgramParameter(item.program,parallel.COMPLETION_STATUS_KHR))) return false;
    pondGL.programs=Object.fromEntries(building.map(([name,item]) => [name,pondProgram(gl,item)]));
    return true;
  } catch (error) {
    console.warn('Koi pond falls back to a still image:',error);
    pondGL.failed=true;
    desktop.dataset.fallback='true';
    if (pondGL.software) showNotice('This browser is drawing without the graphics card, so the pond is shown as a still. Turn on graphics (hardware) acceleration in the browser settings to see it live.');
    return false;
  }
}
/* A browser with graphics acceleration switched off, or one that has given up on a crashed driver, still
   offers WebGL, drawn on the processor. This pond would crawl there and keep every core busy, so it asks
   for a real graphics device and settles for the still picture otherwise. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function pondContext(canvas) {
  const options={alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false};
  /* Add ?software to the address to try it anyway. The wallpaper's config waives the rule too. */
  const allowed=Boolean(VARIANT.software) || new URLSearchParams(location.search).has('software');
  const gl=canvas.getContext('webgl2',{...options,failIfMajorPerformanceCaveat:!allowed});
  if (!gl) {
    pondGL.software=Boolean(document.createElement('canvas').getContext('webgl2'));
    throw new Error(pondGL.software ? 'WebGL 2 is only available without graphics acceleration' : 'WebGL 2 unavailable');
  }
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  pondGL.renderer=String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (SOFTWARE.test(pondGL.renderer) && !allowed) {
    pondGL.software=true;
    throw new Error('WebGL 2 is drawn in software: '+pondGL.renderer);
  }
  return gl;
}
/* "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)" reads better as
   "Intel Iris Xe Graphics, Direct3D11". */
function rendererName() {
  if (!pondGL.renderer) return pondGL.failed ? 'Still picture' : 'Starting';
  /* WebKit hides the real name behind this one, whatever the machine. */
  if (pondGL.renderer==='Apple GPU' && !/Mac|iPhone|iPad/.test(navigator.platform)) return 'Graphics card';
  const inner=pondGL.renderer.match(/^ANGLE \((.*)\)$/)?.[1], parts=(inner || pondGL.renderer).split(',').map(part => part.trim());
  const device=(inner ? parts[1] || parts[0] : parts[0]).replace(/\((R|TM)\)/gi,'').replace(/\(0x[0-9a-f]+\)/gi,'').replace(/\b(vs|ps)_\d_\d\b/g,'').replace(/\s+/g,' ').replace(/ \)/g,')').trim();
  return SOFTWARE.test(pondGL.renderer) ? `${device} (software)` : device;
}
function pondStart() {
  pondGL.canvas=$('#water');
  pondGL.started=performance.now();
  const gl=pondContext(pondGL.canvas);
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL 2 float rendering unavailable');
  pondGL.gl=gl;
  pondGL.parallel=gl.getExtension('KHR_parallel_shader_compile');
  pondGL.building={
    sim:pondLaunch(gl,VERT_SCREEN,FRAG_SIM), surface:pondLaunch(gl,VERT_SCREEN,FRAG_SURFACE),
    height:pondLaunch(gl,VERT_SCREEN,FRAG_HEIGHT), floor:pondLaunch(gl,VERT_SCREEN,FRAG_FLOOR), caustic:pondLaunch(gl,VERT_CAUSTIC,FRAG_CAUSTIC),
    fish:pondLaunch(gl,VERT_FISH,fragFish(false)), mask:pondLaunch(gl,VERT_FISH,fragFish(true)), lily:pondLaunch(gl,VERT_LILY,FRAG_LILY),
    pond:pondLaunch(gl,VERT_SCREEN,FRAG_POND),
  };
  pondGL.screen=gl.createVertexArray();
  gl.bindVertexArray(pondGL.screen);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  /* Fish vertices: position, skin coordinate, depth. */
  pondGL.fishArray=gl.createVertexArray();
  gl.bindVertexArray(pondGL.fishArray);
  pondGL.fishBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,pondGL.fishBuffer);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,8);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,1,gl.FLOAT,false,20,16);
  gl.bindVertexArray(null);
  const waves=new Float32Array(112), phases=new Float64Array(28), omega=new Float64Array(28);
  for (let i=0;i<28;i++) {
    /* Wavelengths of 9 to 64 cm set the size of the caustic cells on the floor. They're a little steeper than
       a calm pond's so the longer waves still focus the light into crisp lines at this depth. */
    const lambda=.09*Math.pow(.64/.09,i/27)*(.8+Math.random()*.4), k=circle/lambda, angle=WIND+(Math.random()-.5)*(i%3 ? 2.2 : 5.6);
    omega[i]=Math.sqrt(9.81*k+7.3e-5*k**3);
    waves.set([Math.cos(angle)*k,Math.sin(angle)*k,1.6*(.019+Math.random()*.016)/k*1000,0],i*4);
    phases[i]=Math.random()*circle;
  }
  pondGL.waves={waves,phases,omega,live:new Float32Array(28),drift:[Math.cos(WIND)*.06,Math.sin(WIND)*.06]};
  pondGL.canvas.addEventListener('webglcontextlost',event => { event.preventDefault(); pondGL.failed=true; pondGL.canvas.dataset.ready='false'; desktop.dataset.fallback='true'; });
}
function pondResize() {
  const gl=pondGL.gl, scale=pondScale(), render=Math.min(dpr,1.5,2560/width);
  const key=[width,height,render].join('x');
  if (pondGL.key===key) return;
  pondGL.key=key;
  for (const target of Object.values(pondGL.targets || {})) {
    if (!target.framebuffer) continue;
    gl.deleteFramebuffer(target.framebuffer);
    target.textures.forEach(texture => gl.deleteTexture(texture));
  }
  const cell=limit(.0055*scale,1.25,3.2), gw=Math.ceil(width/cell), gh=Math.ceil(height/cell);
  const cssW=Math.round(Math.min(width,2048)), cssH=Math.round(height*cssW/width);
  /* How far the slanted sun carries a ray sideways for each metre it sinks. */
  const eta=.75, z=-Math.sqrt(1-eta*eta*(1-SUNRAY[2]**2));
  pondGL.shadowDir=[eta*SUNRAY[0]/-z*scale,eta*SUNRAY[1]/-z*scale];
  const shift=pondGL.shadowDir.map(v => v*1.35);
  pondGL.domain=[-shift[0]-30,-shift[1]-30,width+30,height+30];
  const sw=Math.ceil((pondGL.domain[2]-pondGL.domain[0])/cell), sh=Math.ceil((pondGL.domain[3]-pondGL.domain[1])/cell);
  const mw=Math.ceil((pondGL.domain[2]-pondGL.domain[0])/2), mh=Math.ceil((pondGL.domain[3]-pondGL.domain[1])/2);
  const state=() => pondTarget(gl,[pondTexture(gl,gw,gh,gl.RGBA32F,gl.RGBA,gl.FLOAT,{filter:gl.NEAREST})],gw,gh);
  const bytes=(w,h,mipmap) => pondTexture(gl,w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,{mipmap});
  pondGL.targets={
    a:state(), b:state(),
    surface:pondTarget(gl,[pondTexture(gl,sw,sh,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT)],sw,sh),
    floor:pondTarget(gl,[pondTexture(gl,cssW,cssH,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT),pondTexture(gl,cssW,cssH,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT)],cssW,cssH),
    caustics:pondTarget(gl,[pondTexture(gl,cssW,cssH,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT,{mipmap:true})],cssW,cssH),
    fish:pondTarget(gl,[bytes(cssW,cssH,true),bytes(cssW,cssH,false)],cssW,cssH),
    mask:pondTarget(gl,[bytes(mw,mh,true)],mw,mh),
  };
  for (const id of ['a','b']) { gl.bindFramebuffer(gl.FRAMEBUFFER,pondGL.targets[id].framebuffer); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); }
  pondGL.flip=0;
  pondGL.cell=cell;
  pondGL.canvas.width=Math.round(width*render); pondGL.canvas.height=Math.round(height*render);

  const spacing=Math.max(cell,2.2), mx=Math.ceil((pondGL.domain[2]-pondGL.domain[0])/spacing)+1, my=Math.ceil((pondGL.domain[3]-pondGL.domain[1])/spacing)+1;
  const vertices=new Float32Array(mx*my*2), indices=new Uint32Array((mx-1)*(my-1)*6);
  for (let y=0;y<my;y++) for (let x=0;x<mx;x++) { vertices[(y*mx+x)*2]=x/(mx-1); vertices[(y*mx+x)*2+1]=y/(my-1); }
  let n=0;
  for (let y=0;y<my-1;y++) for (let x=0;x<mx-1;x++) { const i=y*mx+x; indices.set([i,i+1,i+mx,i+1,i+mx+1,i+mx],n); n+=6; }
  if (pondGL.mesh) { gl.deleteVertexArray(pondGL.mesh.array); gl.deleteBuffer(pondGL.mesh.vertices); gl.deleteBuffer(pondGL.mesh.indices); }
  const array=gl.createVertexArray(); gl.bindVertexArray(array);
  const vertexBuffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer); gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const indexBuffer=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  pondGL.mesh={array,vertices:vertexBuffer,indices:indexBuffer,count:indices.length};

  /* Bake the pond bed: first its relief, then its colour and light worked out from that relief. */
  const floor=pondGL.targets.floor, half=() => pondTexture(gl,cssW,cssH,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT);
  const relief=pondTarget(gl,[half(),half()],cssW,cssH), bed={u_size:[width,height],u_ppm:scale,u_shore:VARIANT.shore ? 1 : 0,u_res:[floor.w,floor.h]};
  gl.bindVertexArray(pondGL.screen);
  gl.viewport(0,0,floor.w,floor.h);
  pondUniforms(gl,pondGL.programs.height,bed);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,floor.framebuffer);
  pondBind(gl,0,relief.textures[0]); pondBind(gl,1,relief.textures[1]);
  pondUniforms(gl,pondGL.programs.floor,{...bed,u_height:{unit:0},u_info:{unit:1},u_season:VARIANT.season,u_sun:SUNRAY});
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.deleteFramebuffer(relief.framebuffer);
  relief.textures.forEach(texture => gl.deleteTexture(texture));
}
function pondBind(gl,unit,texture) { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,texture); }
/* Pack a list of things into a vec4 uniform array. */
function pack(list,size,each) {
  const data=new Float32Array(size*4);
  list.slice(0,size).forEach((item,i) => data.set(each(item),i*4));
  return data;
}
/* A petal is a curved sheet, sampled in both its upright and spread poses.
   Depth testing sorts the overlapping sheets, including the stamens inside the cup. */
function lilyMesh() {
  const verts=[],indices=[];
  function sheet(rows,cols,organ,sample) {
    const start=verts.length/12;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=2*i/cols-1,t=j/rows;
      verts.push(...sample(u,t),u,t,...organ);
      if(i && j){
        const b=start+j*(cols+1)+i,a=b-cols-1;
        indices.push(a-1,a,b-1,b-1,a,b);
      }
    }
  }
  VARIANT.blooms.forEach(([pad],cell)=>{
    // A private seed makes each blossom repeatable without consuming pond simulation randomness.
    let seed=4113+pad*331+VARIANT.n*5449;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const twist=random()*circle,lean=[Math.cos(twist+.8),Math.sin(twist+.8)];
    function pose(angle,r,w,z,tilt){
      const x=Math.cos(angle)*r-Math.sin(angle)*w,y=Math.sin(angle)*r+Math.cos(angle)*w;
      const along=x*lean[0]+y*lean[1],cs=Math.cos(tilt),sn=Math.sin(tilt);
      const shift=along*(cs-1)+z*sn;
      return [x+lean[0]*shift,y+lean[1]*shift,z*cs-along*sn];
    }
    const count=23;
    for(let i=-5;i<count;i++){
      const sepal=i<0,rank=sepal?0:i/(count-1);
      const a=twist+(sepal?(i+5)*circle/5:i*2.39996)+(random()-.5)*.13;
      const variation=random(),length=(sepal ? .80 : 1.05-.55*rank)*(.89+.20*random());
      const width=(sepal ? .18 : .210-.073*rank)*(.91+.20*random()),bend=(random()-.5)*.36;
      sheet(20,12,[sepal?0:1,variation,rank,cell],(u,t)=>{
        const sine=Math.max(.00005,Math.sin(Math.PI*t)),belly=sine**.88*(.83+.36*t);
        const alpha=a+bend*t+.11*Math.sin(t*Math.PI);
        const side=u*belly,edge=u*u*belly;
        const petalZ=.060+rank*.165+(.025+.32*rank)*t+(.13+.10*rank)*t*t
          +edge*(.095+.065*rank)+bend*side*.24
          +.019*Math.sin(3*t+variation*4)*u+.023*belly*Math.exp(-15*u*u);
        const open=pose(alpha,.048+(length-.048)*t,width*side,
          sepal ? .02+.026*t+.016*edge : petalZ,.14);
        // The sepals follow the bulge of the bud, narrowing to points below its pink crown.
        const s=t*(sepal ? .71+.16*variation : .94+.06*variation-.11*rank);
        const profile=Math.pow(Math.max(.00001,Math.sin(Math.PI*s)),.76)*(1.17-.38*s);
        const wrap=sepal ? .87*(1-.96*smooth(.43,1,t)) : .77;
        const angle=a+wrap*u+.53*s+bend*s;
        const shell=(sepal ? .277 : .246-.065*rank)*profile*(1.+.076*u+.047*(1.-u*u))
          +.046*(1.-s)+.009*s;
        const shut=pose(angle,shell,0,.045+1.09*s,.78);
        return [...shut,...open];
      });
    }
    for(let i=0;i<41;i++){
      const rank=i/40,a=twist+i*2.39996,variation=random(),tip=.30-.17*rank+.035*random();
      sheet(8,4,[2,variation,rank,cell],(u,t)=>{
        const w=(.010+.017*Math.sin(Math.PI*t)**2)*(.9+.25*variation);
        const r=.044+(.085-.045*rank)*t+tip*.58*t*t;
        const z=.18+.18*t+.055*variation*t+.032*Math.sin(Math.PI*t)-.012*u*u;
        return [...pose(a,r*.26,w*u*.62,z*.79,.78),...pose(a+.13*t,r,w*u,z,.135)];
      });
    }
    sheet(6,32,[3,.5,1,cell],(u,t)=>{
      const a=u*Math.PI,r=.113*t,z=.28-.047*t*t;
      return [...pose(a,r*.4,0,z*.70,.78),...pose(a,r,0,z,.135)];
    });
  });
  return {vertices:new Float32Array(verts),indices:new Uint16Array(indices)};
}
function lilyAtlas(gl,open) {
  const cells=VARIANT.blooms.length,sz=192,w=sz*cells;
  let atlas=pondGL.lily;
  if(!atlas){
    const mesh=lilyMesh(),array=gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    for(const [loc,size,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,4,32]]){
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,48,offset);
    }
    const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,sz);
    const target=()=>{
      const texture=pondTexture(gl,w,sz,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,{mipmap:true});
      const dst=pondTarget(gl,[texture],w,sz);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      return dst;
    };
    atlas=pondGL.lily={array,count:mesh.indices.length,height:target(),color:target(),
      program:pondGL.programs.lily,open:-2};
  }
  // Subpixel changes in spread share a render even in time lapse.
  if(Math.abs(atlas.open-open)<.002)return atlas;
  atlas.open=open;
  gl.bindVertexArray(atlas.array);gl.viewport(0,0,w,sz);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  for(const shadow of [true,false]){
    const target=shadow?atlas.height:atlas.color;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target.framebuffer);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    pondBind(gl,0,shadow?null:atlas.height.textures[0]);
    pondUniforms(gl,atlas.program,{u_open:open,u_shadowView:shadow?1:0,u_cells:cells,u_sun:SUNRAY,u_height:{unit:0}});
    gl.drawElements(gl.TRIANGLES,atlas.count,gl.UNSIGNED_SHORT,0);
    pondBind(gl,0,target.textures[0]);gl.generateMipmap(gl.TEXTURE_2D);
  }
  gl.disable(gl.DEPTH_TEST);
  return atlas;
}

function renderPond(now,dt) {
  if (!pondSetup()) return;
  pondResize();
  const gl=pondGL.gl, scale=pondScale(), P=pondGL.programs, T=pondGL.targets, atm=sky.atm;
  pondGL.skins ||= new Map();
  const skin=image => {
    if (!image?.complete || !image.naturalWidth) return null;
    if (pondGL.skins.has(image)) return pondGL.skins.get(image);
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    pondGL.skins.set(image,texture);
    return texture;
  };
  const pads=pond.pads.length ? pond.pads : padStates(now);
  const padData=pack(pads,8,pad => [pad.x,pad.y,pad.r,pad.a]), tiltData=pack(pads,8,pad => [pad.tx,pad.ty,0,0]);
  const shared={u_size:[width,height],u_ppm:scale,u_shore:VARIANT.shore ? 1 : 0,u_domain:pondGL.domain,u_pads:{vec4:padData},u_padTilt:{vec4:tiltData}};
  if (!motion.matches) pondGL.time+=dt;
  const time=pondGL.time;
  gl.disable(gl.BLEND);
  gl.bindVertexArray(pondGL.screen);

  const grid=[T.a.w,T.a.h];
  pondGL.accumulator=Math.min(pondGL.accumulator+(motion.matches?0:dt),.05);
  let steps=0;
  while ((pondGL.accumulator>=1/60 || (pond.drops.length && !steps)) && steps<3) {
    pondGL.accumulator=Math.max(0,pondGL.accumulator-1/60);
    const from=pondGL.flip ? T.b : T.a, to=pondGL.flip ? T.a : T.b;
    gl.bindFramebuffer(gl.FRAMEBUFFER,to.framebuffer); gl.viewport(0,0,to.w,to.h);
    pondBind(gl,0,from.textures[0]);
    pondUniforms(gl,P.sim,{...shared,u_state:{unit:0},u_grid:grid,u_drops:{vec4:pack(pond.drops,32,drop => drop)},u_dropCount:{int:Math.min(32,pond.drops.length)}});
    gl.drawArrays(gl.TRIANGLES,0,3);
    pond.drops=[];
    pondGL.flip^=1; steps++;
  }
  const state=pondGL.flip ? T.b : T.a;

  gl.bindFramebuffer(gl.FRAMEBUFFER,T.surface.framebuffer); gl.viewport(0,0,T.surface.w,T.surface.h);
  pondBind(gl,0,state.textures[0]);
  const {waves,phases,omega,drift,live}=pondGL.waves, flow=time*POND_FLOW;
  for (let i=0;i<28;i++) live[i]=(phases[i]-omega[i]*flow)%circle;
  const gust=[(drift[0]*flow)%256,(drift[1]*flow)%256];
  pondUniforms(gl,P.surface,{...shared,u_state:{unit:0},u_grid:grid,u_out:[T.surface.w,T.surface.h],u_cell:pondGL.cell/scale*1000,u_time:time,u_waves:{vec4:waves},u_phases:{floats:live},u_gust:gust});
  gl.drawArrays(gl.TRIANGLES,0,3);

  /* Fish: the koi as ribbons along their spines (deepest first), then the fry as small tapered quads. */
  const school=[...pond.school].sort((a,b) => b.depth-a.depth), fry=pond.fry;
  /* Sunken pebbles and their silt share the fish layer, so they blur, dim and throw shadows with depth as the fish do. */
  const sunk=pond.stones.filter(stone => stone.phase!=='air'), puffs=sunk.filter(stone => stone.phase==='rest' && now-stone.rested<2600);
  const data=new Float32Array((school.length*FISH_STRIP+fry.length*18+(sunk.length+puffs.length)*6)*5);
  school.forEach((koi,n) => {
    const L=fishLength(koi), half=L/6;
    bodyPoints(koi,L).forEach((point,i) => {
      const u=1-i/KOI_JOINTS;
      data.set([point.x-point.nx*half,point.y-point.ny*half,u,0,koi.depth,point.x+point.nx*half,point.y+point.ny*half,u,1,koi.depth],(n*FISH_STRIP+i*2)*5);
    });
  });
  const fryLength=.07*scale, fryHalf=fryLength*.13;
  let at=school.length*FISH_STRIP*5;
  for (const f of fry) {
    const cx=Math.cos(f.a), cy=Math.sin(f.a), ring=[];
    for (let i=0;i<4;i++) {
      const s=i/3, wag=Math.sin(f.phase-s*2.6)*s*s*fryLength*.12;
      const x=f.x+cx*fryLength*(.4-s)-cy*wag, y=f.y+cy*fryLength*(.4-s)+cx*wag;
      ring.push([x+cy*fryHalf,y-cx*fryHalf,1-s,0,.2],[x-cy*fryHalf,y+cx*fryHalf,1-s,1,.2]);
    }
    for (let i=0;i<3;i++) for (const k of [0,1,2,1,3,2]) { data.set(ring[i*2+k],at); at+=5; }
  }
  const square=(x,y,half,depth,seed,fade) => {
    for (const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,-1],[1,1],[-1,1]]) { data.set([x+dx*half,y+dy*half,seed*4+dx,Math.round(limit(fade,0,1)*100)*4+dy,depth],at); at+=5; }
  };
  const firstStone=at/5;
  for (const stone of sunk) square(stone.x,stone.y,.027*scale*stone.size,stone.depth,stone.seed,stone.gone ? 1-(now-stone.gone)/3000 : 1);
  for (const stone of puffs) { const t=(now-stone.rested)/2600; square(stone.x,stone.y,(.05+.1*t)*scale,Math.max(.01,stone.floor-.03),stone.seed,.55*Math.pow(1-t,1.5)); }
  const drawFish=(program,toMask) => {
    const base={u_size:[width,height],u_domain:pondGL.domain,u_shadowDir:pondGL.shadowDir,u_toMask:toMask,u_koi:{unit:0}};
    if (sunk.length) {
      const texture=skin(fishImage) || skin(shubunkinImage);
      if (texture) pondBind(gl,0,texture);
      pondUniforms(gl,program,{...base,u_kind:3}); gl.drawArrays(gl.TRIANGLES,firstStone+sunk.length*6,puffs.length*6);
      pondUniforms(gl,program,{...base,u_kind:2}); gl.drawArrays(gl.TRIANGLES,firstStone,sunk.length*6);
    }
    school.forEach((koi,n) => {
      const texture=skin(koi.image);
      if (!texture) return;
      pondBind(gl,0,texture);
      pondUniforms(gl,program,{...base,u_kind:0,u_mouth:[noseU(koi.image),koi.mouth,fishLength(koi),0],u_dyeW:koi.dye.w,u_dyeR:koi.dye.r,u_dyeK:koi.dye.k});
      gl.drawArrays(gl.TRIANGLE_STRIP,n*FISH_STRIP,FISH_STRIP);
    });
    if (fry.length) { pondUniforms(gl,program,{...base,u_kind:1}); gl.drawArrays(gl.TRIANGLES,school.length*FISH_STRIP,fry.length*18); }
  };
  gl.bindVertexArray(pondGL.fishArray);
  gl.bindBuffer(gl.ARRAY_BUFFER,pondGL.fishBuffer); gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.fish.framebuffer); gl.viewport(0,0,T.fish.w,T.fish.h);
  gl.clear(gl.COLOR_BUFFER_BIT);
  drawFish(P.fish,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.mask.framebuffer); gl.viewport(0,0,T.mask.w,T.mask.h);
  gl.clear(gl.COLOR_BUFFER_BIT);
  drawFish(P.mask,1);
  gl.disable(gl.BLEND);
  pondBind(gl,0,T.fish.textures[0]); gl.generateMipmap(gl.TEXTURE_2D);
  pondBind(gl,0,T.mask.textures[0]); gl.generateMipmap(gl.TEXTURE_2D);

  const blooms=bloomStates(), lamps=pond.lamps, inlet=pond.inlet, lampHalf=lampSize();
  const atlas=lilyAtlas(gl,blooms[0].open);
  const bloomInfo=(b,i)=>[Math.cos(b.turn),Math.sin(b.turn),(i+.5)/blooms.length,1/blooms.length];
  const things={
    u_time:time,u_sun:SUNRAY,u_shade:VARIANT.shade,
    u_blooms:{vec4:pack(blooms,4,b=>{
      const height=b.r*(1-b.open);
      return [b.x+.30*height,b.y+.28*height,b.r*lerp(.44,1,b.open),b.open];
    })},u_bloomCount:{int:blooms.length},
    u_lamps:{vec4:pack(lamps,6,lamp => [lamp.x,lamp.y,lampHalf,lamp.gain])},u_lampCount:{int:Math.min(6,lamps.length)},
    u_inlet:inlet ? [inlet.base.x,inlet.base.y,inlet.tip.x,inlet.tip.y] : [0,0,0,0],u_inletFx:inlet ? [1,inlet.hit.x,inlet.hit.y,0] : [0,0,0,0],
  };
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.caustics.framebuffer); gl.viewport(0,0,T.caustics.w,T.caustics.h);
  gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
  pondBind(gl,0,T.surface.textures[0]); pondBind(gl,1,T.floor.textures[0]); pondBind(gl,2,T.mask.textures[0]);
  pondUniforms(gl,P.caustic,{...shared,...things,u_surface:{unit:0},u_floor:{unit:1},u_mask:{unit:2}});
  gl.bindVertexArray(pondGL.mesh.array);
  gl.drawElements(gl.TRIANGLES,pondGL.mesh.count,gl.UNSIGNED_INT,0);
  gl.disable(gl.BLEND);
  pondBind(gl,0,T.caustics.textures[0]); gl.generateMipmap(gl.TEXTURE_2D);

  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,pondGL.canvas.width,pondGL.canvas.height);
  /* Everything small that sits on the water. Each entry: where it is, how far its drawing reaches, and
     the two vec4s the shader reads for it. */
  const radius=Math.max(3,.0105*scale), bubbleSize=Math.max(1.6,.0075*scale), fly=pond.dragonfly;
  const items={
    pellet:pond.pellets.filter(pellet => pellet.landed).slice(-24).map(pellet => {
      const sink=pellet.stone ? (now-pellet.born)/1100 : 0, size=radius*pellet.size*(pellet.stone ? 1-.45*sink : pellet.shrink ?? 1);
      return {x:pellet.x,y:pellet.y,r:size*1.6,a:[pellet.x,pellet.y,size,pellet.stone ? Math.pow(1-sink,1.5) : limit((25000-(now-pellet.born))/3000,0,1)],b:[pellet.seed,limit((now-pellet.born)/9000,0,1),pellet.kind,0]};
    }),
    bubble:pond.bubbles.filter(bubble => now>=bubble.born).slice(-48).map(bubble => {
      const t=(now-bubble.born)/bubble.life, size=bubbleSize*bubble.size*Math.min(1,t*8);
      return {x:bubble.x,y:bubble.y,r:size*1.4,a:[bubble.x,bubble.y,size,1-Math.pow(t,6)]};
    }),
    leaf:pond.leaves.filter(leaf => !leaf.wait && leaf.alpha>0).slice(0,12).map(leaf => ({x:leaf.x,y:leaf.y,r:leaf.size*(2+7*leaf.lift),a:[leaf.x,leaf.y,leaf.size,leaf.a],b:[leaf.seed,leaf.kind,leaf.alpha,leaf.lift]})),
    bloom:blooms.map((b,i) => ({x:b.x,y:b.y,r:b.r*1.5,a:[b.x,b.y,b.r,b.open],b:bloomInfo(b,i)})),
    lamp:lamps.slice(0,6).map(lamp => ({x:lamp.x,y:lamp.y,r:1.2*scale,a:[lamp.x,lamp.y,lampHalf,lamp.gain],b:[lamp.a,0,0,0]})),
    fly:pond.flies.filter(f => f.show>.001).slice(0,12).map(f => ({x:f.x,y:f.y,
      r:f.glow>.002 ? .13*scale : Math.max(.014*scale,2.35)*3.5,
      a:[f.x,f.y,f.glow,f.h],b:[Math.cos(f.a),Math.sin(f.a),.68+.24*Math.sin(f.beat),f.tint]})),
  };
  const names={pellet:['u_pellets','u_pelletInfo','u_pelletCount',24],bubble:['u_bubbles',null,'u_bubbleCount',16],leaf:['u_leaves','u_leafInfo','u_leafCount',12],
    bloom:['u_blooms','u_bloomInfo','u_bloomCount',4],lamp:['u_lamps','u_lampInfo','u_lampCount',6],fly:['u_flies','u_flyInfo','u_flyCount',12]};
  for (const stone of pond.stones) {
    if (stone.phase!=='air') continue;
    const u=limit((now-stone.born)/STONE_FALL,0,1), high=.5*(1-u*u), size=.024*scale*stone.size*(1+2.2*high);
    items.pellet.push({x:stone.x,y:stone.y,r:size*1.6+high*scale,a:[stone.x,stone.y,size,Math.min(1,.25+u*4)],b:[stone.seed,0,4,high]});
  }
  items.splash=pond.splashes.map(splash => ({x:splash.x,y:splash.y,r:.35*scale,a:[splash.x,splash.y,(now-splash.t)/1000,1]}));
  names.splash=['u_splashes',null,'u_splashCount',3];
  const flyBox=fly && fly.show>.01 ? [fly.x-.2*scale,fly.y-.2*scale,fly.x+.2*scale+pondGL.shadowDir[0],fly.y+.2*scale+pondGL.shadowDir[1]] : null;
  const pipeBox=inlet ? [Math.min(inlet.hit.x,inlet.tip.x)-.2*scale,Math.min(inlet.base.y,inlet.tip.y)-.2*scale,width,Math.max(inlet.base.y,inlet.tip.y)+.4*scale] : null;
  pondBind(gl,0,T.surface.textures[0]); pondBind(gl,1,T.floor.textures[0]); pondBind(gl,2,T.floor.textures[1]);
  pondBind(gl,3,T.caustics.textures[0]); pondBind(gl,4,T.fish.textures[0]); pondBind(gl,5,T.fish.textures[1]);
  pondBind(gl,6,atlas.height.textures[0]);pondBind(gl,7,atlas.color.textures[0]);
  pondUniforms(gl,P.pond,{u_lilyColor:{unit:7},u_lilyShadow:{unit:6},u_flyShow:pond.flies[0]?.show ?? 0,...shared,...things,u_surface:{unit:0},u_floor:{unit:1},u_floorLight:{unit:2},u_caustics:{unit:3},u_fish:{unit:4},u_fishDepth:{unit:5},
    u_res:[pondGL.canvas.width,pondGL.canvas.height],
    u_sunCol:atm.sun,u_amb:atm.amb,u_low:atm.low,u_up:atm.up,u_cloudCol:atm.cloud,u_canopyCol:atm.canopy,u_tint:atm.tint,
    u_skyFx:[atm.cover,atm.stars,atm.stars,atm.crisp],u_fx:[VARIANT.season,atm.night,atm.expo,sky.wet],
    u_dfly:fly ? [fly.x,fly.y,fly.a,fly.h] : [0,0,0,0]});
  /* The pond is drawn as a grid of tiles, and each tile is only told about the things that reach into
     it. A pixel then loops over the one or two leaves near it instead of every leaf in the pond. */
  const cw=pondGL.canvas.width, ch=pondGL.canvas.height, nx=8, ny=5, k=cw/width, last=pondGL.tileCounts ||= {};
  gl.bindVertexArray(pondGL.screen);
  gl.enable(gl.SCISSOR_TEST);
  for (let ty=0;ty<ny;ty++) for (let tx=0;tx<nx;tx++) {
    const left=Math.round(tx*cw/nx), right=Math.round((tx+1)*cw/nx), bottom=Math.round(ty*ch/ny), top=Math.round((ty+1)*ch/ny);
    const x0=left/k-2, x1=right/k+2, y0=(ch-top)/k-2, y1=(ch-bottom)/k+2, values={};
    const touches=box => box && box[2]>=x0 && box[0]<=x1 && box[3]>=y0 && box[1]<=y1;
    for (const kind in items) {
      const [first,second,count,size]=names[kind], key=kind+tx+'_'+ty;
      const near=items[kind].filter(item => item.x+item.r>=x0 && item.x-item.r<=x1 && item.y+item.r>=y0 && item.y-item.r<=y1);
      if (!near.length && last[key]===0) { values[count]={int:0}; continue; }
      last[key]=near.length;
      values[count]={int:near.length};
      values[first]={vec4:pack(near,size,item => item.a)};
      if (second) values[second]={vec4:pack(near,size,item => item.b)};
    }
    values.u_dflyFx=touches(flyBox) ? [.11*scale,fly.blur,fly.show,0] : [0,0,0,0];
    values.u_inletFx=touches(pipeBox) ? [1,inlet.hit.x,inlet.hit.y,0] : [0,0,0,0];
    pondUniforms(gl,P.pond,values);
    gl.scissor(left,bottom,right-left,top-bottom);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.bindVertexArray(null);
  if (pondGL.canvas.dataset.ready!=='true') {
    /* Reading one pixel back waits for the graphics card to finish this first frame, which gives an honest
       figure for how long the pond took to get going. */
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    pondGL.compileMs=Math.round(performance.now()-pondGL.started);
    pondGL.canvas.dataset.ready='true';
  }
}
