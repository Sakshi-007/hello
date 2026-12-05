/**
 * Idea 2 · A canvas full of their work.
 *
 * tldraw's canvas, with plus-shaped marks instead of dots (Sakshi: "although
 * tldraw doesn't have that, it's fine"), always tldraw's light canvas, filled
 * with skeleton cards of what tldraw's customers put on it (`fakeui.ts`). It plays her
 * flow (round 4): the welcome, full-bleed; the canvas pulls back into a window on
 * tldraw's black, with tldraw's toolbar and style panel hanging off its corners;
 * tldraw's hand drags it to the next welcome; it pushes back in. The last frame is
 * the first.
 *
 * Round 2, from her notes on round 1: each company's own work instead of the same
 * generic cards; white cards with real contrast on any canvas; fewer, smaller
 * things with air between them and three sizes, so something leads; tldraw's
 * comments instead of sticky notes; the canvas dragged by tldraw's hand cursor
 * and gliding to a stop, as in her stamps reference, instead of quick eased hops;
 * and the welcome as the logo, big, with "Welcome to tldraw" smaller underneath.
 *
 * Round 3, from her notes on round 2: no company's own screens ("we can't create
 * our own and present it as Google's UI"), only skeleton fake UI, the kinds of
 * content that repeat most across tldraw's customers; "many" on a clean grid
 * ("a company like Google … they don't like dirty canvases"), not scattered; and
 * more of the cards peeking in round the welcome ("that is not what breathing
 * space means").
 *
 * Round 4, her "try this flow" frame on the board (6 Dec): three pictures, the
 * welcome with tldraw's real toolbar at the bottom; then the canvas as a window on
 * black, about 80% of the frame, showing the cards, the toolbar hanging off its
 * bottom-left corner and the style panel off its top-right; then the welcome again.
 * tldraw's interface (`tlui.ts`) is drawn at her board's size, about 1.5x tldraw's own.
 *
 * The canvas repeats exactly once per loop: it is periodic along the camera's
 * path, so after 8 s the camera has moved one period and the view is the first
 * frame again. World units: 1 = one `u` (u = short side / 1080); zoom stays 1.
 */
import type { PreparedLogo } from '../lib/logo'
import { TL, ease, idOf, lerp, logoAt, logoTinted, memo, rgbToHex, rng, hash, seg, type Ctx } from '../lab/kit'
import { LOOP, minJerk, multiValue, pointerMove, throwPan, throwRelease, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { STYLE_PANEL_W, TOOL, TOOLBAR_WIDTH, madeWith, stylePanel, toolbar } from './tlui'
import { COMMENTS, cardsFor, drawCard, drawComment, lookFor, type Card, type Category } from './fakeui'
import { handCursor } from './guides'

export const canvasful: Idea = {
  id: 'canvas',
  title: 'A canvas full of their work',
  note: 'what is it that this company is going to put in the canvas? … images, text, graphs … it’ll start moving on tldraw’s canvas',
  summary:
    'tldraw’s canvas with plus marks, full of skeleton cards of what tldraw’s customers put on their canvases (AI chats, documents, pictures, plans, videos, app screens, charts, tasks, slides, connected boxes, tables) on tldraw’s light canvas, their accent the logo’s colour, with a few tldraw comments on them. The logo is always black. Many: a clean grid. Her flow: it rests on their logo with “Welcome to tldraw” underneath, full-bleed, with tldraw’s toolbar; the canvas pulls back into a window on tldraw’s black, the toolbar sliding to hang off its bottom-left corner and the style panel arriving over its top-right; tldraw’s hand drags the canvas to the next welcome; it pushes back in. The last frame is the first.',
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
    // Hers (round 3): "an option where I can remove the background … plus thing".
    { id: 'marks', label: 'Plus marks', options: [{ id: 'on', label: 'Show' }, { id: 'off', label: 'Remove' }] },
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

/**
 * Her flow (round 4, the "try this flow" frame on her board): the welcome, full-bleed;
 * the canvas pulls back into a window on tldraw's black, tldraw's toolbar sliding to
 * hang off its bottom-left corner and the style panel arriving over its top-right;
 * tldraw's hand drags the canvas to the next welcome; the window pushes back in.
 * Pull back and push in, as [starts, ends] in seconds. About 3.5 s on the welcome.
 */
const PULL: [number, number] = [1.5, 2.4]
const PUSH: [number, number] = [5.15, 6.05]
/** The window's size when pulled back, as a share of the frame (her frame: about 80%). */
const WINDOW = 0.8
/**
 * Where tldraw's interface hangs off the window, in interface pixels (from her frame):
 * the toolbar's left edge this far outside the window's left edge, its tools' top this
 * far above the window's bottom edge; the style panel this far past the right edge and
 * above the top edge.
 */
const HANG = { toolbarOut: 52, toolbarUp: 8, panelOut: 55, panelUp: 47 }
/** The plus marks' arm. */
const PLUS = 7
/**
 * The drags, as [hand presses, canvas comes to rest], in seconds, all while the
 * canvas is pulled back. Many: two drags back to back. One at a time: one drag to
 * the thing, a rest on it, one drag to the next welcome.
 */
const DRAGS: Record<string, [number, number][]> = {
  many: [
    [2.4, 3.8],
    [3.8, 5.2],
  ],
  one: [
    [2.4, 3.55],
    [4.05, 5.2],
  ],
}
/** How long the hand pulls before it lets go (it lets go 60% through), and the glide after it. */
const STROKE = 1.05
const GLIDE_TAU = 0.3
/** The hand comes in over this long before its first press, and leaves over this long after its last drift. */
const APPROACH = 0.55
const LEAVE = 0.6

/* ---------------------------------------------------------------- the world */

interface Item {
  x: number
  y: number
  w: number
  h: number
  card: Card
  /** Card units per world unit: 1 on the grid; larger when one thing fills the frame. */
  scale: number
  /** A tldraw comment on it: which of the three, and whether its preview is open. */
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
  /** The canvas repeats by these two vectors: its tile. */
  L1: [number, number]
  L2: [number, number]
  /** The plus marks' spacing. */
  mark: number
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

function world(logo: PreparedLogo, W: number, H: number, knobs: KnobValues): World {
  const key = `canvas:${idOf(logo)}:${W}x${H}:${knobs.layout}:${knobs.content}:${knobs.welcome}`
  return memo(key, () => {
    const u = Math.min(W, H) / 1080
    const Wu = W / u
    const Hu = H / u
    const lock = lockup(logo, Wu, Hu, knobs.welcome !== 'haas')
    const cats = multiValue(knobs.content).filter((c) => ['images', 'text', 'graphs'].includes(c)) as Category[]
    const cards = cardsFor(cats)
    const r = rng(hash(`${knobs.layout}:${knobs.content}`))
    return knobs.layout === 'many' ? many(Wu, Hu, lock, cards, r) : one(Wu, Hu, lock, cards)
  })
}

/** The grid for "many": square modules, cards one gutter apart, plus marks where the gutters cross. */
const MODULE = 300
const GUTTER = 60
/** How much of the frame the clearing round the welcome takes, at most; the cards round it peek in. */
const CLEAR: [number, number] = [0.63, 0.58]

/**
 * Many, on a clean grid: square modules, every card one, two or four of them,
 * one gutter apart, edges lined up across the whole canvas. The welcome sits in a
 * clearing of a few modules, so the cards round it peek in. The canvas is a
 * rectangular tile that repeats; the camera crosses one tile diagonally per loop,
 * roughly along the frame's own diagonal.
 */
function many(Wu: number, Hu: number, lock: Lockup, cards: Card[], r: () => number): World {
  const p = MODULE
  const cw = Math.max(Math.ceil((lock.w + 160) / p), Math.floor((Wu * CLEAR[0]) / p))
  const ch = Math.max(Math.ceil((lock.h + 90) / p), Math.floor((Hu * CLEAR[1]) / p))

  // The tile: the smallest whose path runs close to the frame's diagonal and never
  // shows a second welcome (a copy beside the one we leave or reach).
  const A = Wu / 2 + lock.w / 2 + 40
  const B = Hu / 2 + lock.h / 2 + 40
  const diag = Math.atan2(Hu, Wu)
  let NX = 0
  let NY = 0
  let best = Infinity
  for (let nx = cw + 2; nx <= 24; nx++) {
    for (let ny = ch + 2; ny <= 20; ny++) {
      if (A / (nx * p) + B / (ny * p) > 1) continue
      const th = Math.atan2(ny, nx)
      if (th < diag - 0.14 || th > diag + 0.07) continue
      const d = nx * nx + ny * ny
      if (d < best) [best, NX, NY] = [d, nx, ny]
    }
  }
  if (!NX) [NX, NY] = [Math.ceil((2 * A) / p) + 1, Math.ceil((2 * B) / p) + 1]

  const used = new Uint8Array(NX * NY)
  const id = (i: number, j: number) => (((j % NY) + NY) % NY) * NX + (((i % NX) + NX) % NX)
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) used[id(i, j)] = 1
  const fits = (i: number, j: number, sw: number, sh: number) => {
    for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) if (used[id(i + a, j + b)]) return false
    return true
  }

  // The same card never sits near its twin, across the tile's edges too.
  const at: [number, number, Card][] = []
  const torus = (di: number, dj: number) => {
    const x = Math.abs(di) % NX
    const y = Math.abs(dj) % NY
    return Math.hypot(Math.min(x, NX - x), Math.min(y, NY - y))
  }
  // Best first: twins at least four modules apart, then the cards used least, then her switch's order.
  const farthest = (i: number, j: number): Card[] => {
    const far = (card: Card) => at.reduce((d, [pi, pj, c]) => (c === card ? Math.min(d, torus(i - pi, j - pj)) : d), Infinity)
    const used = (card: Card) => at.filter(([, , c]) => c === card).length
    const score = (c: Card, n: number) => Math.min(4, far(c)) * 1000 - used(c) * 10 - n * 0.01
    return cards.map((c, n) => [c, score(c, n)] as const).sort((a, b) => b[1] - a[1]).map(([c]) => c)
  }

  // One big card (four modules) for about every fifteen, so something leads.
  const maxBig = Math.max(1, Math.round((NX * NY - cw * ch) / 15))
  let bigs = 0
  const X0 = (-cw * p) / 2
  const Y0 = (-ch * p) / 2
  const items: Item[] = []
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      if (used[id(i, j)]) continue
      let placed: [Card, number, number] | null = null
      for (const card of farthest(i, j)) {
        for (const [sw, sh] of card.spans) {
          const big = sw * sh > 2
          if (big && (bigs >= maxBig || r() < 0.4)) continue
          if (!fits(i, j, sw, sh)) continue
          placed = [card, sw, sh]
          if (big) bigs++
          break
        }
        if (placed) break
      }
      if (!placed) continue
      const [card, sw, sh] = placed
      for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) used[id(i + a, j + b)] = 1
      at.push([i, j, card])
      const n = items.length
      const comment = n % 5 === 2 ? Math.floor(n / 5) % 3 : -1
      items.push({
        x: X0 + i * p + GUTTER / 2,
        y: Y0 + j * p + GUTTER / 2,
        w: sw * p - GUTTER,
        h: sh * p - GUTTER,
        card,
        scale: 1,
        comment,
        open: comment >= 0 && n % 10 === 2,
      })
    }
  }
  // The camera moves up and to the left, so the things move down and to the right, as in her references.
  return { P: [-NX * p, -NY * p], L1: [NX * p, 0], L2: [0, NY * p], mark: p / 2, items, lock }
}

/** The plus marks for one at a time. */
const G = 90

/**
 * One at a time: one big thing per slot on a wide grid of slots; the camera is
 * dragged diagonally from the welcome to a thing and on to the next welcome. The
 * neighbours peek in at the edges, a fifth of the frame or so.
 */
function one(Wu: number, Hu: number, lock: Lockup, cards: Card[]): World {
  // As in her Near reference, the one thing fills most of the frame's height.
  let n = 2 * Math.round((0.62 * Hu) / G / 2)
  while (n * G > 0.7 * Wu && n > 2) n -= 2
  const S = n * G
  let sx = Math.max(n + 2, Math.round((Wu / 2 + S / 2 - 0.2 * Wu) / G))
  let sy = Math.max(n + 2, Math.round((Hu / 2 + S / 2 - 0.2 * Hu) / G))
  // A neighbour either peeks in properly or stays out, shadow and all: never a sliver at the edge.
  const out = (half: number, s: number) => (half - (s * G - S / 2) > -60 && half - (s * G - S / 2) < 80 ? Math.ceil((half + S / 2 + 60) / G) : s)
  sx = out(Wu / 2, sx)
  sy = out(Hu / 2, sy)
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
      // Its own shape, as big as the slot allows.
      const w = card.aspect >= 1 ? S : S * card.aspect
      const h = card.aspect >= 1 ? S / card.aspect : S
      // The thing the camera rests on gets the open comment.
      const main = ca === 1 && cb === 1
      items.push({ x: ca * sx * G - w / 2, y: cb * sy * G - h / 2, w, h, card, scale: Math.min(w, h) / 260, comment: main ? 0 : -1, open: main })
    }
  }
  const P: [number, number] = [-2 * sx * G, -2 * sy * G]
  return { P, L1: P, L2: [Qs[0] * sx * G, Qs[1] * sy * G], mark: G, items, lock }
}

/* ---------------------------------------------------------------- the drag */

/** How far along the loop's path the camera is: 0 on the welcome, 1 on the next one. */
function travel(t: number, layout: string): number {
  const drags = DRAGS[layout] ?? DRAGS.many
  return drags.reduce((f, [a, b]) => f + throwPan(t, a, STROKE, b, GLIDE_TAU) / drags.length, 0)
}

/** How far the canvas is pulled back: 0 full-bleed, 1 in its window. */
function pulled(t: number): number {
  if (t <= PULL[0] || t >= PUSH[1]) return 0
  if (t < PULL[1]) return minJerk((t - PULL[0]) / (PULL[1] - PULL[0]))
  if (t <= PUSH[0]) return 1
  return 1 - minJerk((t - PUSH[0]) / (PUSH[1] - PUSH[0]))
}

/**
 * tldraw's hand: it comes in, presses (the hand closes), pulls the canvas with it,
 * lets go and drifts a little as hands do, then goes back for the next drag or
 * leaves. In the full frame's px, before the pull back's scaling (`away` is where it
 * comes from and goes to); null while it's away.
 */
function hand(tau: number, W: number, H: number, u: number, P: [number, number], layout: string, away: [number, number]): { x: number; y: number; closed: boolean } | null {
  const drags = DRAGS[layout] ?? DRAGS.many
  const N = drags.length
  const grabs: [number, number][] = [
    [W * 0.34, H * 0.32],
    [W * 0.3, H * 0.28],
  ]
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
    const moveFrom = Math.max(prevRel, s - (i === 0 ? APPROACH : 0.85))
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
      const leave = rel + 0.3 + LEAVE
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
  // tldraw's interface at her board's size: about 1.5x tldraw's own at 1080p, the
  // toolbar a little over a third of the frame's width (never more, in narrow frames).
  const s = Math.min(1.5 * u, (0.36 * W) / TOOLBAR_WIDTH)
  const knobs = env.knobs
  const logo = env.logo

  // Her flow: the canvas pulls back into a window on tldraw's black, and comes back.
  const e = pulled(t)
  const k = lerp(1, WINDOW, e)
  const win = { x: (W * (1 - k)) / 2, y: (H * (1 - k)) / 2, w: W * k, h: H * k }
  // The canvas inside the window is the whole frame, scaled.
  const toWin = (x: number, y: number): [number, number] => [W / 2 + (x - W / 2) * k, H / 2 + (y - H / 2) * k]
  if (e > 0) {
    ctx.fillStyle = TL.black
    ctx.fillRect(0, 0, W, H)
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(win.x, win.y, win.w, win.h)
  ctx.clip()
  ctx.translate(W / 2, H / 2)
  ctx.scale(k, k)
  ctx.translate(-W / 2, -H / 2)
  const P = logo ? scene(ctx, W, H, u, t, logo, knobs) : (fillCanvas(ctx, W, H), null)
  // The badge sits in the canvas's corner, so it goes where the canvas goes.
  madeWith(ctx, W, H, s)
  ctx.restore()

  // The hand drags inside the window; it comes from beyond the frame's right edge.
  const away: [number, number] = [W / 2 + (W / 2 + 60 * s) / WINDOW, H * 0.78]
  const h = P ? hand(t, W, H, u, P, knobs.layout, away) : null
  chrome(ctx, W, H, s, win, e, t, !!h)
  if (h) {
    const [hx, hy] = toWin(h.x, h.y)
    handCursor(ctx, hx, hy, s, h.closed)
  }
}

function fillCanvas(ctx: Ctx, W: number, H: number) {
  // Hers (round 3): the canvas is always tldraw's light canvas and the logo always
  // black, so no logo can vanish into its ground (a white Aries on light grey did).
  ctx.fillStyle = TL.canvas
  ctx.fillRect(0, 0, W, H)
}

/** The canvas, its cards and the welcome, as the full frame sees it; returns the camera's travel per loop. */
function scene(ctx: Ctx, W: number, H: number, u: number, t: number, logo: PreparedLogo, knobs: KnobValues): [number, number] {
  // The colour comes from the cards: the logo's colour is their one accent.
  const brand = logoColour(logo)
  const ink = TL.black
  fillCanvas(ctx, W, H)

  const wd = world(logo, W, H, knobs)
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
  const M = wd.mark
  for (let j = Math.floor((camY - Hu / 2) / M); j <= Math.ceil((camY + Hu / 2) / M); j++) {
    for (let i = Math.floor((camX - Wu / 2) / M); i <= Math.ceil((camX + Wu / 2) / M); i++) {
      const x = sx(i * M)
      const y = sy(j * M)
      marks.moveTo(x - a, y)
      marks.lineTo(x + a, y)
      marks.moveTo(x, y - a)
      marks.lineTo(x, y + a)
    }
  }
  ctx.lineWidth = Math.max(1, 1.5 * u)
  ctx.lineCap = 'butt'
  ctx.strokeStyle = 'rgba(29,29,29,0.16)'
  if (knobs.marks !== 'off') ctx.stroke(marks)

  // The things, and their copies one tile away, wherever the frame can see them.
  const look = lookFor(brand, false)
  const comments: [number, number, Item][] = []
  for (let pa = -4; pa <= 4; pa++) {
    for (let qb = -4; qb <= 4; qb++) {
      const ox = pa * wd.L1[0] + qb * wd.L2[0]
      const oy = pa * wd.L1[1] + qb * wd.L2[1]
      for (const it of wd.items) {
        const x = it.x + ox
        const y = it.y + oy
        if (x > camX + Wu / 2 + 40 || x + it.w < camX - Wu / 2 - 40 || y > camY + Hu / 2 + 40 || y + it.h < camY - Hu / 2 - 40) continue
        drawCard(ctx, it.card, sx(x), sy(y), it.w * u, it.h * u, u * it.scale, look, t)
        if (it.comment >= 0) comments.push([x, y, it])
      }
      const L = wd.lock
      if (Math.abs(ox - camX) < Wu / 2 + L.w / 2 && Math.abs(oy - camY) < Hu / 2 + L.h / 2) drawLockup(ctx, logo, L, sx(ox), sy(oy), u, ink, true, knobs.welcome !== 'haas')
    }
  }

  // tldraw's comments sit above the shapes, as its overlay does.
  for (const [x, y, it] of comments) {
    const [who, words, when] = COMMENTS[it.comment % COMMENTS.length]
    drawComment(ctx, sx(x + it.w * 0.86), sy(y + Math.min(it.h * 0.22, 70)), u, who, words, when, COMMENTERS[it.comment % COMMENTERS.length], it.open)
  }
  return wd.P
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

/**
 * tldraw's interface, at its own size whatever the canvas does. Full-bleed: the
 * toolbar where tldraw puts it, centred 8 px off the bottom. Pulled back (her
 * frame): the toolbar slides to hang off the window's bottom-left corner, its tray
 * over the canvas and its tools below the edge, and the style panel fades in over
 * the window's top-right corner. The hand tool is on while the hand drags.
 */
function chrome(ctx: Ctx, W: number, H: number, s: number, win: { x: number; y: number; w: number; h: number }, e: number, t: number, handOn: boolean) {
  const tw = TOOLBAR_WIDTH * s
  const cx = lerp(W / 2, win.x - HANG.toolbarOut * s + tw / 2, e)
  const bottom = lerp(H - 8 * s, win.y + win.h - HANG.toolbarUp * s + 48 * s, e)
  toolbar(ctx, cx, bottom, s, handOn ? TOOL.hand : TOOL.select)

  // The style panel: in, once the window is most of the way back; out first, faster.
  const fade = Math.min(ease.out(seg(t, PULL[0] + 0.4, PULL[1] + 0.1)), 1 - ease.in(seg(t, PUSH[0], PUSH[0] + 0.3)))
  if (fade <= 0) return
  const pw = STYLE_PANEL_W * s
  const right = lerp(W - 8 * s, win.x + win.w + HANG.panelOut * s, e)
  const top = lerp(8 * s, win.y - HANG.panelUp * s, e)
  stylePanel(ctx, right - pw, top, s, {}, fade)
}
