"""Turn tldraw's own icon SVGs and watermark into Path2D data for the lab's canvas kit.

Usage (from Hello/), with the two npm packages unpacked somewhere outside the repo:
  npm pack @tldraw/assets@5.7.0 @tldraw/editor@5.7.0, then untar each
  python3 scripts/gen-tldraw-ui.py <assets>/package/icons/icon <editor>/package/src/lib/watermarks.ts src/lab/tldraw-ui.ts
"""
import json, re, sys, xml.etree.ElementTree as ET

icons_dir, watermarks_ts, out = sys.argv[1], sys.argv[2], sys.argv[3]
NAMES = {
    'select': 'tool-pointer', 'hand': 'tool-hand', 'draw': 'tool-pencil', 'eraser': 'tool-eraser',
    'arrow': 'tool-arrow', 'text': 'tool-text', 'note': 'tool-note', 'image': 'tool-media',
    'rect': 'geo-rectangle', 'more': 'chevron-up', 'undo': 'undo', 'redo': 'redo',
    'trash': 'trash', 'duplicate': 'duplicate', 'comment': 'comment', 'actions': 'dots-vertical',
    # The style panel (select tool, nothing selected): colour swatch, fill, dash, size.
    'color': 'color', 'fill-none': 'fill-none', 'fill-semi': 'fill-semi', 'fill-solid': 'fill-solid',
    'fill-pattern': 'fill-pattern', 'dash-draw': 'dash-draw', 'dash-dashed': 'dash-dashed',
    'dash-dotted': 'dash-dotted', 'dash-solid': 'dash-solid', 'size-s': 'size-small',
    'size-m': 'size-medium', 'size-l': 'size-large', 'size-xl': 'size-extra-large',
}

def paths(svg_text):
    root = ET.fromstring(svg_text)
    root_fill = root.get('fill')
    res = []
    for el in root.iter():
        tag = el.tag.split('}')[-1]
        if tag == 'circle':
            # Two half-arcs, so the lab's Path2D draws the circle as the SVG does.
            cx, cy, r = (float(el.get(k)) for k in ('cx', 'cy', 'r'))
            el.set('d', f'M{cx - r} {cy}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0Z')
        elif tag != 'path':
            continue
        style = dict(kv.split(':') for kv in (el.get('style') or '').split(';') if ':' in kv)
        fill = style.get('fill', el.get('fill', root_fill))
        stroke = style.get('stroke', el.get('stroke'))
        p = {'d': el.get('d')}
        if fill and fill != 'none':
            p['fill'] = True
        if stroke and stroke != 'none':
            p['stroke'] = float(el.get('stroke-width', '1'))
            if el.get('stroke-linecap'): p['cap'] = el.get('stroke-linecap')
            if el.get('stroke-linejoin'): p['join'] = el.get('stroke-linejoin')
        if el.get('fill-rule') == 'evenodd': p['evenodd'] = True
        if el.get('fill-opacity'): p['alpha'] = float(el.get('fill-opacity'))
        t = el.get('transform')
        if t:
            assert t == 'matrix(-1 0 0 1 30 0)', t
            p['mirror'] = True
        assert 'fill' in p or 'stroke' in p, svg_text
        res.append(p)
    return res

icons = {k: paths(open(f'{icons_dir}/{v}.svg').read()) for k, v in NAMES.items()}
src = open(watermarks_ts).read()
wm = re.search(r"watermarkDesktopSvg =\s*'([^']*)'", src).group(1)
wroot = ET.fromstring(wm)
watermark = {'w': float(wroot.get('width')), 'h': float(wroot.get('height')), 'paths': paths(wm)}

with open(out, 'w') as f:
    f.write('/**\n * tldraw\'s own interface artwork, as Path2D data, so the lab draws the real dock and badge.\n'
            ' * Generated from @tldraw/assets 5.7.0 (icons/icon/*.svg, 30x30) and @tldraw/editor 5.7.0\n'
            ' * (watermarkDesktopSvg). Both are tldraw\'s, under the tldraw license.\n * Made by scripts/gen-tldraw-ui.py: run it again rather than editing this file.\n */\n\n')
    f.write('export interface IconPath {\n  d: string\n  fill?: boolean\n  stroke?: number\n'
            '  cap?: CanvasLineCap\n  join?: CanvasLineJoin\n  evenodd?: boolean\n  /** Fill opacity, where the SVG sets one. */\n  alpha?: number\n  /** Flipped left to right inside the 30x30 box. */\n  mirror?: boolean\n}\n\n')
    f.write('export const TL_ICON_SIZE = 30\n\n')
    f.write('export type TlIcon = ' + ' | '.join(repr(k) for k in icons) + '\n\n')
    f.write('export const TL_ICONS: Record<TlIcon, IconPath[]> = ' + json.dumps(icons, indent=2) + '\n\n')
    f.write('/** "Made with tldraw", drawn in one colour at 38% in a 96x32 box. */\n')
    f.write('export const TL_WATERMARK: { w: number; h: number; paths: IconPath[] } = ' + json.dumps(watermark, indent=2) + '\n')
print('icons', {k: len(v) for k, v in icons.items()}, 'watermark paths', len(watermark['paths']))
