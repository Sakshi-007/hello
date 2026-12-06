/**
 * Idea 3 · A blue light finds the logo.
 *
 * Sakshi's reference (6 Dec): three seconds of a launch film, a product UI shot in
 * a calm keynote style. Its mood only, never its content (her rule: references are
 * mood): one slow, continuous camera move across a busy interface; a soft glow that
 * rises like a sunrise, curls into a ring and closes in on one thing; everything
 * else dissolving to white in a fifth of a second; that one thing holding alone, a
 * little glassy. Hers: "the same principles but for tldraw's elements and with its
 * blue color".
 *
 * Her picks: the canvas is a mix, skeleton cards (`fakeui.ts`, from idea 2) joined
 * by tldraw arrows, with sticky notes and pen marks round them, inside tldraw's own
 * editor window; the glow closes in on the customer's logo; the logo ends in its
 * own colours with a glass sheen and a little of tldraw's blue at its edges; the
 * film opens and closes on the logo alone, so that calm frame is the loop's seam.
 *
 * Units: the window is measured in tldraw's CSS pixels at 100% (the window is the
 * frame's own size at 1080p, so `Wu` × `Hu`); the film camera maps them to the
 * frame with a zoom factor (× u). tldraw's own camera never moves: only the film's.
 */
import { lowContrastShare, type PreparedLogo } from '../lib/logo'
import { TAU, TL, clamp, ctx2d, drawInk, fitLogo, hash, idOf, lerp, loopAround, makeCanvas, memo, mixHex, rgba, rng, roundRect, scratchCanvas, seg, smooth, type Ctx, type Pt } from '../lab/kit'
import { LOOP, type Idea, type IdeaEnv } from './idea'
import { STYLE_PANEL_W, TOOL, stylePanel, toolbar } from './tlui'
import { cardsFor, drawCard, lookFor, type Card } from './fakeui'

export const light: Idea = {
  id: 'light',
  num: 3,
  title: 'A blue light finds the logo',
  note: 'drift across a busy canvas, let a soft brand-coloured glow gather around the customer’s logo, dissolve everything else, then hold the logo alone with a glassy shimmer … the same principles but for tldraw’s elements and with its blue color',
  summary:
    'tldraw’s editor window on white, its canvas busy with skeleton cards joined by tldraw arrows, sticky notes and pen marks, the customer’s logo among them. Out of the logo alone, the canvas fades in and the camera pulls back, then drifts up and a little right in one slow move; tldraw’s blue rises from the top left like a sunrise, curls into a ring round the window and closes in on the logo; everything else dissolves to white in a fifth of a second. The logo holds alone in its own colours, floating up very slowly, a glass sheen crossing it and a little of tldraw’s blue caught at its edges. That calm frame opens and closes the loop.',
  knobs: [],
  draw,
}

/** tldraw's blue: its selection box, handles and active tool (tldraw.css `--color-selected`). */
const BLUE = TL.selection
/** The blue as light thins out: tldraw's blue and white, nothing else. */
const SKY = mixHex(BLUE, '#ffffff', 0.5)

/* ---------------------------------------------------------------- the timeline (seconds) */

/** The hold ends: the canvas comes in round the logo and the camera pulls back. */
const OPEN = 0.9
/** How long the canvas takes to come in. */
const FADE_IN = 0.6
/** The camera at its widest; then the drift, up and a little right. */
const WIDE = 2.6
const DRIFT = 4.7
/** The camera arrives on the logo, the ring round it. */
const LAND = 6.3
/** The sunrise, behind the window. */
const SUN: [number, number] = [1.7, 4.3]
/** The glow curls into a ring and closes in. */
const RING: [number, number] = [4.4, 6.25]
/** Everything but the logo goes to white: a fifth of a second. */
const DISSOLVE: [number, number] = [6.2, 6.42]
/** The glass sheen's one pass across the held logo (past 8 s it wraps). */
const SHEEN: [number, number] = [6.7, 8.5]

/* ---------------------------------------------------------------- the camera (zoom × u) */

const Z_WIDE = 0.9
const Z_DRIFT = 0.94
/** On the logo: this much closer than the wide view. */
const Z_HOLD = Z_WIDE * 1.8
/** How far the held logo floats up over the whole hold, in 1080p pixels. */
const FLOAT = 22
/** tldraw's interface, 1.25x its own size, so it reads at film size. */
const UI = 1.25

/* ---------------------------------------------------------------- the canvas */

/** The grid the cards sit on, as in idea 2: 300 modules, 60 gutters, so a 1×1 card is 240. */
const MODULE = 300
const GUTTER = 60
/** tldraw's note is 200 × 200 at 100%. */
const NOTE = 200
/** tldraw's note fills (light theme): the default (black style) and light blue. */
const NOTE_FILLS = ['#fce19c', '#9bc4fd', '#fce19c', '#fce19c', '#9bc4fd']
const NOTE_WORDS = ['ideas', 'next steps', 'ship it!', 'v2?', 'love this', 'to do']
/** tldraw's size M stroke: 3.5 for arrows; a draw stroke is 1 + 3.5 × 1.5 wide. */
const STROKE = 3.5
const INK = 1 + STROKE * 1.5

interface Placed {
  x: number
  y: number
  w: number
  h: number
}
interface CardItem extends Placed {
  card: Card
}
interface NoteItem extends Placed {
  fill: string
  words: string
}
interface Arrow {
  a: [number, number]
  b: [number, number]
  bend: number
}
interface Ink {
  pts: Pt[]
  color: string
}

interface World {
  Wu: number
  Hu: number
  /** The logo's centre on the canvas, and its size there (window units). */
  L: [number, number]
  lw: number
  lh: number
  cards: CardItem[]
  notes: NoteItem[]
  arrows: Arrow[]
  ink: Ink[]
}

function world(logo: PreparedLogo, Wu: number, Hu: number): World {
  return memo(`light:${idOf(logo)}:${Math.round(Wu)}:${Math.round(Hu)}`, () => {
    const hold = fitLogo(logo, Wu, Hu, 0.3, 0.62, 0.34)
    const lw = hold.w / Z_HOLD
    const lh = hold.h / Z_HOLD
    const L: [number, number] = [0.56 * Wu, 0.5 * Hu]
    return { Wu, Hu, L, lw, lh, ...fill(Wu, Hu, L, lw, lh) }
  })
}

/**
 * Fill the window's canvas on a clean grid, leaving a clearing round the logo: skeleton
 * cards, tldraw notes, a few empty cells, tldraw arrows across the empty cells between
 * neighbours, and pen marks on a chart and a task list.
 */
function fill(Wu: number, Hu: number, L: [number, number], lw: number, lh: number) {
  const p = MODULE
  const cw = Math.max(2, Math.ceil((lw + 150) / p))
  const ch = Math.max(2, Math.ceil((lh + 150) / p))
  const X0 = L[0] - (cw * p) / 2
  const Y0 = L[1] - (ch * p) / 2
  const i0 = -Math.ceil(X0 / p) - 1
  const i1 = Math.ceil((Wu - X0) / p) + 1
  const j0 = -Math.ceil(Y0 / p) - 1
  const j1 = Math.ceil((Hu - Y0) / p) + 1

  const key = (i: number, j: number) => `${i},${j}`
  /** What sits in each cell: a card or note's index, or "clear", or "empty". */
  const cell = new Map<string, string>()
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) cell.set(key(i, j), 'clear')
  const free = (i: number, j: number) => i >= i0 && i < i1 && j >= j0 && j < j1 && !cell.has(key(i, j))

  const r = rng(hash(`light:${Math.round(Wu)}x${Math.round(Hu)}`))
  const deck = cardsFor(['images', 'text', 'graphs'])
  let next = 0
  let bigs = 0
  const cards: CardItem[] = []
  const notes: NoteItem[] = []
  const at = (i: number, j: number): Placed => ({ x: X0 + i * p + GUTTER / 2, y: Y0 + j * p + GUTTER / 2, w: p - GUTTER, h: p - GUTTER })

  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      if (!free(i, j)) continue
      const roll = r()
      if (roll < 0.17) {
        cell.set(key(i, j), 'empty')
        continue
      }
      if (roll < 0.33) {
        const c = at(i, j)
        const n = notes.length
        notes.push({ x: c.x + (c.w - NOTE) / 2, y: c.y + (c.h - NOTE) / 2, w: NOTE, h: NOTE, fill: NOTE_FILLS[n % NOTE_FILLS.length], words: NOTE_WORDS[n % NOTE_WORDS.length] })
        cell.set(key(i, j), `n${n}`)
        continue
      }
      // The next card in the deck that fits here, its spans best first; one big card in a while.
      for (let k = 0; k < deck.length; k++) {
        const card = deck[(next + k) % deck.length]
        const span = card.spans.find(([sw, sh]) => {
          if (sw * sh > 2 && (bigs >= 1 || r() < 0.5)) return false
          for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) if (!free(i + a, j + b)) return false
          return true
        })
        if (!span) continue
        const [sw, sh] = span
        if (sw * sh > 2) bigs++
        const n = cards.length
        for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) cell.set(key(i + a, j + b), `c${n}`)
        const c = at(i, j)
        cards.push({ x: c.x, y: c.y, w: sw * p - GUTTER, h: sh * p - GUTTER, card })
        next = (next + k + 1) % deck.length
        break
      }
      if (!cell.has(key(i, j))) cell.set(key(i, j), 'empty')
    }
  }

  const thing = (id: string | undefined): Placed | null => {
    if (!id) return null
    if (id[0] === 'c') return cards[Number(id.slice(1))]
    if (id[0] === 'n') return notes[Number(id.slice(1))]
    return null
  }

  // tldraw arrows: across an empty cell, from one thing to the next, along the row or column.
  const found: (Arrow & { d: number })[] = []
  const gap = 14
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      if (cell.get(key(i, j)) !== 'empty') continue
      const mid = at(i, j)
      const cx = mid.x + mid.w / 2
      const cy = mid.y + mid.h / 2
      const d = Math.hypot(cx - Wu * 0.45, cy - Hu * 0.45)
      const A = thing(cell.get(key(i - 1, j)))
      const B = thing(cell.get(key(i + 1, j)))
      // One arrow per empty cell, so two never cross into a plus.
      if (A && B && A !== B) {
        found.push({ a: [A.x + A.w + gap, cy], b: [B.x - gap, cy], bend: (i + j) % 2 ? 22 : -22, d })
        continue
      }
      const C = thing(cell.get(key(i, j - 1)))
      const D = thing(cell.get(key(i, j + 1)))
      if (C && D && C !== D) found.push({ a: [cx, C.y + C.h + gap], b: [cx, D.y - gap], bend: (i + j) % 2 ? -22 : 22, d })
    }
  }
  found.sort((x, y) => x.d - y.d)
  const arrows: Arrow[] = found.slice(0, 6)

  // Pen marks, tldraw's draw shape: a red loop round a chart's peak, a green tick by a task list.
  const ink: Ink[] = []
  const near = (c: Placed) => Math.hypot(c.x + c.w / 2 - Wu * 0.5, c.y + c.h / 2 - Hu * 0.5)
  const chart = cards.filter((c) => c.card.kind === 'chart').sort((a, b) => near(a) - near(b))[0]
  if (chart) ink.push({ pts: loopAround(chart.x + chart.w * 0.7, chart.y + chart.h * 0.42, chart.w * 0.24, chart.h * 0.26, 7), color: TL.red })
  const tasks = cards.filter((c) => c.card.kind === 'tasks').sort((a, b) => near(a) - near(b))[0]
  if (tasks) {
    const x = tasks.x + tasks.w + 8
    const y = tasks.y + 34
    ink.push({ pts: tick(x, y, 1), color: TL.green })
  }
  return { cards, notes, arrows, ink }
}

/** A hand-drawn tick, its short stroke then its long one. */
function tick(x: number, y: number, k: number): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i <= 10; i++) pts.push([x + i * 1.8 * k, y + i * 2 * k + Math.sin(i * 0.7) * 0.6])
  for (let i = 1; i <= 18; i++) pts.push([x + 18 * k + i * 2.1 * k, y + 20 * k - i * 3.1 * k + Math.sin(i * 0.5) * 0.8])
  return pts
}

/* ---------------------------------------------------------------- the camera */

interface Cam {
  cx: number
  cy: number
  z: number
}

/**
 * One move, no stops: a monotone cubic through four keys (on the logo, wide, drifted,
 * on the logo), never overshooting, so nothing bounces. Across the hold the camera
 * creeps so the logo floats up, and the move leaves and lands at that speed.
 */
function camera(t: number, W: number, H: number, u: number, wd: World): Cam {
  const Wu = W / u
  const Hu = H / u
  const [Lx, Ly] = wd.L
  // Keys as (cx, cy, ln zoom), in window units: the window's top-left at a spot in the frame, or the logo at the centre.
  const wide = (ax: number, ay: number, zf: number): number[] => [(Wu / 2 - ax * Wu) / zf, (Hu / 2 - ay * Hu) / zf, Math.log(zf)]
  const on = (dy: number): number[] => [Lx, Ly - dy / Z_HOLD, Math.log(Z_HOLD)]
  const A = on(-FLOAT / 2)
  const B = wide(0.12, 0.2, Z_WIDE)
  const C = wide(0.15, 0.05, Z_DRIFT)
  const D = on(FLOAT / 2)
  const holdLen = OPEN + LOOP - LAND
  const vy = (A[1] - D[1]) / holdLen

  let v: number[]
  if (t >= LAND || t < OPEN) {
    const f = ((t >= LAND ? t : t + LOOP) - LAND) / holdLen
    v = D.map((d, k) => lerp(d, A[k], f))
  } else {
    const ts = [OPEN, WIDE, DRIFT, LAND]
    v = [0, 1, 2].map((k) => monotone(ts, [A[k], B[k], C[k], D[k]], k === 1 ? vy : 0, k === 1 ? vy : 0, t))
  }
  return { cx: v[0], cy: v[1], z: Math.exp(v[2]) * u }
}

/** Fritsch–Carlson monotone cubic through (ts, vs), with the end slopes given. */
function monotone(ts: number[], vs: number[], m0: number, mN: number, t: number): number {
  const n = ts.length
  const d: number[] = []
  for (let k = 0; k < n - 1; k++) d.push((vs[k + 1] - vs[k]) / (ts[k + 1] - ts[k]))
  const m = [m0]
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) m.push(0)
    else {
      const avg = (d[k - 1] + d[k]) / 2
      m.push(Math.sign(avg) * Math.min(Math.abs(avg), 3 * Math.min(Math.abs(d[k - 1]), Math.abs(d[k]))))
    }
  }
  m.push(mN)
  let k = 0
  while (k < n - 2 && t > ts[k + 1]) k++
  const h = ts[k + 1] - ts[k]
  const s = clamp((t - ts[k]) / h)
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * vs[k] + (s3 - 2 * s2 + s) * h * m[k] + (-2 * s3 + 3 * s2) * vs[k + 1] + (s3 - s2) * h * m[k + 1]
}

/* ---------------------------------------------------------------- draw */

function draw(ctx: Ctx, W: number, H: number, p: number, env: IdeaEnv) {
  const t = (((p % 1) + 1) % 1) * LOOP
  const u = Math.min(W, H) / 1080
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  const logo = env.logo
  if (!logo) return

  const wd = world(logo, W / u, H / u)
  const cam = camera(t, W, H, u, wd)
  const sx = (x: number) => W / 2 + (x - cam.cx) * cam.z
  const sy = (y: number) => H / 2 + (y - cam.cy) * cam.z
  // Time unwrapped past the seam, for what runs across it (the hold, the sheen, the rim light).
  const tt = t < 3 ? t + LOOP : t

  // How white the frame is over everything but the logo.
  const white = t < OPEN ? 1 : t < OPEN + FADE_IN ? 1 - smooth(seg(t, OPEN, OPEN + FADE_IN)) : t < DISSOLVE[0] ? 0 : smooth(seg(t, DISSOLVE[0], DISSOLVE[1]))

  if (white < 1) {
    // The sunrise: behind the window, from the top left; it fades as it becomes the ring.
    const sun = smooth(seg(t, SUN[0], SUN[1])) * (1 - smooth(seg(t, RING[0] + 0.2, RING[0] + 1.1)))
    if (sun > 0) sunrise(ctx, W, H, sun, smooth(seg(t, SUN[0], SUN[1] + 0.6)))

    windowAt(ctx, wd, sx, sy, cam.z, t)

    // The same light falling on the window, faintly.
    if (sun > 0) {
      ctx.save()
      ctx.globalAlpha = 0.22
      sunrise(ctx, W, H, sun, smooth(seg(t, SUN[0], SUN[1] + 0.6)))
      ctx.restore()
    }

    // The ring: round the window, then closing in on the logo as the camera lands.
    if (t > RING[0] && t < DISSOLVE[1] + 0.2) {
      const q = seg(t, RING[0], RING[1])
      const lx = sx(wd.L[0])
      const ly = sy(wd.L[1])
      const lwS = wd.lw * cam.z
      const lhS = wd.lh * cam.z
      const m = Math.min(lwS, lhS)
      const close = Math.pow(q, 2.2)
      const rx = lerp(0.47 * W, 0.5 * lwS + 0.22 * m + 14 * u, close)
      const ry = lerp(0.47 * H, 0.5 * lhS + 0.22 * m + 14 * u, close)
      const width = lerp(0.11 * H, 0.16 * m + 10 * u, close)
      const k = smooth(q)
      const cx = lerp(W / 2, lx, k)
      const cy = lerp(H / 2, ly, k)
      const sweep = lerp(0.26, 1, smooth(seg(q, 0, 0.55)))
      const start = -0.75 * Math.PI - 0.12 * TAU + 0.3 * TAU * k
      const alpha = 0.9 * smooth(seg(t, RING[0], RING[0] + 0.5)) * (1 - smooth(seg(t, DISSOLVE[0], DISSOLVE[1] + 0.2)))
      if (alpha > 0) ring(ctx, W, H, cx, cy, rx, ry, width, start, sweep, alpha)
    }

    if (white > 0) {
      ctx.fillStyle = rgba('#ffffff', white)
      ctx.fillRect(0, 0, W, H)
    }
  }

  drawLogo(ctx, logo, wd, sx, sy, cam.z, u, tt)
}

/** tldraw's blue rising from the top left, `k` strong, `grow` 0 – 1 of its reach. */
function sunrise(ctx: Ctx, W: number, H: number, k: number, grow: number) {
  const cx = -0.04 * W
  const cy = -0.06 * H
  const R = lerp(0.3, 1, grow) * 0.78 * Math.hypot(W, H)
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R)
  g.addColorStop(0, rgba(BLUE, 0.95 * k))
  g.addColorStop(0.38, rgba(BLUE, 0.72 * k))
  g.addColorStop(0.7, rgba(SKY, 0.3 * k))
  g.addColorStop(1, rgba(SKY, 0))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

/**
 * A soft ring of blue light, an ellipse (rx, ry) `width` thick, drawn small and
 * scaled up so it stays blurry; `sweep` of a turn from `start`, its ends feathered.
 */
function ring(ctx: Ctx, W: number, H: number, cx: number, cy: number, rx: number, ry: number, width: number, start: number, sweep: number, alpha: number) {
  const k = 4
  const [c, x] = scratchCanvas('light-ring', W / k, H / k)
  const ax = rx / ry
  x.setTransform(ax / k, 0, 0, 1 / k, cx / k, cy / k)
  const outer = ry + width
  const g = x.createRadialGradient(0, 0, 0, 0, 0, outer)
  g.addColorStop(Math.max(0, (ry - width) / outer), rgba(BLUE, 0))
  g.addColorStop(ry / outer, rgba(mixHex(BLUE, '#ffffff', 0.12), 1))
  g.addColorStop(1, rgba(SKY, 0))
  x.fillStyle = g
  x.fillRect(-outer - 2, -outer - 2, outer * 2 + 4, outer * 2 + 4)
  if (sweep < 0.999) {
    const f = 0.08
    const s = Math.min(sweep, 1 - 2 * f)
    const cg = x.createConicGradient(start, 0, 0)
    cg.addColorStop(0, 'rgba(0,0,0,0)')
    cg.addColorStop(f, 'rgba(0,0,0,1)')
    cg.addColorStop(f + s, 'rgba(0,0,0,1)')
    cg.addColorStop(Math.min(1, 2 * f + s), 'rgba(0,0,0,0)')
    if (2 * f + s < 1) cg.addColorStop(1, 'rgba(0,0,0,0)')
    x.globalCompositeOperation = 'destination-in'
    x.fillStyle = cg
    x.fillRect(-outer - 2, -outer - 2, outer * 2 + 4, outer * 2 + 4)
  }
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(c, 0, 0, W, H)
  ctx.restore()
}

/* ---------------------------------------------------------------- tldraw's window */

function windowAt(ctx: Ctx, wd: World, sx: (x: number) => number, sy: (y: number) => number, z: number, t: number) {
  const x = sx(0)
  const y = sy(0)
  const w = wd.Wu * z
  const h = wd.Hu * z
  const r = 14 * z

  ctx.save()
  ctx.shadowColor = 'rgba(15,23,42,0.10)'
  ctx.shadowBlur = 48 * z
  ctx.shadowOffsetY = 14 * z
  ctx.fillStyle = TL.canvas
  roundRect(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.restore()

  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.clip()

  const look = lookFor(BLUE, false)
  for (const c of wd.cards) {
    if (sx(c.x + c.w) < 0 || sx(c.x) > ctx.canvas.width || sy(c.y + c.h) < 0 || sy(c.y) > ctx.canvas.height) continue
    drawCard(ctx, c.card, sx(c.x), sy(c.y), c.w * z, c.h * z, z, look, t)
  }
  for (const n of wd.notes) note(ctx, n, sx, sy, z)
  for (const k of wd.ink) {
    drawInk(
      ctx,
      k.pts.map((pt) => [sx(pt[0]), sy(pt[1])] as Pt),
      1,
      INK * z,
      k.color,
      { thinning: 0.65 },
    )
  }
  for (const a of wd.arrows) arrow(ctx, a, sx, sy, z)

  // tldraw's interface, at the window's own corners: the toolbar bottom centre, the style panel top right.
  const s = UI * z
  toolbar(ctx, x + w / 2, y + h - 8 * s, s, TOOL.select)
  stylePanel(ctx, x + w - (8 + STYLE_PANEL_W) * s, y + 8 * s, s)
  ctx.restore()

  // The window's hairline.
  ctx.save()
  ctx.strokeStyle = 'rgba(15,23,42,0.08)'
  ctx.lineWidth = Math.max(1, 1 * z)
  roundRect(ctx, x, y, w, h, r)
  ctx.stroke()
  ctx.restore()
}

/** tldraw's sticky note: square, its colour, a soft shadow, the words in tldraw's handwriting. */
function note(ctx: Ctx, n: NoteItem, sx: (x: number) => number, sy: (y: number) => number, z: number) {
  const x = sx(n.x)
  const y = sy(n.y)
  const s = n.w * z
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.16)'
  ctx.shadowBlur = 6 * z
  ctx.shadowOffsetY = 2 * z
  ctx.fillStyle = n.fill
  roundRect(ctx, x, y, s, s, 2 * z)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#000000'
  ctx.font = `400 ${22 * z}px 'Shantell Sans', cursive`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(n.words, x + s / 2, y + s / 2)
  ctx.restore()
}

/** tldraw's arrow, size M, black, gently bent, its head two open strokes. */
function arrow(ctx: Ctx, a: Arrow, sx: (x: number) => number, sy: (y: number) => number, z: number) {
  const [ax, ay] = [sx(a.a[0]), sy(a.a[1])]
  const [bx, by] = [sx(a.b[0]), sy(a.b[1])]
  const dx = bx - ax
  const dy = by - ay
  const len = Math.hypot(dx, dy)
  const nx = -dy / len
  const ny = dx / len
  const cx = (ax + bx) / 2 + nx * a.bend * z
  const cy = (ay + by) / 2 + ny * a.bend * z
  ctx.save()
  ctx.strokeStyle = TL.black
  ctx.lineWidth = STROKE * z
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.quadraticCurveTo(cx, cy, bx, by)
  ctx.stroke()
  const ang = Math.atan2(by - cy, bx - cx)
  const L = 16 * z
  ctx.beginPath()
  ctx.moveTo(bx + Math.cos(ang + Math.PI - 0.5) * L, by + Math.sin(ang + Math.PI - 0.5) * L)
  ctx.lineTo(bx, by)
  ctx.lineTo(bx + Math.cos(ang + Math.PI + 0.5) * L, by + Math.sin(ang + Math.PI + 0.5) * L)
  ctx.stroke()
  ctx.restore()
}

/* ---------------------------------------------------------------- the logo */

/**
 * The logo, in its own colours, where the camera puts it: on the canvas, then alone.
 * Round it, tldraw's blue soaks in as the ring closes and stays a little at its edges
 * through the hold; one glass sheen crosses it while it holds.
 */
function drawLogo(ctx: Ctx, logo: PreparedLogo, wd: World, sx: (x: number) => number, sy: (y: number) => number, z: number, u: number, tt: number) {
  const w = wd.lw * z
  const h = wd.lh * z
  const x = sx(wd.L[0]) - w / 2
  const y = sy(wd.L[1]) - h / 2

  const rim = tt < 5.8 ? 0 : tt < LAND ? smooth(seg(tt, 5.8, LAND)) : tt < 7.2 ? lerp(1, 0.4, smooth(seg(tt, LAND, 7.2))) : tt < 8.7 ? 0.4 : 0.4 * (1 - smooth(seg(tt, 8.7, 9.4)))
  const img = inkOf(logo)
  const sheen = seg(tt, SHEEN[0], SHEEN[1])
  const glass = sheen > 0 && sheen < 1 ? Math.sin(Math.PI * sheen) : 0

  // The blue round its edges, outside.
  if (rim > 0) {
    const halo = rimHalo(logo, Math.round(w / u), Math.round(h / u))
    const k = w / halo.lw
    ctx.save()
    ctx.globalAlpha = 0.6 * rim
    ctx.drawImage(halo.c, x - halo.pad * k, y - halo.pad * k, halo.c.width * k, halo.c.height * k)
    ctx.restore()
  }

  if (rim <= 0 && glass <= 0) {
    ctx.save()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, x, y, w, h)
    ctx.restore()
    return
  }

  // The logo with its light, composed on its own so the light stays inside its shape.
  const [c, g] = scratchCanvas('light-logo', w, h)
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, c.width, c.height)
  g.globalCompositeOperation = 'source-atop'
  if (rim > 0) {
    const inner = rimInner(logo, Math.round(w / u), Math.round(h / u))
    g.globalAlpha = 0.55 * rim
    g.drawImage(inner, 0, 0, c.width, c.height)
    g.globalAlpha = 1
  }
  if (glass > 0) {
    // One soft band of white, tilted, crossing left to right.
    const band = lerp(-0.45, 1.45, smooth(sheen)) * c.width
    const tilt = 0.35 * c.height
    const bw = Math.max(c.width * 0.22, c.height * 0.5)
    const lg = g.createLinearGradient(band - bw / 2 - tilt, 0, band + bw / 2 + tilt, 0)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, `rgba(255,255,255,${0.55 * glass})`)
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    g.setTransform(1, 0, -0.35, 1, 0, 0)
    g.fillStyle = lg
    g.fillRect(-c.width, 0, c.width * 3, c.height)
    g.setTransform(1, 0, 0, 1, 0, 0)
  }
  ctx.drawImage(c, x, y, w, h)
}

/**
 * The logo as drawn: its own colours (her pick), unless it would vanish on white
 * (a white logo, like Aries); then tldraw's black, as idea 2 settled for that case.
 */
function inkOf(logo: PreparedLogo): HTMLCanvasElement {
  return memo(`light-ink:${idOf(logo)}`, () => {
    if (lowContrastShare(logo, [255, 255, 255]) < 0.35) return logo.image
    const c = makeCanvas(logo.image.width, logo.image.height)
    const x = ctx2d(c)
    x.drawImage(logo.image, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = TL.black
    x.fillRect(0, 0, c.width, c.height)
    return c
  })
}

/** The logo's silhouette in tldraw's blue, blurred: light round its edges. Built at its held size. */
function rimHalo(logo: PreparedLogo, wu: number, hu: number): { c: HTMLCanvasElement; pad: number; lw: number } {
  return memo(`light-halo:${idOf(logo)}:${wu}:${hu}`, () => {
    const m = Math.min(wu, hu)
    const blur = 0.07 * m + 5
    const pad = Math.ceil(blur * 3)
    const c = makeCanvas(wu + pad * 2, hu + pad * 2)
    const x = ctx2d(c)
    const mask = makeCanvas(wu, hu)
    const mx = ctx2d(mask)
    mx.drawImage(logo.image, 0, 0, wu, hu)
    mx.globalCompositeOperation = 'source-in'
    mx.fillStyle = BLUE
    mx.fillRect(0, 0, wu, hu)
    x.filter = `blur(${blur}px)`
    x.drawImage(mask, pad, pad)
    x.drawImage(mask, pad, pad)
    x.filter = 'none'
    return { c, pad, lw: wu }
  })
}

/** tldraw's blue bleeding in from the logo's edges, to be laid over the logo itself. */
function rimInner(logo: PreparedLogo, wu: number, hu: number): HTMLCanvasElement {
  return memo(`light-inner:${idOf(logo)}:${wu}:${hu}`, () => {
    const m = Math.min(wu, hu)
    const blur = 0.05 * m + 3
    const pad = Math.ceil(blur * 3)
    // Blue everywhere the logo isn't, blurred so it reaches in over the edges.
    const out = makeCanvas(wu + pad * 2, hu + pad * 2)
    const ox = ctx2d(out)
    ox.fillStyle = BLUE
    ox.fillRect(0, 0, out.width, out.height)
    ox.globalCompositeOperation = 'destination-out'
    ox.drawImage(logo.image, pad, pad, wu, hu)
    const c = makeCanvas(wu, hu)
    const x = ctx2d(c)
    x.filter = `blur(${blur}px)`
    x.drawImage(out, -pad, -pad)
    x.filter = 'none'
    return c
  })
}
