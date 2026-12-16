#!/usr/bin/env python3
"""Build the live world prototype pages into the repo root.

Each page is page.html with shell.css, one scene file and shell.js inlined.

    python3 live-worlds/build.py
"""
import os, pathlib, re

here = pathlib.Path(__file__).resolve().parent
out_dir = pathlib.Path(os.environ.get('WORLDS_OUT', here.parent))
read = lambda name: (here / name).read_text().rstrip('\n')
SCENES = [
    ('sand-garden', 'sand.js', 'Sand garden: a live wallpaper prototype', 'Sand garden you can rake'),
    ('hillside-town', 'town.js', 'Hillside town: a live wallpaper prototype', 'Hillside town that follows your day'),
    ('true-sky', 'sky.js', 'True sky: a live wallpaper prototype', 'The real sky above you'),
    ('void-strike-orbit', 'orbit.js', 'Void Strike orbit: a live wallpaper prototype', 'The Void Strike title screen as a live wallpaper'),
]
for slug, scene, title, h1 in SCENES:
    if not (here / scene).exists():
        print('skip', slug)
        continue
    code = read(scene)
    for name in re.findall(r'/\*@FILE:([\w.-]+)@\*/', code):      # a scene may inline data files kept beside it
        code = code.replace('/*@FILE:' + name + '@*/', read(name))
    page = read('page.html') + '\n'
    for key, value in {'@TITLE@': title, '@H1@': h1, '@CSS@': read('shell.css'), '@JS@': code + '\n' + read('shell.js')}.items():
        assert key in page, key
        page = page.replace(key, value)
    (out_dir / (slug + '.html')).write_text(page)
    print(slug + '.html', len(page))
