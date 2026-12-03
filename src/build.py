"""Build index.html from the sources in this folder.
   python3 src/build.py              -> ../index.html  (offline PWA: local three.js + fonts)
   python3 src/build.py --cdn OUT    -> OUT            (single file using jsDelivr + Google Fonts)"""
import os, sys, json
here = os.path.dirname(os.path.abspath(__file__))
def build(cdn):
    t = open(os.path.join(here, 'index.template.html')).read()
    for k, f in [('CORE', 'core.js'), ('GEN', 'gendata.js'), ('DATA', 'data.js'), ('APP', 'app.js')]:
        js = open(os.path.join(here, f)).read()
        assert '</script' not in js.lower(), f
        t = t.replace('/*%s*/' % k, js, 1)
    if cdn:
        imap = {"imports": {"three": "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"}}
        fonts = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;800&display=swap" rel="stylesheet">'
    else:
        imap = {"imports": {"three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/addons/"}}
        fonts = '<link rel="stylesheet" href="fonts/fonts.css">'
    t = t.replace('/*IMPORTMAP*/', json.dumps(imap), 1).replace('<!--FONTS-->', fonts, 1)
    return t
if '--cdn' in sys.argv:
    out = sys.argv[sys.argv.index('--cdn') + 1]; open(out, 'w').write(build(True)); print('wrote', out)
else:
    out = os.path.join(here, '..', 'index.html'); open(out, 'w').write(build(False)); print('wrote index.html', os.path.getsize(out), 'bytes')
