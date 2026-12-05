/**
 * Idea 1 · Guides.
 *
 * On tldraw's canvas, the customer's logo is constructed out of guides: straight
 * hairlines in tldraw's selection blue with tldraw's round handles at their ends,
 * the circles its curves follow, its outline traced with anchor points at the
 * corners. Then a person's pointer pinches out, "Welcome to tldraw" is written
 * below, and the hand throws the canvas away to empty space (or the camera zooms
 * out until everything is a dot that starts the next loop).
 *
 * World units: 1 = one `u` at zoom 1 (u = short side / 1080). The logo's centre is
 * the world origin. Hairlines and handles stay the same size on screen at any zoom,
 * like tldraw's selection UI.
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
import { logoGeometry } from './trace'

export const guides: Idea = {
  id: 'guides',
  title: 'Guides: the logo is constructed on tldraw’s canvas',
  note: 'instead of scribble lines … grid lines, pencils and pen … those anchor points',
  summary:
    'Guides, circles and anchor points worked out from the logo’s own shape build it on tldraw’s canvas. A pointer pinches out, “Welcome to tldraw” is written below, and the hand throws the canvas to empty space.',
  knobs: [
    { id: 'ending', label: 'Ending', options: [{ id: 'pan', label: 'Throw the canvas' }, { id: 'zoom', label: 'Endless zoom' }] },
    { id: 'words', label: 'Words', options: [{ id: 'typed', label: 'Typed' }, { id: 'appear', label: 'Appear' }] },
    { id: 'type', label: 'Type', options: [{ id: 'neue', label: 'Neue Haas' }, { id: 'shantell', label: 'Shantell Sans' }, { id: 'serif', label: 'Instrument Serif' }] },
    { id: 'grid', label: 'Grid', options: [{ id: 'lines', label: 'Lines' }, { id: 'dots', label: 'Lines + dots' }] },
    { id: 'colour', label: 'Logo', options: [{ id: 'own', label: 'Own colours' }, { id: 'mono', label: 'One colour' }] },
  ],
  draw,
}

const WORDS = 'Welcome to tldraw'
const INK = '#1d1d1d'
const BLUE = TL.selection

/** The moments of the loop, in seconds. */
const T = {
  dot: 0.2,
  axes: [0.3, 0.95],
  guides: 0.55,
  guideStep: 0.07,
  guideDur: 0.55,
  circles: 1.3,
  circleStep: 0.12,
  circleDur: 0.7,
  trace: [1.45, 2.45],
  fill: [2.38, 2.75],
  traceOut: [2.75, 3.1],
  dim: [2.6, 3.1],
  enter: [2.75, 3.35],
  pinch: [3.45, 4.35],
  textTool: 4.4,
  toText: [4.42, 4.78],
  click: 4.8,
  typing: [4.92, 6.15],
  appear: [4.55, 4.95],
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

interface Line {
  x0: number
  y0: number
  x1: number
  y1: number
  t0: number
  /** Grow from the middle out (the centre axes) rather than end to end. */
  fromMiddle?: boolean
}

interface Layout {
  u: number
  cx: number
  cy: number
  lw: number
  lh: number
  k: number
  geo: ReturnType<typeof logoGeometry>
  lines: Line[]
  circles: { x: number; y: number; r: number; t0: number }[]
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
  return memo(`guides-layout:${idOf(logo)}:${W}:${H}:${font}`, () => {
    const u = Math.min(W, H) / 1080
    const cx = W / 2
    const cy = H / 2
    const fit = fitLogo(logo, W, H, 0.46, 0.66, 0.5)
    const lw = fit.w / u
    const lh = fit.h / u
    const geo = logoGeometry(logo)
    const k = lw / geo.w
    const X = (ax: number) => (ax - geo.w / 2) * k
    const Y = (ay: number) => (ay - geo.h / 2) * k
    const hw = W / u / 2
    const hh = H / u / 2
    const r = rng(hash(`guides:${idOf(logo)}`))

    const lines: Line[] = []
    // Centre axes first: drafting starts from the middle.
    lines.push({ x0: -hw * 1.42, y0: 0, x1: hw * 1.42, y1: 0, t0: T.axes[0], fromMiddle: true })
    lines.push({ x0: 0, y0: -hh * 1.32, x1: 0, y1: hh * 1.32, t0: T.axes[0] + 0.05, fromMiddle: true })
    let i = 0
    const next = () => T.guides + T.guideStep * i++
    const sorted = [...geo.guides].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'h' ? -1 : a.kind === 'v' && b.kind === 'd' ? -1 : 1))
    for (const g of sorted) {
      const a = 0.82 + r() * 0.18
      const b = 0.82 + r() * 0.18
      if (g.kind === 'h') {
        const y = Y(g.v)
        if (Math.abs(y) < lh * 0.03) continue
        lines.push({ x0: -hw * 1.5 * a, y0: y, x1: hw * 1.5 * b, y1: y, t0: next() })
      } else if (g.kind === 'v') {
        const x = X(g.v)
        if (Math.abs(x) < lw * 0.03) continue
        lines.push({ x0: x, y0: -hh * 1.4 * a, x1: x, y1: hh * 1.4 * b, t0: next() })
      } else {
        let dx = Math.cos(g.a)
        let dy = Math.sin(g.a)
        if (dy < 0) {
          dx = -dx
          dy = -dy
        }
        const L = Math.min((hh * 1.3) / Math.max(0.01, Math.abs(dy)), (hw * 1.45) / Math.max(0.01, Math.abs(dx)))
        const px = X(g.x)
        const py = Y(g.y)
        lines.push({ x0: px - dx * L * a, y0: py - dy * L * a, x1: px + dx * L * b, y1: py + dy * L * b, t0: next() })
      }
    }
    const circles = geo.circles.map((c, j) => ({ x: X(c.cx), y: Y(c.cy), r: c.r * k, t0: T.circles + T.circleStep * j }))

    // Words: measured at the size they are read at (zoom 0.5).
    const textSize = 58 * u
    const m = document.createElement('canvas').getContext('2d')!
    m.font = fontFor(font, textSize)
    const metrics = m.measureText(WORDS)
    const cap = metrics.actualBoundingBoxAscent || textSize * 0.72
    const gap = textSize * 0.62
    const lift = (gap + cap) / 2
    const logoHeld = lh * u * 0.5
    const textBaseline = cy - lift + logoHeld / 2 + gap + cap

    // Pinch near the logo's lower right, where a hand would rest.
    const P: [number, number] = [Math.min(W - 80 * u, cx + lw * u * 0.3), Math.min(H - 130 * u, cy + lh * u * 0.5 + 34 * u)]
    const hold = { x: 0, y: (2 * lift) / u }

    // Throw far enough to clear everything, by a whole number of major grid cells so the
    // empty canvas it lands on lines up with the first frame.
    let right = cx + metrics.width / 2
    for (const l of lines) right = Math.max(right, cx + Math.max(l.x0, l.x1) * u * 0.5)
    for (const c of circles) right = Math.max(right, cx + (c.x + c.r) * u * 0.5)
    const cell = GRID_MAJOR * u
    const throwX = Math.ceil((right + 12 * u) / cell) * cell

    // A person typing: uneven gaps, a beat after each word.
    const tr = rng(hash(`typing:${idOf(logo)}`))
    const gaps = [...WORDS].map((ch, j) => (j === 0 ? 0 : 0.055 + tr() * 0.035 + (WORDS[j - 1] === ' ' ? 0.06 : 0) + (ch === ' ' ? 0.02 : 0)))
    const total = gaps.reduce((s, g) => s + g, 0)
    const scale = (T.typing[1] - T.typing[0]) / total
    let acc = T.typing[0]
    const typeAt = gaps.map((g) => (acc += g * scale))

    const textLeft = cx - metrics.width / 2
    return { u, cx, cy, lw, lh, k, geo, lines, circles, P, hold, lift, throwX, textSize, textBaseline, textLeft, typeAt }
  })
}

function fontFor(id: string, px: number): string {
  if (id === 'shantell') return `600 ${px}px 'Shantell Sans', sans-serif`
  if (id === 'serif') return `400 ${px * 1.12}px 'Instrument Serif', serif`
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

/* ---------------------------------------------------------------- the canvas and its grid */

/** Lines this far apart on screen, or more, are at full strength. */
const GRID_MAJOR = 270
const GRID_MIN = 30

function lineStrength(spacing: number): number {
  const t = clamp(Math.log2(spacing / GRID_MIN) / Math.log2(GRID_MAJOR / GRID_MIN))
  return t * Math.sqrt(t)
}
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
 * A grid that looks the same at every power-of-two zoom: each line's strength
 * depends only on how far apart its level is on screen. That is what lets the
 * loop zoom out by 2× (or 128×) and land on the very first frame.
 */
function drawGrid(ctx: Ctx, W: number, H: number, u: number, cam: Cam, dots: boolean) {
  ctx.fillStyle = TL.canvas
  ctx.fillRect(0, 0, W, H)
  const zs = cam.z * u
  let sw = GRID_MAJOR
  while (sw * cam.z > GRID_MIN * 2) sw /= 2
  while (sw * cam.z < GRID_MIN) sw *= 2
  const lw = Math.max(1, Math.round(u))
  const sx = (x: number) => W / 2 + (x - cam.x) * zs
  const sy = (y: number) => H / 2 + (y - cam.y) * zs
  const x0 = Math.ceil((cam.x - W / 2 / zs) / sw)
  const x1 = Math.floor((cam.x + W / 2 / zs) / sw)
  const y0 = Math.ceil((cam.y - H / 2 / zs) / sw)
  const y1 = Math.floor((cam.y + H / 2 / zs) / sw)
  for (let k = x0; k <= x1; k++) {
    const a = lineStrength(sw * 2 ** twoAdic(k) * cam.z)
    if (a <= 0.01) continue
    ctx.fillStyle = `rgba(29,29,29,${(a * 0.085).toFixed(4)})`
    ctx.fillRect(Math.round(sx(k * sw)) - (lw >> 1), 0, lw, H)
  }
  for (let k = y0; k <= y1; k++) {
    const a = lineStrength(sw * 2 ** twoAdic(k) * cam.z)
    if (a <= 0.01) continue
    ctx.fillStyle = `rgba(29,29,29,${(a * 0.085).toFixed(4)})`
    ctx.fillRect(0, Math.round(sy(k * sw)) - (lw >> 1), W, lw)
  }
  if (!dots) return
  // tldraw's dots, a level finer than the lines, fading in and out with zoom.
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

/** tldraw's handle: a small white circle with a selection-blue ring. Same size at any zoom. */
function handle(ctx: Ctx, x: number, y: number, u: number, a: number, s = 1, r = 4.5) {
  if (a <= 0 || s <= 0) return
  ctx.save()
  ctx.globalAlpha *= a
  ctx.beginPath()
  ctx.arc(x, y, r * u * s, 0, TAU)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 1.5 * u
  ctx.strokeStyle = BLUE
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
    ctx.save()
    const thumb = new Path2D()
    thumb.roundRect(-2.3, -7.5, 4.6, 12, 2.3)
    const m = new DOMMatrix().translate(7.6, 19).rotate(-38)
    shapes.addPath(thumb, m)
    ctx.restore()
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
  const rest: [number, number] = [Q[0] + 26 * u, Q[1] + 74 * u]

  let at: [number, number] = P
  let kind: PointerKind = 'arrow'
  let press = 0
  if (typed && t >= T.textTool) {
    kind = 'cross'
    if (t < T.toText[1]) at = pointerMove(t, T.toText[0], T.toText[1], P, Q, 0.08)
    else if (t < T.click + 0.12) at = Q
    else at = pointerMove(t, T.click + 0.12, T.click + 0.55, Q, rest, 0.15)
    press = bump(t, T.click - 0.04, T.click + 0.08)
  }
  const last = typed ? rest : P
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
  const t = ((p % 1) + 1) % 1 * LOOP
  const knobs = env.knobs
  const u = Math.min(W, H) / 1080
  const logo = env.logo
  const font = knobs.type ?? 'neue'

  if (!logo) {
    drawGrid(ctx, W, H, u, { x: 0, y: 0, z: 1 }, knobs.grid === 'dots')
    chrome(ctx, W, H, u, TOOL.select)
    return
  }
  const L = layout(logo, W, H, font)
  const cam = camera(t, L, knobs)
  const zs = cam.z * u
  const S = (x: number, y: number): [number, number] => [W / 2 + (x - cam.x) * zs, H / 2 + (y - cam.y) * zs]
  const zoomEnding = knobs.ending === 'zoom'

  drawGrid(ctx, W, H, u, cam, knobs.grid === 'dots')

  // How strongly the construction shows: full while building, quieter once the logo is filled.
  let con = lerp(0.9, 0.5, ease.inOut(seg(t, T.dim[0], T.dim[1])))
  if (zoomEnding) con *= 1 - seg(t, T.zoomOut[0], T.zoomOut[0] + 0.35)

  ctx.save()
  ctx.lineCap = 'round'

  // The starting point: one handle at the centre.
  const [ox, oy] = S(0, 0)
  if (zoomEnding && t < T.axes[0] + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.axes[0] + 0.1, T.axes[0] + 0.3))
  } else if (!zoomEnding && t >= T.dot && t < T.axes[0] + 0.3) {
    handle(ctx, ox, oy, u, 1 - seg(t, T.axes[0] + 0.1, T.axes[0] + 0.3), pop(seg(t, T.dot, T.dot + 0.18)))
  }

  // Circles the curves follow.
  for (const c of L.circles) {
    const s = ease.inOut(seg(t, c.t0, c.t0 + T.circleDur))
    if (s <= 0 || con <= 0) continue
    const [x, y] = S(c.x, c.y)
    ctx.globalAlpha = con * 0.55
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.1 * u
    ctx.beginPath()
    ctx.arc(x, y, c.r * zs, -Math.PI / 2, -Math.PI / 2 + TAU * s)
    ctx.stroke()
    ctx.globalAlpha = con
    ctx.fillStyle = BLUE
    ctx.beginPath()
    ctx.arc(x, y, 2 * u * pop(seg(t, c.t0, c.t0 + 0.15)), 0, TAU)
    ctx.fill()
  }

  // Guides: tldraw lines, each drawn from one handle to the other.
  const ends: [number, number, number][] = []
  for (const l of L.lines) {
    const s = ease.out(seg(t, l.t0, l.t0 + T.guideDur))
    if (s <= 0 || con <= 0) continue
    let a: [number, number]
    let b: [number, number]
    if (l.fromMiddle) {
      const mx = (l.x0 + l.x1) / 2
      const my = (l.y0 + l.y1) / 2
      a = S(lerp(mx, l.x0, s), lerp(my, l.y0, s))
      b = S(lerp(mx, l.x1, s), lerp(my, l.y1, s))
    } else {
      a = S(l.x0, l.y0)
      b = S(lerp(l.x0, l.x1, s), lerp(l.y0, l.y1, s))
    }
    ctx.globalAlpha = con
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.25 * u
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.stroke()
    const hs = l.fromMiddle ? seg(t, l.t0 + T.guideDur * 0.85, l.t0 + T.guideDur) : 1
    ends.push([a[0], a[1], pop(l.fromMiddle ? hs : seg(t, l.t0, l.t0 + 0.16))])
    ends.push([b[0], b[1], pop(seg(t, l.t0 + T.guideDur * 0.85, l.t0 + T.guideDur + 0.1))])
  }
  ctx.globalAlpha = 1

  // The logo itself.
  const fillA = ease.out(seg(t, T.fill[0], T.fill[1]))
  let wordsA = 1
  if (zoomEnding) {
    const fade = 1 - seg(t, T.speck[0] + 0.05, T.speck[1])
    wordsA = fade
  }
  if (fillA > 0) {
    const [lx, ly] = S(-L.lw / 2, -L.lh / 2)
    const pw = L.lw * u
    const ph = L.lh * u
    const img = knobs.colour === 'mono' ? logoTinted(logo, pw, ph, INK) : logoAt(logo, pw, ph)
    ctx.globalAlpha = fillA * wordsA
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, lx, ly, pw * cam.z, ph * cam.z)
    ctx.globalAlpha = 1
  }

  // The outline, traced like a pen tool, with anchor points as it passes them.
  const traceS = ease.inOut(seg(t, T.trace[0], T.trace[1]))
  const traceA = 1 - seg(t, T.traceOut[0], T.traceOut[1])
  if (traceS > 0 && traceA > 0) {
    ctx.globalAlpha = traceA
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.5 * u
    ctx.lineJoin = 'round'
    const gk = L.k
    for (const pts of L.geo.loops) {
      const n = pts.length / 2
      const m = Math.floor(n * traceS)
      if (m < 2) continue
      ctx.beginPath()
      for (let i = 0; i <= Math.min(m, n); i++) {
        const j = (i % n) * 2
        const [x, y] = S((pts[j] - L.geo.w / 2) * gk, (pts[j + 1] - L.geo.h / 2) * gk)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    for (const an of L.geo.anchors) {
      const s = clamp((traceS - an.at) / 0.05)
      if (s <= 0) continue
      const [x, y] = S((an.x - L.geo.w / 2) * gk, (an.y - L.geo.h / 2) * gk)
      handle(ctx, x, y, u, traceA, pop(s), 3.6)
    }
  }

  // Handles at the guides' ends: off the frame at first, revealed by the zoom out.
  for (const [x, y, s] of ends) {
    if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue
    handle(ctx, x, y, u, con, s)
  }
  ctx.restore()

  // The words.
  drawWords(ctx, t, L, cam, S, knobs, font, wordsA)

  // The dot the endless zoom ends on, which starts the next loop.
  if (zoomEnding && t >= T.speck[0]) handle(ctx, W / 2, H / 2, u, seg(t, T.speck[0], T.speck[1]))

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
