/**
 * Idea 2 · A canvas full of their work.
 *
 * tldraw's canvas, with plus-shaped marks instead of dots (Sakshi: "although
 * tldraw doesn't have that, it's fine"), in the customer's colour or grey, filled
 * with the kind of things this customer would put on it: fake UI made of images,
 * text and graphs (`fakeui.ts`). The canvas moves diagonally for 2 s, stops on
 * "Welcome [their logo] to tldraw" for 4 s with the things around it peeking in at
 * the edges, and moves on for 2 s. The last frame is the first.
 *
 * Two layouts, her two ways: one thing at a time (each big, the canvas hopping from
 * one to the next with tldraw's own camera move) or many, all over (a loose grid
 * of things, the canvas thrown and gliding with tldraw's own friction).
 *
 * The canvas repeats exactly once per loop: it is periodic along the camera's
 * path, so after 8 s the camera has moved one period and the view is the first
 * frame again. World units: 1 = one `u` (u = short side / 1080); zoom stays 1.
 */
import type { PreparedLogo } from '../lib/logo'
import { TL, TOOL, idOf, logoAt, logoTinted, madeWith, memo, rgbToHex, rng, hash, seg, toolbar, type Ctx } from '../lab/kit'
import { LOOP, multiValue, throwPan, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { CATEGORIES, SIZES, contrast, drawItem, lookFor, readableOn, type Category, type Kind, type Look } from './fakeui'

export const canvasful: Idea = {
  id: 'canvas',
  title: 'A canvas full of their work',
  note: 'what is it that this company is going to put in the canvas? … images, text, graphs … it’ll start moving on tldraw’s canvas',
  summary:
    'tldraw’s canvas with plus marks, full of the things this customer would put on it: images, text and graphs as fake UI. It moves diagonally for 2 s, stops on “Welcome [logo] to tldraw” for 4 s with the things around it peeking in, then moves on; the last frame is the first. One thing at a time hops from item to item with tldraw’s own camera move; many, all over, is thrown and glides with tldraw’s own friction.',
  knobs: [
    { id: 'layout', label: 'Layout', options: [{ id: 'one', label: 'One at a time' }, { id: 'many', label: 'Many, all over' }] },
    {
      id: 'content',
      label: 'On the canvas',
      multi: true,
      options: [
        { id: 'images', label: 'Images' },
        { id: 'text', label: 'Text' },
        { id: 'graphs', label: 'Graphs' },
      ],
    },
    { id: 'canvas', label: 'Canvas', options: [{ id: 'logo', label: 'Logo’s colour' }, { id: 'grey', label: 'Grey' }] },
  ],
  draw,
}

/* ---------------------------------------------------------------- the loop */

/** Her timing: 2 s in, 4 s on the welcome, 2 s out. */
const HOLD: [number, number] = [2, 6]
/** The canvas grid: plus marks every G, things snapped to it with a gutter between. */
const G = 90
const GUTTER = 24
const PLUS = 7
/** One at a time: tldraw's camera move (`animationMediumMs`, ease in-out cubic). */
const HOP = 0.32
const HOPS = 4
/** Many: a throw (the hand's stroke, then tldraw's glide) for each half of the way. */
const STROKE = 0.62
const THROWS: [number, number][] = [
  [HOLD[1], LOOP + 0.05],
  [LOOP + 0.05, LOOP + HOLD[0]],
]

/* ---------------------------------------------------------------- the world */

interface Item {
  x: number
  y: number
  w: number
  h: number
  kind: Kind
  seed: number
  /** Screen px per UI px of the fake UI. */
  s: number
  /** Its place among things of its kind, which picks its words: neighbours never repeat. */
  n: number
}

interface Lockup {
  font: number
  cap: number
  stacked: boolean
  /** Left edges and baselines, relative to the lockup's centre. */
  welcome: [number, number]
  to: [number, number]
  logo: [number, number, number, number]
  w: number
  h: number
}

interface World {
  /** Camera travel per loop (world units); the content moves the other way. */
  P: [number, number]
  /** The second period, far off the path, so the canvas is a finite tile. */
  Q: [number, number]
  items: Item[]
  lock: Lockup
}

const WORDS = { welcome: 'Welcome', to: 'to tldraw' }

function fontFor(px: number) {
  return `500 ${px}px 'Neue Haas Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`
}

let scratch: CanvasRenderingContext2D | null = null
function measure(text: string, px: number): number {
  scratch ??= document.createElement('canvas').getContext('2d')!
  scratch.font = fontFor(px)
  scratch.letterSpacing = `${-0.02 * px}px`
  return scratch.measureText(text).width
}
function capHeight(px: number): number {
  scratch ??= document.createElement('canvas').getContext('2d')!
  scratch.font = fontFor(px)
  scratch.letterSpacing = '0px'
  return scratch.measureText('H').actualBoundingBoxAscent
}

/** "Welcome [logo] to tldraw" on one line, or stacked when one line won't fit. */
function lockup(logo: PreparedLogo, Wu: number): Lockup {
  const aspect = logo.width / logo.height
  const maxW = Wu * 0.8
  const build = (font: number, stacked: boolean): Lockup => {
    const cap = capHeight(font)
    const gap = font * 0.3
    const ww = measure(WORDS.welcome, font)
    const tw = measure(WORDS.to, font)
    // A wordmark reads as a word at about 1.25 cap heights; a square mark needs more.
    const lh = cap * Math.min(stacked ? 2.4 : 2.1, Math.max(stacked ? 1.3 : 1.1, (stacked ? 2.6 : 2.3) / Math.sqrt(aspect)))
    const lw = lh * aspect
    if (!stacked) {
      const w = ww + gap + lw + gap + tw
      const x0 = -w / 2
      const base = cap / 2
      return {
        font,
        cap,
        stacked,
        welcome: [x0, base],
        logo: [x0 + ww + gap, -lh / 2, lw, lh],
        to: [x0 + ww + gap + lw + gap, base],
        w,
        h: Math.max(cap, lh),
      }
    }
    const lead = font * 0.32
    const w = Math.max(ww, tw, lw)
    const h = cap + lead + lh + lead + cap
    const x0 = -w / 2
    const y0 = -h / 2
    return {
      font,
      cap,
      stacked,
      welcome: [x0, y0 + cap],
      logo: [x0, y0 + cap + lead, lw, lh],
      to: [x0, y0 + h],
      w,
      h,
    }
  }
  const font = 96
  let L = build(font, false)
  if (L.w <= maxW) return L
  const k = maxW / L.w
  if (k >= 0.72) return build(font * k, false)
  L = build(font, true)
  return L.w <= maxW ? L : build((font * maxW) / L.w, true)
}

/** The kinds she switched on, in an order that alternates categories. */
function kindsFor(content: string): Kind[] {
  const cats = (multiValue(content).filter((c) => c in CATEGORIES) as Category[]).map((c) => CATEGORIES[c])
  if (!cats.length) return CATEGORIES.graphs
  const out: Kind[] = []
  for (let i = 0; i < 4; i++) for (const list of cats) if (list[i]) out.push(list[i])
  return out
}

/**
 * A lattice of cells periodic in P and Q (both in cells): every cell maps to one
 * canonical cell in the tile, so things placed on the tile repeat seamlessly.
 */
function lattice(P: [number, number], Q: [number, number]) {
  const det = P[0] * Q[1] - P[1] * Q[0]
  return (i: number, j: number): [number, number] => {
    const a = Math.floor((i * Q[1] - j * Q[0]) / det)
    const b = Math.floor((P[0] * j - P[1] * i) / det)
    return [i - a * P[0] - b * Q[0], j - a * P[1] - b * Q[1]]
  }
}

function world(logo: PreparedLogo, W: number, H: number, knobs: KnobValues, name: string): World {
  const key = `canvas:${idOf(logo)}:${W}x${H}:${knobs.layout}:${knobs.content}:${name}`
  return memo(key, () => {
    const u = Math.min(W, H) / 1080
    const Wu = W / u
    const Hu = H / u
    const lock = lockup(logo, Wu)
    const kinds = kindsFor(knobs.content)
    const r = rng(hash(`${name}:${knobs.layout}:${knobs.content}`))
    return knobs.layout === 'many' ? many(Wu, Hu, lock, kinds, r) : one(Wu, Hu, lock, kinds, r)
  })
}

/** Many, all over: a loose grid of things, a clearing where the welcome sits. */
function many(Wu: number, Hu: number, lock: Lockup, kinds: Kind[], r: () => number): World {
  // The path runs at 30°: long enough that the welcome is out of frame halfway.
  const th = Math.PI / 6
  const need = Math.min((Wu / 2 + lock.w / 2 + G) / Math.cos(th), (Hu / 2 + lock.h / 2 + G) / Math.sin(th)) * 2
  const Pc: [number, number] = [Math.round((need * Math.cos(th)) / G), Math.round((need * Math.sin(th)) / G)]
  const Qc: [number, number] = [2 * Pc[1], -2 * Pc[0]]
  const canon = lattice(Pc, Qc)
  const used = new Set<string>()
  const k = (i: number, j: number) => canon(i, j).join(',')

  // The clearing: the welcome with the things round it peeking in at the frame's edges.
  const cx = Math.max(lock.w / 2 + G * 0.75, Wu * 0.33)
  const cy = Math.max(lock.h / 2 + G * 0.75, Hu * 0.3)
  for (let j = Math.floor(-cy / G); j < Math.ceil(cy / G); j++) for (let i = Math.floor(-cx / G); i < Math.ceil(cx / G); i++) used.add(k(i, j))

  // The tile's cells, row by row.
  const corners = [
    [0, 0],
    [Pc[0], Pc[1]],
    [Qc[0], Qc[1]],
    [Pc[0] + Qc[0], Pc[1] + Qc[1]],
  ]
  const [i0, i1] = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0]))]
  const [j0, j1] = [Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1]))]
  const items: Item[] = []
  const count: Partial<Record<Kind, number>> = {}
  let last: Kind | null = null
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const [ci, cj] = canon(i, j)
      if (ci !== i || cj !== j || used.has(`${i},${j}`)) continue
      if (r() < 0.16) continue // a gap now and then, as on a real canvas
      const order = kinds.filter((x) => x !== last)
      const start = Math.floor(r() * order.length)
      let placed = false
      for (let n = 0; n < order.length && !placed; n++) {
        const kind = order[(start + n) % order.length]
        for (const [cw, ch] of SIZES[kind]) {
          let free = true
          for (let b = 0; b < ch && free; b++) for (let a = 0; a < cw && free; a++) if (used.has(k(i + a, j + b))) free = false
          if (!free) continue
          for (let b = 0; b < ch; b++) for (let a = 0; a < cw; a++) used.add(k(i + a, j + b))
          const n = (count[kind] = (count[kind] ?? -1) + 1)
          items.push({ x: i * G + GUTTER / 2, y: j * G + GUTTER / 2, w: cw * G - GUTTER, h: ch * G - GUTTER, kind, seed: Math.floor(r() * 1e9), s: 1, n })
          last = kind
          placed = true
          break
        }
      }
    }
  }
  // The camera moves up and to the left, so the things move down and to the right, as in her references.
  return { P: [-Pc[0] * G, -Pc[1] * G], Q: [Qc[0] * G, Qc[1] * G], items, lock }
}

/**
 * One at a time: big square things on a wide grid of slots, the camera hopping
 * diagonally from slot to slot; the neighbours peek in at the edges.
 */
function one(Wu: number, Hu: number, lock: Lockup, kinds: Kind[], r: () => number): World {
  // An even number of cells, so each thing is centred on a plus mark.
  // As in her Near reference, the one thing fills most of the frame's height.
  let n = 2 * Math.round((0.66 * Hu) / G / 2)
  while (n * G > 0.74 * Wu && n > 2) n -= 2
  const S = n * G
  const sx = Math.max(n + 1, Math.round((Wu / 2 + S / 2 - 0.13 * Wu) / G))
  const sy = Math.max(n + 1, Math.round((Hu / 2 + S / 2 - 0.13 * Hu) / G))
  // The things beside the welcome stay unless they would crowd the words.
  const besideFree = sx * G - S / 2 < lock.w / 2 + G * 0.6
  // Slots repeat every HOPS along the diagonal and every 5 along the other one.
  const Ps: [number, number] = [HOPS, HOPS]
  const Qs: [number, number] = [5, -5]
  const canon = lattice(Ps, Qs)
  const items: Item[] = []
  const seen = new Set<string>()
  const count: Partial<Record<Kind, number>> = {}
  for (let b = -8; b <= 8; b++) {
    for (let a = -8; a <= 8; a++) {
      const [ca, cb] = canon(a, b)
      const key = `${ca},${cb}`
      if (seen.has(key)) continue
      seen.add(key)
      // The welcome's own slot, and the slots beside it, stay clear for the words.
      if (ca === 0 && cb === 0) continue
      if (besideFree) {
        const [ka, kb] = canon(ca - 1, cb)
        if (kb === 0 && ka === 0) continue
        const [la, lb] = canon(ca + 1, cb)
        if (lb === 0 && la === 0) continue
      }
      // (a + 2b) gives every slot a different kind from all eight of its neighbours.
      const kind = kinds[(((ca + 2 * cb) % kinds.length) + kinds.length) % kinds.length]
      const nk = (count[kind] = (count[kind] ?? -1) + 1)
      items.push({
        x: ca * sx * G - S / 2 + GUTTER / 2,
        y: cb * sy * G - S / 2 + GUTTER / 2,
        w: S - GUTTER,
        h: S - GUTTER,
        kind,
        seed: Math.floor(r() * 1e9),
        s: (S - GUTTER) / 300,
        n: nk,
      })
    }
  }
  return {
    P: [-HOPS * sx * G, -HOPS * sy * G],
    Q: [Qs[0] * sx * G, Qs[1] * sy * G],
    items,
    lock,
  }
}

/* ---------------------------------------------------------------- camera */

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** How far along the loop's path the camera is, 0 (on the welcome) to 1 (on the next one). */
function travel(t: number, layout: string): number {
  if (t >= HOLD[0] && t <= HOLD[1]) return 0
  const tau = t < HOLD[0] ? t + LOOP : t
  if (layout === 'many') return THROWS.reduce((f, [a, b]) => f + throwPan(tau, a, STROKE, b) / THROWS.length, 0)
  // One at a time: four hops spread from the end of the hold to the start of the next.
  const span = LOOP - (HOLD[1] - HOLD[0]) - HOP
  let f = 0
  for (let h = 0; h < HOPS; h++) {
    const d = HOLD[1] + (span * h) / (HOPS - 1)
    f += easeInOutCubic(seg(tau, d, d + HOP)) / HOPS
  }
  return f
}

/* ---------------------------------------------------------------- colour */

/** The logo's colour: its main brand colour, or its own colour when it has none (BlackRock's black). */
function logoColour(logo: PreparedLogo): string {
  return logo.brandColors[0] ?? rgbToHex(...logo.averageColor)
}

/* ---------------------------------------------------------------- draw */

function draw(ctx: Ctx, W: number, H: number, p: number, env: IdeaEnv) {
  const t = (((p % 1) + 1) % 1) * LOOP
  const u = Math.min(W, H) / 1080
  const knobs = env.knobs
  const logo = env.logo
  const brand = logo ? logoColour(logo) : TL.black
  const onBrand = knobs.canvas !== 'grey'
  const bg = onBrand ? brand : TL.canvas
  const ink = onBrand ? readableOn(bg) : TL.black

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  if (!logo) {
    chrome(ctx, W, H, u)
    return
  }

  const wd = world(logo, W, H, knobs, env.name)
  const f = travel(t, knobs.layout)
  const camX = wd.P[0] * f
  const camY = wd.P[1] * f
  const sx = (x: number) => W / 2 + (x - camX) * u
  const sy = (y: number) => H / 2 + (y - camY) * u
  const Wu = W / u
  const Hu = H / u

  // The canvas's marks: plus-shaped, on every grid point, moving with the canvas.
  const marks = new Path2D()
  const a = PLUS * u
  for (let j = Math.floor((camY - Hu / 2) / G); j <= Math.ceil((camY + Hu / 2) / G); j++) {
    for (let i = Math.floor((camX - Wu / 2) / G); i <= Math.ceil((camX + Wu / 2) / G); i++) {
      const x = sx(i * G)
      const y = sy(j * G)
      marks.moveTo(x - a, y)
      marks.lineTo(x + a, y)
      marks.moveTo(x, y - a)
      marks.lineTo(x, y + a)
    }
  }
  ctx.lineWidth = Math.max(1, 1.5 * u)
  ctx.lineCap = 'butt'
  ctx.strokeStyle = onBrand ? withAlpha(ink, 0.32) : 'rgba(29,29,29,0.2)'
  ctx.stroke(marks)

  // The things, and their copies one period away, wherever the frame can see them.
  const look: Look = lookFor(brand, !onBrand, onBrand)
  if (onBrand && contrast(brand, '#ffffff') < 1.3) look.hairline = true
  for (let pa = -3; pa <= 2; pa++) {
    for (let qb = -2; qb <= 2; qb++) {
      const ox = pa * wd.P[0] + qb * wd.Q[0]
      const oy = pa * wd.P[1] + qb * wd.Q[1]
      for (const it of wd.items) {
        const x = it.x + ox
        const y = it.y + oy
        if (x > camX + Wu / 2 || x + it.w < camX - Wu / 2 || y > camY + Hu / 2 || y + it.h < camY - Hu / 2) continue
        drawItem(ctx, it.kind, sx(x), sy(y), it.w * u, it.h * u, it.s * u, it.seed, look, it.n)
      }
      // The welcome, on the canvas like everything else.
      const L = wd.lock
      if (Math.abs(ox - camX) < Wu / 2 + L.w / 2 && Math.abs(oy - camY) < Hu / 2 + L.h / 2) drawLockup(ctx, logo, L, sx(ox), sy(oy), u, onBrand ? ink : TL.black, onBrand)
    }
  }

  chrome(ctx, W, H, u)
}

function withAlpha(hex: string, a: number): string {
  const v = parseInt(hex.slice(1), 16)
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`
}

function drawLockup(ctx: Ctx, logo: PreparedLogo, L: Lockup, x: number, y: number, u: number, color: string, tint: boolean) {
  ctx.save()
  ctx.font = fontFor(L.font * u)
  ctx.letterSpacing = `${-0.02 * L.font * u}px`
  ctx.fillStyle = color
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(WORDS.welcome, x + L.welcome[0] * u, y + L.welcome[1] * u)
  ctx.fillText(WORDS.to, x + L.to[0] * u, y + L.to[1] * u)
  const [lx, ly, lw, lh] = L.logo
  const pw = Math.round(lw * u)
  const ph = Math.round(lh * u)
  const img = tint ? logoTinted(logo, pw, ph, color) : logoAt(logo, pw, ph)
  ctx.drawImage(img, Math.round(x + lx * u), Math.round(y + ly * u))
  ctx.restore()
}

/** tldraw's interface: its toolbar, kept small, and the "Made with tldraw" badge. */
function chrome(ctx: Ctx, W: number, H: number, u: number) {
  toolbar(ctx, W / 2, H - 16 * u, u * 0.62, TOOL.select)
  madeWith(ctx, W - 18 * u, H - 18 * u, u * 0.78)
}
