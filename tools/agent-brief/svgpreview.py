# Usage: python3 /tmp/crypto-brief/svgpreview.py <card-diagram.svg> <out.png>
# Renders a card diagram the way the site's dark theme shows it (classes inlined; arrowheads are not drawn by the previewer).
import re, sys, subprocess, os
src, out = sys.argv[1], sys.argv[2]
S = {'s':'fill:#9ba2ae;font-size:11.5px','h':'font-weight:650','b':'fill:#10141b;stroke:#9ba2ae;stroke-width:1.2','a':'fill:#2a2213;stroke:#f0b349;stroke-width:1.4',
     'g':'fill:#0f2418;stroke:#4ade80;stroke-width:1.4','r':'fill:#2a1414;stroke:#f87171;stroke-width:1.4','y':'fill:#161b24;stroke:#fb923c;stroke-width:1.4',
     'z':'fill:#161b24;stroke:none','za':'fill:#2a2213;stroke:none','zg':'fill:#0f2418;stroke:none','zr':'fill:#2a1414;stroke:none',
     'ln':'fill:none;stroke:#9ba2ae;stroke-width:1.4','acc':'stroke:#f0b349','gl':'stroke:#4ade80','rl':'stroke:#f87171','wl':'stroke:#fb923c','ink':'stroke:#e7e5e0',
     'thick':'stroke-width:2.4','thin':'stroke-width:1','dash':'stroke-dasharray:5 4','ac':'fill:#f0b349','gd':'fill:#4ade80','bd':'fill:#f87171','wn':'fill:#fb923c',
     'fa':'fill:#f0b349','fg':'fill:#4ade80','fr':'fill:#f87171','fw':'fill:#fb923c','fm':'fill:#9ba2ae'}
svg = open(src).read()
svg = re.sub(r'class="([^"]+)"', lambda m: 'style="%s"' % ';'.join(S[c] for c in m.group(1).split() if c in S), svg)
m = re.search(r'<svg viewBox="0 0 (\d+) (\d+)"', svg); w, h = int(m.group(1)), int(m.group(2))
svg = svg.replace(m.group(0), f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w*2}" height="{h*2}" style="font-family:Helvetica;font-size:13px;fill:#e7e5e0"><rect width="{w}" height="{h}" fill="#0d1117"/', 1)
tmp = '/tmp/crypto-brief/_inline.svg'; open(tmp, 'w').write(svg)
repo = os.path.expanduser('~/repos/personal-projects/study-cryptography')
js = f"import {{ createCanvas, loadImage }} from '@napi-rs/canvas'; import fs from 'fs'; const img = await loadImage(fs.readFileSync('{tmp}')); const c = createCanvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); fs.writeFileSync('{out}', c.toBuffer('image/png'));"
runner = os.path.join(repo, 'tools', '.svgpreview.mjs'); open(runner, 'w').write(js)
try: subprocess.run(['node', runner], check=True, cwd=repo)
finally: os.remove(runner)
print('wrote', out)
