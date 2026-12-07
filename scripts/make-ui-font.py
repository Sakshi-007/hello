"""Cut the tool's UI font from Google Sans Flex.

Sakshi wanted SF Pro Rounded in the panel, but only Safari can show it and Apple's licence doesn't allow
hosting it. So the tool hosts Google Sans Flex (SIL Open Font License 1.1, no reserved font names), tuned to
feel like SF Pro Rounded at the panel's 12 and 13 px.

The tuning is baked into the file, so every browser draws the same letters, whatever its CSS support:
  ROND 100   roundness pushed all the way up (SF Pro Rounded's round ends)
  opsz 18    the family's own default. The browser would pick opsz 12-13 at panel sizes, which spaces
             the letters ~20% wider than SF Pro Rounded; at 18 they match
  wdth 89    letters and spacing within 1% of SF Pro Rounded's width
  slnt 0     upright only
  wght       kept variable, 300-700. Matched by stem thickness (measured, 7 Dec 2026):
             SF Pro Rounded Regular = 410, Medium = 495, Semibold = 560 here (set in src/tool/tool.css)

Subset: Google Fonts' latin + latin-ext ranges. Output: public/fonts/google-sans-flex-ui.woff2, with OFL.txt.

Run: python3 scripts/make-ui-font.py   (needs fonttools and brotli: pip3 install fonttools brotli)
"""
import pathlib, shutil, tempfile, urllib.request
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

COMMIT = 'fa826bb2a3e26df8c1bee99351fc0d039aeed7d2'  # google/fonts, 14 Nov 2026: Google Sans Flex v5.000
BASE = f'https://raw.githubusercontent.com/google/fonts/{COMMIT}/ofl/googlesansflex/'
TTF = 'GoogleSansFlex%5BROND,opsz,slnt,wdth,wght%5D.ttf'
AXES = {'ROND': 100, 'opsz': 18, 'wdth': 89, 'slnt': 0, 'wght': (300, 700)}
UNICODES = (
    # latin
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,'
    'U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD,'
    # latin-ext
    'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,'
    'U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'
)

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'public' / 'fonts'
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    src = pathlib.Path(tmp) / 'GoogleSansFlex.ttf'
    urllib.request.urlretrieve(BASE + TTF, src)
    urllib.request.urlretrieve(BASE + 'OFL.txt', out / 'OFL.txt')
    pinned = pathlib.Path(tmp) / 'pinned.ttf'
    instancer.instantiateVariableFont(TTFont(src), AXES).save(pinned)  # saved and reopened: subsetting the
    font = TTFont(pinned)                                                # in-memory instance trips on gvar
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=subset.parse_unicodes(UNICODES))
    s.subset(font)
    dest = out / 'google-sans-flex-ui.woff2'
    font.flavor = 'woff2'
    font.save(dest)
    print(dest.relative_to(root), dest.stat().st_size, 'bytes,', len(font.getGlyphOrder()), 'glyphs, axes',
          [(a.axisTag, a.minValue, a.maxValue) for a in font['fvar'].axes])
