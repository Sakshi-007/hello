"""
Export one lab frame as separate transparent PNG pieces, one per layer, trimmed to
what's drawn, with each piece's position in the frame (pieces.json). Made so Sakshi
can hand-tweak an end state on the tldraw board, piece by piece (5 Dec 2026).

Needs the lab running (npm run dev, port 5173) and Google Chrome.

  python3 scripts/export-layers.py <out-dir> d=split v=3 t=0.75 f=landscape \
      layers=bg,ui,logo,welcome,people:0,people:1,people:2

Pieces are drawn at 2x (k=2) for a crisp board; positions and sizes in pieces.json are
in frame pixels (1x). Only directions that read env.layers can export (Pull it in).
"""
import base64
import io
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
K = 2


def dump(query: str, layer: str) -> Image.Image:
    with tempfile.TemporaryDirectory() as ud:
        url = f'http://localhost:5173/lab?bare=1&k={K}&layers={layer}&{query}'
        html = subprocess.run(
            [CHROME, '--headless=new', f'--user-data-dir={ud}', '--hide-scrollbars',
             '--window-size=1920,1080', '--virtual-time-budget=15000', '--dump-dom', url],
            capture_output=True, text=True).stdout
    m = re.search(r'data:image/png;base64,([A-Za-z0-9+/=]+)', html)
    if not m:
        raise SystemExit(f'no image for layer {layer}: is the lab running?')
    return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert('RGBA')


def main():
    out = sys.argv[1]
    args = dict(a.split('=', 1) for a in sys.argv[2:])
    layers = args.pop('layers').split(',')
    query = '&'.join(f'{k}={v}' for k, v in args.items())
    os.makedirs(out, exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        images = dict(zip(layers, pool.map(lambda l: dump(query, l), layers)))
    pieces = {}
    for layer, im in images.items():
        box = im.getchannel('A').getbbox()
        if not box:
            continue
        pad = 4
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))
        name = layer.replace(':', '-')
        im.crop(box).save(f'{out}/{name}.png')
        pieces[name] = {'x': box[0] / K, 'y': box[1] / K, 'w': (box[2] - box[0]) / K, 'h': (box[3] - box[1]) / K}
    with open(f'{out}/pieces.json', 'w') as f:
        json.dump(pieces, f, indent=1)
    print(json.dumps(pieces, indent=1))


if __name__ == '__main__':
    main()
