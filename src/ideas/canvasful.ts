/**
 * Idea 2 · A canvas full of their work.
 *
 * tldraw's canvas, with plus-shaped marks instead of dots (Sakshi: "although
 * tldraw doesn't have that, it's fine"), in the customer's colour or grey, filled
 * with what this customer would really put on it (`fakeui.ts`). The canvas moves
 * for 2 s, rests on the welcome for 4 s with the things around it peeking in at the
 * edges, and moves on for 2 s. The last frame is the first.
 *
 * Round 2, from her notes on round 1: each company's own work instead of the same
 * generic cards; white cards with real contrast on any canvas; fewer, smaller
 * things with air between them and three sizes, so something leads; tldraw's
 * comments instead of sticky notes; the canvas dragged by tldraw's hand cursor
 * and gliding to a stop, as in her stamps reference, instead of quick eased hops;
 * and the welcome as the logo, big, with "Welcome to tldraw" smaller underneath.
 *
 * The canvas repeats exactly once per loop: it is periodic along the camera's
 * path, so after 8 s the camera has moved one period and the view is the first
 * frame again. World units: 1 = one `u` (u = short side / 1080); zoom stays 1.
 */
import type { PreparedLogo } from '../lib/logo'
import { TL, TOOL, idOf, logoAt, logoTinted, madeWith, memo, rgbToHex, rng, hash, toolbar, type Ctx } from '../lab/kit'
import { LOOP, multiValue, pointerMove, throwPan, throwRelease, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { NATURAL, cardsFor, drawCard, drawComment, lookFor, profileFor, readableOn, type Card, type Category } from './fakeui'
import { handCursor } from './guides'

export const canvasful: Idea = {
  id: 'canvas',
  title: 'A canvas full of their work',
  note: 'what is it that this company is going to put in the canvas? … images, text, graphs … it’ll start moving on tldraw’s canvas',
  summary:
    'tldraw’s canvas with plus marks, full of what this customer would put on it: Replit’s apps, prompts, code and traffic; Google’s app screens and design notes; BlackRock’s outlook, portfolio and charts, with a few tldraw comments on them. tldraw’s hand drags the canvas and lets it glide, it rests 4 s on their logo with “Welcome to tldraw” underneath, then it’s dragged on; the last frame is the first.',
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
    {
      id: 'welcome',
      label: 'Welcome to tldraw',
      options: [
        { id: 'hand', label: 'tldraw’s handwriting' },
        { id: 'haas', label: 'Neue Haas' },
      ],
    },
  ],
  draw,
}

/* ---------------------------------------------------------------- the loop */

/** Her timing: 2 s in, 4 s on the welcome, 2 s out. */
const HOLD: [number, number] = [2, 6]
/** The canvas grid: plus marks every G. */
const G = 90
const PLUS = 7
/**
 * The drags, as [hand presses, canvas comes to rest], in seconds from the loop's
 * start (past 8 is the next loop's start). Many: two drags back to back. One at a
 * time: one drag to the thing, a rest on it, one drag to the next welcome.
 */
const DRAGS: Record<string, [number, number][]> = {
  many: [
    [6.0, 8.05],
    [8.05, 10],
  ],
  one: [
    [6.0, 7.6],
    [8.4, 10],
  ],
}
/** How long the hand pulls before it lets go (it lets go 60% through), and the glide after it. */
const STROKE = 1.05
const GLIDE_TAU = 0.3

/* ---------------------------------------------------------------- the world */

interface Item {
  x: number
  y: number
  w: number
  h: number
  card: Card
  /** A tldraw comment on it: which of the company's three, and whether its preview is open. */
  comment: number
  open: boolean
}

interface Lockup {
  /** The logo's box and the line's baseline, relative to the lockup's centre. */
  logo: [number, number, number, number]
  line: [number, number]
  font: number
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

const LINE = 'Welcome to tldraw'

function lineFont(px: number, hand: boolean) {
  return hand ? `600 ${px}px 'Shantell Sans', cursive` : `500 ${px}px 'Neue Haas Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`
}

let scratch: CanvasRenderingContext2D | null = null
function measure(text: string, font: string): number {
  scratch ??= document.createElement('canvas').getContext('2d')!
  scratch.font = font
  return scratch.measureText(text).width
}

/** The logo, big, and "Welcome to tldraw" centred underneath it, smaller. */
function lockup(logo: PreparedLogo, Wu: number, Hu: number, hand: boolean): Lockup {
  const aspect = logo.width / logo.height
  const lw = Math.min(Wu * 0.34, Hu * 0.2 * aspect)
  const lh = lw / aspect
  const font = Math.round(Math.min(Hu, Wu * 1.2) * (hand ? 0.042 : 0.038))
  const gap = font * (hand ? 1.05 : 1.15)
  const tw = measure(LINE, lineFont(font, hand))
  const h = lh + gap + font * 0.75
  return { logo: [-lw / 2, -h / 2, lw, lh], line: [0, h / 2], font, w: Math.max(lw, tw), h }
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
  const key = `canvas:${idOf(logo)}:${W}x${H}:${knobs.layout}:${knobs.content}:${knobs.welcome}:${name}`
  return memo(key, () => {
    const u = Math.min(W, H) / 1080
    const Wu = W / u
    const Hu = H / u
    const lock = lockup(logo, Wu, Hu, knobs.welcome !== 'haas')
    const cats = multiValue(knobs.content).filter((c) => ['images', 'text', 'graphs'].includes(c)) as Category[]
    const cards = cardsFor(name, cats)
    const r = rng(hash(`${name}:${knobs.layout}:${knobs.content}`))
    return knobs.layout === 'many' ? many(Wu, Hu, lock, cards, r) : one(Wu, Hu, lock, cards)
  })
}

/**
 * Many, all over: things in three sizes on the grid, never closer than one cell,
 * with gaps left now and then; a clearing where the welcome sits.
 */
function many(Wu: number, Hu: number, lock: Lockup, cards: Card[], r: () => number): World {
  // The path runs at 30°: long enough that the welcome is out of frame halfway.
  const th = Math.PI / 6
  const need = Math.min((Wu / 2 + lock.w / 2 + G) / Math.cos(th), (Hu / 2 + lock.h / 2 + G) / Math.sin(th)) * 2
  const Pc: [number, number] = [Math.round((need * Math.cos(th)) / G), Math.round((need * Math.sin(th)) / G)]
  const Qc: [number, number] = [2 * Pc[1], -2 * Pc[0]]
  const canon = lattice(Pc, Qc)
  const used = new Set<string>()
  const k = (i: number, j: number) => canon(i, j).join(',')

  // The clearing: the welcome, with the things round it peeking in at the frame's edges.
  const cx = Math.max(lock.w / 2 + G, Wu * 0.36)
  const cy = Math.max(lock.h / 2 + G, Hu * 0.32)
  for (let j = Math.floor(-cy / G); j < Math.ceil(cy / G); j++) for (let i = Math.floor(-cx / G); i < Math.ceil(cx / G); i++) used.add(k(i, j))

  // Three sizes, in UI px to world units: one big thing, then small and middling ones round it.
  const TIERS = [0.78, 0.44, 0.58, 0.44, 0.44, 0.58]
  const corners = [
    [0, 0],
    [Pc[0], Pc[1]],
    [Qc[0], Qc[1]],
    [Pc[0] + Qc[0], Pc[1] + Qc[1]],
  ]
  const [i0, i1] = [Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0]))]
  const [j0, j1] = [Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1]))]
  const items: Item[] = []
  const at: [number, number, Card][] = []
  let placed = 0
  // The same thing never sits near itself: pick the one whose nearest twin (on this tile or a copy of it) is farthest.
  const farthest = (i: number, j: number): Card[] => {
    const far = (card: Card) => {
      let d = Infinity
      for (const [pi, pj, c] of at) {
        if (c !== card) continue
        for (let pa = -1; pa <= 1; pa++) for (let qb = -1; qb <= 1; qb++) d = Math.min(d, Math.hypot(i - pi - pa * Pc[0] - qb * Qc[0], j - pj - pa * Pc[1] - qb * Qc[1]))
      }
      return d
    }
    return cards.map((c, n) => [c, far(c) - n * 1e-6] as const).sort((a, b) => b[1] - a[1]).map(([c]) => c)
  }
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const [ci, cj] = canon(i, j)
      if (ci !== i || cj !== j || used.has(`${i},${j}`)) continue
      if (r() < 0.3) continue // air, now and then
      let done = false
      const order = farthest(i, j)
      for (let n = 0; n < order.length && !done; n++) {
        const card = order[n]
        const [nw, nh] = NATURAL[card.kind]
        for (const sc of [TIERS[placed % TIERS.length], 0.44]) {
          const cw = Math.ceil((nw * sc) / G)
          const ch = Math.ceil((nh * sc) / G)
          // Free, with a cell of air on every side.
          let free = true
          for (let b = -1; b <= ch && free; b++) for (let a = -1; a <= cw && free; a++) if (used.has(k(i + a, j + b))) free = false
          if (!free) continue
          for (let b = 0; b < ch; b++) for (let a = 0; a < cw; a++) used.add(k(i + a, j + b))
          const c = placed % 4 === 1 ? Math.floor(placed / 4) % 3 : -1
          items.push({ x: i * G, y: j * G, w: nw * sc, h: nh * sc, card, comment: c, open: c >= 0 && placed % 8 === 1 })
          at.push([i, j, card])
          placed++
          done = true
          break
        }
      }
    }
  }
  // The camera moves up and to the left, so the things move down and to the right, as in her references.
  return { P: [-Pc[0] * G, -Pc[1] * G], Q: [Qc[0] * G, Qc[1] * G], items, lock }
}

/**
 * One at a time: one big thing per slot on a wide grid of slots; the camera is
 * dragged diagonally from the welcome to a thing and on to the next welcome. The
 * neighbours peek in at the edges.
 */
function one(Wu: number, Hu: number, lock: Lockup, cards: Card[]): World {
  // As in her Near reference, the one thing fills most of the frame's height.
  let n = 2 * Math.round((0.62 * Hu) / G / 2)
  while (n * G > 0.7 * Wu && n > 2) n -= 2
  const S = n * G
  const sx = Math.max(n + 2, Math.round((Wu / 2 + S / 2 - 0.12 * Wu) / G))
  const sy = Math.max(n + 2, Math.round((Hu / 2 + S / 2 - 0.12 * Hu) / G))
  const besideFree = sx * G - S / 2 < lock.w / 2 + G * 0.6
  // Slots repeat every 2 along the diagonal (welcome, thing, welcome) and every 5 along the other.
  const Ps: [number, number] = [2, 2]
  const Qs: [number, number] = [5, -5]
  const canon = lattice(Ps, Qs)
  const items: Item[] = []
  const seen = new Set<string>()
  // Each slot's thing differs from its eight neighbours' (and from the one the camera rests on).
  const given = new Map<string, number>()
  const pickFor = (ca: number, cb: number): number => {
    const m = cards.length
    const near = new Set<number>()
    for (let db = -1; db <= 1; db++)
      for (let da = -1; da <= 1; da++) {
        const g = given.get(canon(ca + da, cb + db).join(','))
        if (g !== undefined) near.add(g)
      }
    for (let n = 0; n < m; n++) {
      const c = (((ca + 2 * cb + n) % m) + m) % m
      if (!near.has(c)) return c
    }
    return (((ca + 2 * cb) % m) + m) % m
  }
  for (let b = -8; b <= 8; b++) {
    for (let a = -8; a <= 8; a++) {
      const [ca, cb] = canon(a, b)
      const key = `${ca},${cb}`
      if (seen.has(key)) continue
      seen.add(key)
      if (ca === 0 && cb === 0) continue
      if (besideFree) {
        const [ka, kb] = canon(ca - 1, cb)
        if (kb === 0 && ka === 0) continue
        const [la, lb] = canon(ca + 1, cb)
        if (lb === 0 && la === 0) continue
      }
      const ci = pickFor(ca, cb)
      given.set(key, ci)
      const card = cards[ci]
      // The thing the camera rests on gets the open comment.
      const main = ca === 1 && cb === 1
      items.push({ x: ca * sx * G - S / 2, y: cb * sy * G - S / 2, w: S, h: S, card, comment: main ? 0 : -1, open: main })
    }
  }
  return { P: [-2 * sx * G, -2 * sy * G], Q: [Qs[0] * sx * G, Qs[1] * sy * G], items, lock }
}

/* ---------------------------------------------------------------- the drag */

/** Loop time (0 – 8) to drag time: the drags run from 6 s to the next loop's 2 s. */
const dragTime = (t: number) => (t < HOLD[0] ? t + LOOP : t)

/** How far along the loop's path the camera is: 0 on the welcome, 1 on the next one. */
function travel(t: number, layout: string): number {
  if (t >= HOLD[0] && t <= HOLD[1]) return 0
  const tau = dragTime(t)
  const drags = DRAGS[layout] ?? DRAGS.many
  return drags.reduce((f, [a, b]) => f + throwPan(tau, a, STROKE, b, GLIDE_TAU) / drags.length, 0)
}

/**
 * tldraw's hand: it comes in, presses (the hand closes), pulls the canvas with it,
 * lets go and drifts a little as hands do, then goes back for the next drag or
 * leaves. Screen px; null while it's away.
 */
function hand(t: number, W: number, H: number, u: number, P: [number, number], layout: string): { x: number; y: number; closed: boolean } | null {
  const tau = dragTime(t)
  const drags = DRAGS[layout] ?? DRAGS.many
  const N = drags.length
  const grabs: [number, number][] = [
    [W * 0.34, H * 0.32],
    [W * 0.3, H * 0.28],
  ]
  const away: [number, number] = [W + 60 * u, H * 0.78]
  // The canvas moves the opposite way to the camera, and the pressed hand moves with it.
  const shift = (i: number, s: number): [number, number] => {
    const g = throwPan(s, drags[i][0], STROKE, drags[i][1], GLIDE_TAU) / N
    return [-P[0] * g * u, -P[1] * g * u]
  }
  const ends: [number, number][] = []
  for (let i = 0; i < N; i++) {
    const [s] = drags[i]
    const rel = throwRelease(s, STROKE)
    const g0 = grabs[i % grabs.length]
    const at = (x: number): [number, number] => {
      const d = shift(i, x)
      return [g0[0] + d[0], g0[1] + d[1]]
    }
    const R = at(rel)
    const R0 = at(rel - 0.01)
    const v: [number, number] = [(R[0] - R0[0]) / 0.01, (R[1] - R0[1]) / 0.01]
    const tH = 0.09
    const drift = (x: number): [number, number] => {
      const e = tH * (1 - Math.exp(-Math.max(0, x - rel) / tH))
      return [R[0] + v[0] * e, R[1] + v[1] * e]
    }
    ends.push(drift(rel + 0.3))
    const prevEnd = i === 0 ? away : ends[i - 1]
    const prevRel = i === 0 ? -Infinity : throwRelease(drags[i - 1][0], STROKE) + 0.3
    const moveFrom = Math.max(prevRel, s - 0.85)
    if (i === 0 && tau < moveFrom) return null
    if (tau < moveFrom) {
      const p = ends[i - 1]
      return { x: p[0], y: p[1], closed: false }
    }
    if (tau < s) {
      const [x, y] = pointerMove(tau, moveFrom, s, prevEnd, g0, -0.1)
      return { x, y, closed: false }
    }
    if (tau <= rel) {
      const [x, y] = at(tau)
      return { x, y, closed: true }
    }
    if (tau <= rel + 0.3) {
      const [x, y] = drift(tau)
      return { x, y, closed: false }
    }
    if (i === N - 1) {
      const leave = rel + 1.1
      if (tau >= leave) return null
      const [x, y] = pointerMove(tau, rel + 0.3, leave, ends[i], away, 0.1)
      return { x, y, closed: false }
    }
  }
  return null
}

/* ---------------------------------------------------------------- colour */

/** The logo's colour: its main brand colour, or its own colour when it has none (BlackRock's black). */
function logoColour(logo: PreparedLogo): string {
  return logo.brandColors[0] ?? rgbToHex(...logo.averageColor)
}

const COMMENTERS = [TL.violet, TL.green, TL.blue]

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
    chrome(ctx, W, H, u, false)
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

  // The canvas's marks: plus-shaped, on every grid point, in the canvas's own ink.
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
  ctx.strokeStyle = onBrand ? withAlpha(ink, ink === '#ffffff' ? 0.3 : 0.18) : 'rgba(29,29,29,0.16)'
  ctx.stroke(marks)

  // The things, and their copies one period away, wherever the frame can see them.
  const look = lookFor(brand, onBrand)
  const comments: [number, number, Item][] = []
  for (let pa = -3; pa <= 2; pa++) {
    for (let qb = -2; qb <= 2; qb++) {
      const ox = pa * wd.P[0] + qb * wd.Q[0]
      const oy = pa * wd.P[1] + qb * wd.Q[1]
      for (const it of wd.items) {
        const x = it.x + ox
        const y = it.y + oy
        if (x > camX + Wu / 2 + 40 || x + it.w < camX - Wu / 2 - 40 || y > camY + Hu / 2 + 40 || y + it.h < camY - Hu / 2 - 40) continue
        drawCard(ctx, it.card, sx(x), sy(y), it.w * u, it.h * u, look, t)
        if (it.comment >= 0) comments.push([x, y, it])
      }
      const L = wd.lock
      if (Math.abs(ox - camX) < Wu / 2 + L.w / 2 && Math.abs(oy - camY) < Hu / 2 + L.h / 2) drawLockup(ctx, logo, L, sx(ox), sy(oy), u, ink, onBrand, knobs.welcome !== 'haas')
    }
  }

  // tldraw's comments sit above the shapes, as its overlay does.
  const said = profileFor(env.name).comments
  for (const [x, y, it] of comments) {
    const [nw, nh] = NATURAL[it.card.kind]
    const s = Math.min(it.w / nw, it.h / nh)
    const cw = nw * s
    const ch = nh * s
    const left = x + (it.w - cw) / 2
    const top = y + (it.h - ch) / 2
    const [who, words, when] = said[it.comment % said.length]
    drawComment(ctx, sx(left + cw * 0.86), sy(top + Math.min(ch * 0.22, 70)), u, who, words, when, COMMENTERS[it.comment % COMMENTERS.length], it.open)
  }

  const h = hand(t, W, H, u, wd.P, knobs.layout)
  chrome(ctx, W, H, u, !!h)
  if (h) handCursor(ctx, h.x, h.y, u * 1.15, h.closed)
}

function withAlpha(hex: string, a: number): string {
  const v = parseInt(hex.slice(1), 16)
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`
}

function drawLockup(ctx: Ctx, logo: PreparedLogo, L: Lockup, x: number, y: number, u: number, color: string, tint: boolean, handFont: boolean) {
  ctx.save()
  const [lx, ly, lw, lh] = L.logo
  const pw = Math.round(lw * u)
  const ph = Math.round(lh * u)
  const img = tint ? logoTinted(logo, pw, ph, color) : logoAt(logo, pw, ph)
  ctx.drawImage(img, Math.round(x + lx * u), Math.round(y + ly * u))
  ctx.font = lineFont(L.font * u, handFont)
  ctx.letterSpacing = handFont ? '0px' : `${-0.01 * L.font * u}px`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(LINE, x + L.line[0] * u, y + L.line[1] * u)
  ctx.restore()
}

/** tldraw's interface: its toolbar, kept small (the hand tool on while the hand drags), and the "Made with tldraw" badge. */
function chrome(ctx: Ctx, W: number, H: number, u: number, handOn: boolean) {
  toolbar(ctx, W / 2, H - 16 * u, u * 0.62, handOn ? TOOL.hand : TOOL.select)
  madeWith(ctx, W - 18 * u, H - 18 * u, u * 0.78)
}
