"""
Export every sticker on the sheet as its own transparent PNG, with its shadow, trimmed
to what's drawn, plus where each sits on the 1x sheet (stickers.json). Made so Sakshi
can lay the stickers out in Figma one by one (6 Dec 2026).

Needs the sticker lab running (npx vite --port 5175 --strictPort) and Google Chrome.

  python3 scripts/export-stickers.py <out-dir> "Collaborative|Welcome to tldraw|Build on top" \
      digital,paper [face=plex] [k=3] [port=5175] [light=left] [only=s0-star,s3-mark]

Each material goes in its own folder (with the light's side in its name when it isn't
the default left). light: left, right or front. only: just these stickers. Stickers are drawn k times larger than the sheet;
positions and sizes in stickers.json are in sheet pixels (1x).
"""
import base64
import html
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse

from PIL import Image

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def dump(port: int, words: str, material: str, face: str, k: float, light: str = 'left', only: str = '') -> dict:
    params = {'bare': 1, 'export': k, 'words': words, 'material': material, 'face': face, 'light': light}
    if only:
        params['only'] = only
    q = urllib.parse.urlencode(params)
    with tempfile.TemporaryDirectory() as ud:
        out = subprocess.run(
            [CHROME, '--headless=new', f'--user-data-dir={ud}', '--hide-scrollbars',
             '--window-size=1920,1080', '--virtual-time-budget=30000', '--dump-dom',
             f'http://localhost:{port}/stickers?{q}'],
            capture_output=True, text=True).stdout
    m = re.search(r'<pre id="stk-export">(.+?)</pre>', out, re.S)
    if not m:
        raise SystemExit(f'no export for {material}: is the lab running on {port}?')
    return json.loads(html.unescape(m.group(1)))


def main():
    out, words, materials = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
    args = dict(a.split('=', 1) for a in sys.argv[4:])
    face, k, port = args.get('face', 'plex'), float(args.get('k', 3)), int(args.get('port', 5175))
    light, only = args.get('light', 'left'), args.get('only', '')
    for material in materials:
        data = dump(port, words, material, face, k, light, only)
        folder = os.path.join(out, material if light == 'left' else f'{material}-{light}')
        os.makedirs(folder, exist_ok=True)
        index = {'words': words.split('|'), 'material': material, 'face': face, 'k': k, 'light': light,
                 'width': data['width'], 'height': data['height'], 'labels': data['labels'], 'stickers': []}
        for n, s in enumerate(data['stickers']):
            im = Image.open(io.BytesIO(base64.b64decode(s['png'].split(',', 1)[1]))).convert('RGBA')
            box = im.getchannel('A').getbbox()
            if not box:
                continue
            name = f"{n + 1:02d}-{s['id']}.png"
            im.crop(box).save(os.path.join(folder, name), optimize=True)
            index['stickers'].append({
                'file': name, 'id': s['id'], 'group': s['group'], 'label': s['label'],
                'x': round(s['x'] + (box[0] - im.width / 2) / k, 2),
                'y': round(s['y'] + (box[1] - im.height / 2) / k, 2),
                'w': round((box[2] - box[0]) / k, 2), 'h': round((box[3] - box[1]) / k, 2),
                # The sticker's own centre, in this PNG's pixels (its shadow makes the PNG lopsided).
                'cx': round(im.width / 2 - box[0], 1), 'cy': round(im.height / 2 - box[1], 1),
            })
        with open(os.path.join(folder, 'stickers.json'), 'w') as f:
            json.dump(index, f, indent=1)
        print(material, len(index['stickers']), 'stickers, sheet', data['width'], 'x', data['height'])


if __name__ == '__main__':
    main()
