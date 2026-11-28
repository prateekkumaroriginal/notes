#!/usr/bin/env python3
"""Build fable-pond-1.html and fable-pond-2.html in the repo root.

The two pages share every line of code. They differ only in the config object from variants.json,
which the build drops into core.js as VARIANT, and in their titles.

    python3 fable-pond/build.py
"""
import json, os, pathlib

here = pathlib.Path(__file__).resolve().parent
out_dir = pathlib.Path(os.environ.get('POND_OUT', here.parent))
read = lambda name: (here / name).read_text().rstrip('\n')
script = '\n'.join(read(name) for name in ['core.js', 'shaders.js', 'render.js', 'audio.js', 'input.js', 'loop.js', 'ui.js'])
for variant in json.loads(read('variants.json')):
    code = (script.replace('/*@VARIANT@*/', json.dumps(variant['config'], separators=(',', ':')))
                  .replace('/*@FISH@*/', read('assets/koi-skin.js'))
                  .replace('/*@SHUB@*/', read('assets/shubunkin-skin.js'))
                  .replace('/*@BRANDS@*/', read('assets/app-icons.js')))
    page = read('page.html') + '\n'
    for key, value in {'@TITLE@': variant['title'], '@H1@': variant['h1'], '@LICENSE@': read('assets/license.html'),
                       '@BASECSS@': read('assets/base.css'), '@SYMBOLS@': read('assets/symbols.svg'), '@JS@': code}.items():
        assert key in page, key
        page = page.replace(key, value)
    assert '/*@' not in page, 'unfilled placeholder'
    path = out_dir / (variant['config']['id'] + '.html')
    path.write_text(page)
    print(path.name, len(page))
