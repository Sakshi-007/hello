/**
 * Idea 2 · A canvas full of their work.
 *
 * tldraw's canvas, with plus-shaped marks instead of dots (Sakshi: "although
 * tldraw doesn't have that, it's fine"), always tldraw's light canvas, filled
 * with skeleton cards of what tldraw's customers put on it (`fakeui.ts`). Two states
 * (her flow, round 4): the welcome, full-bleed, tldraw's toolbar at the bottom; and,
 * while tldraw's hand drags the canvas between welcomes, the cards seen through a
 * mask on tldraw's black, the toolbar and style panel hanging off its corners. The
 * last frame is the first.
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
 * Her notes on the first build: only two states, never the logo with the panels at
 * the corners; a mask, not scaling ("the size of the actual stuff on this canvas is
 * the same"), closing as the canvas is dragged away from the logo and opening as
 * the next one comes in, the toolbars moving with it. tldraw's interface
 * (`tlui.ts`) is drawn at her board's size, about 1.5x tldraw's own.
 *
 * The canvas repeats exactly once per loop: it is periodic along the camera's
 * path, so after 8 s the camera has moved one period and the view is the first
 * frame again. World units: 1 = one `u` (u = short side / 1080); zoom stays 1.
 */
import type { PreparedLogo } from '../lib/logo'
import { TL, clamp, idOf, lerp, logoAt, logoTinted, memo, rgbToHex, rng, hash, smooth, type Ctx } from '../lab/kit'
import { LOOP, multiValue, pointerMove, throwPan, throwRelease, type Idea, type IdeaEnv, type KnobValues } from './idea'
import { STYLE_PANEL_W, TOOL, TOOLBAR_WIDTH, madeWith, stylePanel, toolbar } from './tlui'
import { COMMENTS, cardsFor, commentOn, drawCard, drawComment, lookFor, type Card, type Category } from './fakeui'
import { handCursor } from './guides'

export const canvasful: Idea = {
  id: 'canvas',
  title: 'A canvas full of their work',
  note: 'what is it that this company is going to put in the canvas? … images, text, graphs … it’ll start moving on tldraw’s canvas',
  summary:
    'tldraw’s canvas with plus marks, full of skeleton cards of what tldraw’s customers put on their canvases (AI chats, documents, pictures, plans, videos, app screens, charts, tasks, slides, connected boxes, tables) on tldraw’s light canvas, their accent the logo’s colour, with a few tldraw comments on them. The logo is always black. Many: a clean grid. Her flow, two states: 4 s on their logo with “Welcome to tldraw” underneath, full-bleed, tldraw’s toolbar at the bottom; as tldraw’s hand drags the canvas away, a mask closes round it on tldraw’s black (the cards stay the same size), the toolbar hanging off its bottom-left corner and the style panel off its top-right; it opens again as the next welcome comes in. The last frame is the first.',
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
 * Her flow (round 4, the "try this flow" frame on her board): two states. On the
 * welcome, full-bleed. Away from it, a mask: the canvas seen through a window on
 * tldraw's black, the cards at the same size (masked, never scaled), tldraw's toolbar
 * hanging off the window's bottom-left corner and the style panel off its top-right.
 * The mask follows the drag: it closes as the welcome is dragged away and opens as
 * the next one comes in.
 */
/** The window's size when masked, as a share of the frame (her frame: about 80%). */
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
 * The drags, as [hand presses, canvas comes to rest], in seconds. Her timing: 4 s on
 * the welcome (0 to 2 s and 6 to 8 s), 4 s of dragging. Many: two drags back to back.
 * One at a time: one drag to the thing, a rest on it, one drag to the next welcome.
 */
const DRAGS: Record<string, [number, number][]> = {
  many: [
    [2.0, 4.0],
    [4.0, 6.0],
  ],
  one: [
    [2.0, 3.6],
    [4.4, 6.0],
  ],
}
/** How long the hand pulls before it lets go (it lets go 60% through), and the glide after it. */
const STROKE = 1.05
const GLIDE_TAU = 0.3
/** After its last drag the hand waits, then leaves between these times, once the mask is open. */
const LEAVE: [number, number] = [5.75, 6.45]
/**
 * The mask follows the drag through a spring (critically damped, this stiffness in
 * rad/s), so it eases in and out instead of snapping at the drag's top speed.
 */
const MASK_SPRING = 9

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
  // Hers (round 4): the thing the camera rests on is generic, a simple chart, the same
  // for every customer for now (it was a floor plan for everyone, "too specific").
  const lead = cards.findIndex((c) => c.kind === 'chart' && c.variant === 'line')
  given.set('1,1', lead >= 0 ? lead : 0)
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
      const ci = key === '1,1' ? given.get(key)! : pickFor(ca, cb)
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

/**
 * How closed the mask is (0 full-bleed, 1 the window), from how far the canvas has
 * been dragged from the nearest welcome: it starts closing as the drag starts, is
 * closed by the time the welcome has left the window, and opens the same way as the
 * next welcome comes in, so it moves exactly as the canvas does, glide and all.
 */
function masked(f: number, wd: World, W: number, H: number, u: number): number {
  const len = Math.hypot(wd.P[0], wd.P[1])
  const d = Math.min(f, 1 - f) * len * u
  const dx = Math.abs(wd.P[0]) / len
  const dy = Math.abs(wd.P[1]) / len
  const out = Math.min(
    dx > 1e-6 ? ((W * WINDOW) / 2 + (wd.lock.w / 2) * u) / dx : Infinity,
    dy > 1e-6 ? ((H * WINDOW) / 2 + (wd.lock.h / 2) * u) / dy : Infinity,
  )
  return smooth(clamp(d / out))
}

/** The mask over the loop: `masked` followed by a spring, worked out once per world at 240 Hz. */
function maskCurve(wd: World, W: number, H: number, u: number, layout: string): Float32Array {
  return memo(`canvas-mask:${idOf(wd)}:${layout}`, () => {
    const hz = 240
    const n = LOOP * hz
    const out = new Float32Array(n + 1)
    const w = MASK_SPRING
    let x = 0
    let v = 0
    for (let i = 0; i <= n; i++) {
      const target = masked(travel(i / hz, layout), wd, W, H, u)
      v += (w * w * (target - x) - 2 * w * v) / hz
      x += v / hz
      out[i] = clamp(x)
    }
    return out
  })
}

function maskAt(t: number, wd: World, W: number, H: number, u: number, layout: string): number {
  const c = maskCurve(wd, W, H, u, layout)
  const i = (t / LOOP) * (c.length - 1)
  const a = Math.floor(i)
  return a >= c.length - 1 ? c[c.length - 1] : c[a] + (c[a + 1] - c[a]) * (i - a)
}

/**
 * tldraw's hand: it comes in, presses (the hand closes), pulls the canvas with it,
 * lets go and drifts a little as hands do, then goes back for the next drag or
 * leaves. Screen px; null while it's away.
 */
function hand(tau: number, W: number, H: number, u: number, P: [number, number], layout: string): { x: number; y: number; closed: boolean } | null {
  const drags = DRAGS[layout] ?? DRAGS.many
  const N = drags.length
  const away: [number, number] = [W + 60 * u, H * 0.78]
  // The canvas moves the opposite way to the camera, and the pressed hand moves with it.
  const shift = (i: number, s: number): [number, number] => {
    const g = throwPan(s, drags[i][0], STROKE, drags[i][1], GLIDE_TAU) / N
    return [-P[0] * g * u, -P[1] * g * u]
  }
  // Hers: the hand stays inside the mask while it drags. Each stroke, from the press
  // to the end of its drift, is centred in the mask (the second a little up and to
  // the left of the first), then kept clear of its edges.
  const strokeOf = (i: number): [number, number] => {
    const rel = throwRelease(drags[i][0], STROKE)
    const R = shift(i, rel)
    const R0 = shift(i, rel - 0.01)
    const k = 0.09 * (1 - Math.exp(-0.3 / 0.09))
    return [R[0] + ((R[0] - R0[0]) / 0.01) * k, R[1] + ((R[1] - R0[1]) / 0.01) * k]
  }
  const inset = (1 - WINDOW) / 2
  const M = 40 * u
  const fit = (g: number, d: number, lo: number, hi: number) => {
    const a = lo - Math.min(0, d)
    const b = hi - Math.max(0, d)
    return a <= b ? clamp(g, a, b) : (a + b) / 2
  }
  const grabs = drags.map((_, i): [number, number] => {
    const d = strokeOf(i)
    return [
      fit(W / 2 - d[0] / 2 - i * 0.03 * W, d[0], W * inset + M, W * (1 - inset) - M),
      fit(H / 2 - d[1] / 2 - i * 0.03 * H, d[1], H * inset + M, H * (1 - inset) - M),
    ]
  })
  const ends: [number, number][] = []
  for (let i = 0; i < N; i++) {
    const [s] = drags[i]
    const rel = throwRelease(s, STROKE)
    const g0 = grabs[i]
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
      // It rests until the mask has opened, then leaves, so it never crosses the black.
      const from = Math.max(rel + 0.3, LEAVE[0])
      if (tau < from) return { x: ends[i][0], y: ends[i][1], closed: false }
      if (tau >= LEAVE[1]) return null
      const [x, y] = pointerMove(tau, from, LEAVE[1], ends[i], away, 0.1)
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

  const wd = logo ? world(logo, W, H, knobs) : null
  const f = travel(t, knobs.layout)

  // Her flow: away from the welcome, the canvas is seen through a mask on tldraw's black.
  const e = wd ? maskAt(t, wd, W, H, u, knobs.layout) : 0
  const inset = (1 - WINDOW) / 2
  const win = { x: W * inset * e, y: H * inset * e, w: W * (1 - 2 * inset * e), h: H * (1 - 2 * inset * e) }
  if (e > 0) {
    ctx.fillStyle = TL.black
    ctx.fillRect(0, 0, W, H)
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(win.x, win.y, win.w, win.h)
  ctx.clip()
  if (logo && wd) scene(ctx, W, H, u, t, f, wd, logo, knobs)
  else fillCanvas(ctx, W, H)
  // The badge sits in the window's corner.
  madeWith(ctx, win.x + win.w, win.y + win.h, s)
  ctx.restore()

  const h = wd ? hand(t, W, H, u, wd.P, knobs.layout) : null
  chrome(ctx, W, H, s, win, e, !!h)
  if (h) handCursor(ctx, h.x, h.y, s, h.closed)
}

function fillCanvas(ctx: Ctx, W: number, H: number) {
  // Hers (round 3): the canvas is always tldraw's light canvas and the logo always
  // black, so no logo can vanish into its ground (a white Aries on light grey did).
  ctx.fillStyle = TL.canvas
  ctx.fillRect(0, 0, W, H)
}

/** The canvas, its cards and the welcome, as the full frame sees it, `f` of the way along the loop's path. */
function scene(ctx: Ctx, W: number, H: number, u: number, t: number, f: number, wd: World, logo: PreparedLogo, knobs: KnobValues) {
  // The colour comes from the cards: the logo's colour is their one accent.
  const brand = logoColour(logo)
  const ink = TL.black
  fillCanvas(ctx, W, H)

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
    const [who, when] = COMMENTS[it.comment % COMMENTS.length]
    drawComment(ctx, sx(x + it.w * 0.86), sy(y + Math.min(it.h * 0.22, 70)), u, who, commentOn(it.card), when, COMMENTERS[it.comment % COMMENTERS.length], it.open)
  }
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
 * tldraw's interface, at its own size whatever the mask does. On the welcome: the
 * toolbar where tldraw puts it, centred 8 px off the bottom, and no style panel.
 * Masked (her frame): the toolbar hangs off the window's bottom-left corner, its tray
 * over the canvas and its tools below the edge, and the style panel over its
 * top-right corner, slid in from beyond the frame's right edge. Both move with the
 * mask. The hand tool is on while the hand drags.
 */
function chrome(ctx: Ctx, W: number, H: number, s: number, win: { x: number; y: number; w: number; h: number }, e: number, handOn: boolean) {
  const tw = TOOLBAR_WIDTH * s
  const cx = lerp(W / 2, win.x - HANG.toolbarOut * s + tw / 2, e)
  const bottom = lerp(H - 8 * s, win.y + win.h - HANG.toolbarUp * s + 48 * s, e)
  toolbar(ctx, cx, bottom, s, handOn ? TOOL.hand : TOOL.select)

  if (e <= 0) return
  const pw = STYLE_PANEL_W * s
  const left = lerp(W + 24 * s, win.x + win.w + HANG.panelOut * s - pw, e)
  stylePanel(ctx, left, win.y - HANG.panelUp * s, s)
}
