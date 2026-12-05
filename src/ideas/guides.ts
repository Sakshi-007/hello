/**
 * Idea 1 · Guides.
 *
 * On tldraw's canvas, the customer's logo is constructed on ruler guides: red
 * lines that always run edge to edge, measured from the logo's own letters
 * (baseline, x-height, cap height, ascender, descender) and the two sides of its
 * mark. Its outline is traced like a pen path in tldraw's selection blue, with
 * anchor points at the corners. Then a person's pointer pinches out and, as it
 * does, the guides are deleted one by one (or go soft). "Welcome to tldraw" is
 * typed, on a few guides of its own or on a clean canvas, and the hand throws the
 * canvas to empty space (or the camera zooms out until everything is a dot that
 * starts the next loop).
 *
 * World units: 1 = one `u` at zoom 1 (u = short side / 1080). The logo's centre is
 * the world origin. Guides, outlines and handles stay the same width on screen at
 * any zoom, like tldraw's selection UI.
 */
import type { PreparedLogo } from '../lib/logo'
import {
  TL,
  TOOL,
  clamp,
  cursor as arrowCursor,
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
  seg,
  TAU,
  toolbar,
  type Ctx,
} from '../lab/kit'
import { LOOP, minJerk, pointerMove, throwPan, throwRelease, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { logoGeometry, typeRows, type Row } from './trace'

export const guides: Idea = {
  id: 'guides',
  title: 'Guides: the logo is constructed on tldraw’s canvas',
  note: 'instead of scribble lines … grid lines, pencils and pen … those anchor points',
  summary:
    'Ruler guides measured from the logo’s own letters (baseline, x-height, cap height, ascender, descender) and the two sides of its mark build it on tldraw’s canvas, with a pen path and its anchor points. A pointer pinches out and the guides are deleted one by one, “Welcome to tldraw” is typed, and the hand throws the canvas to empty space.',
  knobs: [
    { id: 'ending', label: 'Ending', options: [{ id: 'pan', label: 'Throw the canvas' }, { id: 'zoom', label: 'Endless zoom' }] },
    { id: 'clear', label: 'Zooming out', options: [{ id: 'delete', label: 'Guides deleted one by one' }, { id: 'soft', label: 'Guides go soft' }] },
    { id: 'words', label: 'Words', options: [{ id: 'typed', label: 'Typed' }, { id: 'appear', label: 'Appear' }] },
    { id: 'wordGuides', label: 'Words’ guides', options: [{ id: 'own', label: 'A few of their own' }, { id: 'clean', label: 'Clean canvas' }] },
    { id: 'type', label: 'Type', options: [{ id: 'neue', label: 'Neue Haas' }, { id: 'shantell', label: 'Shantell Sans' }] },
    { id: 'grid', label: 'Grid', options: [{ id: 'dots', label: 'Dots' }, { id: 'none', label: 'None' }] },
    { id: 'colour', label: 'Logo', options: [{ id: 'own', label: 'Own colours' }, { id: 'mono', label: 'One colour' }] },
  ],
  draw,
}

const WORDS = 'Welcome to tldraw'
const INK = '#1d1d1d'
/** The pen path and its anchor points: tldraw's selection blue. */
const BLUE = TL.selection
/** Ruler guides and the construction around them: red, as guides are in design tools. */
const RED = TL.red

/** The moments of the loop, in seconds. */
const T = {
  dot: 0.2,
  // the first guide grows out from under the dot; the rest sweep across, one after another
  first: 0.3,
  guides: 0.45,
  guideStep: 0.1,
  guideDur: 0.55,
  trace: [1.45, 2.45],
  fill: [2.38, 2.75],
  traceOut: [2.75, 3.1],
  dim: [2.6, 3.1],
  enter: [2.75, 3.35],
  pinch: [3.45, 4.35],
  // while the pointer pinches out, the logo's guides are deleted (or go soft) one by one
  remove: [3.58, 4.3],
  removeDur: 0.05,
  softDur: 0.3,
  // the words' own guides, once zoomed out
  textGuides: 4.38,
  textGuideStep: 0.06,
  textGuideDur: 0.42,
  textTool: 4.4,
  toText: [4.42, 4.78],
  click: 4.8,
  typing: [4.92, 6.15],
  appear: [4.75, 5.15],
  // the guides are put away before the canvas moves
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

/** A ruler guide: an endless line through (x, y) along (dx, dy), in world units. */
interface Rule {
  x: number
  y: number
  dx: number
  dy: number
  t0: number
  dur: number
  /** Grow from (x, y) out to both edges (the centre axes) rather than across from one edge. */
  fromMiddle?: boolean
  /** One of the words' guides. */
  text?: boolean
  /** When it is deleted (or goes soft) as the pointer zooms out. */
  del?: number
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
  rules: Rule[]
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

function layout(logo: PreparedLogo, W: number, H: number, font: string): Layout {
  // Measured again once the font has arrived, so the words' guides fit the words.
  const loaded = document.fonts.check(fontFor(font, 20))
  return memo(`guides-layout:${idOf(logo)}:${W}:${H}:${font}:${loaded}`, () => {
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

    // The logo's guides, in the order a designer sets them: baseline, x-height, cap height,
    // ascender, descender, then the mark's two sides. The first grows out from under the dot.
    const rules: Rule[] = []
    const dur = T.guideDur
    const rows = apart(geo.rows, ky).sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
    let i = 0
    const next = () => (i++ === 0 ? T.first : T.guides + T.guideStep * (i - 1))
    for (const r of rows) rules.push({ x: 0, y: Y(r.y), dx: 1, dy: 0, t0: next(), dur, fromMiddle: i === 1 })
    for (const c of geo.cols) rules.push({ x: X(c.x), y: 0, dx: 0, dy: 1, t0: next(), dur })

    // Deleted one by one as the pointer zooms out, the way a hand works through them:
    // top to bottom, then left to right, at an uneven pace.
    const dr = rng(hash(`delete:${idOf(logo)}`))
    const order = [...rules].sort((a, b) => (a.dy === b.dy ? a.y - b.y || a.x - b.x : a.dy - b.dy))
    const beats = order.map((_, n) => (n === 0 ? 0 : 0.7 + dr() * 0.6))
    const sum = beats.reduce((s, g) => s + g, 0) || 1
    const step = Math.min(0.14, (T.remove[1] - T.remove[0]) / sum)
    let at = T.remove[0]
    order.forEach((r, n) => (r.del = at += beats[n] * step))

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

    // The words' own few guides, measured from the words as set, exactly like the logo's
    // (baseline, x-height, cap height, ascender), placed where the words are read (zoom 0.5).
    const wy = (sy: number) => (sy - cy) / (0.5 * u) + hold.y
    let j = 0
    const nextText = () => T.textGuides + T.textGuideStep * j++
    const td = T.textGuideDur
    for (const r of apart(typeRows(WORDS, fontFor(font, textSize), textSize), 1 / u).sort((a, b) => ORDER[a.kind] - ORDER[b.kind]))
      rules.push({ x: 0, y: wy(textBaseline + r.y), dx: 1, dy: 0, t0: nextText(), dur: td, text: true })

    // Throw far enough to clear the logo and the words (the guides are put away
    // first), by a whole number of grid cells so the empty canvas it lands on lines
    // up with the first frame.
    const right = Math.max(cx + metrics.width / 2, cx + lw * u * 0.25)
    const cell = GRID_MAJOR * u
    const throwX = Math.ceil((right + 12 * u) / cell) * cell

    // A person typing: uneven gaps, a beat after each word.
    const tr = rng(hash(`typing:${idOf(logo)}`))
    const gaps = [...WORDS].map((ch, n) => (n === 0 ? 0 : 0.055 + tr() * 0.035 + (WORDS[n - 1] === ' ' ? 0.06 : 0) + (ch === ' ' ? 0.02 : 0)))
    const total = gaps.reduce((s, g) => s + g, 0)
    const scale = (T.typing[1] - T.typing[0]) / total
    let acc = T.typing[0]
    const typeAt = gaps.map((g) => (acc += g * scale))

    return { u, cx, cy, lw, lh, kx, ky, geo, rules, P, hold, lift, throwX, textSize, textBaseline, textLeft, typeAt }
  })
}

/**
 * A cap height and an ascender closer than a few pixels on screen read as one thick
 * line, not two: keep the one more letters touch (the higher on a tie). `scale` turns
 * the rows' units into screen pixels at 1080p.
 */
function apart(rows: Row[], scale: number): Row[] {
  const MIN = 5
  const pair = (r: Row) => r.kind === 'cap' || r.kind === 'ascender'
  return rows.filter(
    (r) =>
      !pair(r) ||
      !rows.some((o) => o !== r && pair(o) && Math.abs(o.y - r.y) * scale < MIN && ((o.n ?? 0) > (r.n ?? 0) || ((o.n ?? 0) === (r.n ?? 0) && o.y < r.y))),
  )
}

/** The order guides are set in. */
const ORDER: Record<Row['kind'], number> = { base: 0, x: 1, cap: 2, ascender: 3, desc: 4, top: 0, bottom: 1 }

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

/**
 * Where an endless line through (px, py) along (dx, dy) crosses the frame, as
 * distances along it: a ruler guide always runs edge to edge.
 */
function acrossFrame(px: number, py: number, dx: number, dy: number, W: number, H: number): [number, number] | null {
  let lo = -Infinity
  let hi = Infinity
  const pad = 2
  for (const [p, d, min, max] of [
    [px, dx, -pad, W + pad],
    [py, dy, -pad, H + pad],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return null
      continue
    }
    const a = (min - p) / d
    const b = (max - p) / d
    lo = Math.max(lo, Math.min(a, b))
    hi = Math.min(hi, Math.max(a, b))
  }
  return lo < hi ? [lo, hi] : null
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
function handCursor(ctx: Ctx, x: number, y: number, u: number, closed: boolean) {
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
  const L = layout(logo, W, H, font)
  const cam = camera(t, L, knobs)
  const zs = cam.z * u
  const S = (x: number, y: number): [number, number] => [W / 2 + (x - cam.x) * zs, H / 2 + (y - cam.y) * zs]
  const zoomEnding = knobs.ending === 'zoom'

  drawCanvas(ctx, W, H, u, cam, dots)

  // How strongly the construction shows: full while building, quieter once the logo is
  // filled (the words' guides once the words are typed), then put away before the canvas moves.
  const away = 1 - ease.inOut(seg(t, T.clear[0], T.clear[1]))
  const con = lerp(0.9, 0.75, ease.inOut(seg(t, T.dim[0], T.dim[1]))) * away
  const textCon = knobs.wordGuides === 'clean' ? 0 : lerp(0.9, 0.75, ease.inOut(seg(t, T.typing[1], T.typing[1] + 0.3))) * away
  const soft = knobs.clear === 'soft'

  ctx.save()

  // The starting point: one handle at the centre, where the first guide grows from.
  const [ox, oy] = S(0, 0)
  if (zoomEnding && t < T.first + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.first + 0.1, T.first + 0.3), 1, 4.5, RED)
  } else if (!zoomEnding && t >= T.dot && t < T.first + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.first + 0.1, T.first + 0.3), pop(seg(t, T.dot, T.dot + 0.18)), 4.5, RED)
  }

  // Ruler guides: endless, so always edge to edge; each sweeps across the frame as it's placed.
  const lw = Math.max(1, Math.round(u))
  ctx.lineWidth = lw
  ctx.strokeStyle = RED
  ctx.lineCap = 'butt'
  for (const r of L.rules) {
    let a = r.text ? textCon : con
    // Deleted (gone in a couple of frames, as a delete key does) or turned soft, one by one.
    if (r.del !== undefined) a *= soft ? lerp(1, 0.18, ease.inOut(seg(t, r.del, r.del + T.softDur))) : 1 - seg(t, r.del, r.del + T.removeDur)
    const s = ease.out(seg(t, r.t0, r.t0 + r.dur))
    if (s <= 0 || a <= 0) continue
    let [px, py] = S(r.x, r.y)
    // Straight guides sit on whole pixels, so they stay one crisp line wide.
    if (r.dy === 0) py = Math.round(py - lw / 2) + lw / 2
    if (r.dx === 0) px = Math.round(px - lw / 2) + lw / 2
    const span = acrossFrame(px, py, r.dx, r.dy, W, H)
    if (!span) continue
    const [lo, hi] = span
    let from = lo
    let to = lerp(lo, hi, s)
    if (r.fromMiddle) {
      const mid = clamp(0, lo, hi)
      from = lerp(mid, lo, s)
      to = lerp(mid, hi, s)
    }
    ctx.globalAlpha = a
    ctx.beginPath()
    ctx.moveTo(px + r.dx * from, py + r.dy * from)
    ctx.lineTo(px + r.dx * to, py + r.dy * to)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // The logo itself.
  const fillA = ease.out(seg(t, T.fill[0], T.fill[1]))
  const fade = zoomEnding ? 1 - seg(t, T.speck[0] + 0.05, T.speck[1]) : 1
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
  if (zoomEnding && t >= T.speck[0]) handle(ctx, W / 2, H / 2, u, seg(t, T.speck[0], T.speck[1]), 1, 4.5, RED)

  const ptr = pointer(t, L, W, H, knobs)
  chrome(ctx, W, H, u, ptr?.tool ?? toolAt(t, knobs.words !== 'appear', zoomEnding))
  if (ptr) {
    if (ptr.kind === 'arrow') arrowCursor(ctx, ptr.x, ptr.y, u, '#111111', undefined, ptr.press)
    else if (ptr.kind === 'cross') crossCursor(ctx, ptr.x, ptr.y, u * (1 - ptr.press * 0.15))
    else handCursor(ctx, ptr.x, ptr.y, u, ptr.kind === 'grabbing')
  }
}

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
