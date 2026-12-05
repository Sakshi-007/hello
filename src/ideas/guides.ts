/**
 * Idea 1 · Guides.
 *
 * On tldraw's canvas, the customer's logo is constructed the way a designer draws
 * a logo's construction, with tldraw's own line and ellipse shapes in faint grey
 * (tldraw has no rulers, so none are shown). Two kinds, as a switch: a
 * construction drawing (lines on the logo's real edges, every letter touching
 * one, lines down its straight sides and along its slants, circles on its curves)
 * or a square grid around it with the same circles. Its outline is traced like a
 * pen path in tldraw's selection blue, with anchor points at the corners. Then
 * Steve, a collaborator (tldraw's multiplayer cursor with his name tag), pinches
 * out and, as he does, the construction is deleted shape by shape (or goes soft).
 * "Welcome to tldraw" is typed, on a few lines of its own or on a clean canvas,
 * and his hand throws the canvas to empty space (or the camera zooms out until
 * everything is a dot that starts the next loop).
 *
 * World units: 1 = one `u` at zoom 1 (u = short side / 1080). The logo's centre is
 * the world origin. The construction is made of canvas shapes, so it zooms with
 * the canvas; the pen path and its handles stay the same width on screen at any
 * zoom, like tldraw's selection UI.
 */
import type { PreparedLogo } from '../lib/logo'
import {
  TL,
  TOOL,
  clamp,
  ease,
  fitLogo,
  hash,
  idOf,
  lerp,
  logoAt,
  logoTinted,
  madeWith,
  memo,
  rng,
  roundRect,
  seg,
  TAU,
  toolbar,
  type Ctx,
} from '../lab/kit'
import { LOOP, minJerk, pointerMove, throwPan, throwRelease, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { logoGeometry, typeRows, type CLine, type LineKind } from './trace'

export const guides: Idea = {
  id: 'guides',
  title: 'Guides: the logo is constructed on tldraw’s canvas',
  note: 'instead of scribble lines … grid lines, pencils and pen … those anchor points',
  summary:
    'The logo’s construction, drawn with tldraw’s own lines and ellipses in faint grey: lines on its real edges (every letter touches one), down its straight sides and along its slants, circles on its curves; or a square grid around it. A pen path traces it with its anchor points. Steve’s cursor pinches out and the construction is deleted shape by shape, “Welcome to tldraw” is typed, and his hand throws the canvas to empty space.',
  knobs: [
    { id: 'build', label: 'Construction', options: [{ id: 'drawing', label: 'Construction drawing' }, { id: 'grid', label: 'Square grid' }] },
    { id: 'markLines', label: 'Mark’s lines', options: [{ id: 'all', label: 'Every piece, all sides' }, { id: 'vertical', label: 'Every piece, verticals only' }] },
    { id: 'ending', label: 'Ending', options: [{ id: 'pan', label: 'Throw the canvas' }, { id: 'zoom', label: 'Endless zoom' }] },
    { id: 'clear', label: 'Zooming out', options: [{ id: 'delete', label: 'Deleted one by one' }, { id: 'soft', label: 'Goes soft' }] },
    { id: 'words', label: 'Words', options: [{ id: 'typed', label: 'Typed' }, { id: 'appear', label: 'Appear' }] },
    { id: 'wordGuides', label: 'Words’ lines', options: [{ id: 'own', label: 'A few of their own' }, { id: 'clean', label: 'Clean canvas' }] },
    { id: 'type', label: 'Type', options: [{ id: 'neue', label: 'Neue Haas' }, { id: 'shantell', label: 'Shantell Sans' }] },
    { id: 'grid', label: 'Canvas grid', options: [{ id: 'dots', label: 'Dots' }, { id: 'none', label: 'None' }] },
    { id: 'colour', label: 'Logo', options: [{ id: 'own', label: 'Own colours' }, { id: 'mono', label: 'One colour' }] },
  ],
  draw,
}

const WORDS = 'Welcome to tldraw'
const INK = '#1d1d1d'
/** The pen path and its anchor points: tldraw's selection blue. */
const BLUE = TL.selection
/** The construction: tldraw's grey, size S (a 2 px stroke at zoom 1), at a low shape opacity. */
const GREY = TL.grey
const STROKE = 2
const OPACITY = 0.5
/** A square grid's cells, fainter than its border. */
const OPACITY_CELLS = 0.25
/** The collaborator: one of tldraw's own collaborator colours. */
const STEVE = { name: 'Steve', color: '#9D5BD2' }

/** The moments of the loop, in seconds. */
const T = {
  dot: 0.2,
  // the construction is drawn shape by shape, from here until `built`
  first: 0.3,
  built: 2.15,
  lineDur: 0.42,
  ellipseDur: 0.36,
  trace: [1.45, 2.45],
  fill: [2.38, 2.75],
  traceOut: [2.75, 3.1],
  dim: [2.6, 3.1],
  enter: [2.75, 3.35],
  pinch: [3.45, 4.35],
  // while the pointer pinches out, the construction is deleted (or goes soft) shape by shape
  remove: [3.5, 4.34],
  removeDur: 0.05,
  softDur: 0.3,
  // the words' own lines, once zoomed out
  textGuides: 4.38,
  textGuideStep: 0.06,
  textGuideDur: 0.42,
  textTool: 4.4,
  toText: [4.42, 4.78],
  click: 4.8,
  typing: [4.92, 6.15],
  appear: [4.75, 5.15],
  // the words' lines are put away before the canvas moves
  clear: [6.2, 6.5],
  escape: 6.4,
  handTool: 6.45,
  toGrab: [6.47, 6.76],
  grab: 6.8,
  stroke: 0.6,
  exit: [7.3, 7.75],
  selectTool: 7.6,
  // the endless-zoom ending
  leave: [6.45, 6.9],
  zoomOut: [6.95, 7.75],
  speck: [7.5, 7.85],
}

/* ---------------------------------------------------------------- layout, worked out once per logo and size */

/**
 * A tldraw shape of the construction, in world units: a line drawn from its start
 * to its end, or an ellipse or rectangle dragged out from the top-left corner of its box.
 */
interface Shape {
  kind: 'line' | 'ellipse' | 'rect'
  x0: number
  y0: number
  x1: number
  y1: number
  t0: number
  dur: number
  opacity: number
  /** One of the words' own lines. */
  text?: boolean
  /** When it is deleted (or goes soft) as the pointer zooms out. */
  del?: number
  /** Deleted together with the other shapes of its group (a square grid). */
  group?: number
}

interface Layout {
  u: number
  cx: number
  cy: number
  lw: number
  lh: number
  /** Logo pixels to world units, across and down. */
  kx: number
  ky: number
  geo: ReturnType<typeof logoGeometry>
  shapes: Shape[]
  /** Pinch point on screen, and where the camera rests after it. */
  P: [number, number]
  hold: { x: number; y: number }
  /** How far (screen px) the logo sits above centre while held, and the throw. */
  lift: number
  throwX: number
  textSize: number
  textBaseline: number
  /** Left edge of the words, on screen, while held. */
  textLeft: number
  typeAt: number[]
}

function layout(logo: PreparedLogo, W: number, H: number, font: string, knobs: KnobValues): Layout {
  // Measured again once the font has arrived, so the words' lines fit the words.
  const loaded = document.fonts.check(fontFor(font, 20))
  const build = knobs.build === 'grid' ? 'grid' : 'drawing'
  const markLines = knobs.markLines === 'vertical' ? 'vertical' : 'all'
  return memo(`guides-layout:${idOf(logo)}:${W}:${H}:${font}:${loaded}:${build}:${markLines}`, () => {
    const u = Math.min(W, H) / 1080
    const cx = W / 2
    const cy = H / 2
    const fit = fitLogo(logo, W, H, 0.46, 0.66, 0.5)
    const lw = fit.w / u
    const lh = fit.h / u
    const geo = logoGeometry(logo)
    const kx = lw / geo.w
    const ky = lh / geo.h
    const X = (ax: number) => (ax - geo.w / 2) * kx
    const Y = (ay: number) => (ay - geo.h / 2) * ky

    const shapes = build === 'grid' ? squareGrid(geo, X, Y) : drawing(geo, X, Y, kx, ky, lw, lh, markLines)
    // The logo's circles and ellipses, in both kinds, after the lines.
    const ellipses = [...geo.ellipses].sort((a, b) => a.cx - b.cx)
    for (const e of ellipses)
      shapes.push({ kind: 'ellipse', x0: X(e.cx - e.rx), y0: Y(e.cy - e.ry), x1: X(e.cx + e.rx), y1: Y(e.cy + e.ry), t0: 0, dur: T.ellipseDur, opacity: OPACITY })
    // Drawn one after another, from the first moment until the construction is built.
    // A grid is one beat, its lines following each other quickly within it.
    const beats: (number | Shape)[] = []
    for (const s of shapes) if (!beats.includes(s.group ?? s)) beats.push(s.group ?? s)
    const groupSpan = (g: number) => Math.max(...shapes.filter((s) => s.group === g).map((s) => s.t0 + s.dur))
    const spans = beats.filter((b): b is number => typeof b === 'number').reduce((t, g) => t + groupSpan(g), 0)
    const singles = beats.filter((b) => typeof b !== 'number').length
    const step = Math.min(0.12, Math.max(0.02, (T.built - T.first - T.lineDur - spans) / Math.max(1, singles - 1)))
    let clock = T.first
    const startOf = new Map<number | Shape, number>()
    for (const b of beats) {
      startOf.set(b, clock)
      clock += typeof b === 'number' ? groupSpan(b) : step
    }
    for (const s of shapes) s.t0 = startOf.get(s.group ?? s)! + (s.group !== undefined ? s.t0 : 0)

    // Deleted one by one as the pointer zooms out, the way a hand works through them:
    // top to bottom, then left to right, at an uneven pace. A grid goes in one go.
    const dr = rng(hash(`delete:${idOf(logo)}`))
    const keys = [...beats]
    const at = (k: number | Shape) => {
      const s = typeof k === 'number' ? shapes.find((x) => x.group === k)! : k
      return [Math.min(s.y0, s.y1), Math.min(s.x0, s.x1)]
    }
    keys.sort((a, b) => at(a)[0] - at(b)[0] || at(a)[1] - at(b)[1])
    const gaps = keys.map((_, n) => (n === 0 ? 0 : 0.7 + dr() * 0.6))
    const sum = gaps.reduce((s, g) => s + g, 0) || 1
    const dstep = Math.min(0.14, (T.remove[1] - T.remove[0] - T.removeDur) / sum)
    let when = T.remove[0]
    const delAt = new Map<number | Shape, number>()
    keys.forEach((k, n) => delAt.set(k, (when += gaps[n] * dstep)))
    for (const s of shapes) s.del = delAt.get(s.group ?? s)

    // Words: measured at the size they are read at (zoom 0.5).
    const textSize = 58 * u
    const m = document.createElement('canvas').getContext('2d')!
    m.font = fontFor(font, textSize)
    const metrics = m.measureText(WORDS)
    const asc = metrics.actualBoundingBoxAscent || textSize * 0.72
    const gap = textSize * 0.62
    const lift = (gap + asc) / 2
    const logoHeld = lh * u * 0.5
    const textBaseline = cy - lift + logoHeld / 2 + gap + asc
    const textLeft = cx - metrics.width / 2

    // Pinch near the logo's lower right, where a hand would rest.
    const P: [number, number] = [Math.min(W - 80 * u, cx + lw * u * 0.3), Math.min(H - 130 * u, cy + lh * u * 0.5 + 34 * u)]
    const hold = { x: 0, y: (2 * lift) / u }

    // The words' own few lines, measured from the words as set, exactly like the logo's
    // (baseline, x-height, cap height, ascender), drawn where the words are read (zoom 0.5).
    const wx = (sx: number) => (sx - cx) / (0.5 * u) + hold.x
    const wy = (sy: number) => (sy - cy) / (0.5 * u) + hold.y
    const pad = textSize * 0.6
    let j = 0
    const rows = typeRows(WORDS, fontFor(font, textSize), textSize)
    const kept = mergeRows(rows, 2.5 * u).sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || Number(!!a.over) - Number(!!b.over))
    for (const r of kept) {
      const y = wy(textBaseline + r.y)
      shapes.push({ kind: 'line', x0: wx(textLeft - pad), y0: y, x1: wx(textLeft + metrics.width + pad), y1: y, t0: T.textGuides + T.textGuideStep * j++, dur: T.textGuideDur, opacity: OPACITY, text: true })
    }

    // Throw far enough to clear the logo and the words (their lines are put away
    // first), by a whole number of grid cells so the empty canvas it lands on lines
    // up with the first frame.
    // (Construction left soft rides along with the canvas: clear it too.)
    const reach = Math.max(0, ...shapes.filter((s) => !s.text).map((s) => Math.max(s.x0, s.x1)))
    const right = Math.max(cx + metrics.width / 2, cx + lw * u * 0.25, cx + (reach - hold.x) * 0.5 * u)
    const cell = GRID_MAJOR * u
    const throwX = Math.ceil((right + 12 * u) / cell) * cell

    // A person typing: uneven gaps, a beat after each word.
    const tr = rng(hash(`typing:${idOf(logo)}`))
    const tgaps = [...WORDS].map((ch, n) => (n === 0 ? 0 : 0.055 + tr() * 0.035 + (WORDS[n - 1] === ' ' ? 0.06 : 0) + (ch === ' ' ? 0.02 : 0)))
    const total = tgaps.reduce((s, g) => s + g, 0)
    const scale = (T.typing[1] - T.typing[0]) / total
    let acc = T.typing[0]
    const typeAt = tgaps.map((g) => (acc += g * scale))

    return { u, cx, cy, lw, lh, kx, ky, geo, shapes, P, hold, lift, throwX, textSize, textBaseline, textLeft, typeAt }
  })
}

/** The order lines of type are drawn in. */
const ORDER: Record<LineKind, number> = { base: 0, x: 1, cap: 2, ascender: 3, desc: 4, top: 0, bottom: 1, stem: 5, mark: 6, slant: 7 }

/**
 * Two level lines closer than `min` on screen read as one thick line: keep one,
 * the flat letters' line over the round ones', then the one more letters touch.
 */
function mergeRows<R extends { y: number; n: number; over?: boolean }>(rows: R[], min: number): R[] {
  const rank = (r: R) => (r.over ? 0 : 1000) + r.n
  const out: R[] = []
  for (const r of [...rows].sort((a, b) => rank(b) - rank(a))) if (!out.some((o) => Math.abs(o.y - r.y) < min)) out.push(r)
  return out
}

/**
 * The construction drawing: the logo's lines in world units, any two that would
 * read as one merged, each drawn past the logo by a margin and then ending, as a
 * line shape does.
 */
function drawing(
  geo: Layout['geo'],
  X: (x: number) => number,
  Y: (y: number) => number,
  kx: number,
  ky: number,
  lw: number,
  lh: number,
  markLines: 'all' | 'vertical',
): Shape[] {
  const lines = geo.lines
    .filter((l) => !(markLines === 'vertical' && l.kind === 'mark' && Math.abs(l.dy) < 1e-6))
    .map((l) => {
      const dx = l.dx * kx
      const dy = l.dy * ky
      const d = Math.hypot(dx, dy)
      return { ...l, x: X(l.x), y: Y(l.y), dx: dx / d, dy: dy / d, len: l.len === undefined ? undefined : l.len * d }
    })
  // The mark's box, in world units: its own lines stay around it rather than crossing the words.
  const mk = geo.mark && { x0: X(geo.mark.x0), y0: Y(geo.mark.y0), x1: X(geo.mark.x1), y1: Y(geo.mark.y1) }
  const markSize = mk ? Math.max(mk.x1 - mk.x0, mk.y1 - mk.y0) : 0
  // Closer than 2.5 px on screen (at zoom 1, a world unit is a pixel at 1080p): one line.
  // A mark's pieces that nearly line up (Walter P Moore's triangles) share a line within 3% of its size.
  const rank = (l: CLine) => (l.over ? 0 : 1000) + (l.of === 'text' ? 100 : 0) + l.n
  const kept: CLine[] = []
  for (const l of lines.sort((a, b) => rank(b) - rank(a))) {
    const twin = kept.some(
      (o) =>
        Math.abs(o.dx * l.dy - o.dy * l.dx) < 0.017 &&
        Math.abs((l.x - o.x) * o.dy - (l.y - o.y) * o.dx) < (o.of === 'mark' && l.of === 'mark' ? Math.max(5, 0.03 * markSize) : 2.5),
    )
    if (!twin) kept.push(l)
  }
  const pad = 0.35 * lh
  const box = { x0: -lw / 2 - pad, y0: -lh / 2 - pad, x1: lw / 2 + pad, y1: lh / 2 + pad }
  const level = (l: CLine) => Math.abs(l.dy) < 1e-6
  const upright = (l: CLine) => Math.abs(l.dx) < 1e-6
  const order = (l: CLine) =>
    l.of === 'text' && level(l) ? 0 : l.of === 'text' && upright(l) ? 1 : l.of === 'mark' && level(l) ? 2 : l.of === 'mark' && upright(l) ? 3 : 4
  kept.sort((a, b) => order(a) - order(b) || (order(a) === 0 ? ORDER[a.kind] - ORDER[b.kind] || Number(!!a.over) - Number(!!b.over) : 0) || (level(a) ? a.y - b.y : a.x - b.x))
  const out: Shape[] = []
  const mpad = 0.2 * markSize
  const markArea = mk && { x0: mk.x0 - mpad, y0: mk.y0 - mpad, x1: mk.x1 + mpad, y1: mk.y1 + mpad }
  for (const l of kept) {
    const span = acrossBox(l.x, l.y, l.dx, l.dy, l.of === 'mark' && markArea && geo.bands.length ? markArea : box)
    if (!span) continue
    let [a, b] = span
    // A slant runs one side-length past each end of its side, not across everything.
    if (l.len !== undefined) {
      a = Math.max(a, -1.5 * l.len)
      b = Math.min(b, 1.5 * l.len)
      if (a >= b) continue
    }
    // Drawn from the left, the top, or a slant's upper end.
    const ex0 = l.x + l.dx * a
    const ey0 = l.y + l.dy * a
    const ex1 = l.x + l.dx * b
    const ey1 = l.y + l.dy * b
    const flip = level(l) ? ex0 > ex1 : ey0 > ey1
    if (flip) [a, b] = [b, a]
    out.push({ kind: 'line', x0: l.x + l.dx * a, y0: l.y + l.dy * a, x1: l.x + l.dx * b, y1: l.y + l.dy * b, t0: 0, dur: T.lineDur, opacity: OPACITY })
  }
  return out
}

/**
 * The square grid: even squares around the logo, a border and its cells. The cells
 * are sized so the words' baseline and x-height (or their top) fall on grid lines,
 * and the grid starts at the logo's left edge; other edges land where they land.
 */
function squareGrid(geo: Layout['geo'], X: (x: number) => number, Y: (y: number) => number): Shape[] {
  const ink = geo.ink
  const b = geo.bands[0]
  const tall = ink.y1 - ink.y0
  let cell: number
  let oy: number
  if (b) {
    const unit = b.base - (b.x ?? b.top)
    cell = unit / Math.max(1, Math.round(unit / (tall / 9)))
    oy = b.base
  } else {
    cell = tall / 10
    oy = ink.y0
  }
  const ox = ink.x0
  const i0 = Math.floor((ink.x0 - ox) / cell - 1e-6) - 1
  const i1 = Math.ceil((ink.x1 - ox) / cell + 1e-6) + 1
  const j0 = Math.floor((ink.y0 - oy) / cell - 1e-6) - 1
  const j1 = Math.ceil((ink.y1 - oy) / cell + 1e-6) + 1
  const gx = (i: number) => X(ox + i * cell)
  const gy = (j: number) => Y(oy + j * cell)
  const out: Shape[] = [{ kind: 'rect', x0: gx(i0), y0: gy(j0), x1: gx(i1), y1: gy(j1), t0: 0, dur: 0.4, opacity: OPACITY, group: 0 }]
  // The cells' lines sweep in after the border, across then down.
  const n = j1 - j0 - 1 + (i1 - i0 - 1)
  const lag = (k: number) => 0.3 + (k / Math.max(1, n)) * 0.6
  let k = 0
  for (let j = j0 + 1; j < j1; j++) out.push({ kind: 'line', x0: gx(i0), y0: gy(j), x1: gx(i1), y1: gy(j), t0: lag(k++), dur: 0.3, opacity: OPACITY_CELLS, group: 0 })
  for (let i = i0 + 1; i < i1; i++) out.push({ kind: 'line', x0: gx(i), y0: gy(j0), x1: gx(i), y1: gy(j1), t0: lag(k++), dur: 0.3, opacity: OPACITY_CELLS, group: 0 })
  return out
}

/** Where a line through (px, py) along (dx, dy) crosses a box, as distances along it. */
function acrossBox(px: number, py: number, dx: number, dy: number, b: { x0: number; y0: number; x1: number; y1: number }): [number, number] | null {
  let lo = -Infinity
  let hi = Infinity
  for (const [p, d, min, max] of [
    [px, dx, b.x0, b.x1],
    [py, dy, b.y0, b.y1],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return null
      continue
    }
    const a = (min - p) / d
    const c = (max - p) / d
    lo = Math.max(lo, Math.min(a, c))
    hi = Math.min(hi, Math.max(a, c))
  }
  return lo < hi ? [lo, hi] : null
}

function fontFor(id: string, px: number): string {
  if (id === 'shantell') return `600 ${px}px 'Shantell Sans', sans-serif`
  return `500 ${px}px 'Neue Haas Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`
}

/* ---------------------------------------------------------------- camera */

interface Cam {
  x: number
  y: number
  z: number
}

function camera(t: number, L: Layout, knobs: KnobValues): Cam {
  const { u, cx, cy } = L
  if (t < T.pinch[0]) return { x: 0, y: 0, z: 1 }
  const zoomEnding = knobs.ending === 'zoom'
  if (t < T.pinch[1]) {
    // Two fingers spreading: a minimum-jerk gesture, a little front-loaded, in log zoom.
    const s = minJerk(Math.pow(seg(t, T.pinch[0], T.pinch[1]), 0.85))
    const z = Math.pow(2, -s)
    const px = (L.P[0] - cx) / u
    const py = (L.P[1] - cy) / u
    // Zoom about the pointer, plus the small drift a real pinch has, landing on the held framing.
    const endX = -px
    const endY = -py
    return { x: px * (1 - 1 / z) + s * (L.hold.x - endX), y: py * (1 - 1 / z) + s * (L.hold.y - endY), z }
  }
  if (zoomEnding) {
    if (t < T.zoomOut[0]) return { ...L.hold, z: 0.5 }
    const s = seg(t, T.zoomOut[0], T.zoomOut[1])
    // Snaps out: a quick acceleration into a long, fast pull back.
    const ez = ease.inOut(s)
    const z = 0.5 * Math.pow(2, -6 * ez)
    // The logo's centre slides to the frame's centre as it goes.
    const eo = ease.out(clamp(s * 1.6))
    const ox = cx
    const oy = lerp(cy - L.lift, cy, eo)
    return { x: (cx - ox) / (z * u), y: (cy - oy) / (z * u), z }
  }
  const f = throwPan(t, T.grab, T.stroke, LOOP)
  // Content moves left by throwX and down by the lift, landing the origin on the frame's centre line.
  const dx = -L.throwX * f
  const dy = L.lift * f
  return { x: L.hold.x - dx / (0.5 * u), y: L.hold.y - dy / (0.5 * u), z: 0.5 }
}

/* ---------------------------------------------------------------- the canvas */

/** Grid cells: the dot spacing is picked between these, on screen, at any zoom. */
const GRID_MAJOR = 270
const GRID_MIN = 30

function dotStrength(spacing: number): number {
  return clamp(Math.log2(spacing / 14) / 2)
}
function twoAdic(k: number): number {
  if (k === 0) return 24
  let v = 0
  while (k % 2 === 0 && v < 24) {
    k /= 2
    v++
  }
  return v
}

/**
 * tldraw's canvas, plain or with its dot grid. The dots look the same at every
 * power-of-two zoom: each dot's strength depends only on how far apart its level
 * is on screen. That is what lets the loop zoom out by 2× (or 128×) and land on
 * the very first frame.
 */
function drawCanvas(ctx: Ctx, W: number, H: number, u: number, cam: Cam, dots: boolean) {
  ctx.fillStyle = TL.canvas
  ctx.fillRect(0, 0, W, H)
  if (!dots) return
  const zs = cam.z * u
  let sw = GRID_MAJOR
  while (sw * cam.z > GRID_MIN * 2) sw /= 2
  while (sw * cam.z < GRID_MIN) sw *= 2
  const sx = (x: number) => W / 2 + (x - cam.x) * zs
  const sy = (y: number) => H / 2 + (y - cam.y) * zs
  const dsw = sw / 2
  const r = 1.25 * u
  const levels = new Map<number, Path2D>()
  for (let j = Math.ceil((cam.y - H / 2 / zs) / dsw); j <= Math.floor((cam.y + H / 2 / zs) / dsw); j++) {
    for (let k = Math.ceil((cam.x - W / 2 / zs) / dsw); k <= Math.floor((cam.x + W / 2 / zs) / dsw); k++) {
      const v = Math.min(twoAdic(k), twoAdic(j), 6)
      let p = levels.get(v)
      if (!p) levels.set(v, (p = new Path2D()))
      const x = sx(k * dsw)
      const y = sy(j * dsw)
      p.moveTo(x + r, y)
      p.arc(x, y, r, 0, TAU)
    }
  }
  for (const [v, p] of levels) {
    const a = dotStrength(dsw * 2 ** v * cam.z)
    if (a <= 0.01) continue
    ctx.fillStyle = `rgba(160,168,178,${(a * 0.9).toFixed(3)})`
    ctx.fill(p)
  }
}

/* ---------------------------------------------------------------- tldraw's bits */

/** tldraw's handle: a small white circle with a coloured ring. Same size at any zoom. */
function handle(ctx: Ctx, x: number, y: number, u: number, a: number, s = 1, r = 4.5, ring = BLUE) {
  if (a <= 0 || s <= 0) return
  ctx.save()
  ctx.globalAlpha *= a
  ctx.beginPath()
  ctx.arc(x, y, r * u * s, 0, TAU)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 1.5 * u
  ctx.strokeStyle = ring
  ctx.stroke()
  ctx.restore()
}

/** A pop: 0 → slightly over 1 → 1. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : ease.outBack(t))

/** macOS's open and closed hand, which tldraw shows for its hand tool. Hotspot in the palm. */
export function handCursor(ctx: Ctx, x: number, y: number, u: number, closed: boolean) {
  const s = u * 0.95
  ctx.save()
  ctx.translate(x - 15 * s, y - 15 * s)
  ctx.scale(s, s)
  const shapes = new Path2D()
  if (closed) {
    for (let i = 0; i < 4; i++) shapes.roundRect(8.6 + i * 4.3, 8.5, 4.4, 7.5, 2.2)
    shapes.roundRect(7.5, 11, 18.5, 14.5, 6)
    shapes.roundRect(5.3, 14.2, 7, 4.6, 2.3)
  } else {
    const tops = [6, 3.4, 4.2, 7.2]
    for (let i = 0; i < 4; i++) shapes.roundRect(8.6 + i * 4.3, tops[i], 4.4, 16 - tops[i], 2.2)
    shapes.roundRect(7.5, 12, 18.5, 14.5, 6)
    const thumb = new Path2D()
    thumb.roundRect(-2.3, -7.5, 4.6, 12, 2.3)
    const m = new DOMMatrix().translate(7.6, 19).rotate(-38)
    shapes.addPath(thumb, m)
  }
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 3
  ctx.shadowOffsetY = 1
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#111111'
  ctx.stroke(shapes)
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#ffffff'
  ctx.fill(shapes)
  // Finger creases.
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  const top = closed ? 11.5 : 12.5
  for (let i = 1; i < 4; i++) {
    ctx.moveTo(8.6 + i * 4.3, top)
    ctx.lineTo(8.6 + i * 4.3, top + (closed ? 3 : 4))
  }
  ctx.stroke()
  ctx.restore()
}

/** The crosshair tldraw shows for its text tool. */
function crossCursor(ctx: Ctx, x: number, y: number, u: number) {
  const s = 10 * u
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3.6 * u
  ctx.beginPath()
  ctx.moveTo(x - s, y)
  ctx.lineTo(x + s, y)
  ctx.moveTo(x, y - s)
  ctx.lineTo(x, y + s)
  ctx.stroke()
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 1.5 * u
  ctx.stroke()
  ctx.restore()
}

/**
 * A collaborator's cursor, as tldraw draws one (its `cursor` symbol, with its
 * shadow, white body and the person's colour), and their name tag beside it.
 * `k` scales tldraw's CSS pixels to the frame.
 */
const CURSOR_BODY = [new Path2D('m12 24.4219v-16.015l11.591 11.619h-6.781l-.411.124z'), new Path2D('m21.0845 25.0962-3.605 1.535-4.682-11.089 3.686-1.553z')]
const CURSOR_INK = [new Path2D('m19.751 24.4155-1.844.774-3.1-7.374 1.841-.775z'), new Path2D('m13 10.814v11.188l2.969-2.866.428-.139h4.768z')]

function collaboratorCursor(ctx: Ctx, x: number, y: number, k: number, color: string, press = 0) {
  ctx.save()
  ctx.translate(x, y)
  const s = k * (1 - press * 0.12)
  ctx.scale(s, s)
  ctx.save()
  ctx.translate(-11, -9)
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  for (const p of CURSOR_BODY) ctx.fill(p)
  ctx.restore()
  ctx.translate(-12, -10)
  ctx.fillStyle = '#ffffff'
  for (const p of CURSOR_BODY) ctx.fill(p)
  ctx.fillStyle = color
  for (const p of CURSOR_INK) ctx.fill(p)
  ctx.restore()
}

/** tldraw's name tag: 12 px type, 3 × 6 px padding, 6 px corners, white on the person's colour, 13 px right and 16 px down from the pointer. */
function nameTag(ctx: Ctx, x: number, y: number, k: number, name: string, color: string) {
  ctx.save()
  ctx.translate(x + 13 * k, y + 16 * k)
  ctx.scale(k, k)
  ctx.font = `400 12px Inter, sans-serif`
  const w = ctx.measureText(name).width + 12
  const h = 12 * 1.21 + 6
  ctx.fillStyle = color
  roundRect(ctx, 0, 0, w, h, 6)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, 6, h / 2 + 0.5)
  ctx.restore()
}

/* ---------------------------------------------------------------- the pointer's story */

type PointerKind = 'arrow' | 'cross' | 'grab' | 'grabbing'

interface PointerState {
  x: number
  y: number
  kind: PointerKind
  press: number
  tool: number
}

function pointer(t: number, L: Layout, W: number, H: number, knobs: KnobValues): PointerState | null {
  const { u } = L
  const typed = knobs.words !== 'appear'
  const zoomEnding = knobs.ending === 'zoom'
  const tool = toolAt(t, typed, zoomEnding)
  if (t < T.enter[0]) return null
  const P = L.P
  const from: [number, number] = [W + 40 * u, H * 0.86]
  if (t < T.enter[1]) {
    const [x, y] = pointerMove(t, T.enter[0], T.enter[1], from, P, -0.1)
    return { x, y, kind: 'arrow', press: 0, tool }
  }
  // Where the text starts, at the held framing.
  const Q: [number, number] = [L.textLeft, L.textBaseline - L.textSize * 0.36]

  let at: [number, number] = P
  let kind: PointerKind = 'arrow'
  let press = 0
  if (typed && t >= T.textTool) {
    kind = 'cross'
    at = t < T.toText[1] ? pointerMove(t, T.toText[0], T.toText[1], P, Q, 0.08) : Q
    press = bump(t, T.click - 0.04, T.click + 0.08)
    // Typing hides the pointer, as macOS does, until the mouse moves again.
    const back = zoomEnding ? T.leave[0] : T.handTool
    if (t >= L.typeAt[0] && t < back) return null
  }
  const last = typed ? Q : P
  if (zoomEnding) {
    if (t >= T.escape) kind = 'arrow'
    if (t >= T.leave[0]) {
      if (t >= T.leave[1]) return null
      at = pointerMove(t, T.leave[0], T.leave[1], last, [W * 0.8, H + 60 * u], 0.1)
    }
    return { x: at[0], y: at[1], kind, press, tool }
  }
  if (t >= T.handTool) {
    kind = 'grab'
    const G: [number, number] = [Math.min(W - 60 * u, W / 2 + W * 0.24), Math.min(H - 150 * u, L.textBaseline + 40 * u)]
    if (t < T.grab) at = pointerMove(t, T.toGrab[0], T.toGrab[1], last, G, -0.12)
    else {
      // Dragging: the hand moves with the canvas until it lets go.
      const release = throwRelease(T.grab, T.stroke)
      const f = throwPan(Math.min(t, release), T.grab, T.stroke, LOOP)
      const R: [number, number] = [G[0] - L.throwX * f, G[1] + L.lift * f]
      at = R
      kind = t < release ? 'grabbing' : 'grab'
      if (t >= T.exit[0]) {
        if (t >= T.exit[1]) return null
        at = pointerMove(t, T.exit[0], T.exit[1], R, [-60 * u, R[1] + 70 * u], 0.08)
      }
    }
    press = 0
  }
  return { x: at[0], y: at[1], kind, press, tool }
}

function toolAt(t: number, typed: boolean, zoomEnding: boolean): number {
  if (typed && t >= T.textTool && t < (zoomEnding ? T.escape : T.handTool)) return TOOL.text
  if (!zoomEnding && t >= T.handTool && t < T.selectTool) return TOOL.hand
  return TOOL.select
}

const bump = (t: number, a: number, b: number) => {
  const s = seg(t, a, b)
  return s <= 0 || s >= 1 ? 0 : Math.sin(s * Math.PI)
}

/* ---------------------------------------------------------------- draw */

/** A level or upright line `w` wide, centred on whole pixels so it stays crisp. */
const snap = (v: number, w: number) => (Math.abs(w - Math.round(w)) < 0.05 ? Math.round(v - w / 2) + w / 2 : v)

function draw(ctx: Ctx, W: number, H: number, p: number, env: IdeaEnv) {
  const t = (((p % 1) + 1) % 1) * LOOP
  const knobs = env.knobs
  const u = Math.min(W, H) / 1080
  const logo = env.logo
  const font = knobs.type === 'shantell' ? 'shantell' : 'neue'
  const dots = knobs.grid !== 'none'

  if (!logo) {
    drawCanvas(ctx, W, H, u, { x: 0, y: 0, z: 1 }, dots)
    chrome(ctx, W, H, u, TOOL.select)
    return
  }
  const L = layout(logo, W, H, font, knobs)
  const cam = camera(t, L, knobs)
  const zs = cam.z * u
  const S = (x: number, y: number): [number, number] => [W / 2 + (x - cam.x) * zs, H / 2 + (y - cam.y) * zs]
  const zoomEnding = knobs.ending === 'zoom'

  drawCanvas(ctx, W, H, u, cam, dots)

  // The endless zoom fades everything into the dot that starts the next loop.
  const fade = zoomEnding ? 1 - seg(t, T.speck[0] + 0.05, T.speck[1]) : 1

  ctx.save()

  // The starting point: one handle at the centre, where the construction begins.
  const [ox, oy] = S(0, 0)
  if (zoomEnding && t < T.first + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.first + 0.1, T.first + 0.3), 1, 4.5)
  } else if (!zoomEnding && t >= T.dot && t < T.first + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.first + 0.1, T.first + 0.3), pop(seg(t, T.dot, T.dot + 0.18)), 4.5)
  }

  // The construction: tldraw shapes on the canvas, drawn one by one, a little quieter
  // once the logo is filled, deleted (or gone soft) shape by shape as the pointer zooms
  // out. The words' own lines are put away before the canvas moves.
  const con = lerp(1, 0.85, ease.inOut(seg(t, T.dim[0], T.dim[1]))) * fade
  const textCon = knobs.wordGuides === 'clean' ? 0 : (1 - ease.inOut(seg(t, T.clear[0], T.clear[1]))) * fade
  const soft = knobs.clear === 'soft'
  ctx.strokeStyle = GREY
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const w = STROKE * zs
  ctx.lineWidth = w
  for (const sh of L.shapes) {
    let a = (sh.text ? textCon : con) * sh.opacity
    if (sh.del !== undefined) a *= soft ? lerp(1, 0.18, ease.inOut(seg(t, sh.del, sh.del + T.softDur))) : 1 - seg(t, sh.del, sh.del + T.removeDur)
    const s = ease.out(seg(t, sh.t0, sh.t0 + sh.dur))
    if (s <= 0 || a <= 0.002) continue
    const [x0, y0] = S(sh.x0, sh.y0)
    const [x1, y1] = S(sh.x1, sh.y1)
    ctx.globalAlpha = a
    ctx.beginPath()
    if (sh.kind === 'line') {
      let ax = x0
      let ay = y0
      let bx = lerp(x0, x1, s)
      let by = lerp(y0, y1, s)
      if (Math.abs(y1 - y0) < 0.01) ay = by = snap(y0, w)
      if (Math.abs(x1 - x0) < 0.01) ax = bx = snap(x0, w)
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
    } else {
      // Dragged out from the top-left corner of its box.
      const bw = (x1 - x0) * s
      const bh = (y1 - y0) * s
      if (sh.kind === 'ellipse') ctx.ellipse(x0 + bw / 2, y0 + bh / 2, Math.max(0.01, bw / 2), Math.max(0.01, bh / 2), 0, 0, TAU)
      else ctx.rect(snap(x0, w), snap(y0, w), bw, bh)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // The logo itself.
  const fillA = ease.out(seg(t, T.fill[0], T.fill[1]))
  if (fillA > 0) {
    const [lx, ly] = S(-L.lw / 2, -L.lh / 2)
    const pw = L.lw * u
    const ph = L.lh * u
    const img = knobs.colour === 'mono' ? logoTinted(logo, pw, ph, INK) : logoAt(logo, pw, ph)
    ctx.globalAlpha = fillA * fade
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, lx, ly, pw * cam.z, ph * cam.z)
    ctx.globalAlpha = 1
  }

  // The outline, traced like a pen path, with anchor points as it passes them.
  const traceS = ease.inOut(seg(t, T.trace[0], T.trace[1]))
  const traceA = 1 - seg(t, T.traceOut[0], T.traceOut[1])
  if (traceS > 0 && traceA > 0) {
    ctx.globalAlpha = traceA
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.5 * u
    ctx.lineJoin = 'miter'
    ctx.lineCap = 'butt'
    const at = (o: { pts: Float32Array }, i: number) => S((o.pts[i * 2] - L.geo.w / 2) * L.kx, (o.pts[i * 2 + 1] - L.geo.h / 2) * L.ky)
    for (const o of L.geo.outlines) {
      const n = o.pts.length / 2
      const goal = o.length * traceS
      ctx.beginPath()
      const [x0, y0] = at(o, 0)
      ctx.moveTo(x0, y0)
      for (let i = 1; i <= n; i++) {
        const d = i < n ? o.at[i] : o.length
        const [x, y] = at(o, i % n)
        if (d <= goal) {
          if (i === n) ctx.closePath()
          else ctx.lineTo(x, y)
          continue
        }
        // Part way along this side.
        const [px, py] = at(o, i - 1)
        const f = (goal - o.at[i - 1]) / Math.max(1e-6, d - o.at[i - 1])
        ctx.lineTo(lerp(px, x, f), lerp(py, y, f))
        break
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    for (const an of L.geo.anchors) {
      const s = clamp((traceS - an.at) / 0.05)
      if (s <= 0) continue
      const [x, y] = S((an.x - L.geo.w / 2) * L.kx, (an.y - L.geo.h / 2) * L.ky)
      handle(ctx, x, y, u, traceA, pop(s), 3.6)
    }
  }
  ctx.restore()

  // The words.
  drawWords(ctx, t, L, cam, S, knobs, font, fade)

  // The dot the endless zoom ends on, which starts the next loop.
  if (zoomEnding && t >= T.speck[0]) handle(ctx, W / 2, H / 2, u, seg(t, T.speck[0], T.speck[1]), 1, 4.5)

  // Steve: a collaborator's cursor and name tag, the hand and crosshair when he pans and types.
  const ptr = pointer(t, L, W, H, knobs)
  chrome(ctx, W, H, u, ptr?.tool ?? toolAt(t, knobs.words !== 'appear', zoomEnding))
  if (ptr) {
    const k = CURSOR_SCALE * u
    if (ptr.kind === 'arrow') collaboratorCursor(ctx, ptr.x, ptr.y, k, STEVE.color, ptr.press)
    else if (ptr.kind === 'cross') crossCursor(ctx, ptr.x, ptr.y, u * (1 - ptr.press * 0.15))
    else handCursor(ctx, ptr.x, ptr.y, u, ptr.kind === 'grabbing')
    nameTag(ctx, ptr.x, ptr.y, k, STEVE.name, STEVE.color)
  }
}

/** tldraw's cursor is drawn in CSS pixels; scaled up to read in the film, like the pointer before it. */
const CURSOR_SCALE = 1.7

function drawWords(
  ctx: Ctx,
  t: number,
  L: Layout,
  cam: Cam,
  S: (x: number, y: number) => [number, number],
  knobs: KnobValues,
  font: string,
  alpha: number,
) {
  const typed = knobs.words !== 'appear'
  let text = WORDS
  let a = alpha
  let rise = 0
  if (typed) {
    const n = L.typeAt.filter((at) => at <= t).length
    if (n === 0) return
    text = WORDS.slice(0, n)
  } else {
    const s = seg(t, T.appear[0], T.appear[1])
    if (s <= 0) return
    a *= ease.out(s)
    rise = (1 - ease.outQuint(s)) * 10 * L.u
  }
  if (a <= 0) return
  // The words live on the canvas: placed where they are read at zoom 0.5, then carried by the camera.
  const wx = (L.textLeft - L.cx) / (0.5 * L.u) + L.hold.x
  const wy = (L.textBaseline - L.cy) / (0.5 * L.u) + L.hold.y
  const [x, y] = S(wx, wy)
  const size = L.textSize * (cam.z / 0.5)
  ctx.save()
  ctx.globalAlpha = a
  ctx.font = fontFor(font, size)
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y + rise)
  // The text caret while typing, blinking once it stops.
  if (typed && t >= T.click && t < T.escape) {
    const done = t > T.typing[1] + 0.05
    const on = !done || Math.floor((t - T.typing[1]) / 0.53) % 2 === 1
    if (on) {
      const w = ctx.measureText(text).width
      ctx.fillStyle = INK
      ctx.fillRect(x + w + size * 0.04, y - size * 0.78, Math.max(1.5, 2 * L.u), size * 0.98)
    }
  }
  ctx.restore()
}

/** tldraw's interface: its toolbar, kept small, and the "Made with tldraw" badge. */
function chrome(ctx: Ctx, W: number, H: number, u: number, tool: number) {
  toolbar(ctx, W / 2, H - 16 * u, u * 0.62, tool)
  madeWith(ctx, W - 18 * u, H - 18 * u, u * 0.78)
}
