/**
 * Fake UI for idea 2: the things this customer would really put on their tldraw
 * canvas. Round 2, after round 1 didn't work for Sakshi: every company gets
 * its own work (Replit: apps built on Replit, Agent prompts, code, traffic. Google:
 * Stitch-style app screens and design notes. BlackRock: an outlook, a model
 * portfolio, a performance chart), with real words, real axes and real labels
 * instead of filler bars, and no made-up stat tiles.
 *
 * Stageshow's rules still hold (github.com/benjitaylor/skills, MIT; read, not
 * installed): quiet greys, one accent (the customer's colour), no invented logos,
 * pictures drawn as graphics, never fake photos. Cards are always white (code is
 * dark), so they keep their contrast on any canvas colour.
 *
 * Each card is designed at a natural size in UI pixels and drawn scaled into its
 * rect. A few small things move (a chart's hover point, a caret, a music meter),
 * every one of them periodic in the 8 s loop.
 */
import { TAU, mixHex, roundRect, type Ctx } from '../lab/kit'

export type Category = 'images' | 'text' | 'graphs'
export type Kind = 'web' | 'phone' | 'prompt' | 'code' | 'line' | 'hbars' | 'donut' | 'doc' | 'table' | 'cover'

export interface Card {
  kind: Kind
  variant: string
  cat: Category
}

/** Natural sizes in UI px. */
export const NATURAL: Record<Kind, [number, number]> = {
  web: [520, 340],
  phone: [236, 480],
  prompt: [380, 236],
  code: [440, 300],
  line: [460, 300],
  hbars: [360, 252],
  donut: [380, 220],
  doc: [340, 300],
  table: [420, 280],
  cover: [280, 372],
}

/* ---------------------------------------------------------------- whose work */

type Profile = { cards: Record<Category, Card[]>; comments: [string, string, string][] }

const c = (cat: Category, kind: Kind, variant: string): Card => ({ cat, kind, variant })

const REPLIT: Profile = {
  cards: {
    images: [c('images', 'web', 'bakery'), c('images', 'phone', 'habits')],
    text: [c('text', 'prompt', 'agent'), c('text', 'code', 'streak')],
    graphs: [c('graphs', 'line', 'requests'), c('graphs', 'hbars', 'pages')],
  },
  comments: [
    ['Maya', 'ship it', '2m'],
    ['Sam', 'try this with a darker header?', '5m'],
    ['Jo', 'v2 next week?', '1h'],
  ],
}

const GOOGLE: Profile = {
  cards: {
    images: [c('images', 'phone', 'weather'), c('images', 'phone', 'music')],
    text: [c('text', 'prompt', 'stitch'), c('text', 'doc', 'notes')],
    graphs: [c('graphs', 'line', 'users'), c('graphs', 'donut', 'platforms')],
  },
  comments: [
    ['Priya', 'try this in dark mode', '3m'],
    ['Leo', 'love the hourly strip', '8m'],
    ['Ana', 'ship it', '1h'],
  ],
}

const BLACKROCK: Profile = {
  cards: {
    images: [c('images', 'cover', 'outlook'), c('images', 'cover', 'income')],
    text: [c('text', 'doc', 'commentary'), c('text', 'table', 'portfolio')],
    graphs: [c('graphs', 'line', 'growth'), c('graphs', 'donut', 'allocation')],
  },
  comments: [
    ['Tom', 'check the 2025 number', '4m'],
    ['Rhea', 'try this as a bar chart?', '20m'],
    ['Ken', 'ship it Friday', '1h'],
  ],
}

/** Only the three companies her note names have their own work so far; the rest get Replit's (apps). */
export function profileFor(name: string): Profile {
  const n = name.toLowerCase()
  if (n.includes('google')) return GOOGLE
  if (n.includes('blackrock')) return BLACKROCK
  return REPLIT
}

/** Her switches pick the categories; the cards alternate between them. */
export function cardsFor(name: string, cats: Category[]): Card[] {
  const p = profileFor(name).cards
  const lists = (cats.length ? cats : (['images', 'text', 'graphs'] as Category[])).map((k) => p[k])
  const out: Card[] = []
  for (let i = 0; i < 2; i++) for (const l of lists) if (l[i]) out.push(l[i])
  return out
}

/* ---------------------------------------------------------------- colour */

export interface Look {
  /** The one accent, dark enough to read on white. */
  accent: string
  tint: string
  tint2: string
  ink: string
  sub: string
  faint: string
  hair: string
  soft: string
  /** The cards sit on the customer's colour (a stronger shadow, no hairline). */
  onBrand: boolean
}

export function lookFor(brand: string, onBrand: boolean): Look {
  let accent = brand
  for (let i = 0; i < 8 && contrast(accent, '#ffffff') < 3; i++) accent = mixHex(accent, '#000000', 0.18)
  return {
    accent,
    tint: mixHex(accent, '#ffffff', 0.9),
    tint2: mixHex(accent, '#ffffff', 0.7),
    ink: '#17171a',
    sub: '#6b6e76',
    faint: '#a3a6ad',
    hair: '#ebecef',
    soft: '#f5f6f7',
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

/** Screen px per UI px of the card being drawn: shadows and blur don't scale with the transform. */
let S = 1
const MONO = (w: number, px: number) => `${w} ${px}px 'IBM Plex Mono', ui-monospace, Menlo, monospace`
const UI = (w: number, px: number) => `${w} ${px}px Inter, 'Helvetica Neue', Arial, sans-serif`
const DISPLAY = (w: number, px: number) => `${w} ${px}px 'Neue Haas Display', Inter, 'Helvetica Neue', Arial, sans-serif`

function text(ctx: Ctx, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', track = 0) {
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.letterSpacing = `${track}px`
  ctx.fillText(s, x, y)
  ctx.letterSpacing = '0px'
}

function width(ctx: Ctx, s: string, font: string): number {
  ctx.font = font
  return ctx.measureText(s).width
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number, look: Look, fill = '#ffffff', r = 14) {
  ctx.save()
  ctx.shadowColor = look.onBrand ? 'rgba(0,0,0,0.16)' : 'rgba(17,24,39,0.07)'
  ctx.shadowBlur = (look.onBrand ? 28 : 18) * S
  ctx.shadowOffsetY = (look.onBrand ? 10 : 4) * S
  ctx.fillStyle = fill
  ctx.beginPath()
  roundRect(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.restore()
  if (!look.onBrand && fill === '#ffffff') {
    ctx.strokeStyle = 'rgba(17,24,39,0.08)'
    ctx.lineWidth = 1
    ctx.beginPath()
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r)
    ctx.stroke()
  }
}

function rule(ctx: Ctx, x0: number, y: number, x1: number, color: string, dash: number[] = []) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.setLineDash(dash)
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.setLineDash([])
}

function pill(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  roundRect(ctx, x, y, w, h, h / 2)
  ctx.fill()
}

function dot(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}

function check(ctx: Ctx, x: number, y: number, r: number, look: Look, done: boolean) {
  if (done) {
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
  } else {
    ctx.strokeStyle = look.faint
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(x, y, r - 0.75, 0, TAU)
    ctx.stroke()
  }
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
 * Draw `card` into the screen rect (x, y, w, h), scaled to fit and centred. `t` is
 * the time in the loop (0 – 8 s), for the few things that move.
 */
export function drawCard(ctx: Ctx, card: Card, x: number, y: number, w: number, h: number, look: Look, t: number) {
  const [nw, nh] = NATURAL[card.kind]
  const s = Math.min(w / nw, h / nh)
  S = s
  ctx.save()
  ctx.translate(x + (w - nw * s) / 2, y + (h - nh * s) / 2)
  ctx.scale(s, s)
  DRAW[card.kind](ctx, nw, nh, look, card.variant, t)
  ctx.restore()
}

type Drawer = (ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) => void

const DRAW: Record<Kind, Drawer> = { web, phone, prompt, code, line, hbars, donut, doc, table, cover }

/* --- a web app, in a browser window */

function web(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, 0, 0, w, h, look)
  // The window's bar: three lights and the address.
  ctx.fillStyle = look.soft
  ctx.beginPath()
  ctx.roundRect(0, 0, w, 38, [14, 14, 0, 0])
  ctx.fill()
  rule(ctx, 0, 38, w, look.hair)
  ;['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => dot(ctx, 18 + i * 16, 19, 5, col))
  pill(ctx, w / 2 - 110, 10, 220, 18, '#ffffff')
  text(ctx, 'sunday-bakery.replit.app', w / 2, 23, UI(500, 10.5), look.sub, 'center')

  // The site.
  const x0 = 28
  text(ctx, 'Sunday', x0, 70, DISPLAY(600, 17), look.ink, 'left', -0.3)
  ;['Menu', 'Order', 'Visit'].forEach((s, i) => text(ctx, s, w - 28 - (2 - i) * 54, 69, UI(500, 11.5), look.sub, 'right'))
  text(ctx, 'Fresh sourdough,', x0, 124, DISPLAY(600, 30), look.ink, 'left', -0.9)
  text(ctx, 'every Sunday.', x0, 156, DISPLAY(600, 30), look.ink, 'left', -0.9)
  text(ctx, 'Order by Friday, pick up at nine.', x0, 182, UI(400, 12), look.sub)
  pill(ctx, x0, 198, 104, 32, look.accent)
  text(ctx, 'Order now', x0 + 52, 218, UI(600, 12), '#ffffff', 'center')

  // The loaf, drawn: a warm round with three scores.
  const lx = w - 130
  const ly = 148
  ctx.fillStyle = look.tint
  ctx.beginPath()
  roundRect(ctx, lx - 102, 88, 204, 136, 12)
  ctx.fill()
  ctx.fillStyle = mixHex('#c8843d', look.accent, 0.15)
  ctx.beginPath()
  ctx.ellipse(lx, ly + 10, 72, 44, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,240,220,0.85)'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath()
    ctx.moveTo(lx - 30 + i * 24, ly - 16)
    ctx.quadraticCurveTo(lx - 12 + i * 24, ly + 10, lx + 6 + i * 24, ly + 34)
    ctx.stroke()
  }

  // Three loaves and their prices.
  const items: [string, string][] = [
    ['Country loaf', '£6'],
    ['Seeded rye', '£5'],
    ['Focaccia', '£4'],
  ]
  const cw = (w - 56 - 24) / 3
  items.forEach(([name, price], i) => {
    const cx = x0 + i * (cw + 12)
    rule(ctx, cx, 258, cx + cw, look.hair)
    text(ctx, name, cx, 280, UI(500, 12), look.ink)
    text(ctx, price, cx + cw, 280, UI(500, 12), look.sub, 'right')
    text(ctx, i === 0 ? 'Sold out by ten' : i === 1 ? 'Caraway, honey' : 'Rosemary, salt', cx, 298, UI(400, 10.5), look.faint)
  })
}

/* --- a phone screen */

function phone(ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) {
  const dark = v === 'music'
  panel(ctx, 0, 0, w, h, look, dark ? '#121214' : '#ffffff', 30)
  const ink = dark ? '#ffffff' : look.ink
  text(ctx, '9:41', 26, 26, UI(600, 11.5), ink)
  // Battery and signal, small.
  ctx.fillStyle = ink
  for (let i = 0; i < 4; i++) ctx.fillRect(w - 66 + i * 4.5, 22 - (i + 1) * 2.2, 3, (i + 1) * 2.2)
  ctx.strokeStyle = ink
  ctx.lineWidth = 1
  ctx.beginPath()
  roundRect(ctx, w - 42, 15.5, 20, 9.5, 2.5)
  ctx.stroke()
  ctx.fillRect(w - 40, 17.5, 13, 5.5)
  if (v === 'habits') habits(ctx, w, h, look)
  else if (v === 'weather') weather(ctx, w, h, look)
  else music(ctx, w, h, look, t)
}

function habits(ctx: Ctx, w: number, _h: number, look: Look) {
  const x0 = 22
  text(ctx, 'Thursday, 3 December', x0, 66, UI(500, 11), look.sub)
  text(ctx, 'Today', x0, 98, DISPLAY(600, 30), look.ink, 'left', -0.8)
  // The week: done days filled.
  const days = 'MTWTFSS'
  const done = [1, 1, 1, 1, 0, 0, 0]
  const step = (w - 44) / 7
  for (let i = 0; i < 7; i++) {
    const cx = x0 + step * (i + 0.5)
    text(ctx, days[i], cx, 128, UI(500, 10), look.faint, 'center')
    if (i === 3) {
      dot(ctx, cx, 146, 12, look.accent)
      text(ctx, '3', cx, 150, UI(600, 11), '#ffffff', 'center')
    } else {
      dot(ctx, cx, 146, 12, done[i] ? look.tint : look.soft)
      text(ctx, String([30, 1, 2, 3, 4, 5, 6][i]), cx, 150, UI(500, 11), done[i] ? look.accent : look.faint, 'center')
    }
  }
  // The streak.
  ctx.fillStyle = look.tint
  ctx.beginPath()
  roundRect(ctx, x0, 172, w - 44, 58, 14)
  ctx.fill()
  text(ctx, '12', x0 + 16, 211, DISPLAY(600, 28), look.accent, 'left', -0.6)
  text(ctx, 'day streak', x0 + 52, 198, UI(600, 12), look.ink)
  text(ctx, 'Your longest yet', x0 + 52, 214, UI(400, 10.5), look.sub)
  // The habits.
  const rows: [string, string, boolean][] = [
    ['Read 20 pages', 'Done at 7:40', true],
    ['Run 5k', 'Done at 8:15', true],
    ['Drink water', '6 of 8 glasses', false],
    ['No phone after ten', 'Tonight', false],
  ]
  rows.forEach(([name, note, ok], i) => {
    const y = 262 + i * 52
    check(ctx, x0 + 11, y + 6, 11, look, ok)
    text(ctx, name, x0 + 32, y + 3, UI(500, 12.5), look.ink)
    text(ctx, note, x0 + 32, y + 19, UI(400, 10.5), look.sub)
    if (i === 2) {
      pill(ctx, w - 22 - 56, y - 1, 56, 5, look.soft)
      pill(ctx, w - 22 - 56, y - 1, 42, 5, look.accent)
    }
    if (i < rows.length - 1) rule(ctx, x0 + 32, y + 32, w - 22, look.hair)
  })
}

function weather(ctx: Ctx, w: number, _h: number, look: Look) {
  const x0 = 22
  text(ctx, 'Lisbon', x0, 72, UI(600, 15), look.ink)
  text(ctx, 'Sunny, light wind', x0, 90, UI(400, 11), look.sub)
  text(ctx, '21°', x0 - 4, 170, DISPLAY(500, 78), look.ink, 'left', -3)
  text(ctx, 'H 23°   L 14°', x0, 194, UI(500, 11), look.sub)
  // The sun.
  dot(ctx, w - 58, 128, 26, look.tint2)
  dot(ctx, w - 58, 128, 17, look.accent)
  // Hourly.
  ctx.fillStyle = look.soft
  ctx.beginPath()
  roundRect(ctx, x0 - 6, 216, w - 32, 84, 14)
  ctx.fill()
  const hours = ['Now', '14', '15', '16', '17']
  const temps = [21, 22, 23, 22, 20]
  const step = (w - 44) / 5
  hours.forEach((hh, i) => {
    const cx = x0 + step * (i + 0.5)
    text(ctx, hh, cx, 238, UI(500, 10), i === 0 ? look.ink : look.sub, 'center')
    dot(ctx, cx, 258, 6, i < 4 ? look.accent : look.faint)
    text(ctx, `${temps[i]}°`, cx, 286, UI(600, 12), look.ink, 'center')
  })
  // Five days, with their ranges.
  const days: [string, number, number][] = [
    ['Fri', 13, 22],
    ['Sat', 12, 19],
    ['Sun', 14, 24],
    ['Mon', 15, 23],
  ]
  days.forEach(([d, lo, hi], i) => {
    const y = 332 + i * 34
    text(ctx, d, x0, y, UI(500, 12), look.ink)
    text(ctx, `${lo}°`, x0 + 52, y, UI(500, 11), look.sub)
    const bx = x0 + 82
    const bw = w - 44 - 82 - 32
    pill(ctx, bx, y - 6, bw, 5, look.soft)
    pill(ctx, bx + ((lo - 10) / 16) * bw, y - 6, ((hi - lo) / 16) * bw, 5, look.accent)
    text(ctx, `${hi}°`, w - 22, y, UI(500, 11), look.ink, 'right')
  })
}

function music(ctx: Ctx, w: number, _h: number, look: Look, t: number) {
  const x0 = 22
  text(ctx, 'Now playing', w / 2, 60, UI(500, 11), 'rgba(255,255,255,0.55)', 'center')
  // The cover: drawn, the accent in rings.
  const cs = w - 44
  const cy = 78
  ctx.save()
  ctx.beginPath()
  roundRect(ctx, x0, cy, cs, cs, 14)
  ctx.clip()
  ctx.fillStyle = look.accent
  ctx.fillRect(x0, cy, cs, cs)
  for (let i = 5; i >= 1; i--) dot(ctx, x0 + cs * 0.68, cy + cs * 0.7, i * cs * 0.13, i % 2 ? mixHex(look.accent, '#ffffff', 0.22) : look.accent)
  dot(ctx, x0 + cs * 0.68, cy + cs * 0.7, cs * 0.06, '#121214')
  text(ctx, 'Slow', x0 + 16, cy + 40, DISPLAY(600, 26), '#ffffff', 'left', -0.6)
  text(ctx, 'Mornings', x0 + 16, cy + 66, DISPLAY(600, 26), '#ffffff', 'left', -0.6)
  ctx.restore()
  const ty = cy + cs + 36
  text(ctx, 'Slow Mornings', x0, ty, UI(600, 15), '#ffffff')
  text(ctx, 'Ana Lua', x0, ty + 19, UI(400, 12), 'rgba(255,255,255,0.6)')
  // A meter that moves with the music.
  for (let i = 0; i < 4; i++) {
    const hh = 6 + 8 * (0.5 + 0.5 * wave(t, 8 + i * 3, i * 0.21))
    ctx.fillStyle = look.tint2
    ctx.fillRect(w - 22 - 26 + i * 7, ty - 2 - hh, 4, hh)
  }
  const py = ty + 44
  pill(ctx, x0, py, cs, 4, 'rgba(255,255,255,0.18)')
  pill(ctx, x0, py, cs * 0.37, 4, '#ffffff')
  dot(ctx, x0 + cs * 0.37, py + 2, 6, '#ffffff')
  text(ctx, '1:24', x0, py + 22, UI(500, 10), 'rgba(255,255,255,0.55)')
  text(ctx, '3:52', w - 22, py + 22, UI(500, 10), 'rgba(255,255,255,0.55)', 'right')
  // Controls.
  const by = py + 60
  dot(ctx, w / 2, by, 24, '#ffffff')
  ctx.fillStyle = '#121214'
  ctx.fillRect(w / 2 - 7, by - 8, 5, 16)
  ctx.fillRect(w / 2 + 2, by - 8, 5, 16)
  ctx.fillStyle = '#ffffff'
  for (const dir of [-1, 1]) {
    const cx = w / 2 + dir * 64
    ctx.beginPath()
    ctx.moveTo(cx - dir * 8, by - 8)
    ctx.lineTo(cx - dir * 8, by + 8)
    ctx.lineTo(cx + dir * 4, by)
    ctx.closePath()
    ctx.fill()
    ctx.fillRect(cx + dir * 5 - 1.5, by - 8, 3, 16)
  }
}

/* --- a prompt and its answer */

function prompt(ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) {
  panel(ctx, 0, 0, w, h, look)
  const stitch = v === 'stitch'
  const ask = stitch
    ? ['A calm weather app for Lisbon: one big', 'temperature, an hourly strip, soft blues.']
    : ['Make me a habit tracker with streaks', 'and a weekly view. Keep it simple.']
  // Their message, right-aligned in a bubble.
  ctx.font = UI(400, 12.5)
  const bw = Math.max(...ask.map((s) => ctx.measureText(s).width)) + 28
  ctx.fillStyle = look.soft
  ctx.beginPath()
  roundRect(ctx, w - 18 - bw, 18, bw, 56, 14)
  ctx.fill()
  ask.forEach((s, i) => text(ctx, s, w - 18 - bw + 14, 41 + i * 18, UI(400, 12.5), look.ink))
  // The answer.
  dot(ctx, 28, 104, 8, look.accent)
  text(ctx, stitch ? 'Generated 3 screens' : 'Agent', 44, 108, UI(600, 12), look.ink)
  if (stitch) {
    for (let i = 0; i < 3; i++) {
      const x = 44 + i * 58
      ctx.strokeStyle = look.hair
      ctx.lineWidth = 1
      ctx.fillStyle = i === 0 ? look.tint : '#ffffff'
      ctx.beginPath()
      roundRect(ctx, x, 122, 46, 68, 8)
      ctx.fill()
      ctx.stroke()
      text(ctx, ['21°', '9:41', 'Fri'][i], x + 8, 146, UI(600, i === 0 ? 13 : 9), i === 0 ? look.accent : look.sub)
      pill(ctx, x + 8, 160, 24, 3, look.hair)
      pill(ctx, x + 8, 168, 30, 3, look.hair)
    }
    text(ctx, 'Today · Hourly · Week', 224, 160, UI(500, 11), look.sub)
  } else {
    const steps = ['Built the weekly view', 'Added streaks and a database', 'Live at habits.replit.app']
    steps.forEach((s, i) => {
      check(ctx, 51, 128 + i * 22, 6.5, look, true)
      text(ctx, s, 66, 132 + i * 22, UI(400, 12), i === 2 ? look.accent : look.ink)
    })
  }
  // Their next message, being written.
  rule(ctx, 0, h - 40, w, look.hair)
  text(ctx, stitch ? 'Make it feel warmer' : 'Now add reminders', 18, h - 16, UI(400, 12), look.ink)
  ctx.font = UI(400, 12)
  const cx = 18 + ctx.measureText(stitch ? 'Make it feel warmer' : 'Now add reminders').width + 2
  if (Math.floor(t * 2) % 2 === 0) {
    ctx.fillStyle = look.accent
    ctx.fillRect(cx, h - 28, 1.5, 15)
  }
  dot(ctx, w - 28, h - 20, 11, look.accent)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(w - 28, h - 15)
  ctx.lineTo(w - 28, h - 25)
  ctx.moveTo(w - 32, h - 21)
  ctx.lineTo(w - 28, h - 25)
  ctx.lineTo(w - 24, h - 21)
  ctx.stroke()
}

/* --- code */

function code(ctx: Ctx, w: number, h: number, look: Look, _v: string, t: number) {
  panel(ctx, 0, 0, w, h, look, '#16161a')
  // Tabs.
  ctx.fillStyle = '#1e1e23'
  ctx.beginPath()
  ctx.roundRect(0, 0, w, 36, [14, 14, 0, 0])
  ctx.fill()
  ctx.fillStyle = '#16161a'
  ctx.fillRect(12, 6, 92, 30)
  text(ctx, 'streak.ts', 26, 26, MONO(500, 11), '#e8e8ec')
  dot(ctx, 92, 22, 3, look.tint2)
  text(ctx, 'App.tsx', 122, 26, MONO(400, 11), '#7c7c86')
  // The code, coloured by kind: the accent for keywords, the rest in greys.
  const kw = mixHex(look.accent, '#ffffff', 0.45)
  const fn = '#f2f2f5'
  const pn = '#8b8b96'
  const st = '#b9d8b0'
  type Tok = [string, string]
  const L: Tok[][] = [
    [['export ', kw], ['function ', kw], ['streak', fn], ['(days: Day[]) {', pn]],
    [['  let ', kw], ['count = ', fn], ['0', st]],
    [['  for ', kw], ['(', pn], ['const ', kw], ['day ', fn], ['of ', kw], ['days.toReversed()) {', fn]],
    [['    if ', kw], ['(!day.done) ', fn], ['break', kw]],
    [['    count++', fn]],
    [['  }', pn]],
    [['  return ', kw], ['count', fn]],
    [['}', pn]],
    [['', pn]],
    [['// ', pn], ['12 days and counting', '#7c7c86']],
  ]
  const lh = 21
  const active = 4 + Math.round(1.5 + 1.5 * wave(t, 1))
  L.forEach((toks, i) => {
    const y = 64 + i * lh
    if (i === active) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)'
      ctx.fillRect(0, y - 15, w, lh)
    }
    text(ctx, String(i + 1), 34, y, MONO(400, 11), i === active ? '#c8c8d0' : '#4e4e58', 'right')
    let x = 52
    ctx.font = MONO(400, 12)
    for (const [s, col] of toks) {
      text(ctx, s, x, y, MONO(400, 12), col)
      x += ctx.measureText(s).width
    }
  })
  // The status line.
  rule(ctx, 0, h - 28, w, '#26262c')
  dot(ctx, 18, h - 14, 3.5, '#4cb05e')
  text(ctx, 'Running', 28, h - 10, MONO(400, 10), '#8b8b96')
  text(ctx, 'TypeScript', w - 16, h - 10, MONO(400, 10), '#8b8b96', 'right')
}

/* --- a line chart, with axes */

function line(ctx: Ctx, w: number, h: number, look: Look, v: string, t: number) {
  panel(ctx, 0, 0, w, h, look)
  const spec = {
    requests: {
      title: 'Requests',
      sub: 'habits.replit.app · last 7 days',
      big: '12,480',
      delta: '+18%',
      x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      y: ['0', '1k', '2k', '3k'],
      a: [0.34, 0.41, 0.38, 0.52, 0.61, 0.58, 0.77],
      b: null as number[] | null,
      fmt: (k: number) => `${Math.round(k * 3000).toLocaleString('en-GB')}`,
    },
    users: {
      title: 'Daily users',
      sub: 'Weather app · since launch',
      big: '48.2k',
      delta: '+32%',
      x: ['Sep', 'Oct', 'Nov', 'Dec'],
      y: ['0', '20k', '40k', '60k'],
      a: [0.12, 0.2, 0.26, 0.37, 0.44, 0.52, 0.58, 0.71, 0.8],
      b: null as number[] | null,
      fmt: (k: number) => `${(k * 60).toFixed(1)}k`,
    },
    growth: {
      title: 'Growth of 10,000',
      sub: 'Model portfolio and its benchmark',
      big: '15,240',
      delta: '+52%',
      x: ['2022', '2023', '2024', '2025', '2026'],
      y: ['8k', '11k', '14k', '17k'],
      a: [0.22, 0.12, 0.28, 0.35, 0.31, 0.46, 0.55, 0.52, 0.68, 0.74],
      b: [0.22, 0.14, 0.24, 0.29, 0.28, 0.37, 0.43, 0.41, 0.53, 0.6],
      fmt: (k: number) => `${Math.round(8000 + k * 9000).toLocaleString('en-GB')}`,
    },
  }[v as 'requests' | 'users' | 'growth']
  const x0 = 22
  text(ctx, spec.title, x0, 34, UI(600, 13), look.ink)
  text(ctx, spec.sub, x0, 52, UI(400, 11), look.sub)
  text(ctx, spec.big, w - 22, 38, DISPLAY(600, 26), look.ink, 'right', -0.6)
  text(ctx, spec.delta, w - 22, 56, UI(600, 11), look.accent, 'right')
  // Axes.
  const gx0 = 52
  const gx1 = w - 22
  const gy0 = h - 40
  const gy1 = 86
  spec.y.forEach((lab, i) => {
    const y = gy0 - ((gy0 - gy1) * i) / (spec.y.length - 1)
    rule(ctx, gx0, y, gx1, i === 0 ? '#d9dbe0' : look.hair, i === 0 ? [] : [3, 3])
    text(ctx, lab, gx0 - 10, y + 4, UI(400, 10), look.faint, 'right')
  })
  spec.x.forEach((lab, i) => {
    const x = gx0 + ((gx1 - gx0) * i) / (spec.x.length - 1)
    text(ctx, lab, x, gy0 + 20, UI(400, 10), look.faint, i === 0 ? 'left' : i === spec.x.length - 1 ? 'right' : 'center')
  })
  const pts = (data: number[]) => data.map((k, i): [number, number] => [gx0 + ((gx1 - gx0) * i) / (data.length - 1), gy0 - (gy0 - gy1) * k])
  if (spec.b) {
    ctx.strokeStyle = look.faint
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 4])
    ctx.stroke(smoothPath(pts(spec.b)))
    ctx.setLineDash([])
  }
  const A = pts(spec.a)
  const area = smoothPath(A)
  area.lineTo(gx1, gy0)
  area.lineTo(gx0, gy0)
  area.closePath()
  const g = ctx.createLinearGradient(0, gy1, 0, gy0)
  g.addColorStop(0, mixHex(look.accent, '#ffffff', 0.8))
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fill(area)
  ctx.strokeStyle = look.accent
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.stroke(smoothPath(A))
  // The hover: a point gliding along the line, with its value.
  const f = 0.62 + 0.26 * wave(t, 1)
  const fi = f * (spec.a.length - 1)
  const i0 = Math.floor(fi)
  const k = spec.a[i0] + (spec.a[Math.min(i0 + 1, spec.a.length - 1)] - spec.a[i0]) * (fi - i0)
  const hx = gx0 + (gx1 - gx0) * f
  const hy = gy0 - (gy0 - gy1) * k
  ctx.strokeStyle = look.hair
  ctx.beginPath()
  ctx.moveTo(hx, gy1 - 6)
  ctx.lineTo(hx, gy0)
  ctx.stroke()
  dot(ctx, hx, hy, 5.5, '#ffffff')
  dot(ctx, hx, hy, 3.5, look.accent)
  const label = spec.fmt(k)
  const lw = width(ctx, label, UI(600, 11)) + 16
  const lx = Math.min(gx1 - lw, Math.max(gx0, hx - lw / 2))
  pill(ctx, lx, hy - 34, lw, 22, look.ink)
  text(ctx, label, lx + lw / 2, hy - 19, UI(600, 11), '#ffffff', 'center')
}

/* --- ranked bars */

function hbars(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, 0, 0, w, h, look)
  const x0 = 22
  text(ctx, 'Top pages', x0, 34, UI(600, 13), look.ink)
  text(ctx, 'Views, this week', w - 22, 34, UI(400, 11), look.sub, 'right')
  const rows: [string, number][] = [
    ['/today', 4210],
    ['/week', 2980],
    ['/streaks', 1940],
    ['/settings', 640],
    ['/sign-in', 410],
  ]
  const max = rows[0][1]
  const bw = w - 44
  rows.forEach(([path, n], i) => {
    const y = 66 + i * 36
    ctx.fillStyle = i === 0 ? look.tint2 : look.tint
    ctx.beginPath()
    roundRect(ctx, x0, y - 4, (bw * n) / max, 26, 6)
    ctx.fill()
    text(ctx, path, x0 + 10, y + 13, MONO(500, 11.5), look.ink)
    text(ctx, n.toLocaleString('en-GB'), w - 30, y + 13, UI(500, 11.5), i === 0 ? look.accent : look.sub, 'right')
  })
}

/* --- a donut and its legend */

function donut(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  panel(ctx, 0, 0, w, h, look)
  const parts: [string, number][] =
    v === 'platforms'
      ? [
          ['Android', 58],
          ['iOS', 31],
          ['Web', 11],
        ]
      : [
          ['Equities', 60],
          ['Bonds', 32],
          ['Cash', 8],
        ]
  const cols = [look.accent, mixHex(look.accent, '#ffffff', 0.55), look.hair]
  const cx = 110
  const cy = h / 2 + 6
  const R = 72
  let a = -Math.PI / 2
  parts.forEach(([, p], i) => {
    const b = a + (p / 100) * TAU
    ctx.strokeStyle = cols[i]
    ctx.lineWidth = 22
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.arc(cx, cy, R - 11, a + 0.02, b - 0.02)
    ctx.stroke()
    a = b
  })
  text(ctx, v === 'platforms' ? '48.2k' : '60/40', cx, cy + 4, DISPLAY(600, 22), look.ink, 'center', -0.4)
  text(ctx, v === 'platforms' ? 'users' : 'balanced', cx, cy + 20, UI(400, 10), look.sub, 'center')
  const lx = 214
  text(ctx, v === 'platforms' ? 'Users by platform' : 'Allocation', lx, 52, UI(600, 13), look.ink)
  parts.forEach(([name, p], i) => {
    const y = 92 + i * 34
    dot(ctx, lx + 5, y - 4, 5, cols[i] === look.hair ? '#d4d6db' : cols[i])
    text(ctx, name, lx + 18, y, UI(500, 12), look.ink)
    text(ctx, `${p}%`, w - 24, y, UI(500, 12), look.sub, 'right')
    if (i < parts.length - 1) rule(ctx, lx, y + 14, w - 24, look.hair)
  })
}

/* --- a document */

function doc(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  panel(ctx, 0, 0, w, h, look)
  const x0 = 26
  const commentary = v === 'commentary'
  text(ctx, commentary ? 'WEEKLY COMMENTARY' : 'DESIGN NOTES', x0, 40, UI(600, 10), look.accent, 'left', 1)
  const title = commentary ? ['Rates stay higher', 'for longer'] : ['Weather app,', 'first pass']
  title.forEach((s, i) => text(ctx, s, x0, 76 + i * 28, DISPLAY(600, 25), look.ink, 'left', -0.6))
  const body = commentary
    ? ['Inflation is cooling, but not fast enough', 'for quick cuts. We stay overweight short-', 'term bonds and add to quality stocks.']
    : ['The temperature is the hero, nothing else', 'competes with it. The hourly strip scrolls', 'sideways; rain gets the only colour.']
  body.forEach((s, i) => text(ctx, s, x0, 146 + i * 19, UI(400, 12), look.sub))
  rule(ctx, x0, h - 62, w - 26, look.hair)
  if (commentary) {
    text(ctx, 'Investment Institute', x0, h - 34, UI(500, 11), look.ink)
    text(ctx, '4 min read', w - 26, h - 34, UI(400, 11), look.sub, 'right')
  } else {
    const items = ['Hourly strip', 'Big number', 'Week view']
    items.forEach((s, i) => {
      check(ctx, x0 + 7 + i * 100, h - 38, 7, look, i < 2)
      text(ctx, s, x0 + 20 + i * 100, h - 34, UI(500, 11), look.ink)
    })
  }
}

/* --- a table */

function table(ctx: Ctx, w: number, h: number, look: Look) {
  panel(ctx, 0, 0, w, h, look)
  const x0 = 22
  text(ctx, 'Model portfolio', x0, 36, UI(600, 13), look.ink)
  text(ctx, 'As of 30 Nov', w - 22, 36, UI(400, 11), look.sub, 'right')
  const cols = [x0, w - 140, w - 22]
  const head = ['Asset', 'Weight', 'This year']
  head.forEach((s, i) => text(ctx, s, cols[i], 70, UI(500, 10.5), look.faint, i === 0 ? 'left' : 'right'))
  rule(ctx, x0, 80, w - 22, look.hair)
  const rows: [string, string, string][] = [
    ['US stocks', '42.0%', '+14.2%'],
    ['World stocks', '18.0%', '+9.1%'],
    ['Government bonds', '22.0%', '+2.4%'],
    ['Corporate bonds', '10.0%', '+4.8%'],
    ['Cash', '8.0%', '+4.1%'],
  ]
  rows.forEach(([a, b, d], i) => {
    const y = 106 + i * 33
    text(ctx, a, cols[0], y, UI(500, 12), look.ink)
    text(ctx, b, cols[1], y, UI(400, 12), look.ink, 'right')
    text(ctx, d, cols[2], y, UI(500, 12), i === 0 ? look.accent : look.sub, 'right')
    if (i < rows.length - 1) rule(ctx, x0, y + 13, w - 22, look.hair)
  })
}

/* --- a report's cover */

function cover(ctx: Ctx, w: number, h: number, look: Look, v: string) {
  const outlook = v === 'outlook'
  const bg = outlook ? look.ink : '#ffffff'
  const fg = outlook ? '#ffffff' : look.ink
  panel(ctx, 0, 0, w, h, look, bg, 6)
  const x0 = 24
  text(ctx, outlook ? 'INVESTMENT INSTITUTE' : 'INCOME', x0, 40, UI(600, 9.5), outlook ? 'rgba(255,255,255,0.6)' : look.sub, 'left', 1.2)
  rule(ctx, x0, 54, w - 24, outlook ? 'rgba(255,255,255,0.22)' : look.hair)
  const title = outlook ? ['2027', 'Global', 'Outlook'] : ['Income,', 'again']
  title.forEach((s, i) => text(ctx, s, x0 - 2, 112 + i * 46, DISPLAY(600, 46), fg, 'left', -1.6))
  // The cover's one graphic: a rising line of bars.
  const n = 9
  const gx = x0
  const gw = w - 48
  const base = h - 62
  for (let i = 0; i < n; i++) {
    const bh = 18 + i * i * 1.6
    ctx.fillStyle = outlook ? (i === n - 1 ? '#ffffff' : 'rgba(255,255,255,0.28)') : i === n - 1 ? look.accent : look.hair
    ctx.fillRect(gx + (i * gw) / n, base - bh, gw / n - 5, bh)
  }
  text(ctx, outlook ? 'December 2026' : 'Bonds in a higher-rate world', x0, h - 30, UI(500, 11), outlook ? 'rgba(255,255,255,0.7)' : look.sub)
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
