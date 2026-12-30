#!/usr/bin/env python3
"""Builds ../../volcano-smoke.html: five kinds of volcano smoke with sliders and presets.
   The scene is ../volcano.js, unchanged on disk; the swaps below open up its smoke so sliders can reach it.
   build.py [output file] [inline output file]"""
import sys, re, json, base64, pathlib
H = pathlib.Path(__file__).parent; L = H.parent
s = (L / 'volcano.js').read_text()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (s.count(a), a[:100]); s = s.replace(a, b)
# air: lift, an optional ceiling where the smoke stops rising, swirl
rep("uniform float con,turb;uniform vec2 pv;vec3 cn(", "uniform float con,turb,buoy,cap,lid;uniform vec2 pv;vec3 cn(")
rep("v.y+=dt*(k.g*${BUOY}-min(k.r,1.2)*.35);", "{float ov=smoothstep(cap-5.,cap+1.,p.y);v.y+=dt*(k.g*buoy*(1.-ov)-min(k.r,1.2)*.35-lid*m);if(ov>0.){v.y-=dt*m*ov*max(p.y-cap+2.,0.)*5.;v.y*=exp(-dt*ov*2.2);v.x+=dt*m*ov*sign(p.x-ctr.x)*4.5;}}")
rep("con:1,turb:10,", "con:SM.con,turb:SM.turb,buoy:+BUOY*SM.rise,cap:99,lid:0,wane:0,")
rep("uniform vec3 jit,eye,cr_,cu_,cf_,cv;uniform float gone;", "uniform vec3 jit,eye,cr_,cu_,cf_,cv;uniform float gone,wane;")
rep("  if(sol(p)<-.35)k*=0.;", "  k*=exp(-dt*wane*(.25+max(p.y-17.,0.)*.09));if(sol(p)<-.35)k*=0.;")
rep("length(r)+(n-.5)*1.3)", "length(r)+(n-.5)*.6*jet.w)")
# the vent
rep("jet:[max(.6,(6.5+8*q+15*burst)*sl),0,0,VENT]", "jet:[max(.6,(6.5+8*q+15*burst)*sl*SM.jet*(SM.pulse?pu*1.7:1)),0,0,SM.vent],lid:SM.lid,cap:SM.cap,wane:SM.wane")
rep("ql:[1.5+1.5*q,.62+.6*q,smooth(.95,.25,q)*.35+.03,0],swell:1.0+1.5*burst", "ql:[(1.5+1.5*q)*SM.dens*(SM.pulse?pu:1),(.62+.6*q)*SM.heat*(SM.pulse?.2+pu:1),smooth(.95,.25,q)*.35+.03,0],swell:(1.0+1.5*burst)*SM.swell*(SM.pulse?.35+.55*pu:1)")
rep("z=Col.seed[6];\n", "z=Col.seed[6];\n /* single shots: a strong push, then a pause */if(SM.pulse){puT-=dt;if(puT<0){puT=SM.pulse*rnd(.75,1.3);puL=.42*rnd(.8,1.25)}puL-=dt}const pu=SM.pulse?(puL>0?1:.0):1;\n")
rep("function ashStep(", "let puT=0,puL=0;function ashStep(")
# the slopes: smoke that keeps pouring over the rim
rep("if(pf>0)sOn=max(sOn,14);", "if(pf>0||SM.spill>0)sOn=max(sOn,14);")
rep("pf>0?2.2:0,1.9]", "pf>0?2.2:SM.spill,pf>0?1.9:2.4]")
rep("X.to(lava.w);pLava.use({t:lava.r,gc:gcl.r,", "X.to(lava.w);pLava.use({t:lava.r,gc:SM.spill>0?noGc:gcl.r,")
rep("const pBl=X.prog(", "const noGc=X.fbo(2,2,16);const pBl=X.prog(")
rep("ashStep(.036,null)}cp=null;", "ashStep(.036,null);if(SM.spill>0){X.to(gcl.w);pGc.use({t:gcl.r,lv:lava.r,hm:hmT,box:BOX,lb:LB,pf:[CX,CZ-4,SM.spill,2.4],dt:.05,T:t+grown*.05,wx:0,dcy:SM.dcy});X.tri();gcl.swap();sOn=14;slopeStep(.045,null,1)}}cp=null;")
rep("if(grown===26){", "if(grown===26&&!(SM.spill>0)){")
rep("q.r*=exp(-dt*.13);", "q.r*=exp(-dt*(.13+dcy));"); rep("uniform float dt,T,wx;void main(){vec2 p=lb.xy", "uniform float dt,T,wx,dcy;void main(){vec2 p=lb.xy")
rep("dt:dts,T:t,wx}", "dt:dts,T:t,wx,dcy:pf>0?0:SM.dcy}")
# single shots leave the vent torn, not as a ball
rep("vec3(jit.x+r.x*.5,jet.x*(1.15-.5*dot(r,r)/(jet.w*jet.w)),jit.y+r.y*.5)", "vec3(jit.x+r.x*.5,jet.x*(1.15-.5*dot(r,r)/(jet.w*jet.w))*(1.+jet.y*3.4*(texture(nz,vec3(r*.13,T*.55+jit.z)).r-.5)),jit.y+r.y*.5)+jet.y*jet.x*1.5*cn(vec3(r*.09,T*.4-jit.z))")
rep(":1)),0,0,SM.vent]", ":1)),SM.pulse?1:0,0,SM.vent]")
# the hand
rep("return{ca:[p[0],p[1],1.4/Z,.85*smooth(1.5,9,s)]", "if(SM.hand<=0)return null;const m2=m*min(SM.hand,1.8);return{ca:[p[0],p[1],1.4*(.6+.4*SM.hand)/Z,min(1,.85*SM.hand)*smooth(1.5,9,s)]")
rep("pv:[cq[0]*m,cq[1]*m],gone:min(1.5,hypot(v[0],v[1])*dt*.32)", "pv:[cq[0]*m2,cq[1]*m2],gone:min(1.5,hypot(v[0],v[1])*dt*.32*SM.hand)")
# the look
rep("float shape(float th,float n){float h=", "uniform float grn,edg,thk,dkn,glo;float shape(float th,float n){n*=grn;float h=")
rep("return smoothstep(.0,.26,h*1.15-.42+", "return smoothstep(.26-edg,edg,h*1.15-.42+")
rep("float dk=low?1.-smoothstep(.1,.6,pale):0.;al*=1.-(.50-.30*ngt)*dk;", "float dk=low?1.-smoothstep(.1,.6,pale):0.;al*=1.-(.50-.30*ngt)*dk;al=dkn<.5?mix(vec3(low?.58:.92,low?.60:.93,low?.62:.95),al,smoothstep(0.,.5,dkn)):mix(al,vec3(.052,.047,.045),smoothstep(.5,1.,dkn)*.9);")
rep("float a=1.-exp(-k*step_*3.6);", "float a=1.-exp(-k*step_*3.6*thk);")
rep("L+=lavaC*heat*gv*", "L+=lavaC*heat*glo*gv*"); rep("em=lavaC*ho*heat*", "em=lavaC*ho*heat*glo*")
rep("slo:sOn>0?1:0,", "slo:sOn>0?1:0,grn:SM.grn,edg:SM.edg,thk:SM.thk,dkn:SM.dkn,glo:SM.glo,")
# one engine serves every card
i = s.index("SCENES.push({"); print(s[i:i+200].split("\n")[0][:200])
shell = (H / 'shell.js').read_text()
js = "const SLUG='volcano-smoke';\n" + ''.join((L / f).read_text() + '\n' for f in ['core.js', 'gfx.js', 'fluid.js']) + 'let SM={};\n' + s + '\n' + shell.split('/*----*/')[0]
P = [(H / f'{i}.webp') for i in range(1, 6)]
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
