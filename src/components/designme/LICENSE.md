# designme.dev

These files come from designme.dev's shadcn registry
(github.com/bydesignme/designme-dev, `r/shadcn/`, commit 4af23ba, 3 Dec 2026), unchanged:

- `core`: `designme.css` and the parts of `lib/` the components below import (`cx`, `glide`, `hits`, `hooks`,
  `icons`, `motion`). The rest of `lib/` isn't used here, so it was left out, including its country flags and
  brand marks, which carry their owners' licences and trademarks.
- `theme-bridge`: `theme-bridge.css`, which gives the components the tool's shadcn colours and corners.
- `segmented-control`: the size switch.
- The tooltip is core's `Tip` (in `lib/motion.tsx`). The registry's `tooltip` item is a toolbar demo built on
  it, so it wasn't copied.

The tool's own look for them (the Figma's sizes, weights and font) is in `src/tool/designme.css`, so these
files can be updated from the registry without losing it.

---

MIT License

Copyright (c) 2026 DesignMe

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
