/**
 * Fake UI for idea 2: skeleton cards, the things tldraw's customers put on their
 * canvases, with no words and no product's real screens.
 *
 * Round 3, from Sakshi's notes on round 2: "We can't create our own and present
 * it as Google's UI. It has to be fake UI … skeleton-type … the moment we add
 * details, we are presenting it as real stuff." Round 2 drew each company's own
 * work (Replit's apps, Google's app screens, BlackRock's outlook); that's gone.
 *
 * Which cards: the kinds of content that come up most often across tldraw's
 * customers (tldraw.dev's case studies, showcase and use-case pages, plus the 17
 * sample logos; the count is in sakshi-assets/hello/idea-2-canvas-research.md).
 * In order: an AI prompt or chat (17 companies), a document or notes (13), a
 * picture (13), a plan or technical drawing (8), a video (6), an app screen (5),
 * a chart (4), then tasks, slides and connected boxes (3 each) and a table (2).
 * Sakshi kept the last four for breadth: marketing can match the canvas to the
 * kind of customer it's welcoming. Drawn on (8) and comments (3) are tldraw's
 * own, not fake UI: comments are drawn by `drawComment` below.
 *
 * The look: white cards, grey bars where words would be, and one accent, the
 * customer's colour (darkened when it's too light to read on white). Each card is
 * drawn to any size, so the grid decides its shape. A few things move a little
 * (a chart's hover point, a caret, a video's progress), each periodic in 8 s.
 */
import { TAU, mixHex, roundRect, type Ctx } from '../lab/kit'

export type Category = 'images' | 'text' | 'graphs'
export type Kind = 'picture' | 'video' | 'screen' | 'plan' | 'chat' | 'doc' | 'chart' | 'tasks' | 'slides' | 'flow' | 'table'

export interface Card {
  kind: Kind
  variant: string
  cat: Category
  /** The shapes it can take on the grid, in modules (columns × rows), best first. */
  spans: [number, number][]
  /** Its shape when it's alone in the frame (one at a time), width ÷ height. */
  aspect: number
}

const c = (cat: Category, kind: Kind, variant: string, spans: [number, number][], aspect: number): Card => ({ cat, kind, variant, spans, aspect })

/** Her switch's three groups. Within each, the most common kind of content first. */
const CARDS: Record<Category, Card[]> = {
  images: [
    c('images', 'picture', 'plain', [[2, 2], [1, 1], [1, 2]], 1),
    c('images', 'plan', 'floor', [[2, 2], [1, 1]], 1.25),
    c('images', 'video', 'clip', [[2, 1]], 16 / 9),
    c('images', 'screen', 'phone', [[1, 2]], 0.5),
    c('images', 'picture', 'caption', [[1, 2], [1, 1]], 0.78),
    c('images', 'screen', 'web', [[2, 1]], 1.6),
    c('images', 'slides', 'deck', [[2, 1]], 2.1),
  ],
  text: [
    c('text', 'chat', 'ask', [[1, 2], [1, 1]], 0.7),
    c('text', 'doc', 'note', [[1, 1], [1, 2]], 0.8),
    c('text', 'doc', 'article', [[1, 2], [1, 1]], 0.7),
    c('text', 'chat', 'picture', [[1, 2]], 0.62),
    c('text', 'tasks', 'list', [[1, 1], [1, 2]], 0.8),
  ],
  graphs: [
    c('graphs', 'chart', 'line', [[2, 1], [1, 1]], 1.5),
    c('graphs', 'chart', 'bars', [[1, 1], [2, 1]], 1.15),
    c('graphs', 'chart', 'donut', [[1, 1]], 1.2),
    c('graphs', 'flow', 'nodes', [[2, 1], [2, 2]], 1.6),
    c('graphs', 'table', 'rows', [[2, 1], [2, 2]], 1.5),
  ],
}

/** The same for every customer: her switches pick the groups, and the cards alternate between them. */
export function cardsFor(cats: Category[]): Card[] {
  const lists = (cats.length ? cats : (['images', 'text', 'graphs'] as Category[])).map((k) => CARDS[k])
  const out: Card[] = []
  const most = Math.max(...lists.map((l) => l.length))
  for (let i = 0; i < most; i++) for (const l of lists) if (l[i]) out.push(l[i])
  return out
}

/** tldraw's comments on the cards: generic words, no one's real work. */
export const COMMENTS: [string, string, string][] = [
  ['Maya', 'ship it', '2m'],
  ['Sam', 'love this', '6m'],
  ['Jo', 'v2 next week?', '1h'],
]

/* ---------------------------------------------------------------- colour */

export interface Look {
  /** The one accent, dark enough to read on white. */
  accent: string
  /** The accent, very light and light. */
  tint: string
  tint2: string
  /** The accent, deep: a video's ground. */
  deep: string
  /** The cards sit on the customer's colour (a stronger shadow, no hairline). */
  onBrand: boolean
}

/** Where words would be: titles a little darker than the lines of text. */
const TITLE = '#d9dce1'
const LINE = '#eaecef'
const SOFT = '#f4f5f7'

export function lookFor(brand: string, onBrand: boolean): Look {
  let accent = brand
  for (let i = 0; i < 8 && contrast(accent, '#ffffff') < 3; i++) accent = mixHex(accent, '#000000', 0.18)
  return {
    accent,
    tint: mixHex(accent, '#ffffff', 0.9),
    tint2: mixHex(accent, '#ffffff', 0.72),
    deep: mixHex(accent, '#0b0b0d', 0.62),
    onBrand,
  }
}

/** White or ink, whichever reads better on `bg`. */
export function readableOn(bg: string): string {
  return contrast(bg, '#ffffff') >= 3 ? '#ffffff' : '#17171a'
}

function lum(hex: string): number {
  const v = parseInt(hex.slice(1), 16)
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
    const s = x / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/* ---------------------------------------------------------------- drawing kit */

/** Screen px per card unit: shadows and blur don't scale with the transform. */
let S = 1
const UI = (w: number, px: number) => `${w} ${px}px Inter, 'Helvetica Neue', Arial, sans-serif`

function text(ctx: Ctx, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(s, x, y)
}

function width(ctx: Ctx, s: string, font: string): number {
  ctx.font = font
  return ctx.measureText(s).width
}

/** A card: white, rounded, with tldraw-like depth; a hairline only on the grey canvas. */
function panel(ctx: Ctx, w: number, h: number, look: Look, fill = '#ffffff', r = 14) {
  ctx.save()
  ctx.shadowColor = look.onBrand ? 'rgba(0,0,0,0.14)' : 'rgba(17,24,39,0.07)'
  ctx.shadowBlur = (look.onBrand ? 24 : 16) * S
  ctx.shadowOffsetY = (look.onBrand ? 8 : 3) * S
  ctx.fillStyle = fill
  ctx.beginPath()
  roundRect(ctx, 0, 0, w, h, r)
  ctx.fill()
  ctx.restore()
  if (!look.onBrand && fill === '#ffffff') {
    ctx.strokeStyle = 'rgba(17,24,39,0.07)'
    ctx.lineWidth = 1
    ctx.beginPath()
    roundRect(ctx, 0.5, 0.5, w - 1, h - 1, r)
    ctx.stroke()
  }
}

function block(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  roundRect(ctx, x, y, w, h, Math.min(r, w / 2, h / 2))
  ctx.fill()
}

/** A line of words, as a grey bar. */
function bar(ctx: Ctx, x: number, y: number, w: number, h = 7, fill = LINE) {
  if (w > 0) block(ctx, x, y, w, h, h / 2, fill)
}

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

/** Lines of text filling a column, from y down to `bottom`; widths from a fixed pattern. */
function lines(ctx: Ctx, x: number, y: number, w: number, bottom: number, seed = 0, pitch = 15) {
  const W = [1, 0.93, 0.97, 0.62, 0, 1, 0.88, 0.95, 0.48, 0, 0.96, 1, 0.71]
  for (let i = 0; y + 7 <= bottom; i++, y += pitch) {
    const f = W[(i + seed) % W.length]
    if (f) bar(ctx, x, y, w * f)
  }
}

/** A picture, as skeletons draw one: a tinted block with a sun and two hills. */
function picture(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, look: Look) {
  block(ctx, x, y, w, h, r, look.tint)
  const g = Math.min(w, h) * 0.3
  const cx = x + w / 2
  const cy = y + h / 2
  ctx.fillStyle = look.tint2
  dot(ctx, cx + g * 0.3, cy - g * 0.28, g * 0.13, look.tint2)
  ctx.beginPath()
  ctx.moveTo(cx - g * 0.55, cy + g * 0.36)
  ctx.lineTo(cx - g * 0.16, cy - g * 0.12)
  ctx.lineTo(cx + g * 0.1, cy + g * 0.16)
  ctx.lineTo(cx + g * 0.24, cy + g * 0.02)
  ctx.lineTo(cx + g * 0.55, cy + g * 0.36)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = g * 0.06
  ctx.strokeStyle = look.tint2
  ctx.fill()
  ctx.stroke()
}

/** A smooth line through points (Catmull-Rom as cubic Béziers). */
function smoothPath(pts: [number, number][], path = new Path2D()): Path2D {
  path.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
  }
  return path
}

/** A loop-safe wave: a whole number of cycles per 8 s. */
const wave = (t: number, cycles = 1, phase = 0) => Math.sin(((t / 8) * cycles + phase) * TAU)

/* ---------------------------------------------------------------- the cards */

/**
 * Draw `card` filling the screen rect (x, y, w, h). `px` is screen px per card
 * unit (the grid's cards are designed with a 1×1 module of 240 units); `t` is the
 * time in the loop (0 – 8 s), for the few things that move.
 */
export function drawCard(ctx: Ctx, card: Card, x: number, y: number, w: number, h: number, px: number, look: Look, t: number) {
  S = px
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(px, px)
  DRAW[card.kind](ctx, w / px, h / px, look, card.variant, t)
  ctx.restore()
}

type Drawer = (ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) => void

const DRAW: Record<Kind, Drawer> = { picture: pictureCard, video, screen, plan, chat, doc, chart, tasks, slides, flow, table }

const PAD = 18

/* --- a picture: on its own, or with a caption */

function pictureCard(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  panel(ctx, w, h, look)
  if (v === 'caption') {
    const ph = h - 58
    picture(ctx, 8, 8, w - 16, ph - 8, 9, look)
    bar(ctx, 14, ph + 14, w * 0.58, 8, TITLE)
    bar(ctx, 14, ph + 30, w * 0.38)
    return
  }
  picture(ctx, 8, 8, w - 16, h - 16, 9, look)
}

/* --- a video: in a white card like a picture, its ground deep, with play and its progress */

function video(ctx: Ctx, w: number, h: number, look: Look, _v: string, t: number) {
  panel(ctx, w, h, look)
  block(ctx, 8, 8, w - 16, h - 16, 9, look.deep)
  const r = Math.min(w, h) * 0.13
  dot(ctx, w / 2, h / 2 - 8, r, 'rgba(255,255,255,0.94)')
  ctx.fillStyle = look.deep
  ctx.beginPath()
  ctx.moveTo(w / 2 - r * 0.3, h / 2 - 8 - r * 0.42)
  ctx.lineTo(w / 2 + r * 0.48, h / 2 - 8)
  ctx.lineTo(w / 2 - r * 0.3, h / 2 - 8 + r * 0.42)
  ctx.closePath()
  ctx.fill()
  // The video loops once in 8 s, as clips on a canvas do.
  const done = ((t / 8 + 0.35) % 1 + 1) % 1
  const x0 = PAD + 6
  const x1 = w - PAD - 6
  const y = h - 28
  block(ctx, x0, y - 2, x1 - x0, 4, 2, 'rgba(255,255,255,0.26)')
  block(ctx, x0, y - 2, (x1 - x0) * done, 4, 2, '#ffffff')
  dot(ctx, x0 + (x1 - x0) * done, y, 5, '#ffffff')
}

/* --- an app screen: a phone's, or a web page in a window */

function screen(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  if (v === 'web') return web(ctx, w, h, look)
  panel(ctx, w, h, look, '#ffffff', 24)
  const p = 16
  // Status bar.
  bar(ctx, p + 4, 14, 22, 6, TITLE)
  bar(ctx, w - p - 28, 14, 24, 6, TITLE)
  // Header: an avatar and a title.
  dot(ctx, p + 12, 48, 12, look.tint2)
  bar(ctx, p + 32, 40, w * 0.4, 9, TITLE)
  bar(ctx, p + 32, 54, w * 0.26, 6)
  // A picture.
  const py = 74
  const ph = Math.min(h * 0.3, w * 0.75)
  picture(ctx, p, py, w - 2 * p, ph, 12, look)
  // Rows.
  let y = py + ph + 22
  const bottom = h - 98
  for (let i = 0; y + 30 <= bottom; i++, y += 46) {
    dot(ctx, p + 15, y + 12, 15, i === 0 ? look.tint2 : SOFT)
    bar(ctx, p + 40, y + 3, (w - 2 * p - 40) * (i % 2 ? 0.7 : 0.86), 8, TITLE)
    bar(ctx, p + 40, y + 17, (w - 2 * p - 40) * (i % 2 ? 0.5 : 0.62))
  }
  // A button, and the tab bar.
  block(ctx, p, h - 92, w - 2 * p, 36, 18, look.accent)
  bar(ctx, w / 2 - 30, h - 77, 60, 6, 'rgba(255,255,255,0.7)')
  const n = 4
  for (let i = 0; i < n; i++) dot(ctx, p + ((w - 2 * p) * (i + 0.5)) / n, h - 28, 6, i === 0 ? look.accent : TITLE)
}

function web(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  // The window's bar: three lights (quiet grey, not anyone's) and the address.
  ctx.fillStyle = SOFT
  ctx.beginPath()
  ctx.roundRect(0, 0, w, 28, [14, 14, 0, 0])
  ctx.fill()
  for (let i = 0; i < 3; i++) dot(ctx, 16 + i * 12, 14, 3.5, TITLE)
  block(ctx, w / 2 - w * 0.18, 7, w * 0.36, 14, 7, '#ffffff')
  // The page: a heading, words and a button on the left, a picture on the right.
  const top = 28
  const half = w * 0.46
  const x = PAD + 4
  bar(ctx, x, top + 18, 26, 7, TITLE)
  for (let i = 0; i < 3; i++) bar(ctx, w - PAD - 4 - (3 - i) * 34 + 6, top + 18, 24, 6)
  const ch = h - top
  const y0 = top + Math.max(46, ch * 0.3)
  bar(ctx, x, y0, half - 20, 14, TITLE)
  bar(ctx, x, y0 + 22, (half - 20) * 0.7, 14, TITLE)
  bar(ctx, x, y0 + 48, (half - 20) * 0.9)
  bar(ctx, x, y0 + 61, (half - 20) * 0.62)
  if (y0 + 82 + 26 < h) block(ctx, x, y0 + 80, 76, 26, 13, look.accent)
  picture(ctx, half + 10, top + 42, w - half - 10 - PAD, h - top - 42 - PAD, 10, look)
}

/* --- a plan: rooms, doors, a dimension line, one room picked out */

function plan(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  const k = Math.min(w, h) / 240
  const m = 26 * k
  const x0 = m
  const y0 = m + 14 * k
  const x1 = w - m
  const y1 = h - m
  const pw = x1 - x0
  const ph = y1 - y0
  const xa = x0 + pw * 0.58
  const yb = y0 + ph * 0.52
  // One room picked out.
  block(ctx, xa, y0, x1 - xa, yb - y0, 0, look.tint)
  const wall = '#aeb3bb'
  ctx.lineCap = 'square'
  ctx.strokeStyle = wall
  // Outer walls, with a door gap at the bottom.
  ctx.lineWidth = 4 * k
  const gap = 34 * k
  const dx = x0 + pw * 0.22
  ctx.beginPath()
  ctx.moveTo(dx, y1)
  ctx.lineTo(x0, y1)
  ctx.lineTo(x0, y0)
  ctx.lineTo(x1, y0)
  ctx.lineTo(x1, y1)
  ctx.lineTo(dx + gap, y1)
  ctx.stroke()
  // Inner walls, with their own doors.
  ctx.lineWidth = 2.5 * k
  ctx.beginPath()
  ctx.moveTo(xa, y0)
  ctx.lineTo(xa, yb - gap)
  ctx.moveTo(xa, yb)
  ctx.lineTo(xa, y1)
  ctx.moveTo(xa, yb)
  ctx.lineTo(x1 - gap, yb)
  ctx.moveTo(x0, y0 + ph * 0.42)
  ctx.lineTo(x0 + pw * 0.3, y0 + ph * 0.42)
  ctx.stroke()
  // Door swings: thin quarter circles.
  ctx.lineWidth = 1.2 * k
  ctx.strokeStyle = '#c9cdd3'
  ctx.beginPath()
  ctx.moveTo(dx + gap, y1)
  ctx.arc(dx, y1, gap, 0, -Math.PI / 2, true)
  ctx.lineTo(dx, y1)
  ctx.moveTo(xa, yb)
  ctx.arc(xa, yb, gap, -Math.PI / 2, -Math.PI, true)
  ctx.moveTo(x1, yb)
  ctx.arc(x1 - gap, yb, gap, 0, Math.PI / 2)
  ctx.stroke()
  // The dimension line above, with its ticks and a label's bar.
  const dy = y0 - 14 * k
  ctx.strokeStyle = '#c9cdd3'
  ctx.lineWidth = 1 * k
  ctx.beginPath()
  ctx.moveTo(x0, dy)
  ctx.lineTo(x1, dy)
  ctx.moveTo(x0, dy - 5 * k)
  ctx.lineTo(x0, dy + 5 * k)
  ctx.moveTo(x1, dy - 5 * k)
  ctx.lineTo(x1, dy + 5 * k)
  ctx.stroke()
  block(ctx, (x0 + x1) / 2 - 18 * k, dy - 5 * k, 36 * k, 10 * k, 5 * k, '#ffffff')
  bar(ctx, (x0 + x1) / 2 - 13 * k, dy - 2.5 * k, 26 * k, 5 * k, TITLE)
}

/* --- a chat with an AI: a question, an answer, the box to write in */

function chat(ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) {
  panel(ctx, w, h, look)
  // The box to write in, with a blinking caret and the send button.
  const ih = 38
  const iy = h - PAD + 4 - ih
  block(ctx, 12, iy, w - 24, ih, ih / 2, SOFT)
  if (wave(t, 8) > 0) block(ctx, 28, iy + 12, 2, ih - 24, 1, look.accent)
  const sx = w - 12 - ih / 2
  const sy = iy + ih / 2
  dot(ctx, sx, sy, ih / 2 - 5, look.accent)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(sx, sy + 6)
  ctx.lineTo(sx, sy - 6)
  ctx.moveTo(sx - 5, sy - 1)
  ctx.lineTo(sx, sy - 6)
  ctx.lineTo(sx + 5, sy - 1)
  ctx.stroke()

  // The thread, from the bottom up, as chats are: the answer, then the question.
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, iy - 6)
  ctx.clip()
  let y = iy - 16
  const answer = (pic: boolean) => {
    const bw = w - 2 * PAD - 26
    const hgt = pic ? 98 : 0
    const n = 3
    const top = y - (n * 14 + hgt)
    for (let i = 0; i < n; i++) bar(ctx, PAD + 26, top + i * 14 + (pic ? hgt : 0), bw * [0.95, 1, 0.6][i])
    if (pic) picture(ctx, PAD + 26, top, Math.min(bw, 150), hgt - 12, 9, look)
    dot(ctx, PAD + 9, top + 4, 9, look.tint2)
    y = top - 18
  }
  const question = (f: number) => {
    const bw = (w - 2 * PAD) * f
    const bh = 42
    block(ctx, w - PAD - bw, y - bh, bw, bh, 14, look.tint)
    bar(ctx, w - PAD - bw + 14, y - bh + 13, bw - 28, 6, look.tint2)
    bar(ctx, w - PAD - bw + 14, y - bh + 25, (bw - 28) * 0.6, 6, look.tint2)
    y -= bh + 18
  }
  if (v === 'picture') {
    answer(true)
    question(0.7)
    answer(false)
    question(0.55)
  } else {
    answer(false)
    question(0.72)
    answer(false)
    question(0.5)
  }
  ctx.restore()
}

/* --- a document: notes, or an article with its picture */

function doc(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  panel(ctx, w, h, look)
  let y = PAD
  if (v === 'article') {
    const ph = Math.min(h * 0.36, 150)
    picture(ctx, 8, 8, w - 16, ph, 9, look)
    y = ph + 26
  } else {
    block(ctx, PAD, y, 40, 14, 7, look.tint)
    y += 26
  }
  bar(ctx, PAD, y, (w - 2 * PAD) * 0.72, 11, TITLE)
  bar(ctx, PAD, y + 17, (w - 2 * PAD) * 0.45, 11, TITLE)
  lines(ctx, PAD, y + 44, w - 2 * PAD, h - PAD, v === 'article' ? 5 : 0)
}

/* --- a chart: a line, bars or a ring, with a heading and a big number's bar */

const SERIES = [0.32, 0.4, 0.36, 0.5, 0.46, 0.58, 0.54, 0.66, 0.62, 0.74, 0.7, 0.84]
const BARS = [0.42, 0.58, 0.5, 0.72, 0.64, 0.8, 0.56, 0.9, 0.7, 0.62, 0.84, 0.76]

function chart(ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) {
  panel(ctx, w, h, look)
  bar(ctx, PAD, PAD + 2, 54)
  bar(ctx, PAD, PAD + 16, 84, 14, TITLE)
  if (v === 'donut') return donut(ctx, w, h, look)
  const x0 = PAD
  const x1 = w - PAD
  const y0 = PAD + 50
  const y1 = h - PAD - 4
  // Quiet guides.
  for (let i = 0; i <= 2; i++) {
    const y = y1 - ((y1 - y0) * i) / 2
    block(ctx, x0, y - 0.5, x1 - x0, 1, 0, i === 0 ? TITLE : SOFT)
  }
  if (v === 'bars') {
    const n = w > 360 ? 12 : 7
    const gap = (x1 - x0) / n
    const bw = gap * 0.56
    for (let i = 0; i < n; i++) {
      const bh = (y1 - y0) * BARS[i] * 0.92
      block(ctx, x0 + i * gap + (gap - bw) / 2, y1 - bh, bw, bh, Math.min(4, bw / 2), i === n - 2 ? look.accent : look.tint2)
    }
    return
  }
  const n = w > 360 ? 12 : 8
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / (n - 1), y1 - (y1 - y0) * SERIES[i + 12 - n] * 0.95])
  const path = smoothPath(pts)
  const area = smoothPath(pts)
  area.lineTo(x1, y1)
  area.lineTo(x0, y1)
  area.closePath()
  ctx.fillStyle = look.tint
  ctx.fill(area)
  ctx.strokeStyle = look.accent
  ctx.lineWidth = 2.5
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke(path)
  // A hover point gliding along the line, and back.
  const f = 0.55 + 0.3 * wave(t, 1)
  const fi = f * (n - 1)
  const i = Math.min(n - 2, Math.floor(fi))
  const s = fi - i
  const s2 = s * s * (3 - 2 * s)
  const hx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * s
  const hy = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s2
  block(ctx, hx - 0.5, y0, 1, y1 - y0, 0, TITLE)
  dot(ctx, hx, hy, 6, '#ffffff')
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(hx, hy, 5, 0, TAU)
  ctx.stroke()
}

function donut(ctx: Ctx, w: number, h: number, look: Look) {
  const top = PAD + 44
  const r = Math.min((h - top - PAD) / 2, w * 0.24)
  const cx = PAD + r
  const cy = top + (h - top - PAD) / 2
  const parts: [number, string][] = [
    [0.52, look.accent],
    [0.3, look.tint2],
    [0.18, LINE],
  ]
  let a = -Math.PI / 2
  ctx.lineWidth = r * 0.34
  ctx.lineCap = 'butt'
  for (const [f, col] of parts) {
    ctx.strokeStyle = col
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.82, a + 0.03, a + f * TAU - 0.03)
    ctx.stroke()
    a += f * TAU
  }
  const lx = cx + r + 22
  const lw = w - PAD - lx
  parts.forEach(([, col], i) => {
    const y = cy - 22 + i * 22
    dot(ctx, lx + 5, y, 5, col)
    bar(ctx, lx + 16, y - 3.5, lw - 16 - (i === 1 ? 14 : 0))
  })
}

/* --- tasks: a list with checkboxes, some done */

function check(ctx: Ctx, x: number, y: number, r: number, look: Look, done: boolean) {
  if (!done) {
    ctx.strokeStyle = TITLE
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x, y, r - 0.75, 0, TAU)
    ctx.stroke()
    return
  }
  dot(ctx, x, y, r, look.accent)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = r * 0.22
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x - r * 0.42, y + r * 0.02)
  ctx.lineTo(x - r * 0.1, y + r * 0.34)
  ctx.lineTo(x + r * 0.45, y - r * 0.3)
  ctx.stroke()
}

function tasks(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  bar(ctx, PAD, PAD + 2, w * 0.42, 11, TITLE)
  block(ctx, w - PAD - 28, PAD, 28, 15, 7.5, look.tint)
  const DONE = [true, true, false, true, false, false, true, false]
  const W = [0.86, 0.64, 0.92, 0.55, 0.78, 0.7, 0.6, 0.84]
  for (let i = 0, y = PAD + 40; y + 18 <= h - PAD + 4; i++, y += 34) {
    const done = DONE[i % DONE.length]
    check(ctx, PAD + 9, y + 9, 9, look, done)
    bar(ctx, PAD + 28, y + 5, (w - 2 * PAD - 28) * W[i % W.length], 8, done ? LINE : TITLE)
    if (i > 0) block(ctx, PAD + 28, y - 8.5, w - 2 * PAD - 28, 1, 0, SOFT)
  }
}

/* --- slides: a deck, its pages down the side when there's room */

function slideFace(ctx: Ctx, x: number, y: number, w: number, h: number, look: Look, full: boolean) {
  block(ctx, x, y, w, h, Math.max(3, w * 0.02), SOFT)
  const p = w * 0.07
  if (!full) {
    bar(ctx, x + p, y + p, w * 0.4, Math.max(3, h * 0.1), TITLE)
    block(ctx, x + w * 0.55, y + p, w * 0.45 - p, h - 2 * p, 3, look.tint2)
    return
  }
  const th = h * 0.085
  bar(ctx, x + p, y + p, w * 0.36, th, TITLE)
  bar(ctx, x + p, y + p + th * 1.5, w * 0.24, th, TITLE)
  for (let i = 0; i < 3; i++) bar(ctx, x + p, y + p + th * 3.6 + i * h * 0.075, w * [0.34, 0.3, 0.22][i], Math.max(4, h * 0.03))
  picture(ctx, x + w * 0.52, y + p, w * 0.48 - p, h - 2 * p, 6, look)
}

function slides(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  const ih = h - 16
  let sw = ih * (16 / 9)
  const room = w - 16 - sw - 8
  const tw = Math.min(room, ((ih - 12) / 3) * (16 / 9))
  if (tw >= 70) {
    const th = tw * (9 / 16)
    for (let i = 0; i < 3; i++) {
      const ty = 8 + i * (th + 6)
      slideFace(ctx, 8, ty, tw, th, look, false)
      if (i === 0) {
        ctx.strokeStyle = look.accent
        ctx.lineWidth = 2
        ctx.beginPath()
        roundRect(ctx, 7, ty - 1, tw + 2, th + 2, 4)
        ctx.stroke()
      }
    }
    slideFace(ctx, w - 8 - sw, 8, sw, ih, look, true)
    return
  }
  sw = w - 16
  const sh = Math.min(ih - 16, sw * (9 / 16))
  slideFace(ctx, 8, 8, sw, sh, look, true)
  for (let i = 0; i < 4; i++) dot(ctx, w / 2 - 18 + i * 12, h - 14, 3, i === 0 ? look.accent : TITLE)
}

/* --- connected boxes: a few nodes and the arrows between them, one picked out */

function flow(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  const nw = Math.min(w * 0.22, 120)
  const nh = Math.min(h * 0.2, 46)
  const m = PAD + 4
  // Four nodes: one in, two in the middle, one out.
  const N: [number, number][] = [
    [m, h / 2 - nh / 2],
    [w / 2 - nw / 2, h * 0.27 - nh / 2],
    [w / 2 - nw / 2, h * 0.73 - nh / 2],
    [w - m - nw, h / 2 - nh / 2],
  ]
  const E: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
  ]
  ctx.strokeStyle = '#bcc1c8'
  ctx.fillStyle = '#bcc1c8'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  for (const [a, b] of E) {
    const x0 = N[a][0] + nw
    const y0 = N[a][1] + nh / 2
    const x1 = N[b][0] - 6
    const y1 = N[b][1] + nh / 2
    const mx = (x0 + x1) / 2
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x1 + 6, y1)
    ctx.lineTo(x1 - 1, y1 - 4.5)
    ctx.lineTo(x1 - 1, y1 + 4.5)
    ctx.closePath()
    ctx.fill()
  }
  N.forEach(([x, y], i) => {
    const out = i === 3
    block(ctx, x, y, nw, nh, 9, out ? look.tint : '#ffffff')
    ctx.strokeStyle = out ? look.accent : TITLE
    ctx.lineWidth = 1.5
    ctx.beginPath()
    roundRect(ctx, x + 0.75, y + 0.75, nw - 1.5, nh - 1.5, 9)
    ctx.stroke()
    dot(ctx, x + 14, y + nh / 2, 5, out ? look.accent : look.tint2)
    bar(ctx, x + 26, y + nh / 2 - 3.5, nw - 40, 7, out ? look.tint2 : TITLE)
  })
}

/* --- a table: a header, rows, a status column */

function table(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, w, h, look)
  bar(ctx, PAD, PAD + 2, 90, 11, TITLE)
  const x0 = PAD
  const x1 = w - PAD
  const cols = w > 360 ? [0.36, 0.22, 0.2, 0.22] : [0.5, 0.25, 0.25]
  const xs = cols.map((_, i) => x0 + cols.slice(0, i).reduce((a, b) => a + b, 0) * (x1 - x0))
  const hy = PAD + 30
  block(ctx, x0 - 6, hy, x1 - x0 + 12, 24, 6, SOFT)
  xs.forEach((x, i) => bar(ctx, x + (i === 0 ? 4 : 0), hy + 8.5, (x1 - x0) * cols[i] * 0.45, 7, TITLE))
  const STATUS = [true, false, true, true, false, true, false, true]
  for (let r = 0, y = hy + 34; y + 20 <= h - PAD + 4; r++, y += 30) {
    if (r > 0) block(ctx, x0, y - 7, x1 - x0, 1, 0, SOFT)
    dot(ctx, x0 + 12, y + 8, 7, r % 3 === 0 ? look.tint2 : SOFT)
    bar(ctx, x0 + 26, y + 4.5, (x1 - x0) * cols[0] * [0.62, 0.5, 0.7, 0.45][r % 4], 7, TITLE)
    for (let c = 1; c < cols.length - 1; c++) bar(ctx, xs[c], y + 4.5, (x1 - x0) * cols[c] * [0.6, 0.45, 0.7][(r + c) % 3])
    const last = xs[xs.length - 1]
    const on = STATUS[r % STATUS.length]
    block(ctx, last, y + 1, Math.min(56, (x1 - x0) * cols[cols.length - 1] * 0.8), 14, 7, on ? look.tint : SOFT)
  }
}

/* ---------------------------------------------------------------- tldraw's comments */

/**
 * A comment on the canvas, as tldraw's commenting package draws it: a 28 px pin
 * (white, round with its lower-left corner square, the author's avatar inside,
 * shadow-3's depth) and, beside it, the thread's 300 px preview panel with the
 * author, the time and the words. Screen px; `u` is the frame's unit.
 */
export function drawComment(ctx: Ctx, x: number, y: number, u: number, author: string, words: string, time: string, color: string, open: boolean) {
  const k = u * 1.05
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  // The pin: its point at (0, 0), the body above and to the right.
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.28)'
  ctx.shadowBlur = 2 * k
  ctx.shadowOffsetY = 1 * k
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(0, -28, 28, 28, [14, 14, 14, 0])
  ctx.fill()
  ctx.shadowColor = 'rgba(0,0,0,0.14)'
  ctx.shadowBlur = 6 * k
  ctx.shadowOffsetY = 2 * k
  ctx.fill()
  ctx.restore()
  dot(ctx, 14, -14, 11, color)
  text(ctx, author[0], 14, -10, UI(600, 11), '#ffffff', 'center')
  if (open) {
    const px = 36
    const py = -30
    ctx.font = UI(400, 13)
    const pw = Math.min(300, Math.max(180, ctx.measureText(words).width + 46))
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.12)'
    ctx.shadowBlur = 16 * k
    ctx.shadowOffsetY = 4 * k
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    roundRect(ctx, px, py, pw, 62, 12)
    ctx.fill()
    ctx.restore()
    dot(ctx, px + 18, py + 20, 6, color)
    text(ctx, author, px + 30, py + 24, UI(500, 12), '#1d1d1d')
    text(ctx, time, px + 30 + width(ctx, author, UI(500, 12)) + 6, py + 24, UI(400, 12), '#8f949c')
    text(ctx, words, px + 30, py + 46, UI(400, 13), '#1d1d1d')
  }
  ctx.restore()
}
