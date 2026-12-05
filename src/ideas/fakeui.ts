/**
 * Fake UI for idea 2: the things a customer would put on their tldraw canvas,
 * drawn crisp in canvas 2D. Built to the rules of Benji Taylor's Stageshow skill
 * (read from github.com/benjitaylor/skills, MIT): quiet greys, real words only
 * where the eye lands (a title, one big number), bars for the rest, one accent
 * (the customer's colour), no invented logos, and pictures drawn as pure graphics
 * in smooth curves rather than fake photos.
 *
 * Each item is designed in UI pixels and drawn into a rect at scale `s` (screen
 * pixels per UI pixel), so the same item works small in a crowd or large on its own.
 */
import { TAU, mixHex, rgba, rng, roundRect, type Ctx } from '../lab/kit'

export type Category = 'images' | 'text' | 'graphs'
export type Kind = 'bars' | 'line' | 'stat' | 'ring' | 'doc' | 'note' | 'code' | 'hills' | 'poster' | 'rings' | 'dots'

export const CATEGORIES: Record<Category, Kind[]> = {
  images: ['hills', 'poster', 'rings', 'dots'],
  text: ['doc', 'note', 'code'],
  graphs: ['bars', 'line', 'stat', 'ring'],
}

/** Sizes on the canvas grid (columns × rows of cells), best first. */
export const SIZES: Record<Kind, [number, number][]> = {
  bars: [[4, 3], [3, 3]],
  line: [[4, 3], [5, 3]],
  stat: [[3, 2], [3, 3], [2, 2]],
  ring: [[3, 3], [2, 2]],
  doc: [[3, 4], [3, 3]],
  note: [[2, 2], [3, 3]],
  code: [[4, 3], [4, 4]],
  hills: [[4, 3], [3, 4], [5, 3]],
  poster: [[3, 4], [3, 3]],
  rings: [[3, 3], [4, 4]],
  dots: [[3, 3], [4, 3]],
}

export interface Look {
  /** The one accent: the customer's colour. */
  accent: string
  /** Words on the accent. */
  onAccent: string
  /** The accent, very light and light. */
  tint: string
  tint2: string
  /** The accent, deeper. */
  shade: string
  ink: string
  card: string
  /** A hairline round cards (on tldraw's light canvas, where white needs an edge). */
  hairline: boolean
  /** The canvas is the accent, so nothing may be filled with it whole. */
  accentCanvas: boolean
}

export function lookFor(accent: string, hairline: boolean, accentCanvas = false): Look {
  return {
    accent,
    onAccent: readableOn(accent),
    tint: mixHex(accent, '#ffffff', 0.88),
    tint2: mixHex(accent, '#ffffff', 0.62),
    shade: mixHex(accent, '#000000', 0.38),
    ink: '#1d1d1d',
    card: '#ffffff',
    hairline,
    accentCanvas,
  }
}

/** White or ink, whichever reads better on `bg`. */
export function readableOn(bg: string): string {
  return contrast(bg, '#ffffff') >= 3 ? '#ffffff' : '#1d1d1d'
}

function lum(hex: string): number {
  const v = parseInt(hex.slice(1), 16)
  const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
    const s = x / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/* ---------------------------------------------------------------- the few real words */

const DOC = ['Roadmap', 'Launch plan', 'Research', 'Weekly sync', 'Brief', 'Ideas', 'Specs', 'Q3 goals', 'Retro', 'Onboarding', 'Notes', 'Pricing']
const NOTE = ['ship it', 'love this', 'v2?', 'next week', 'yes!', 'try this', 'nice', 'why not?', 'go go go', 'what if…', 'this one', 'soon']
const STAT = ['22m', '84%', '3.2k', '1.4m', '98%', '640', '12k', '7.5m', '410', '2.1k']
const LINE = ['$12,320', '$48.2k', '1,284', '$9,710', '36.4k', '$2.4m']
const DELTA = ['+19%', '+8%', '+32%', '+12%', '+4%', '+27%']
const RING = ['84%', '62%', '91%', '73%', '45%', '58%']

const pick = <T>(list: T[], seed: number) => list[Math.abs(Math.floor(seed)) % list.length]

/* ---------------------------------------------------------------- drawing */

const UI = (weight: number, px: number) => `${weight} ${px}px Inter, 'Helvetica Neue', Arial, sans-serif`
const RADIUS = 12

/**
 * One item in the screen rect (x, y, w, h), at `s` screen px per UI px.
 * `seed` picks its words, data and picture.
 */
export function drawItem(ctx: Ctx, kind: Kind, x: number, y: number, w: number, h: number, s: number, seed: number, look: Look, word = seed) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  const dw = w / s
  const dh = h / s
  const r = rng(seed)
  switch (kind) {
    case 'bars':
      bars(ctx, dw, dh, r, look, s)
      break
    case 'line':
      line(ctx, dw, dh, r, look, s, word)
      break
    case 'stat':
      stat(ctx, dw, dh, look, s, word)
      break
    case 'ring':
      ring(ctx, dw, dh, r, look, s, word)
      break
    case 'doc':
      doc(ctx, dw, dh, r, look, s, word)
      break
    case 'note':
      note(ctx, dw, dh, look, s, word)
      break
    case 'code':
      code(ctx, dw, dh, r, look)
      break
    case 'hills':
      hills(ctx, dw, dh, r, look)
      break
    case 'poster':
      poster(ctx, dw, dh, r, look)
      break
    case 'rings':
      rings(ctx, dw, dh, r, look)
      break
    case 'dots':
      dots(ctx, dw, dh, r, look)
      break
  }
  ctx.restore()
}

function card(ctx: Ctx, dw: number, dh: number, look: Look, s: number, fill = look.card) {
  roundRect(ctx, 0, 0, dw, dh, RADIUS)
  ctx.fillStyle = fill
  ctx.fill()
  if (look.hairline && fill === look.card) {
    ctx.lineWidth = 1 / s
    ctx.strokeStyle = 'rgba(15,23,31,0.10)'
    ctx.stroke()
  }
}

/** A filler line, sitting where a line of text would. */
function bar(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.beginPath()
  ctx.roundRect(x, y, Math.max(h, w), h, h / 2)
  ctx.fillStyle = color
  ctx.fill()
}

function clip(ctx: Ctx, dw: number, dh: number, radius = RADIUS) {
  roundRect(ctx, 0, 0, dw, dh, radius)
  ctx.clip()
}

/** A smooth curve through points (Catmull–Rom as Béziers). */
function smoothPath(ctx: Ctx | Path2D, pts: [number, number][], move = true) {
  if (move) ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
  }
}

/* ---------------------------------------------------------------- graphs */

function bars(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look, s: number) {
  card(ctx, dw, dh, look, s)
  const pad = 16
  bar(ctx, pad, pad + 2, dw * 0.34, 8, rgba(look.ink, 0.12))
  bar(ctx, dw - pad - 36, pad + 2, 36, 8, rgba(look.ink, 0.07))
  const n = dw > 300 ? 9 : 7
  const top = 50
  const bottom = dh - pad
  const cw = dw - pad * 2
  const bw = cw / (n + 0.5 * (n - 1))
  const gap = bw * 0.5
  let v = 0.45 + r() * 0.2
  const hs: number[] = []
  for (let i = 0; i < n; i++) {
    v = Math.min(1, Math.max(0.28, v + (r() - 0.38) * 0.32))
    hs.push(v)
  }
  const hi = n - 1
  hs[hi] = Math.max(...hs) * 0.98 + 0.02
  for (let i = 0; i < n; i++) {
    const bh = (bottom - top) * hs[i]
    ctx.beginPath()
    ctx.roundRect(pad + i * (bw + gap), bottom - bh, bw, bh, [3, 3, 0, 0])
    ctx.fillStyle = i === hi ? look.accent : rgba(look.accent, 0.22)
    ctx.fill()
  }
  ctx.fillStyle = rgba(look.ink, 0.14)
  ctx.fillRect(pad, bottom, cw, 1 / s)
}

function line(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look, s: number, seed: number) {
  card(ctx, dw, dh, look, s)
  ctx.save()
  clip(ctx, dw, dh)
  const pad = 16
  // One number gets to be big; its change sits beside it.
  const num = pick(LINE, seed)
  const size = Math.min(30, dh * 0.15)
  ctx.font = UI(600, size)
  ctx.fillStyle = look.ink
  ctx.textBaseline = 'alphabetic'
  const base = pad + size * 0.92
  ctx.fillText(num, pad, base)
  const nw = ctx.measureText(num).width
  const delta = pick(DELTA, seed + 2)
  ctx.font = UI(600, 12)
  const dwid = ctx.measureText(delta).width + 14
  const px = pad + nw + 10
  ctx.beginPath()
  ctx.roundRect(px, base - size * 0.62 - 4, dwid, 20, 10)
  ctx.fillStyle = look.tint
  ctx.fill()
  ctx.fillStyle = look.accent === '#ffffff' ? look.ink : mixHex(look.accent, '#000000', 0.15)
  ctx.fillText(delta, px + 7, base - size * 0.62 + 10.5)
  bar(ctx, pad, base + 12, dw * 0.28, 7, rgba(look.ink, 0.1))
  // The line bleeds to the card's edges, as charts do.
  const top = dh * 0.5
  const bottom = dh - 14
  const n = 8
  const pts: [number, number][] = []
  let v = 0.35 + r() * 0.3
  for (let i = 0; i < n; i++) {
    v = Math.min(0.95, Math.max(0.1, v + (r() - 0.4) * 0.35))
    pts.push([(i / (n - 1)) * (dw - 20) + 2, bottom - (bottom - top) * (i === n - 1 ? Math.max(v, 0.8) : v)])
  }
  const area = new Path2D()
  smoothPath(area, pts)
  area.lineTo(pts[n - 1][0], dh)
  area.lineTo(pts[0][0], dh)
  area.closePath()
  const g = ctx.createLinearGradient(0, top, 0, dh)
  g.addColorStop(0, rgba(look.accent, 0.18))
  g.addColorStop(1, rgba(look.accent, 0))
  ctx.fillStyle = g
  ctx.fill(area)
  ctx.beginPath()
  smoothPath(ctx, pts)
  ctx.strokeStyle = look.accent
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()
  const [ex, ey] = pts[n - 1]
  ctx.beginPath()
  ctx.arc(ex, ey, 6, 0, TAU)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(ex, ey, 4, 0, TAU)
  ctx.fillStyle = look.accent
  ctx.fill()
  ctx.restore()
}

function stat(ctx: Ctx, dw: number, dh: number, look: Look, s: number, seed: number) {
  const inverse = look.accentCanvas
  if (inverse) card(ctx, dw, dh, look, s)
  else {
    roundRect(ctx, 0, 0, dw, dh, RADIUS)
    ctx.fillStyle = look.accent
    ctx.fill()
  }
  const fg = inverse ? look.accent : look.onAccent
  const pad = 16
  const num = pick(STAT, seed)
  let size = Math.min(dh * 0.42, 72)
  ctx.font = UI(600, size)
  const w = ctx.measureText(num).width
  if (w > dw - pad * 2) size *= (dw - pad * 2) / w
  ctx.font = UI(600, size)
  ctx.letterSpacing = `${-0.03 * size}px`
  ctx.fillStyle = fg
  ctx.textBaseline = 'alphabetic'
  const labelY = dh - pad - 7
  ctx.fillText(num, pad, labelY - 12)
  ctx.letterSpacing = '0px'
  bar(ctx, pad, labelY, dw * 0.42, 7, inverse ? rgba(look.ink, 0.12) : rgba(look.onAccent, 0.45))
}

function ring(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look, s: number, seed: number) {
  card(ctx, dw, dh, look, s)
  const label = 22
  const rad = Math.min(dw, dh - label) * 0.3
  const cx = dw / 2
  const cy = (dh - label) / 2 + 4
  const lw = rad * 0.24
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, rad, 0, TAU)
  ctx.strokeStyle = rgba(look.accent, 0.14)
  ctx.stroke()
  const txt = pick(RING, seed)
  const f = parseInt(txt) / 100
  ctx.beginPath()
  ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + TAU * f)
  ctx.strokeStyle = look.accent
  ctx.stroke()
  const size = rad * 0.52
  ctx.font = UI(600, size)
  ctx.fillStyle = look.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  // Centred on its digits: cap height about 0.73 em in Inter.
  ctx.fillText(txt, cx, cy + size * 0.365)
  ctx.textAlign = 'start'
  void r
  bar(ctx, cx - dw * 0.2, dh - 16 - 7, dw * 0.4, 7, rgba(look.ink, 0.1))
}

/* ---------------------------------------------------------------- text */

function doc(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look, s: number, seed: number) {
  card(ctx, dw, dh, look, s)
  const pad = 18
  ctx.font = UI(600, 16)
  ctx.fillStyle = look.ink
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(pick(DOC, seed), pad, pad + 14)
  bar(ctx, pad, pad + 26, 64, 7, rgba(look.accent, 0.35))
  let y = pad + 52
  const widths = [0.94, 0.88, 0.97, 0.62, 0, 0.9, 0.84, 0.92, 0.55, 0, 0.96, 0.8, 0.7]
  let i = Math.floor(r() * 3)
  while (y < dh - pad - 6) {
    const k = widths[i % widths.length]
    if (k > 0) bar(ctx, pad, y, (dw - pad * 2) * k, 7, rgba(look.ink, 0.09))
    y += k > 0 ? 16 : 10
    i++
  }
}

/** tldraw's sticky note: its default fill, its shadow, its handwritten font. */
const NOTE_FILL = '#FCE19C'

function note(ctx: Ctx, dw: number, dh: number, look: Look, s: number, seed: number) {
  ctx.save()
  // tldraw lifts a note with a tight dark shadow under it and a softer, wider one.
  ctx.shadowColor = 'rgba(15,23,31,0.35)'
  ctx.shadowOffsetY = 3 * s
  ctx.shadowBlur = 6 * s
  ctx.fillStyle = NOTE_FILL
  ctx.fillRect(0, 0, dw, dh)
  ctx.shadowColor = 'rgba(15,23,31,0.12)'
  ctx.shadowOffsetY = 10 * s
  ctx.shadowBlur = 18 * s
  ctx.fillRect(0, 0, dw, dh)
  ctx.restore()
  const size = Math.max(14, dw * 0.12)
  ctx.font = `600 ${size}px 'Shantell Sans', sans-serif`
  ctx.fillStyle = '#000000'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(pick(NOTE, seed), dw / 2, dh / 2)
  ctx.textAlign = 'start'
  void look
}

function code(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look) {
  roundRect(ctx, 0, 0, dw, dh, RADIUS)
  ctx.fillStyle = '#16171a'
  ctx.fill()
  const pad = 18
  const pitch = 17
  const kw = look.accent === '#1d1d1d' || contrast(look.accent, '#16171a') < 2.5 ? mixHex(look.accent, '#ffffff', 0.55) : look.accent
  const colours = [kw, rgba('#ffffff', 0.55), mixHex(kw, '#ffffff', 0.5), rgba('#ffffff', 0.28)]
  let indent = 0
  let y = pad
  while (y < dh - pad - 6) {
    // A line number, then the code: a keyword, a name, a value.
    bar(ctx, pad, y, 10, 6, rgba('#ffffff', 0.14))
    let x = pad + 24 + indent * 16
    const parts = 1 + Math.floor(r() * 3)
    for (let p = 0; p < parts && x < dw - pad - 20; p++) {
      const w = Math.min(dw - pad - x, 18 + r() * 54)
      bar(ctx, x, y, w, 6, colours[(p + (indent % 2)) % colours.length])
      x += w + 7
    }
    const turn = r()
    indent = Math.max(0, Math.min(3, indent + (turn < 0.3 ? 1 : turn > 0.75 ? -1 : 0)))
    y += pitch
  }
}

/* ---------------------------------------------------------------- pictures (graphic, not photos) */

/** A landscape in smooth curves: sky, sun and three ridges in the accent's tones. */
function hills(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, dw, dh)
  ctx.clip()
  ctx.fillStyle = look.tint
  ctx.fillRect(0, 0, dw, dh)
  const sx = dw * (0.25 + r() * 0.5)
  const sy = dh * (0.28 + r() * 0.12)
  ctx.beginPath()
  ctx.arc(sx, sy, Math.min(dw, dh) * 0.13, 0, TAU)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  const tones = [look.tint2, look.accent, look.shade]
  tones.forEach((c, k) => {
    const base = dh * (0.5 + k * 0.15)
    const pts: [number, number][] = []
    const n = 4
    for (let i = 0; i <= n; i++) pts.push([(i / n) * (dw + 40) - 20, base - (r() - 0.3) * dh * 0.16])
    ctx.beginPath()
    smoothPath(ctx, pts)
    ctx.lineTo(dw + 20, dh)
    ctx.lineTo(-20, dh)
    ctx.closePath()
    ctx.fillStyle = c
    ctx.fill()
  })
  ctx.restore()
}

/** A Swiss poster: a big circle off the edge, a half circle, two rules. */
function poster(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, dw, dh)
  ctx.clip()
  const dark = r() < 0.5
  ctx.fillStyle = dark ? '#1d1d1d' : '#ffffff'
  ctx.fillRect(0, 0, dw, dh)
  const R = Math.max(dw, dh) * 0.46
  ctx.beginPath()
  ctx.arc(dw * (0.62 + r() * 0.2), dh * (0.3 + r() * 0.15), R, 0, TAU)
  ctx.fillStyle = look.accent === '#1d1d1d' && dark ? '#ffffff' : look.accent
  ctx.fill()
  ctx.beginPath()
  const hr = R * 0.42
  ctx.arc(dw * 0.3, dh * 0.78, hr, Math.PI, 0)
  ctx.closePath()
  ctx.fillStyle = dark ? look.tint2 : '#1d1d1d'
  ctx.fill()
  ctx.fillStyle = dark ? rgba('#ffffff', 0.7) : rgba('#1d1d1d', 0.8)
  ctx.fillRect(16, dh - 30, dw * 0.38, 4)
  ctx.fillRect(16, dh - 20, dw * 0.22, 4)
  ctx.restore()
}

/** Concentric rings, off centre. */
function rings(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, dw, dh)
  ctx.clip()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, dw, dh)
  const cx = dw * (0.3 + r() * 0.4)
  const cy = dh * (0.3 + r() * 0.4)
  const step = Math.min(dw, dh) * 0.11
  ctx.strokeStyle = look.accent
  ctx.lineWidth = Math.max(1.5, step * 0.12)
  for (let k = 1; k < 10; k++) {
    ctx.beginPath()
    ctx.arc(cx, cy, k * step, 0, TAU)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, step * 0.55, 0, TAU)
  ctx.fillStyle = look.accent
  ctx.fill()
  ctx.restore()
}

/** A field of dots that swell towards one corner, like a halftone drawn by hand. */
function dots(ctx: Ctx, dw: number, dh: number, r: () => number, look: Look) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, dw, dh)
  ctx.clip()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, dw, dh)
  const step = Math.min(dw, dh) / 9
  const fx = r() < 0.5 ? 0 : dw
  const fy = r() < 0.5 ? 0 : dh
  const far = Math.hypot(dw, dh)
  ctx.fillStyle = look.accent
  for (let y = step / 2; y < dh; y += step) {
    for (let x = step / 2; x < dw; x += step) {
      const k = 1 - Math.hypot(x - fx, y - fy) / far
      const rad = step * 0.48 * Math.max(0.12, k * k)
      ctx.beginPath()
      ctx.arc(x, y, rad, 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
}
