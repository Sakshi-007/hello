import { clamp, makeCanvas, memo, rng, type Ctx } from './kit'

/*
 * tldraw's geo shapes, arrows, selection and laser, drawn the way tldraw 5.7.0 draws them.
 * Ported from its source (packages unpacked from npm, 5 Dec):
 *   shapes/geo/getGeoShapePath.ts    rectangle, ellipse, oval (the pill)
 *   shapes/shared/PathBuilder.tsx    arcs as cubics, the "draw" dash (two jittered passes
 *                                    with rounded corners), dashed and dotted runs
 *   editor getPerfectDashProps.ts    how dashes and dots are spaced along each side
 *   shared/defaultStyleDefs.tsx      the hatch tile behind the "pattern" fill
 *   shapes/arrow/arrowheads.ts       the open arrowhead
 *   overlays/*                       selection box and handles, collaborators' outlines, laser
 *   ThemeManager/defaultThemes.ts    colours; theme.strokeWidth 2 × STROKE_SIZES
 * Checked against Sakshi's screen recording of tldraw (5 Dec, 7.31 pm).
 *
 * Everything takes screen coordinates and `z`, the canvas zoom in screen pixels per
 * page unit, so strokes, dots and the hatch scale with the canvas as they do in tldraw.
 */

export interface TlColour {
  solid: string
  semi: string
  pattern: string
  fill: string
}

/** tldraw's light theme, the colours these directions use. */
export const TLC = {
  background: '#f9fafb',
  solid: '#fcfffe', // the "semi" fill and the hatch's paper
  selection: 'hsl(214, 84%, 56%)',
  laser: 'hsl(0, 100%, 50%)',
  black: { solid: '#1d1d1d', semi: '#e8e8e8', pattern: '#494949', fill: '#1d1d1d' } as TlColour,
  red: { solid: '#e03131', semi: '#f4dadb', pattern: '#e55959', fill: '#e03131' } as TlColour,
  green: { solid: '#099268', semi: '#d3e9e3', pattern: '#39a785', fill: '#099268' } as TlColour,
  blue: { solid: '#4465e9', semi: '#dce1f8', pattern: '#6681ee', fill: '#4465e9' } as TlColour,
}

/** Every colour in tldraw's style panel but black, grey and white (light theme, defaultThemes.ts 5.7.0). */
export const TLC_BRAND: TlColour[] = [
  { solid: '#e085f4', semi: '#f5eafa', pattern: '#e9acf8', fill: '#e085f4' }, // light-violet
  { solid: '#ae3ec9', semi: '#ecdcf2', pattern: '#bd63d3', fill: '#ae3ec9' }, // violet
  TLC.blue,
  { solid: '#4ba1f1', semi: '#ddedfa', pattern: '#6fbbf8', fill: '#4ba1f1' }, // light-blue
  { solid: '#f1ac4b', semi: '#f9f0e6', pattern: '#fecb92', fill: '#f1ac4b' }, // yellow
  { solid: '#e16919', semi: '#f8e2d4', pattern: '#f78438', fill: '#e16919' }, // orange
  TLC.green,
  { solid: '#4cb05e', semi: '#dbf0e0', pattern: '#65cb78', fill: '#4cb05e' }, // light-green
  { solid: '#f87777', semi: '#f4dadb', pattern: '#fe9e9e', fill: '#f87777' }, // light-red
  TLC.red,
]

/** sRGB hex → CIELAB, to compare colours the way eyes do. */
function lab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const lin = (v: number) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)]
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389) / 27 / 116 + 16 / 116)
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

/**
 * The tldraw colour a person would pick for a brand colour: the nearest one in tldraw's
 * style panel (Replit's orange → tldraw's orange). No brand colour → tldraw's black.
 */
export function nearestTl(hex: string | undefined | null): TlColour {
  if (!hex) return TLC.black
  const a = lab(hex)
  let best = TLC.black
  let d = Infinity
  for (const c of TLC_BRAND) {
    const b = lab(c.solid)
    const e = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
    if (e < d) {
      d = e
      best = c
    }
  }
  return best
}

/** Stroke width per size, in page units (theme.strokeWidth 2 × STROKE_SIZES). */
export const STROKE = { s: 2, m: 3.5, l: 5, xl: 10 }
/** Geo label font size per size (16 × LABEL_FONT_SIZES). */
export const LABEL = { s: 18, m: 22, l: 26, xl: 32 }
/** Text shape font size per size (16 × FONT_SIZES). */
export const TEXT = { s: 18, m: 24, l: 36, xl: 44 }
/** A bound arrow stops this far (page units) from the shape it points at. */
export const ARROW_GAP = 10

export type Size = keyof typeof STROKE
export type Geo = 'rectangle' | 'ellipse' | 'oval'
export type Dash = 'draw' | 'solid' | 'dashed' | 'dotted'
export type Fill = 'none' | 'semi' | 'solid' | 'pattern' | 'fill'

export interface GeoStyle {
  geo: Geo
  dash: Dash
  fill: Fill
  size: Size
  color?: TlColour
  /** The shape's id, for the draw dash's wobble. */
  seed: number
}

export const drawFont = (px: number) => `400 ${px}px 'Shantell Sans', sans-serif`

/* ------------------------------------------------------------------ paths */

interface V {
  x: number
  y: number
}
interface Cmd {
  type: 'move' | 'line' | 'cubic'
  x: number
  y: number
  cp1?: V
  cp2?: V
  isClose?: boolean
  /** A later piece of the same arc: one dash run with the piece before it. */
  merge?: boolean
}

const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y })
const mul = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k })
const len = (a: V) => Math.hypot(a.x, a.y)
const uni = (a: V): V => {
  const l = len(a)
  return l ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 }
}

/** PathBuilder.arcTo: an SVG arc as up to four cubics, one per 90°. */
function arcTo(c: Cmd[], rx: number, ry: number, large: boolean, sweep: boolean, x2: number, y2: number) {
  const { x: x1, y: y1 } = c[c.length - 1]
  if (x1 === x2 && y1 === y2) return
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  let rx1 = Math.abs(rx)
  let ry1 = Math.abs(ry)
  const lambda = (dx * dx) / (rx1 * rx1) + (dy * dy) / (ry1 * ry1)
  if (lambda > 1) {
    rx1 *= Math.sqrt(lambda)
    ry1 *= Math.sqrt(lambda)
  }
  const sign = large !== sweep ? 1 : -1
  const term = rx1 * rx1 * ry1 * ry1 - rx1 * rx1 * dy * dy - ry1 * ry1 * dx * dx
  const num = rx1 * rx1 * dy * dy + ry1 * ry1 * dx * dx
  const coef = sign * Math.sqrt(Math.max(0, term / num))
  const cxp = coef * ((rx1 * dy) / ry1)
  const cyp = coef * (-(ry1 * dx) / rx1)
  const cx = cxp + (x1 + x2) / 2
  const cy = cyp + (y1 + y2) / 2
  const a0 = Math.atan2((dy - cyp) / ry1, (dx - cxp) / rx1)
  let a1 = Math.atan2((-dy - cyp) / ry1, (-dx - cxp) / rx1)
  if (!sweep && a1 > a0) a1 -= Math.PI * 2
  else if (sweep && a1 < a0) a1 += Math.PI * 2
  const sw = a1 - a0
  const n = Math.min(4, Math.ceil(Math.abs(sw) / (Math.PI / 2)))
  const per = sw / n
  const pt = (a: number): V => ({ x: cx + rx1 * Math.cos(a), y: cy + ry1 * Math.sin(a) })
  const d = (a: number): V => ({ x: -rx1 * Math.sin(a), y: ry1 * Math.cos(a) })
  const k = (4 / 3) * Math.tan(per / 4)
  for (let i = 0; i < n; i++) {
    const t1 = a0 + i * per
    const t2 = t1 + per
    const s = pt(t1)
    const e = i === n - 1 ? { x: x2, y: y2 } : pt(t2)
    c.push({ type: 'cubic', x: e.x, y: e.y, cp1: add(s, mul(d(t1), k)), cp2: sub(e, mul(d(t2), k)), merge: i > 0 })
  }
}

/** PathBuilder.close: mark the last command closing if it lands on the start, else add a line home. */
function close(c: Cmd[]) {
  let m = c.length - 1
  while (c[m].type !== 'move') m--
  const last = c[c.length - 1]
  if (Math.abs(last.x - c[m].x) < 1e-6 && Math.abs(last.y - c[m].y) < 1e-6) last.isClose = true
  else c.push({ type: 'line', x: c[m].x, y: c[m].y, isClose: true })
}

/** getGeoShapePath for the three geos, in a box at (x, y). */
function geoCmds(geo: Geo, x: number, y: number, w: number, h: number): Cmd[] {
  w = Math.max(1, w)
  h = Math.max(1, h)
  const c: Cmd[] = []
  if (geo === 'rectangle') {
    c.push({ type: 'move', x, y }, { type: 'line', x: x + w, y }, { type: 'line', x: x + w, y: y + h }, { type: 'line', x, y: y + h })
  } else if (geo === 'ellipse') {
    c.push({ type: 'move', x, y: y + h / 2 })
    arcTo(c, w / 2, h / 2, false, true, x + w, y + h / 2)
    arcTo(c, w / 2, h / 2, false, true, x, y + h / 2)
  } else if (h > w) {
    const r = w / 2
    c.push({ type: 'move', x, y: y + r })
    arcTo(c, r, r, false, true, x + w, y + r)
    c.push({ type: 'line', x: x + w, y: y + h - r })
    arcTo(c, r, r, false, true, x, y + h - r)
  } else {
    const r = h / 2
    c.push({ type: 'move', x: x + r, y: y + h })
    arcTo(c, r, r, false, true, x + r, y)
    c.push({ type: 'line', x: x + w - r, y })
    arcTo(c, r, r, false, true, x + w - r, y + h)
  }
  close(c)
  return c
}

function cubicLength(a: V, c: Cmd) {
  let l = 0
  let p = a
  for (let i = 1; i <= 16; i++) {
    const t = i / 16
    const u = 1 - t
    const q = {
      x: u * u * u * a.x + 3 * u * u * t * c.cp1!.x + 3 * u * t * t * c.cp2!.x + t * t * t * c.x,
      y: u * u * u * a.y + 3 * u * u * t * c.cp1!.y + 3 * u * t * t * c.cp2!.y + t * t * t * c.y,
    }
    l += len(sub(q, p))
    p = q
  }
  return l
}

/** The exact outline (PathBuilder.toD): fills for every dash but draw, and every indicator. */
function exactPath(c: Cmd[]): Path2D {
  const p = new Path2D()
  for (const k of c) {
    if (k.type === 'move') p.moveTo(k.x, k.y)
    else if (k.type === 'line') p.lineTo(k.x, k.y)
    else p.bezierCurveTo(k.cp1!.x, k.cp1!.y, k.cp2!.x, k.cp2!.y, k.x, k.y)
    if (k.isClose) p.closePath()
  }
  return p
}

/** tldraw's rng: values in -1 … 1. */
function signed(seed: number) {
  const r = rng(seed)
  return () => r() * 2 - 1
}

/**
 * PathBuilder.toDrawD: each pass jitters every corner by up to `offset` and rounds the
 * corners between straight sides by `roundness`; two passes give the draw dash its
 * doubled, hand-made line. One pass with no offset is the fill under a draw shape.
 */
function drawPath(c: Cmd[], sw: number, seed: number, passes = 2, offset = sw / 3, roundness = sw * 2): Path2D {
  // Tangents point back along each command, as tldraw's getCommandInfo has them.
  const info = c.map((k, i) => {
    if (k.type === 'move' || i === 0) return null
    const a = c[i - 1]
    if (k.type === 'line') {
      const t = uni(sub(a, k))
      return { length: len(sub(k, a)), tStart: t, tEnd: t }
    }
    return { length: cubicLength(a, k), tStart: uni(sub(a, k.cp1!)), tEnd: uni(sub(k.cp2!, k)) }
  })
  const rounds = (k: Cmd) => k.type !== 'cubic'
  interface D {
    k: Cmd
    off: number
    rB: number
    rA: number
    tP?: V
    tN?: V
  }
  const dc: D[] = []
  let lastMove = 0
  for (let i = 0; i < c.length; i++) {
    const k = c[i]
    if (k.type === 'move') lastMove = i
    const nextIdx = k.isClose ? lastMove + 1 : !c[i + 1] || c[i + 1].type === 'move' ? undefined : i + 1
    const next = nextIdx !== undefined && c[nextIdx] && c[nextIdx].type !== 'move' ? info[nextIdx] : null
    const tP = info[i]?.tEnd
    const tN = next?.tStart
    let r = 0
    if (rounds(k) && nextIdx !== undefined && rounds(c[nextIdx]) && tP && tN && len(tP) ** 2 > 0.01 && len(tN) ** 2 > 0.01) {
      const ang = Math.acos(clamp(tP.x * tN.x + tP.y * tN.y, -1, 1))
      r = roundness * clamp(1 - (ang - Math.PI / 2) / (Math.PI / 2))
    }
    const shortest = Math.min(info[i]?.length ?? Infinity, next?.length ?? Infinity)
    const d: D = {
      k,
      off: clamp(offset, 0, (shortest - r * 2) / 4),
      rB: Math.min(r, (info[i]?.length ?? Infinity) / 4),
      rA: Math.min(r, (next?.length ?? Infinity) / 4),
      tP,
      tN,
    }
    dc.push(d)
    if (k.isClose) dc[lastMove].rA = d.rA
  }
  const p = new Path2D()
  for (let pass = 0; pass < passes; pass++) {
    const random = signed(seed * 7 + pass)
    let moveOff: V = { x: 0, y: 0 }
    for (const { k, off, rB, rA, tP, tN } of dc) {
      let o: V
      if (k.isClose) o = moveOff
      else {
        const dir = uni({ x: random(), y: random() })
        o = mul(dir, Math.sqrt(Math.abs(random())) * off)
      }
      if (k.type === 'move') moveOff = o
      const op = add(k, o)
      const end = tN && rA > 0 ? add(mul(tN, -rA), op) : op
      const start = tP && rB > 0 ? add(mul(tP, rB), op) : op
      if (k.type === 'move') p.moveTo(end.x, end.y)
      else if (k.type === 'cubic') {
        const c1 = add(k.cp1!, o)
        const c2 = add(k.cp2!, o)
        p.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, op.x, op.y)
      } else if (end === op || start === op) p.lineTo(end.x, end.y)
      else {
        p.lineTo(start.x, start.y)
        p.quadraticCurveTo(op.x, op.y, end.x, end.y)
      }
    }
  }
  return p
}

/** getPerfectDashProps, for an open run with outset ends (every side of a closed geo). */
export function perfectDash(length: number, sw: number, style: 'dashed' | 'dotted', start: 'outset' | 'skip' | 'none' = 'outset', end: 'outset' | 'skip' | 'none' = 'outset') {
  const ratio = style === 'dotted' ? 100 : 1
  let dash = style === 'dotted' ? sw / ratio : Math.min(sw * 2, length / 4)
  let total = length
  let offset = 0
  if (start === 'outset') {
    total += dash / 2
    offset += dash / 2
  } else if (start === 'skip') {
    total -= dash
    offset -= dash
  }
  if (end === 'outset') total += dash / 2
  else if (end === 'skip') total -= dash
  let count = Math.floor(total / dash / (2 * ratio))
  if (!(count >= 1)) count = 1
  let gap: number
  if (count < 3 && style === 'dashed') {
    if (total / sw < 4) {
      dash = total
      gap = 0
    } else {
      dash = total / 3
      gap = total / 3
    }
  } else {
    dash = total / count / (2 * ratio)
    gap = (total - count * dash) / Math.max(1, count - 1)
  }
  return { dash, gap, offset }
}

/** Stroke each side (each dash run) of a closed outline with its own perfect dashes. */
function strokeDashed(ctx: Ctx, c: Cmd[], sw: number, style: 'dashed' | 'dotted') {
  let i = 1
  while (i < c.length) {
    const from = c[i - 1]
    const run = new Path2D()
    run.moveTo(from.x, from.y)
    let length = 0
    let prev: V = from
    let j = i
    do {
      const k = c[j]
      if (k.type === 'line') {
        run.lineTo(k.x, k.y)
        length += len(sub(k, prev))
      } else if (k.type === 'cubic') {
        run.bezierCurveTo(k.cp1!.x, k.cp1!.y, k.cp2!.x, k.cp2!.y, k.x, k.y)
        length += cubicLength(prev, k)
      }
      prev = k
      j++
    } while (j < c.length && c[j].merge)
    if (length > 0.01) {
      const { dash, gap, offset } = perfectDash(length, sw, style)
      ctx.setLineDash([dash, gap])
      ctx.lineDashOffset = offset
      ctx.stroke(run)
    }
    i = j
  }
  ctx.setLineDash([])
}

/* ------------------------------------------------------------------ fills */

/** The hatch tile: tldraw's paper colour with three short diagonal cuts, 8 units square. */
function hatchTile(z: number, k: number): HTMLCanvasElement {
  const size = Math.max(2, Math.round(8 * z * k))
  return memo(`tl-hatch:${size}`, () => {
    const c = makeCanvas(size, size)
    const x = c.getContext('2d')!
    x.fillStyle = TLC.solid
    x.fillRect(0, 0, size, size)
    x.globalCompositeOperation = 'destination-out'
    x.lineCap = 'round'
    const s = size / 8
    x.lineWidth = 1.25 * s
    const t = 8 / 12
    x.beginPath()
    x.moveTo(s * t * 1, s * t * 3)
    x.lineTo(s * t * 3, s * t * 1)
    x.moveTo(s * t * 5, s * t * 7)
    x.lineTo(s * t * 7, s * t * 5)
    x.moveTo(s * t * 9, s * t * 11)
    x.lineTo(s * t * 11, s * t * 9)
    x.stroke()
    return c
  })
}

function fillShape(ctx: Ctx, path: Path2D, fill: Fill, col: TlColour, z: number, ox: number, oy: number) {
  if (fill === 'none') return
  ctx.fillStyle = fill === 'semi' ? TLC.solid : fill === 'solid' ? col.semi : fill === 'pattern' ? col.pattern : col.fill
  ctx.fill(path)
  if (fill !== 'pattern') return
  // The hatch is anchored to the shape, so it travels with it when the canvas moves.
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1
  const tile = hatchTile(z, k)
  const pat = ctx.createPattern(tile, 'repeat')
  if (!pat) return
  pat.setTransform(new DOMMatrix().translate(ox, oy).scale((8 * z) / tile.width))
  ctx.fillStyle = pat
  ctx.fill(path)
}

/* ------------------------------------------------------------------ shapes */

/**
 * A tldraw geo shape in the box (x, y, w, h), screen pixels, at canvas zoom `z`. `label`
 * is drawn centred in tldraw's draw font at the shape's label size.
 */
export function geoShape(ctx: Ctx, x: number, y: number, w: number, h: number, z: number, s: GeoStyle, label = '') {
  if (w < 1 || h < 1) return
  const col = s.color ?? TLC.black
  const sw = STROKE[s.size] * z
  const c = geoCmds(s.geo, x, y, w, h)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  fillShape(ctx, s.dash === 'draw' ? drawPath(c, sw, s.seed, 1, 0) : exactPath(c), s.fill, col, z, x, y)
  ctx.strokeStyle = col.solid
  ctx.fillStyle = col.solid
  ctx.lineWidth = sw
  if (s.dash === 'draw') ctx.stroke(drawPath(c, sw, s.seed))
  else if (s.dash === 'solid') ctx.stroke(exactPath(c))
  else strokeDashed(ctx, c, sw, s.dash)
  if (label) {
    ctx.fillStyle = TLC.black.solid
    ctx.font = drawFont(LABEL[s.size] * z)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + w / 2, y + h / 2 + z)
  }
  ctx.restore()
}

/** The shape's exact outline, as tldraw draws its indicator. */
export function geoOutline(geo: Geo, x: number, y: number, w: number, h: number): Path2D {
  return exactPath(geoCmds(geo, x, y, w, h))
}

/**
 * Where a bound arrow meets a shape: on the line from the shape's centre towards `to`,
 * at its outline, ARROW_GAP further out.
 */
export function arrowEnd(geo: Geo, cx: number, cy: number, hw: number, hh: number, to: [number, number], z: number): [number, number] {
  const dx = to[0] - cx
  const dy = to[1] - cy
  const l = Math.hypot(dx, dy) || 1
  const ux = dx / l
  const uy = dy / l
  let t: number
  if (geo === 'rectangle') t = Math.min(hw / Math.max(1e-6, Math.abs(ux)), hh / Math.max(1e-6, Math.abs(uy)))
  else if (geo === 'ellipse') t = 1 / Math.sqrt((ux / hw) ** 2 + (uy / hh) ** 2)
  else {
    // The pill: walk out until the point leaves it.
    const r = Math.min(hw, hh)
    const inside = (d: number) => {
      const px = Math.abs(ux * d)
      const py = Math.abs(uy * d)
      const ex = Math.max(0, px - (hw - r))
      const ey = Math.max(0, py - (hh - r))
      return ex * ex + ey * ey <= r * r
    }
    let lo = 0
    let hi = hw + hh
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2
      if (inside(m)) lo = m
      else hi = m
    }
    t = lo
  }
  t += ARROW_GAP * z
  return [cx + ux * t, cy + uy * t]
}

/** A straight tldraw arrow from a to b with the open arrowhead at b. */
export function arrow(ctx: Ctx, a: [number, number], b: [number, number], z: number, size: Size, dash: Dash, col: TlColour = TLC.black, seed = 1) {
  const sw = STROKE[size] * z
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L < 1) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = col.solid
  ctx.lineWidth = sw
  const body = new Path2D()
  body.moveTo(a[0], a[1])
  body.lineTo(b[0], b[1])
  if (dash === 'dashed' || dash === 'dotted') {
    const { dash: d, gap, offset } = perfectDash(L, sw, dash, 'outset', 'skip')
    ctx.setLineDash([d, gap])
    ctx.lineDashOffset = offset
    ctx.stroke(body)
    ctx.setLineDash([])
  } else if (dash === 'draw') {
    ctx.stroke(drawPath([{ type: 'move', x: a[0], y: a[1] }, { type: 'line', x: b[0], y: b[1] }], sw, seed, 1, 0))
  } else ctx.stroke(body)
  // arrowheads.ts: the head's length is a fifth of the arrow, between 1 and 3 stroke widths, at ±30°.
  const hl = clamp(L / 5, sw, sw * 3)
  const ux = (a[0] - b[0]) / L
  const uy = (a[1] - b[1]) / L
  const wing = (ang: number): [number, number] => [b[0] + (ux * Math.cos(ang) - uy * Math.sin(ang)) * hl, b[1] + (ux * Math.sin(ang) + uy * Math.cos(ang)) * hl]
  const [l, r] = [wing(Math.PI / 6), wing(-Math.PI / 6)]
  const head = new Path2D()
  head.moveTo(l[0], l[1])
  head.lineTo(b[0], b[1])
  head.lineTo(r[0], r[1])
  ctx.stroke(head)
  ctx.restore()
}

/* ------------------------------------------------------------------ overlays */

/**
 * The local selection: the shape's outline and its bounding box in tldraw's blue, 1.5px,
 * with 8px square handles on the canvas colour at the corners. `ui` is the interface scale.
 */
export function selectionBox(ctx: Ctx, x: number, y: number, w: number, h: number, ui: number, outline?: Path2D) {
  ctx.save()
  ctx.strokeStyle = TLC.selection
  ctx.lineWidth = 1.5 * ui
  if (outline) ctx.stroke(outline)
  ctx.strokeRect(x, y, w, h)
  const hs = 8 * ui
  for (const [px, py] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ]) {
    ctx.fillStyle = TLC.background
    ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs)
    ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs)
  }
  ctx.restore()
}

/** A collaborator's selection: the shape's outline in their colour, 1.5px at 70%. */
export function collaboratorOutline(ctx: Ctx, path: Path2D, color: string, ui: number) {
  ctx.save()
  ctx.globalAlpha *= 0.7
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * ui
  ctx.stroke(path)
  ctx.restore()
}

/*
 * tldraw's frame (5.7.0, default options: showColors off), from
 *   shapes/frame/FrameShapeUtil.tsx, frameHelpers.ts, components/FrameHeading.tsx,
 *   tldraw.css "Frame shape", ThemeManager/defaultThemes.ts (light, 'black').
 * The body: white, a 1px #717171 border, 1px ON SCREEN whatever the zoom
 * (stroke-width: 1px × --tl-scale), drawn on a rect 1px bigger than the frame and
 * moved back half a pixel, so the line sits just outside the frame's box.
 * The heading: the name in Inter 12px, black, above the top-left corner; its box
 * (24px tall, 4px above the frame, radius 4) is negativeSpace #f9fafb, the canvas
 * colour, so it doesn't show; it starts 7px left of the frame, the text 6px into it.
 * Like the border, it stays 12px on screen at any zoom (scale min(1/zoom, 3.5)).
 * It truncates with an ellipsis past the frame's width + 16px. An empty name reads "Frame".
 * While the person making it drags (FrameShapeUtil's isCreating, tl-frame__creating):
 * no fill, the border in the selection blue, and no heading.
 */
export const FRAME = { fill: '#ffffff', stroke: '#717171', text: '#000000', heading: '#f9fafb' }

/** The frame's heading text (the name, or tldraw's "Frame" when it has none). */
export const frameTitle = (name: string) => (name.trim() ? name : 'Frame')

/**
 * Where the last frame was drawn (N6): its box and `ui` in the frame's own coordinates, and `m`, the canvas's
 * transform then (the film's camera, and anything the caller set first). Every made frame sets it. The tool's stage
 * reads it right after drawing a film (`takeFrameDrawn`), to zoom onto the frame's name and draw tldraw's renaming look
 * on it. Nothing else reads it, so a film drawn anywhere else changes nothing.
 */
export interface FrameDrawn {
  m: DOMMatrix
  x: number
  y: number
  w: number
  h: number
  ui: number
  name: string
}
let frameDrawn: FrameDrawn | null = null

/** The last frame drawn since this was last called, or null (the film drew none). */
export function takeFrameDrawn(): FrameDrawn | null {
  const f = frameDrawn
  frameDrawn = null
  return f
}

/** A tldraw frame on screen at (x, y, w, h); `ui` = screen pixels per CSS pixel. */
export function frameShape(ctx: Ctx, x: number, y: number, w: number, h: number, ui: number, name: string, creating = false) {
  if (!creating) frameDrawn = { m: ctx.getTransform(), x, y, w, h, ui, name }
  ctx.save()
  if (!creating) {
    ctx.fillStyle = FRAME.fill
    ctx.fillRect(x, y, w, h)
  }
  ctx.strokeStyle = creating ? TLC.selection : FRAME.stroke
  ctx.lineWidth = ui
  ctx.strokeRect(x - ui / 2, y - ui / 2, w + ui, h + ui)
  ctx.restore()
  if (!creating) frameHeading(ctx, x, y, w, ui, name)
}

/** The frame's name above its top-left corner, as FrameHeading draws it. */
export function frameHeading(ctx: Ctx, x: number, y: number, w: number, ui: number, name: string) {
  ctx.save()
  ctx.font = `400 ${12 * ui}px Inter, sans-serif`
  let text = frameTitle(name)
  const maxText = w + 16 * ui - 12 * ui // .tl-frame-heading max-width, less the label's padding
  if (ctx.measureText(text).width > maxText) {
    while (text.length > 1 && ctx.measureText(text + '…').width > maxText) text = text.slice(0, -1)
    text = text.trimEnd() + '…'
  }
  const tw = ctx.measureText(text).width
  const bx = x - 7 * ui
  const bw = Math.max(32 * ui, tw + 12 * ui)
  ctx.fillStyle = FRAME.heading
  ctx.beginPath()
  ctx.roundRect(bx, y - 28 * ui, bw, 24 * ui, 4 * ui)
  ctx.fill()
  ctx.fillStyle = FRAME.text
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(text, bx + 6 * ui, y - 16 * ui)
  ctx.restore()
}

/*
 * tldraw's frame while its name is being edited (5.7.0, FrameHeading.tsx, FrameLabelInput.tsx, tldraw.css
 * ".tl-frame-label__editing", ".tl-frame-name-input"; overlays: select.editing_shape):
 * - the frame is selected but not as a box: no handles, no bounds (SelectionForeground shows neither in
 *   editing_shape), only its indicator, the outline in the selection blue at 1.5px (ShapeIndicatorOverlayUtil).
 * - the heading becomes an input on the panel colour, hsl(0 0% 99%), with a 1.5px ring inside it in the selection
 *   blue (box-shadow: inset 0 0 0 1.5px), radius 4, 24 tall, 32 wide at least. It grows with the name and never
 *   truncates (overflow visible while editing). The text is --tl-color-text-1, hsl(0 0% 18%), 6px in.
 * - the input's own caret: the text's colour, 1px, as tall as Inter's line (ascender + descender, 1.21 em).
 *   Selected text: the browser's own highlight (tldraw restyles it only in text shapes).
 * An empty name: tldraw shows nothing behind its caret. The tool's films show their own name instead (the panel
 * shows it too, greyed, as a hint), so it's drawn here greyed, --tl-color-text-3.
 */
const EDITING = {
  panel: 'hsl(0, 0%, 99%)',
  text: 'hsl(0, 0%, 18%)',
  hint: 'hsl(204, 4%, 45%)',
  highlight: 'rgba(0, 122, 255, 0.28)', // macOS's text selection on white (Chrome on a Mac)
  line: 1.2109375, // Inter's ascender (0.96875) + descender (0.2421875), in em
}

/**
 * tldraw's renaming look over a frame drawn by `frameShape` (`f`, from `takeFrameDrawn`), in that frame's own
 * transform, at `alpha`. `text` is what's in the input; `hint` draws it greyed (the field is empty, the film shows its
 * own); `caret` is the input's selection (start, end), as indices into `text`; `caretOn` is the blink.
 */
export function frameNameEditing(
  ctx: Ctx,
  f: FrameDrawn,
  o: { text: string; hint: boolean; caret: [number, number] | null; caretOn: boolean; alpha: number },
) {
  if (o.alpha <= 0) return
  const { x, y, w, h, ui } = f
  ctx.save()
  ctx.setTransform(f.m)
  ctx.globalAlpha = o.alpha
  // The frame's indicator.
  ctx.strokeStyle = TLC.selection
  ctx.lineWidth = 1.5 * ui
  ctx.lineJoin = 'round'
  ctx.strokeRect(x, y, w, h)
  // The input, where the heading is (frameHeading's box), as wide as the whole name.
  ctx.font = `400 ${12 * ui}px Inter, sans-serif`
  const tw = ctx.measureText(o.text).width
  const bx = x - 7 * ui
  const by = y - 28 * ui
  const bw = Math.max(32 * ui, tw + 12 * ui)
  const bh = 24 * ui
  ctx.fillStyle = EDITING.panel
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 4 * ui)
  ctx.fill()
  const ring = 1.5 * ui
  ctx.strokeStyle = TLC.selection
  ctx.lineWidth = ring
  ctx.beginPath()
  ctx.roundRect(bx + ring / 2, by + ring / 2, bw - ring, bh - ring, 4 * ui - ring / 2)
  ctx.stroke()
  const tx = bx + 6 * ui
  const cy = y - 16 * ui
  const lh = EDITING.line * 12 * ui
  const at = (i: number) => tx + ctx.measureText(o.text.slice(0, i)).width
  if (o.caret && !o.hint && o.caret[1] > o.caret[0]) {
    ctx.fillStyle = EDITING.highlight
    ctx.fillRect(at(o.caret[0]), cy - lh / 2, at(o.caret[1]) - at(o.caret[0]), lh)
  }
  ctx.fillStyle = o.hint ? EDITING.hint : EDITING.text
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(o.text, tx, cy)
  if (o.caret && o.caretOn && (o.hint || o.caret[0] === o.caret[1])) {
    ctx.fillStyle = EDITING.text
    ctx.fillRect(at(o.hint ? 0 : o.caret[0]), cy - lh / 2, ui, lh)
  }
  ctx.restore()
}

/**
 * What tldraw shows on shapes a frame being drawn would take in (Resizing.ts
 * updateEnclosureHints → ShapeIndicatorOverlayUtil): their outline in the selection
 * blue, 2px on screen (hintedLineWidth; the selection's is 1.5).
 */
export function hintOutline(ctx: Ctx, x: number, y: number, w: number, h: number, ui: number) {
  ctx.save()
  ctx.strokeStyle = TLC.selection
  ctx.lineWidth = 2 * ui
  ctx.lineJoin = 'round'
  ctx.strokeRect(x, y, w, h)
  ctx.restore()
}

/** tldraw's laser trail: red at 70%, 4px on screen whatever the zoom, no taper. */
export function laserTrail(ctx: Ctx, pts: [number, number][], ui: number) {
  if (pts.length < 2) return
  ctx.save()
  ctx.globalAlpha *= 0.7
  ctx.strokeStyle = TLC.laser
  ctx.lineWidth = 4 * ui
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.stroke()
  ctx.restore()
}
/** The laser waits this long after the pointer stops, then eats its trail from the tail. */
export const LASER_DELAY = 1200
export const LASER_FADE = 500
