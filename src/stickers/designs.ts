/**
 * The sticker designs: what is printed on each sticker, before it is cut and given a
 * material. Each design takes the words and returns its artwork in sticker units
 * ("su"); `bake.ts` cuts it out and finishes it.
 *
 * Round 2 (Sakshi's feedback on round 1): everything printed here comes from tldraw
 * itself. Its mark (the round semicolon), its canvas (the sticky note, the cloud,
 * the selection and its handles, ink, a collaborator's cursor, the tools) and its
 * SDK (a React component). Nothing is taken from the reference packs. Colours are
 * tldraw's own light theme (@tldraw/editor 5.7.0), and on blue everything is white.
 */
import { getStroke } from 'perfect-freehand'
import { TL_ICONS } from '../lab/tldraw-ui'
import { cursor as tlCursor, rng, type Ctx } from '../lab/kit'

export type Face = 'plex' | 'shantell'
export type Material = 'digital' | 'paper' | 'shiny'

export interface Look {
  face: Face
  material: Material
}

export interface Colours {
  blue: string
  /** Text and shapes on blue: always white. */
  onBlue: string
  ink: string
  /** The sticker's own stock: what shows in the die-cut edge. */
  stock: string
  /** tldraw's sticky note (the default colour's note fill). */
  note: string
  /** tldraw's light blue fill (blue, "solid" fill). */
  semi: string
  /** tldraw's selection blue. */
  selection: string
  grey: string
}

export function colours(look: Look): Colours {
  return {
    blue: '#4465e9',
    onBlue: '#ffffff',
    ink: '#1d1d1d',
    stock: look.material === 'paper' ? '#f3efe5' : '#ffffff',
    note: '#fce19c',
    semi: '#dce1f8',
    selection: '#3182ed',
    grey: '#9fa8b2',
  }
}

/* ---------------------------------------------------------------- type */

export interface Type {
  face: Face
  caps: boolean
  font(size: number): string
  tracking(size: number): string
}

export function typeOf(face: Face): Type {
  if (face === 'shantell') {
    return { face, caps: false, font: (s) => `700 ${s}px 'Shantell Sans', sans-serif`, tracking: () => '0px' }
  }
  return { face, caps: true, font: (s) => `700 ${s}px 'IBM Plex Sans', sans-serif`, tracking: (s) => `${(-0.01 * s).toFixed(2)}px` }
}

/** Code is always set in a monospace, whatever the type switch says. */
const MONO = (s: number) => `600 ${s}px 'IBM Plex Mono', monospace`

let measureCtx: Ctx | null = null
function mctx(): Ctx {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')!
  return measureCtx
}

function setType(ctx: Ctx, t: Type, size: number) {
  ctx.font = t.font(size)
  ctx.letterSpacing = t.tracking(size)
}

function width(t: Type, text: string, size: number): number {
  const c = mctx()
  setType(c, t, size)
  return c.measureText(text).width
}

export interface Block {
  lines: string[]
  size: number
  /** Widest line. */
  w: number
  /** Top of the first line's caps to the last line's baseline. */
  h: number
  capH: number
  lead: number
}

/** The best way to break `words` into exactly `n` lines: the narrowest widest line. */
function balance(t: Type, words: string[], n: number, size: number): string[] {
  if (n <= 1 || words.length <= 1) return [words.join(' ')]
  let best: string[] = [words.join(' ')]
  let bestW = Infinity
  const walk = (start: number, left: number, acc: string[]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(start).join(' ')]
      const w = Math.max(...lines.map((l) => width(t, l, size)))
      if (w < bestW) {
        bestW = w
        best = lines
      }
      return
    }
    for (let i = start + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...acc, words.slice(start, i).join(' ')])
  }
  walk(0, Math.min(n, words.length), [])
  return best
}

/**
 * Lay the words out in as few lines as fit `maxW` (never more than `maxLines`),
 * each break chosen so the lines come out as even as they can.
 */
export function block(t: Type, text: string, size: number, maxW: number, maxLines: number): Block {
  const shown = (t.caps ? text.toUpperCase() : text).trim() || ' '
  const words = shown.split(/\s+/)
  let lines: string[] = [shown]
  for (let n = 1; n <= maxLines; n++) {
    lines = balance(t, words, n, size)
    if (Math.max(...lines.map((l) => width(t, l, size))) <= maxW) break
  }
  const c = mctx()
  setType(c, t, size)
  const capH = c.measureText('H').actualBoundingBoxAscent
  const lead = size * (t.caps ? 1.02 : 1.12)
  const w = Math.max(...lines.map((l) => c.measureText(l).width))
  return { lines, size, w, h: capH + (lines.length - 1) * lead, capH, lead }
}

/** Draw a block with the top of its caps at `top`. */
function drawBlock(ctx: Ctx, t: Type, b: Block, x: number, top: number, color: string, align: CanvasTextAlign = 'left') {
  setType(ctx, t, b.size)
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  b.lines.forEach((line, i) => ctx.fillText(line, x, top + b.capH + i * b.lead))
  ctx.textAlign = 'left'
}

/** Room below the last baseline for descenders (g, p, y). */
const descent = (b: Block) => b.size * 0.24

/* ---------------------------------------------------------------- tldraw's own pieces */

type P = [number, number]

const round = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
}

/**
 * tldraw's mark, the round semicolon: a round dot and a comma with a round head and
 * a curved tail. Path for path from @tldraw/editor 5.7.0's "made with tldraw"
 * watermark, where it sits in a 1000-unit square: the glyph is 600 tall, centred
 * on (500.656, 510.449).
 */
const SEMICOLON = new Path2D(
  'M590.656 300.449c0 49.706-40.294 90-90 90-49.705 0-90-40.294-90-90 0-49.705 40.295-90 90-90 49.706 0 90 40.295 90 90' +
    'M569.431 719.011c-15.247 32.821-56.006 91.589-98.338 91.438-32.004-.115-38.642-30.904-17.414-50.856 17.381-16.337 28.246-48.075 31.995-72.719.415-2.728-1.556-5.197-4.272-5.679-39.666-7.04-70.746-40.877-70.746-83.417 0-48.23 38.983-87.329 87.07-87.329 39.936 0 70.172 22.237 83.369 52.397 18.839 43.055 7.117 115.733-11.664 156.165',
)

/** The semicolon alone, `h` tall, centred on (cx, cy). It is about a third as wide. */
function semicolon(ctx: Ctx, cx: number, cy: number, h: number, color: string) {
  const k = h / 600
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  ctx.translate(-500.656, -510.449)
  ctx.fillStyle = color
  ctx.fill(SEMICOLON)
  ctx.restore()
}

/**
 * tldraw's logo: the semicolon on a rounded square. Measured from tldraw's own
 * logo file: corners about a tenth of the side, the glyph 60% of it, centred.
 */
function markTile(ctx: Ctx, x: number, y: number, s: number, bg: string, fg: string) {
  ctx.fillStyle = bg
  round(ctx, x, y, s, s, s * 0.1)
  ctx.fill()
  semicolon(ctx, x + s / 2, y + s / 2, s * 0.6, fg)
}

/** tldraw's selection: a thin blue box and four square corner handles. */
function selectionBox(ctx: Ctx, x: number, y: number, w: number, h: number, c: Colours, lw = 2.4, hs = 12) {
  ctx.strokeStyle = c.selection
  ctx.lineWidth = lw
  ctx.strokeRect(x, y, w, h)
  for (const [px, py] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ]) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs)
    ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs)
  }
}

/** tldraw's round handle (an arrow's ends and its bend): white, with a blue ring. */
function roundHandle(ctx: Ctx, x: number, y: number, c: Colours, r = 7.5, lw = 2.4) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = c.selection
  ctx.lineWidth = lw
  ctx.stroke()
}

const easeOutSine = (t: number) => Math.sin((t * Math.PI) / 2)
const modulate = (v: number, [a, b]: P, [c, d]: P) => c + (d - c) * Math.min(1, Math.max(0, (v - a) / (b - a)))

/**
 * tldraw's ink: a draw-shape stroke as tldraw makes it from a mouse (dash "draw",
 * pressure simulated), with tldraw's own settings from DrawShapeUtil's getPath.ts.
 */
function ink(points: P[], sw: number): Path2D {
  const outline = getStroke(points, {
    size: sw,
    thinning: 0.5,
    streamline: modulate(sw, [9, 16], [0.64, 0.74]),
    smoothing: 0.62,
    easing: easeOutSine,
    simulatePressure: true,
    last: true,
  })
  const path = new Path2D()
  if (!outline.length) return path
  path.moveTo(outline[0][0], outline[0][1])
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i]
    const [x1, y1] = outline[(i + 1) % outline.length]
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
  }
  path.closePath()
  return path
}

/** A smooth line through `pts` (Catmull-Rom), sampled about every `step` units, as a hand moves. */
function smooth(pts: P[], step = 3): P[] {
  const out: P[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step))
    for (let j = 0; j < n; j++) {
      const t = j / n
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

function bounds(pts: P[]) {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

/** The centre of the circle through three points, or null if they are in a line. */
function circleThrough(a: P, b: P, c: P): P | null {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
  if (Math.abs(d) < 1e-9) return null
  const a2 = a[0] ** 2 + a[1] ** 2
  const b2 = b[0] ** 2 + b[1] ** 2
  const c2 = c[0] ** 2 + c[1] ** 2
  return [(a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d, (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d]
}

const TAU = Math.PI * 2
const norm = (a: number) => ((a % TAU) + TAU) % TAU

/** Add the arc from `a` to `b` that passes through `m` to the current path. */
function arcThrough(ctx: Ctx | Path2D, a: P, m: P, b: P) {
  const o = circleThrough(a, m, b)
  if (!o) {
    ctx.lineTo(b[0], b[1])
    return
  }
  const r = Math.hypot(a[0] - o[0], a[1] - o[1])
  const aa = Math.atan2(a[1] - o[1], a[0] - o[0])
  const am = Math.atan2(m[1] - o[1], m[0] - o[0])
  const ab = Math.atan2(b[1] - o[1], b[0] - o[0])
  const ccw = !(norm(am - aa) < norm(ab - aa))
  ctx.arc(o[0], o[1], r, aa, ab, ccw)
}

/* tldraw's cloud, ported from getGeoShapePath.ts (getCloudPath) in tldraw 5.7.0. */

function ovalPerimeter(h: number, w: number) {
  return h > w ? (Math.PI * (w / 2) + (h - w)) * 2 : (Math.PI * (h / 2) + (w - h)) * 2
}

function pillPoints(width: number, height: number, n: number): P[] {
  const radius = Math.min(width, height) / 2
  const longSide = Math.max(width, height) - radius * 2
  const spacing = (Math.PI * radius * 2 + 2 * longSide) / n
  type Section = { type: 'straight'; start: P; delta: P } | { type: 'arc'; center: P; startAngle: number }
  const sections: Section[] =
    width > height
      ? [
          { type: 'straight', start: [radius, 0], delta: [1, 0] },
          { type: 'arc', center: [width - radius, radius], startAngle: -Math.PI / 2 },
          { type: 'straight', start: [width - radius, height], delta: [-1, 0] },
          { type: 'arc', center: [radius, radius], startAngle: Math.PI / 2 },
        ]
      : [
          { type: 'straight', start: [width, radius], delta: [0, 1] },
          { type: 'arc', center: [radius, height - radius], startAngle: 0 },
          { type: 'straight', start: [0, height - radius], delta: [0, -1] },
          { type: 'arc', center: [radius, radius], startAngle: Math.PI },
        ]
  let off = 0
  const pts: P[] = []
  for (let i = 0; i < n; i++) {
    const s = sections[0]
    if (s.type === 'straight') pts.push([s.start[0] + s.delta[0] * off, s.start[1] + s.delta[1] * off])
    else pts.push([s.center[0] + Math.cos(s.startAngle + off / radius) * radius, s.center[1] + Math.sin(s.startAngle + off / radius) * radius])
    off += spacing
    let len = s.type === 'straight' ? longSide : Math.PI * radius
    while (off > len) {
      off -= len
      sections.push(sections.shift()!)
      len = sections[0].type === 'straight' ? longSide : Math.PI * radius
    }
  }
  return pts
}

/** The cloud's bumps: each one an arc from `a` to `b` through `m`. `bump` is tldraw's size (m = 70). */
function cloudArcs(width: number, height: number, seed: number, bump = 70): { a: P; m: P; b: P }[] {
  const r = rng(seed)
  const rand = () => r() * 2 - 1 // tldraw's rng runs from -1 to 1
  const per = ovalPerimeter(width, height)
  const num = Math.max(Math.ceil(per / bump), 6, Math.ceil(per / Math.min(width, height)))
  const prot = (per / num) * 0.2
  const iw = Math.max(width - prot * 2, 1)
  const ih = Math.max(height - prot * 2, 1)
  const step = ovalPerimeter(iw, ih) / num
  const px = (width - iw) / 2
  const py = (height - ih) / 2
  const bumps = pillPoints(iw, ih, num).map(([x, y]): P => [x + px, y + py])
  const wx = width < 20 ? 0 : prot * 0.3
  const wy = height < 20 ? 0 : prot * 0.3
  const wig = bumps.slice()
  for (let i = 0; i < Math.floor(num / 2); i++) {
    wig[i] = [wig[i][0] + rand() * wx, wig[i][1] + rand() * wy]
    wig[num - i - 1] = [wig[num - i - 1][0] + rand() * wx, wig[num - i - 1][1] + rand() * wy]
  }
  const arcs: { a: P; m: P; b: P }[] = []
  for (let i = 0; i < num; i++) {
    const j = (i + 1) % num
    const L = wig[i]
    const R = wig[j]
    const l = bumps[i]
    const rr = bumps[j]
    const dOrig = Math.hypot(rr[0] - l[0], rr[1] - l[1])
    const final = (Math.max(px, py) + (step - dOrig)) * (Math.hypot(R[0] - L[0], R[1] - L[1]) / dOrig)
    const ux = (rr[0] - l[0]) / dOrig
    const uy = (rr[1] - l[1]) / dOrig
    // tldraw's Vec.per: (y, -x), which points out of the cloud as the points run clockwise.
    const m: P = [(l[0] + rr[0]) / 2 + uy * final, (l[1] + rr[1]) / 2 - ux * final]
    m[0] = Math.min(width, Math.max(0, m[0]))
    m[1] = Math.min(height, Math.max(0, m[1]))
    arcs.push({ a: L, m, b: R })
  }
  return arcs
}

/** React's name for the words: "Build on top" → "BuildOnTop". */
function componentName(text: string): string {
  const name = text
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join('')
  return /^[A-Z]/.test(name) ? name : 'Tldraw'
}

/** A line of code on tldraw's near-black: grey punctuation, white names. */
function codeChip(parts: { s: string; color: string }[], size: number): { w: number; h: number; draw(ctx: Ctx, x: number, y: number): void } {
  const c = mctx()
  c.font = MONO(size)
  c.letterSpacing = '0px'
  const widths = parts.map((p) => c.measureText(p.s).width)
  const padX = size * 0.7
  const h = size * 1.9
  const w = widths.reduce((a, b) => a + b, 0) + padX * 2
  return {
    w,
    h,
    draw(ctx, x, y) {
      ctx.fillStyle = '#1d1d1d'
      round(ctx, x, y, w, h, size * 0.42)
      ctx.fill()
      ctx.font = MONO(size)
      ctx.letterSpacing = '0px'
      ctx.textBaseline = 'middle'
      let px = x + padX
      parts.forEach((p, i) => {
        ctx.fillStyle = p.color
        ctx.fillText(p.s, px, y + h / 2 + size * 0.04)
        px += widths[i]
      })
    },
  }
}

/* ---------------------------------------------------------------- designs */

/** Artwork in sticker units: `draw` paints into [0, w] × [0, h]; the cut runs `edge` outside the ink. */
export interface Art {
  w: number
  h: number
  edge: number
  draw(ctx: Ctx): void
}

export type DesignId = 'badge' | 'arrow' | 'note' | 'cloud' | 'select' | 'circled' | 'component' | 'cursor'
export type IconId = 'mark' | 'pointer' | 'ink' | 'scribble' | 'handles' | 'pen' | 'hand' | 'sdk'

export const DESIGNS: { id: DesignId; label: string }[] = [
  { id: 'badge', label: 'Badge' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'note', label: 'Sticky note' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'select', label: 'Selected' },
  { id: 'circled', label: 'Circled' },
  { id: 'component', label: 'Component' },
  { id: 'cursor', label: 'Cursor' },
]

export const ICONS: { id: IconId; label: string }[] = [
  { id: 'mark', label: 'tldraw mark' },
  { id: 'pointer', label: 'Select tool' },
  { id: 'ink', label: 'Ink' },
  { id: 'scribble', label: 'Drawn and selected' },
  { id: 'handles', label: 'Handles' },
  { id: 'pen', label: 'Pen' },
  { id: 'hand', label: 'Hand' },
  { id: 'sdk', label: 'SDK' },
]

export function design(id: DesignId, text: string, t: Type, c: Colours): Art {
  switch (id) {
    case 'badge': {
      // A blue card: tldraw's semicolon in white, then the words in white.
      const b = block(t, text, 30, 230, 3)
      const pad = 20
      const ih = Math.max(b.h + pad * 2, 84)
      const gh = ih - pad * 2
      const gw = gh / 3
      const gap = 16
      const w = pad + gw + gap + b.w + pad + 2
      return {
        w,
        h: ih,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.blue
          round(ctx, 0, 0, w, ih, 14)
          ctx.fill()
          semicolon(ctx, pad + gw / 2, ih / 2, gh, c.onBlue)
          drawBlock(ctx, t, b, pad + gw + gap, (ih - b.h) / 2, c.onBlue)
        },
      }
    }
    case 'arrow': {
      // Kept from round 1 (her pick): a blue line loops, then runs under the words into an arrow.
      const b = block(t, text, 34, 250, 2)
      const lw = 13
      const tx = 58
      const ty = 30
      const w = tx + b.w + 30
      const h = ty + b.h + 46
      return {
        w,
        h,
        edge: 13,
        draw(ctx) {
          const endX = tx + b.w + 18
          const endY = ty + b.h + 34
          ctx.strokeStyle = c.blue
          ctx.lineWidth = lw
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(lw * 0.6, ty + b.h * 0.6)
          ctx.bezierCurveTo(lw * 0.6, -8, tx + 34, -4, tx + 22, ty + 8)
          ctx.bezierCurveTo(tx + 10, ty + 22, tx - 26, ty + 12, tx - 30, ty + b.h * 0.6)
          ctx.bezierCurveTo(tx - 34, ty + b.h + 34, tx + b.w * 0.45, ty + b.h + 30, endX - 10, endY - 6)
          ctx.stroke()
          ctx.save()
          ctx.translate(endX, endY - 2)
          ctx.rotate(Math.atan2(6, 10))
          ctx.beginPath()
          ctx.moveTo(10, 0)
          ctx.lineTo(-12, -14)
          ctx.lineTo(-12, 14)
          ctx.closePath()
          ctx.fillStyle = c.blue
          ctx.lineWidth = 5
          ctx.strokeStyle = c.blue
          ctx.fill()
          ctx.stroke()
          ctx.restore()
          drawBlock(ctx, t, b, tx, ty, c.ink)
        },
      }
    }
    case 'note': {
      // tldraw's sticky note with the words written on it: its default yellow, square
      // (200 units, nearly sharp corners), growing taller for long words, with its own
      // shadow printed under its bottom edge (getNoteShadow, lifted a little).
      // Like tldraw, the text shrinks to fit a long word rather than the note growing wide.
      // A sticker has to stay readable, so it only shrinks so far, then the note widens.
      const shown = t.caps ? text.toUpperCase() : text
      const longest = Math.max(1, ...shown.split(/\s+/).map((wd) => width(t, wd, 36)))
      const size = Math.max(25, Math.min(36, (36 * 170) / longest))
      const inner = Math.max(132, (longest * size) / 36)
      const b = block(t, text, size, inner, 3)
      const s = Math.max(172, b.w + 40)
      const nh = Math.max(s, b.h + descent(b) + 72)
      const m = 8
      return {
        w: s + m * 2,
        h: nh + m * 2 + 8,
        edge: 9,
        draw(ctx) {
          const px = ctx.getTransform().a // canvas shadows ignore the transform
          const k = s / 200
          ctx.save()
          ctx.fillStyle = c.note
          ctx.shadowColor = 'rgba(15,23,31,0.38)'
          ctx.shadowBlur = 13 * k * px
          ctx.shadowOffsetY = 10 * k * px
          ctx.fillRect(m + 10 * k, m + 10 * k, s - 20 * k, nh - 20 * k)
          ctx.shadowColor = 'rgba(15,23,31,0.5)'
          ctx.shadowBlur = 5 * k * px
          ctx.shadowOffsetY = 4 * k * px
          ctx.fillRect(m + 5 * k, m + 5 * k, s - 10 * k, nh - 10 * k)
          ctx.restore()
          ctx.fillStyle = c.note
          round(ctx, m, m, s, nh, 1.5 * k)
          ctx.fill()
          drawBlock(ctx, t, b, m + s / 2, m + (nh - b.h) / 2, '#000000', 'center')
        },
      }
    }
    case 'cloud': {
      // The words in tldraw's cloud: blue, light blue fill, drawn in its hand-drawn style
      // (two passes, each a little off the true line).
      const b = block(t, text, 32, 300, 2)
      const cw = b.w + 128
      const ch = Math.max(b.h + descent(b) + 96, 132)
      const sw = 6
      const m = sw + 2
      return {
        w: cw + m * 2,
        h: ch + m * 2,
        edge: 10,
        draw(ctx) {
          const arcs = cloudArcs(cw, ch, 7 + text.length).map(({ a, m: mid, b: bb }) => ({
            a: [a[0] + m, a[1] + m] as P,
            m: [mid[0] + m, mid[1] + m] as P,
            b: [bb[0] + m, bb[1] + m] as P,
          }))
          const outline = new Path2D()
          outline.moveTo(arcs[0].a[0], arcs[0].a[1])
          for (const a of arcs) arcThrough(outline, a.a, a.m, a.b)
          outline.closePath()
          ctx.fillStyle = c.semi
          ctx.fill(outline)
          const r = rng(31 + text.length)
          const jit = (p: P): P => [p[0] + (r() * 2 - 1) * (sw / 3), p[1] + (r() * 2 - 1) * (sw / 3)]
          ctx.strokeStyle = c.blue
          ctx.lineWidth = sw
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          for (let pass = 0; pass < 2; pass++) {
            ctx.beginPath()
            let start = jit(arcs[0].a)
            ctx.moveTo(start[0], start[1])
            const first = start
            arcs.forEach((a, i) => {
              const end = i === arcs.length - 1 ? first : jit(a.b)
              arcThrough(ctx, start, jit(a.m), end)
              start = end
            })
            ctx.stroke()
          }
          drawBlock(ctx, t, b, m + cw / 2, m + (ch - b.h - descent(b) * 0.4) / 2, c.ink, 'center')
        },
      }
    }
    case 'select': {
      // The words as a tldraw text shape, selected: the blue box and its four handles.
      const b = block(t, text, 46, 360, 2)
      const p = 14
      const hs = 12
      const m = hs / 2 + 2
      const bw = b.w + p * 2
      const bh = b.h + descent(b) + p * 2
      return {
        w: bw + m * 2,
        h: bh + m * 2,
        edge: 9,
        draw(ctx) {
          drawBlock(ctx, t, b, m + p, m + p, c.ink)
          selectionBox(ctx, m, m, bw, bh, c, 2.4, hs)
        },
      }
    }
    case 'circled': {
      // The words, circled in tldraw's blue ink: one loop that overshoots where it closes.
      const b = block(t, text, 42, 320, 2)
      const rx = b.w / 2 + 38
      const ry = (b.h + descent(b)) / 2 + 30
      const sw = 7.5
      const w = rx * 2.2 + sw * 2
      const h = ry * 2.3 + sw * 2
      return {
        w,
        h,
        edge: 10,
        draw(ctx) {
          // A hand going round once and a bit: it starts inside, swings out, speeds up
          // along the bottom (so the ink thins there) and ends past where it began, outside.
          const r = rng(11 + text.length)
          const w1 = r() * TAU
          const tilt = -0.06
          const pts: P[] = []
          const n = 150
          for (let i = 0; i <= n; i++) {
            const u = i / n
            const e = u + 0.1 * Math.sin(u * TAU)
            const a = -2.6 + e * 1.2 * TAU
            const k = 0.87 + 0.18 * u + 0.035 * Math.sin(a * 2 + w1)
            const x = Math.cos(a) * rx * k
            const y = Math.sin(a) * ry * k
            pts.push([w / 2 + x * Math.cos(tilt) - y * Math.sin(tilt), h / 2 + x * Math.sin(tilt) + y * Math.cos(tilt)])
          }
          ctx.fillStyle = c.blue
          ctx.fill(ink(pts, sw))
          drawBlock(ctx, t, b, w / 2, (h - b.h - descent(b) * 0.4) / 2, c.ink, 'center')
        },
      }
    }
    case 'component': {
      // The words as a React component, the way tldraw's SDK is used: <BuildOnTop />.
      const chip = codeChip(
        [
          { s: '<', color: c.grey },
          { s: componentName(text), color: '#ffffff' },
          { s: ' />', color: c.grey },
        ],
        30,
      )
      return { w: chip.w, h: chip.h, edge: 9, draw: (ctx) => chip.draw(ctx, 0, 0) }
    }
    case 'cursor': {
      // A collaborator on the canvas: tldraw's cursor in blue, its name tag saying the words.
      const size = 28
      const b = block(t, text, size, 300, 2)
      const u = 3.4
      const tip: P = [6, 6]
      const tagX = tip[0] + 12 * u
      const tagY = tip[1] + 15 * u
      const padX = 16
      const padY = 13
      const tw = b.w + padX * 2
      const th = b.h + padY * 2 + (t.caps ? 0 : descent(b) * 0.5)
      return {
        w: tagX + tw + 2,
        h: tagY + th + 2,
        edge: 10,
        draw(ctx) {
          tlCursor(ctx, tip[0], tip[1], u, c.blue)
          ctx.fillStyle = c.blue
          round(ctx, tagX, tagY, tw, th, 12)
          ctx.fill()
          drawBlock(ctx, t, b, tagX + padX, tagY + padY, c.onBlue)
        },
      }
    }
  }
}

/* ---------------------------------------------------------------- extras */

export function icon(id: IconId, c: Colours): Art {
  switch (id) {
    case 'mark':
      // tldraw's logo, with the round semicolon.
      return { w: 104, h: 104, edge: 10, draw: (ctx) => markTile(ctx, 0, 0, 104, c.ink, '#ffffff') }
    case 'pointer': {
      // tldraw's select tool: a white arrow on blue (never black on blue).
      const s = 104
      return {
        w: s,
        h: s,
        edge: 10,
        draw(ctx) {
          ctx.fillStyle = c.blue
          round(ctx, 0, 0, s, s, 24)
          ctx.fill()
          const p = new Path2D(TL_ICONS.select[0].d)
          ctx.save()
          ctx.translate(s / 2 - 31, s / 2 - 33)
          ctx.scale(64 / 30, 64 / 30)
          ctx.fillStyle = c.onBlue
          ctx.strokeStyle = c.onBlue
          ctx.lineJoin = 'round'
          ctx.lineWidth = 2
          ctx.fill(p)
          ctx.stroke(p)
          ctx.restore()
        },
      }
    }
    case 'ink': {
      // One smooth stroke of tldraw's ink, looping twice as it runs along.
      const raw = smooth([
        [0, 62],
        [40, 70],
        [96, 58],
        [150, 30],
        [176, 6],
        [170, -10],
        [146, -6],
        [138, 22],
        [160, 54],
        [210, 70],
        [268, 60],
        [312, 36],
      ])
      const bb = bounds(raw)
      const sw = 13
      const m = sw
      const pts = raw.map(([x, y]): P => [x - bb.x0 + m, y - bb.y0 + m])
      return {
        w: bb.x1 - bb.x0 + m * 2,
        h: bb.y1 - bb.y0 + m * 2,
        edge: 12,
        draw(ctx) {
          ctx.fillStyle = c.ink
          ctx.fill(ink(pts, sw))
        },
      }
    }
    case 'scribble': {
      // Her sketch: a line drawn on the canvas, selected, the whole thing one sticker.
      // tldraw's thin blue indicator runs along the stroke, inside its selection box.
      const raw = smooth([
        [0, 0],
        [3, 24],
        [16, 40],
        [36, 36],
        [52, 20],
        [62, 8],
        [70, 30],
        [80, 54],
        [98, 50],
        [116, 32],
        [128, 22],
        [136, 46],
        [148, 62],
        [170, 58],
        [186, 44],
        [195, 36],
        [200, 56],
        [214, 66],
        [234, 60],
        [246, 48],
        [252, 64],
        [272, 70],
        [294, 64],
        [304, 56],
        [306, 70],
      ])
      const sw = 10
      const hs = 12
      const m = hs / 2 + 2
      const bb = bounds(raw)
      const pts = raw.map(([x, y]): P => [x - bb.x0 + m + sw / 2, y - bb.y0 + m + sw / 2])
      const bw = bb.x1 - bb.x0 + sw
      const bh = bb.y1 - bb.y0 + sw
      return {
        w: bw + m * 2,
        h: bh + m * 2,
        edge: 9,
        draw(ctx) {
          ctx.fillStyle = c.ink
          ctx.fill(ink(pts, sw))
          ctx.strokeStyle = c.selection
          ctx.lineWidth = 1.6
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
          ctx.stroke()
          selectionBox(ctx, m, m, bw, bh, c, 2, hs)
        },
      }
    }
    case 'handles': {
      // A bent tldraw arrow, selected: its two ends and its bend handle, nothing else
      // (tldraw draws no box around a selected arrow).
      const sw = 6
      const a: P = [16, 74]
      const mid: P = [128, 18]
      const b: P = [236, 62]
      const w = 252
      const h = 92
      return {
        w,
        h,
        edge: 12,
        draw(ctx) {
          ctx.strokeStyle = c.ink
          ctx.lineWidth = sw
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(a[0], a[1])
          arcThrough(ctx, a, mid, b)
          ctx.stroke()
          // tldraw's open arrowhead, along the arc's direction at its end.
          const o = circleThrough(a, mid, b)!
          const ang = Math.atan2(b[1] - o[1], b[0] - o[0]) + Math.PI / 2
          const len = 24
          ctx.beginPath()
          for (const s of [-1, 1]) {
            const t = ang + Math.PI + s * 0.5
            ctx.moveTo(b[0] + Math.cos(t) * len, b[1] + Math.sin(t) * len)
            ctx.lineTo(b[0], b[1])
          }
          ctx.stroke()
          for (const p of [a, mid, b]) roundHandle(ctx, p[0], p[1], c)
        },
      }
    }
    case 'pen': {
      // tldraw's draw tool, in white on a blue circle.
      return {
        w: 112,
        h: 112,
        edge: 10,
        draw(ctx) {
          ctx.fillStyle = c.blue
          ctx.beginPath()
          ctx.arc(56, 56, 56, 0, Math.PI * 2)
          ctx.fill()
          strokeIcon(ctx, 'draw', 56, 56, 66, c.onBlue, 2.4)
        },
      }
    }
    case 'hand':
      // tldraw's hand tool, cut to its own shape.
      return {
        w: 112,
        h: 112,
        edge: 12,
        draw(ctx) {
          strokeIcon(ctx, 'hand', 56, 56, 112, c.ink, 2.1, c.stock)
        },
      }
    case 'sdk': {
      // tldraw's SDK, the one line every app starts with: <Tldraw />.
      const chip = codeChip(
        [
          { s: '<', color: c.grey },
          { s: 'Tldraw', color: '#ffffff' },
          { s: ' />', color: c.grey },
        ],
        28,
      )
      return { w: chip.w, h: chip.h, edge: 9, draw: (ctx) => chip.draw(ctx, 0, 0) }
    }
  }
}

function strokeIcon(ctx: Ctx, name: 'hand' | 'draw', cx: number, cy: number, size: number, color: string, lw: number, fill?: string) {
  const k = size / 30
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(k, k)
  for (const p of TL_ICONS[name]) {
    const path = new Path2D(p.d)
    if (fill && p.stroke) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (p.fill) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
    if (p.stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = lw
      ctx.lineCap = p.cap ?? 'round'
      ctx.lineJoin = p.join ?? 'round'
      ctx.stroke(path)
    }
  }
  ctx.restore()
}
