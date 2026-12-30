#!/usr/bin/env python3
"""Builds ../../volcano-smoke.html: slider settings for the volcano's ash.
   The scene is ../volcano.js, unchanged on disk; the swaps below open up its smoke so sliders can reach it.
   build.py [output file] [inline output file]"""
import sys, re, json, base64, pathlib
H = pathlib.Path(__file__).parent; L = H.parent
s = (L / 'volcano.js').read_text()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
# air: lift and swirl
rep("uniform float con,turb;uniform vec2 pv;vec3 cn(", "uniform float con,turb,buoy;uniform vec2 pv;vec3 cn(")
rep("v.y+=dt*(k.g*${BUOY}-", "v.y+=dt*(k.g*buoy-")
rep("con:1,turb:10,", "con:SM.con,turb:SM.turb,buoy:+BUOY*SM.rise,wane:0,")
rep("uniform vec3 jit,eye,cr_,cu_,cf_,cv;uniform float gone;", "uniform vec3 jit,eye,cr_,cu_,cf_,cv;uniform float gone,wane;")
rep("  if(sol(p)<-.35)k*=0.;", "  k*=exp(-dt*wane*(.25+max(p.y-17.,0.)*.09));if(sol(p)<-.35)k*=0.;")
rep("length(r)+(n-.5)*1.3)", "length(r)+(n-.5)*.6*jet.w)")
# the vent
rep("+15*burst)*sl),0,0,VENT]", "+15*burst)*sl*SM.jet),0,0,SM.vent],wane:SM.wane")
rep("ql:[1.5+1.5*q,", "ql:[(1.5+1.5*q)*SM.dens,"); rep("swell:1.0+1.5*burst", "swell:(1.0+1.5*burst)*SM.swell")
# the hand
rep("return{ca:[p[0],p[1],1.4/Z,.85*smooth(1.5,9,s)]", "if(SM.hand<=0)return null;const m2=m*min(SM.hand,1.8)*(SM.cs?.3:1);return{ca:[p[0],p[1],1.4*(.6+.4*SM.hand)/Z,min(1,.85*SM.hand)*smooth(1.5,9,s)]")
rep("pv:[cq[0]*m,cq[1]*m],gone:min(1.5,hypot(v[0],v[1])*dt*.32)", "pv:[cq[0]*m2,cq[1]*m2],gone:min(1.5,hypot(v[0],v[1])*dt*.32*SM.hand*(SM.cs?0:1))")
# the look
rep("float shape(float th,float n){float h=", "uniform float grn,edg,dkn,glo;float shape(float th,float n){n*=grn;float h=")
rep("return smoothstep(.0,.26,h*1.15-.42+", "return smoothstep(.26-edg,edg,h*1.15-.42+")
rep("float dk=low?1.-smoothstep(.1,.6,pale):0.;al*=1.-(.50-.30*ngt)*dk;", "float dk=low?1.-smoothstep(.1,.6,pale):0.;al*=1.-(.50-.30*ngt)*dk;al=dkn<.5?mix(vec3(low?.58:.92,low?.60:.93,low?.62:.95),al,smoothstep(0.,.5,dkn)):mix(al,vec3(.022,.020,.020),smoothstep(.5,1.,dkn)*.95);")
rep("L+=lavaC*heat*gv*", "L+=lavaC*heat*glo*gv*"); rep("em=lavaC*ho*heat*", "em=lavaC*ho*heat*glo*")
rep("slo:sOn>0?1:0,", "slo:sOn>0?1:0,grn:SM.grn,edg:SM.edg,dkn:SM.dkn,glo:SM.glo,")
# tactical smoke: the pointer shoots a tunnel along the line of sight, a click sets off a blast; both close again
rep(" vec3 gA,gB;vec4 cw;/*", """ uniform vec4 hs[24],bl[2];uniform int hn;uniform float sft;float cutp=1.;
 /* hs: where on the view plane, how wide, how open. Torn edges, no two alike */void tunnels(vec2 q){for(int i=0;i<hn;i++){vec2 a=(q-hs[i].xy)/max(hs[i].z,1e-5);float l=length(a);if(l>2.2)continue;l+=(vn(a*2.1+hs[i].xy*400.)-.5)*.75+(vn(a*5.+hs[i].xy*700.)-.5)*.3;cutp=min(cutp,1.-hs[i].w*(1.-smoothstep(.45,1.2,l)));}}
 float cut(vec3 p){float c=cutp;for(int i=0;i<2;i++)if(bl[i].w>0.)c*=smoothstep(.5,1.12,length(p-bl[i].xyz)/bl[i].w);return c;}
 vec3 gA,gB;vec4 cw;/*""")
rep(".r;return th<.05?0.:shape(th,grain1(q));}", ".r*cut(q);return th<.05?0.:shape(th,grain1(q));}")
rep("};if(k.r<.05)return 0.;gA=", "};k*=cut(p);if(k.r<.05)return 0.;gA=")
rep("vec3 d=normalize(B*vec3(q,1.));vec4 g=texture(g0,uv);float mx=", "if(hn>0)tunnels(q);vec3 d=normalize(B*vec3(q,1.));vec4 g=texture(g0,uv);float mx=")
rep("exp(-s*(low?2.6:1.7))*.92+.10)", "exp(-s*(low?2.6:1.7)*(1.-.5*sft))*.92+.10+.07*sft)"); rep("(1.-.62*oc)*.95;", "(1.-(.62-.25*sft)*oc)*(.95+.5*sft);")
rep("uniform float swell;vec4 F(", "uniform float swell;uniform vec4 bs;vec4 F("); rep("-swell*smoothstep(.05,.9,D3(D_,u).g)", "-bs.w*exp(-dot(D0+u*DS-bs.xyz,D0+u*DS-bs.xyz)*.075)-swell*smoothstep(.05,.9,D3(D_,u).g)")
rep("con:SM.con,turb:SM.turb,", "bs:blNow,con:SM.con,turb:SM.turb,")
rep("const Air=(", "let blNow=[0,0,0,0];const Air=(")
rep("/* the pointer in the smoke:", """/* a shot opens at once, holds a moment and heals */let shots=[],blasts=[];
function tactical(dt){const P=E.ptr,a=[(P.x/E.W-.5)*asp*fov,(.5-P.y/E.H)*fov];shots=shots.filter(o=>(o.t+=dt)<1.9);blasts=blasts.filter(o=>(o.t+=dt)<3.3);blNow=[0,0,0,0];
 /* moving fires a burst: single holes scattered about the path, never one long slit */if(SM.cs&&SM.hand>0&&P.in&&grown>=260){const p=tactical.p||a,m=hypot(a[0]-p[0],a[1]-p[1]);tactical.w=(tactical.w??0)-dt;tactical.d=(tactical.d||0)+m;if(m>.0008&&tactical.w<0&&tactical.d>.03){tactical.w=.055;tactical.d=0;const g=rnd(TAU),k=.022*sqrt(rnd());shots.push({c:[a[0]+cos(g)*k,a[1]+sin(g)*k],r:rnd(.8,1.25),t:0});shots=shots.slice(-22)}tactical.p=a}else tactical.p=null;
 for(const o of blasts){const s=o.t<.2?11:o.t>.7&&o.t<2.2?-1.5:0;if(s)blNow=[...o.p,s]}
 const hs=[],R=1.55/60*(.35+.65*SM.hand);for(const o of shots)hs.push(...o.c,R*o.r*(.55+.45*smooth(0,.09,o.t))*(1-.45*smooth(.5,1.9,o.t)),smooth(-.02,.05,o.t)*(1-smooth(.5,1.9,o.t)));for(const o of blasts){const d=V.sub(o.p,cam.e),z=V.dot(d,cam.f);hs.push(V.dot(d,cam.r)/z,V.dot(d,cam.up)/z,6.4/60*(1-pow(1-clamp(o.t/.22),3))*(1-.35*smooth(.8,3.2,o.t)),1-smooth(.9,3.2,o.t))}const hn=hs.length/4;while(hs.length<96)hs.push(0,0,0,0);
 const bl=[];for(let i=0;i<2;i++){const o=blasts[i];bl.push(...(o?[...o.p,8.2*(1-pow(1-clamp(o.t/.28),3))*(1-smooth(.7,3.3,o.t))]:[0,0,0,0]))}return{hs,bl,hn}}
function blast(p){blasts=blasts.slice(-1);blasts.push({p,t:0});shake=max(shake,.3);E.snd.hiss(90,1.4,.9,'lowpass');E.snd.tone(70,.7,.4,'sine',30);for(let i=0;i<34;i++){const a=rnd(TAU),e=rnd(-1,1),v=rnd(3,9);api.fz.push({p:[...p],v:[cos(a)*v,e*v*.7+1,-abs(sin(a)*v)*.6],h:rnd(.5,.9)})}}
/* the pointer in the smoke:""")
rep("/* the ash */let cNow=null;", "/* the ash */const tac=tactical(dt);let cNow=null;")
rep("grn:SM.grn,", "...tac,sft:SM.cs?1:0,grn:SM.grn,")
rep("abs(lastH-h)>.05?1:min(.7,", "abs(lastH-h)>.05?1:tac.hn||blasts.length?.72:min(.7,")
rep("if(p[1]>TOP-1&&abs(p[0]-CX)<4+.3*(p[1]-TOP))strike(", "if(SM.cs&&p[1]>TOP-2&&abs(p[0]-CX)<22){blast([p[0],p[1],CZ]);return}if(p[1]>TOP-1&&abs(p[0]-CX)<4+.3*(p[1]-TOP))strike(")
rep("Col.clear();Slo.clear();sOn=0;rs=[]", "Col.clear();Slo.clear();sOn=0;shots=[];blasts=[];rs=[]")
# one engine serves every card
shell = (H / 'shell.js').read_text()
js = "const SLUG='volcano-smoke';\n" + ''.join((L / f).read_text() + '\n' for f in ['core.js', 'gfx.js', 'fluid.js']) + 'let SM={};\n' + s + '\n' + shell.split('/*----*/')[0]
P = [(H / f'{i}.webp') for i in re.findall(r'\{n:(\d+)', shell)]
js += 'const POST=' + json.dumps(['data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode() if p.exists() else '' for p in P]) + ';\nconst INFO={};\n' + (L / 'ui.js').read_text() + '\n' + shell.split('/*----*/')[1]
T = {'notes': ':root{--bg:#0c1015;--surface:#121923;--text:#e8edf3;--muted:#99a6b5;--line:#2b3745;--hot:#68d7ff}',
     'inline': ':root{--bg:transparent;--surface:var(--card);--text:var(--foreground);--muted:var(--muted-foreground);--line:var(--border);--hot:var(--info,#4aa8e0)}'}
def page(mode):
    font = '\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap">' if mode == 'notes' else ''
    return f'''<!doctype html>
<html lang="en" data-mode="{mode}">
<head>
<!-- Generated by wallpaper-lab/volcano-smoke/build.py. Edit the sources there. -->
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Volcano smoke</title>{font}
<style>{T[mode]}
{(L / 'page.css').read_text()}
{(H / 'style.css').read_text()}</style>
</head>
<body><main>{'<h1>Volcano smoke</h1>' if mode == 'notes' else ''}<div class="ctl" id="all" role="group" aria-label="Controls for all variations"></div><div id="list"></div></main>
<script>
(()=>{{{js}
window.__LAB=W5}})();
</script></body></html>
'''
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else L.parent / 'volcano-smoke.html'
out.write_text(page('notes')); print(out, len(js))
if len(sys.argv) > 2: pathlib.Path(sys.argv[2]).write_text(page('inline'))
