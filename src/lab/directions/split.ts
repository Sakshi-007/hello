import {
  blend,
  clamp,
  cursor,
  drawInk,
  fitLogo,
  inkArrow,
  lerp,
  logoAt,
  loopAround,
  madeWith,
  pageMenu,
  rng,
  shuffle,
  strokePath,
  TL,
  toolbar,
  TOOL,
  uiScale,
  type Box,
  type Ctx,
  type Direction,
  type Env,
  type Pt,
} from '../kit'
import { CURSOR_COLOURS, DEFAULT_NOTE, drawNote, MOVE, NAMES, NOTE_FILLS, OUT, type Person } from './notes'
import { busyReal } from './split-busy'
import { pullItIn } from './split-pull'

/**
 * Sakshi's split screen, rebuilt with tldraw as the maker (5 Dec).
 *
 * Their half is plain white and holds only their logo, crisp, in its own
 * colours: no tldraw interface ever crosses into it. Our half is a tldraw
 * canvas (page menu, toolbar, collaborators' cursors), and it is where the
 * making happens:
 *
 *   0 Busy building     our half is a team at work (shapes, arrows, notes, ink),
 *                       moving past in steps; their logo stays still beside it.
 *   1 Busy building,    Sakshi's notes on it (5 Dec, night): every shape drawn the way tldraw
 *     real tldraw       draws it, after her screen recording, plus tldraw's laser; their
 *                       half starts black and turns out to be a tldraw rectangle, which
 *                       is selected and shrinks round their logo (split-busy.ts).
 *   2 Pull it in        Sakshi's idea (5 Dec, night): a pointer reaches out of tldraw,
 *                       pulls their logo in, and tldraw's window grows to fill the
 *                       screen as more people join; the puller draws a rectangle round
 *                       it and a sticker says welcome (split-pull.ts).
 *   3 Pull it in,       the same on a Mac screen in split view (her note, 6 Dec): two
 *     Mac split view    windows, a black gap with a handle between them.
 *
 * Removed at Sakshi's request, all in the history: "Makes their logo" (5 Dec; a
 * collaborator traced the logo in ink at an inhuman speed, Hello 091c5cd), "Hands it
 * across" (5 Dec; the ink sketch carried over the line: Pull it in does that job
 * better), and four Pull it in endings (6 Dec, live in e351732): typed, sticker, sticky
 * note (confusing) and paper (split-paper.ts, which didn't work).
 *
 * Everything on our side is tldraw's own vocabulary at tldraw's values, shared
 * with the welcome wall (notes.ts): its notes, cursors, curves and colours.
 */
export const split: Direction = {
  id: 'split',
  title: 'Split screen: their half, our half',
  note: 'split-pattern screen (from your voice note)',
  idea: 'Their half holds only their logo. Our half is a tldraw canvas where the making happens: a team building beside it, or a pointer that pulls their logo in.',
  combines: 'ink (tldraw’s own reveal), multiplayer cursors, sticky notes',
  variants: ['Busy building', 'Busy building: real tldraw', 'Pull it in: rectangle + sticker', 'Pull it in: Mac split view', 'Pull it in: outro'],
  draw,
}

/* ------------------------------------------------------------------ values */

const LOOP = 8000
const INK = '#1d1d1d' // tldraw's black
const SCENE_UNITS = 9 * 40 + 12 // fits the scene in our half (the width of the old hand-drawn toolbar)
const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)
const pressAt = (ms: number, at: number) => Math.sin(Math.PI * win(ms, at, 110))
/** A few pixels of drift, periodic in the loop, so a resting hand isn't frozen. */
const breathe = (ms: number, phase: number, amp: number): [number, number] => [
  Math.sin((ms / LOOP) * Math.PI * 2 * 2 + phase) * amp,
  Math.sin((ms / LOOP) * Math.PI * 2 * 3 + phase * 1.7) * amp * 0.7,
]

/* ------------------------------------------------------------------ layout */

export interface Layout {
  W: number
  H: number
  u: number
  land: boolean
  /** tldraw's UI scale: 170% (200% in 9:16), smaller if the toolbar wouldn't fit our half. */
  S: number
  theirs: Box
  ours: Box
  /** Their logo, centred in their half. */
  logo: Box | null
  /** Unit vector from our half towards theirs. */
  across: [number, number]
}

export function layout(W: number, H: number, env: Env): Layout {
  // Mid-switch between across and upright (Env.between, the Videos page's to or from 9:16): every place and size a
  // share of each, so tldraw's interface doesn't double in size as the frame turns upright. The split itself (`land`)
  // is the nearer end's.
  const b = env.between
  if (b && b.from.land !== b.to.land) return blend(layoutAs(W, H, env, b.from.land), layoutAs(W, H, env, b.to.land), b.k)
  return layoutAs(W, H, env, W >= H)
}

function layoutAs(W: number, H: number, env: Env, land: boolean): Layout {
  const u = Math.min(W, H) / 1080
  const theirs: Box = land ? { x: 0, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 }
  const ours: Box = land ? { x: W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: H / 2, w: W, h: H / 2 }
  const S = Math.min((land ? 1.7 : 2) * u, (ours.w * 0.88) / SCENE_UNITS)
  let logo: Box | null = null
  if (env.logo) {
    const { w, h } = fitLogo(env.logo, theirs.w, theirs.h, 0.46, 0.66, 0.4)
    logo = { x: theirs.x + (theirs.w - w) / 2, y: theirs.y + (theirs.h - h) / 2, w, h }
  }
  return { W, H, u, land, S, theirs, ours, logo, across: land ? [-1, 0] : [0, -1] }
}

function clipTo(ctx: Ctx, b: Box) {
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
}

function background(ctx: Ctx, L: Layout) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, L.W, L.H)
  ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
  ctx.fillRect(L.ours.x, L.ours.y, L.ours.w, L.ours.h)
}

/** tldraw's interface on our half, and the hairline between the halves. */
function chrome(ctx: Ctx, L: Layout) {
  const { S, ours, W, H } = L
  const hair = Math.max(1, L.u)
  ctx.fillStyle = '#e4e4e7'
  if (L.land) ctx.fillRect(ours.x - hair / 2, 0, hair, H)
  else ctx.fillRect(0, ours.y - hair / 2, W, hair)
  // Our half is a tldraw window: its interface at tldraw's desktop size, so the toolbar
  // and the badge sit side by side as they do in the SDK, never stacked.
  const ui = uiScale(ours.w, S)
  pageMenu(ctx, ours.x + 12 * ui, ours.y + 12 * ui, ui)
  toolbar(ctx, ours.x + ours.w / 2, ours.y + ours.h - 8 * ui, ui, TOOL.select)
  madeWith(ctx, W, H, ui)
}

function theirLogo(ctx: Ctx, L: Layout, env: Env, show: number, scale = 1) {
  if (!env.logo || !L.logo || show <= 0) return
  const b = L.logo
  ctx.save()
  ctx.globalAlpha *= show
  const cx = b.x + b.w / 2
  const cy = b.y + b.h / 2
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.drawImage(logoAt(env.logo, b.w, b.h), -b.w / 2, -b.h / 2)
  ctx.restore()
}

/**
 * Three collaborators, seeded from the customer's name: tldraw-style names, and colours from the tool's seven
 * (CURSOR_COLOURS, N3), two or three apart round the wheel so no two neighbours meet. A name typed in the tool's
 * Cursors (env.names) takes that person's place, and a colour picked there (env.colours, N4) theirs. The seed is read
 * in the same order as when the colours were USER_COLORS' twelve, so every customer keeps the names they had.
 */
export function crew(env: Env) {
  const r = rng(env.seed + 11)
  const k = Math.floor(r() * CURSOR_COLOURS.length)
  const names = shuffle(NAMES, r)
  return [0, 1, 2].map((i) => ({
    color: env.colours?.[i] || CURSOR_COLOURS[(k + i * 5) % CURSOR_COLOURS.length].hex,
    name: env.names?.[i]?.trim() || names[i],
  }))
}

/* ------------------------------------------------------ 0: busy building */

/*
 * A team at work on our half, seen through a camera that moves on in four steps
 * (700 MOVE each, then 1300 still), parallel to the line. Things get made in the
 * still moments, near the incoming edge, and scroll away with the canvas. The
 * whole board repeats every loop, one camera-length further on, so the loop is
 * exact. Their logo never moves: the partner is the still point.
 *
 * Coordinates: `al` runs along the camera's travel (down in landscape, right in
 * portrait), `ac` across it, in canvas units. One tile = one viewport of travel.
 */
type Kind = 'rect' | 'note' | 'arrow' | 'ink' | 'tick'
interface Item {
  kind: Kind
  who: number
  t: number // ms it starts being made
  dur: number
  /** Centre, as (step it's made in, fraction of the viewport along, fraction across). */
  at?: [number, number, number]
  text?: string
  from?: [number, number] // arrow: [item index, tile offset]
  to?: number
  of?: number // ink / tick: the item it marks
  color?: string
  fill?: string
}

const STEP = 2000
const STEP_MOVE = 700

function items(env: Env): Item[] {
  const r = rng(env.seed + 23)
  const fill = NOTE_FILLS[Math.floor(r() * NOTE_FILLS.length)]
  return [
    /* 0 */ { kind: 'rect', who: 0, t: 760, dur: 720, at: [0, 0.6, 0.3], text: 'sketch' },
    /* 1 */ { kind: 'note', who: 1, t: 1050, dur: 600, at: [0, 0.7, 0.72], text: 'love this', fill: DEFAULT_NOTE },
    /* 2 */ { kind: 'arrow', who: 2, t: 1500, dur: 420, from: [5, -1], to: 0 },
    /* 3 */ { kind: 'rect', who: 0, t: 2780, dur: 760, at: [1, 0.64, 0.42], text: 'prototype' },
    /* 4 */ { kind: 'arrow', who: 2, t: 3350, dur: 400, from: [0, 0], to: 3 },
    /* 5 */ { kind: 'rect', who: 0, t: 4760, dur: 680, at: [2, 0.64, 0.56], text: 'ship' },
    /* 6 */ { kind: 'ink', who: 1, t: 4800, dur: 650, of: 3, color: TL.red },
    /* 7 */ { kind: 'arrow', who: 2, t: 5520, dur: 400, from: [3, 0], to: 5 },
    /* 8 */ { kind: 'note', who: 1, t: 6800, dur: 700, at: [3, 0.66, 0.76], text: `hi ${env.name} 👋`, fill },
    /* 9 */ { kind: 'tick', who: 0, t: 6880, dur: 380, of: 5, color: TL.green },
  ]
}

function busy(ctx: Ctx, ms: number, env: Env, L: Layout) {
  const { S, ours, land } = L
  const Z = S * 0.62 // canvas zoom: shapes a little smaller than the interface
  const span = (land ? ours.h : ours.w) / Z // one tile, in units
  const wide = (land ? ours.w : ours.h) / Z
  const RECT: [number, number] = land ? [220, 110] : [180, 104]
  const NOTE_U = 200
  const people = crew(env)
  const list = items(env)

  const camAt = (t: number) => {
    const s = Math.floor(t / STEP)
    return ((s + MOVE(clamp((t - s * STEP) / STEP_MOVE))) / 4) * span
  }
  const cam = camAt(ms)
  const toScreen = (al: number, ac: number, k = 0): [number, number] => {
    const a = (al + k * span - cam) * Z
    return land ? [ours.x + ac * Z, ours.y + a] : [ours.x + a, ours.y + ac * Z]
  }
  const centre = (i: number): [number, number] => {
    const [s, fa, fc] = list[i].at!
    return [((s + 1) / 4 + fa) * span, fc * wide]
  }
  const half = (i: number): [number, number] => {
    const it = list[i]
    if (it.kind === 'note') return [NOTE_U / 2, NOTE_U / 2]
    const [w, h] = RECT
    return land ? [h / 2, w / 2] : [w / 2, h / 2] // [along, across]
  }
  /** Where the line from a's centre to b's leaves a's box, with tldraw's small gap. */
  const edge = (a: [number, number], hA: [number, number], b: [number, number], gap: number): [number, number] => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const t = Math.min(hA[0] / Math.max(1e-6, Math.abs(dx)), hA[1] / Math.max(1e-6, Math.abs(dy)))
    const len = Math.hypot(dx, dy)
    return [a[0] + dx * t + (dx / len) * gap, a[1] + dy * t + (dy / len) * gap]
  }
  const arrowEnds = (it: Item): [[number, number], [number, number]] => {
    const [fi, fk] = it.from!
    const a0 = centre(fi)
    const a: [number, number] = [a0[0] + fk * span, a0[1]]
    const b = centre(it.to!)
    return [edge(a, half(fi), b, 14), edge(b, half(it.to!), a, 14)]
  }
  const inkPts = (it: Item): [number, number][] => {
    const [al, ac] = centre(it.of!)
    const [ha, hc] = half(it.of!)
    if (it.kind === 'ink') {
      // In page units, as (along, across).
      return loopAround(0, 0, ha + 16, hc + 18, 5, 1.08).map(([x, y]) => [al + x, ac + y])
    }
    // A tick just past the shape's far corner.
    const o: [number, number] = [al + ha * 0.2, ac + hc + 34]
    const pts: [number, number][] = []
    const A: [number, number] = [-14, -10]
    const B: [number, number] = [0, 6]
    const C: [number, number] = [26, -30]
    const tri = land ? ([p0, p1]: [number, number]) => [p1, p0] as [number, number] : (p: [number, number]) => p
    for (let i = 0; i <= 8; i++) pts.push([A[0] + (B[0] - A[0]) * (i / 8), A[1] + (B[1] - A[1]) * (i / 8)])
    for (let i = 1; i <= 14; i++) pts.push([B[0] + (C[0] - B[0]) * (i / 14), B[1] + (C[1] - B[1]) * (i / 14)])
    // Draw the tick upright on screen: author it in screen orientation, then map.
    return pts.map((p) => {
      const q = tri(p)
      return [o[0] + q[0], o[1] + q[1]] as [number, number]
    })
  }

  /** The cursor's page position during the making of item `i` at progress `f` (0 – 1). */
  const handAt = (i: number, f: number): [number, number] => {
    const it = list[i]
    if (it.kind === 'rect') {
      const [al, ac] = centre(i)
      const [ha, hc] = half(i)
      const drag = MOVE(clamp(f / 0.58))
      return [al - ha + 2 * ha * drag, ac - hc + 2 * hc * drag]
    }
    if (it.kind === 'note') {
      const [al, ac] = centre(i)
      const t = OUT(clamp((f - 0.15) / 0.5))
      return [al + (NOTE_U * 0.62 - 0) * t, ac + NOTE_U * 0.3 * t]
    }
    if (it.kind === 'arrow') {
      const [a, b] = arrowEnds(it)
      const t = MOVE(f)
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
    }
    const pts = inkPts(it)
    const p = pts[Math.min(pts.length - 1, Math.round(f * (pts.length - 1)))]
    return [p[0], p[1]]
  }

  /** Where they wait after item `i`: off the shape they just pointed at, so their name tag covers nothing. */
  const restAt = (i: number): [number, number] => {
    const it = list[i]
    const h = handAt(i, 1)
    if (it.kind !== 'arrow') return h
    const [a, b] = arrowEnds(it)
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const d: [number, number] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
    return [h[0] - d[0] * 70 - d[1] * 30, h[1] - d[1] * 70 + d[0] * 30]
  }
  const after = (i: number, sinceEnd: number): [number, number] => {
    const p = handAt(i, 1)
    const q = restAt(i)
    const t = OUT(clamp(sinceEnd / 380))
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]
  }

  // Each person's actions in order, with the loop's neighbours on either side.
  const handOf = (who: number): [number, number] | null => {
    const mine = list.map((it, i) => ({ it, i })).filter(({ it }) => it.who === who)
    const ext = [
      ...mine.map((a) => ({ ...a, t: a.it.t - LOOP, k: -1 })),
      ...mine.map((a) => ({ ...a, t: a.it.t, k: 0 })),
      ...mine.map((a) => ({ ...a, t: a.it.t + LOOP, k: 1 })),
    ]
    for (let j = 0; j < ext.length; j++) {
      const a = ext[j]
      const end = a.t + a.it.dur
      if (ms >= a.t && ms <= end) {
        const p = handAt(a.i, (ms - a.t) / a.it.dur)
        return [p[0] + a.k * span, p[1]]
      }
      const b = ext[j + 1]
      if (b && ms > end && ms < b.t) {
        const go = Math.max(end + 420, b.t - 620)
        const pa = after(a.i, Math.min(ms, go) - end)
        const pb = handAt(b.i, 0)
        const A: [number, number] = [pa[0] + a.k * span, pa[1]]
        const B: [number, number] = [pb[0] + b.k * span, pb[1]]
        const t = MOVE(win(ms, go, b.t - go))
        const br = breathe(ms, who * 2.1, 3)
        const still = 1 - Math.sin(Math.PI * t)
        return [lerp(A[0], B[0], t) + br[0] * still * 0.6, lerp(A[1], B[1], t) + br[1] * still * 0.6]
      }
    }
    return null
  }

  ctx.save()
  clipTo(ctx, ours)
  // Older copies first, so newer work sits on top. Copy k of an item was made
  // k loops ago; this loop's copy exists once its time has come.
  for (const k of [-2, -1, 0]) {
    list.forEach((it, i) => {
      if (k === 0 && ms < it.t) return
      drawItem(ctx, it, i, k, k === 0 ? clamp((ms - it.t) / it.dur) : 1)
    })
  }
  // Each person's selection: their colour around what they just made, until they move on.
  people.forEach((p, who) => {
    list.forEach((it, i) => {
      if (it.who !== who || (it.kind !== 'rect' && it.kind !== 'note')) return
      const next = list.filter((o) => o.who === who && o.t > it.t)[0]
      const until = next ? Math.max(it.t + it.dur + 180, next.t - 620) : list.filter((o) => o.who === who)[0].t - 620 + LOOP
      for (const off of [0, -LOOP]) {
        const s = ms - off
        const from = it.kind === 'rect' ? it.t + it.dur * 0.58 : it.t // a rectangle is selected once it's drawn
        if (s < from || s > until) continue
        const [al, ac] = centre(i)
        const [ha, hc] = half(i)
        const k = off ? -1 : 0
        const a = toScreen(al - ha, ac - hc, k)
        const b = toScreen(al + ha, ac + hc, k)
        ctx.save()
        ctx.globalAlpha = 0.7
        ctx.strokeStyle = p.color
        ctx.lineWidth = 1.5 * S
        const pad = 4 * S
        ctx.strokeRect(Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.abs(b[0] - a[0]) + pad * 2, Math.abs(b[1] - a[1]) + pad * 2)
        ctx.restore()
      }
    })
  })
  people.forEach((p, who) => {
    const h = handOf(who)
    if (!h) return
    const [x, y] = toScreen(h[0], h[1])
    const press = Math.max(0, ...list.filter((it) => it.who === who && it.kind === 'note').map((it) => pressAt(ms, it.t - 40)))
    cursor(ctx, x, y, S, p.color, p.name, press)
  })
  ctx.restore()

  function drawItem(c: Ctx, it: Item, i: number, k: number, f: number) {
    if (it.kind === 'rect') {
      const [al, ac] = centre(i)
      const [ha, hc] = half(i)
      const drag = MOVE(clamp(f / 0.58))
      const a = toScreen(al - ha, ac - hc, k)
      const b0 = toScreen(al + ha, ac + hc, k)
      const b: [number, number] = [lerp(a[0], b0[0], drag), lerp(a[1], b0[1], drag)]
      if (Math.abs(b[0] - a[0]) < 2 || Math.abs(b[1] - a[1]) < 2) return
      drawRect(c, a, b, 3.5 * Z, i * 7 + 3)
      const typed = Math.floor(clamp((f - 0.62) / 0.34) * it.text!.length)
      if (typed > 0) {
        c.save()
        c.fillStyle = INK
        c.font = `400 ${32 * Z}px 'Shantell Sans', sans-serif` // tldraw's label size xl, as on the notes
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(it.text!.slice(0, typed), (a[0] + b0[0]) / 2, (a[1] + b0[1]) / 2 + 1 * Z)
        c.restore()
      }
    } else if (it.kind === 'note') {
      const [al, ac] = centre(i)
      const [x, y] = toScreen(al, ac, k)
      const land = OUT(clamp(f / 0.3))
      const typed = Math.floor(clamp((f - 0.25) / 0.7) * [...it.text!].length)
      const person = { fill: it.fill!, text: it.text!, lift: 0.8 } as Person
      drawNote(c, x, y, Z, person, [...it.text!].slice(0, typed).join(''), land, 1)
    } else if (it.kind === 'arrow') {
      const [a, b0] = arrowEnds(it)
      const t = MOVE(f)
      const bb: [number, number] = [lerp(a[0], b0[0], t), lerp(a[1], b0[1], t)]
      const A = toScreen(a[0], a[1], k)
      const B = toScreen(bb[0], bb[1], k)
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 6 * Z) return
      const mid: [number, number] = [(A[0] + B[0]) / 2 + (B[1] - A[1]) * 0.06, (A[1] + B[1]) / 2 - (B[0] - A[0]) * 0.06]
      inkArrow(c, A, mid, B, 1, 3.5 * Z, INK)
    } else {
      const pts = inkPts(it).map(([al, ac]) => toScreen(al, ac, k)) as Pt[]
      drawInk(c, pts, f, 3.5 * Z * 1.1, it.color!, { thinning: 0.4, taper: 3.5 * Z * 2 })
    }
  }
}

/** A tldraw geo rectangle in the draw style: one slightly uneven stroke, size m. */
function drawRect(ctx: Ctx, a: [number, number], b: [number, number], size: number, seed: number) {
  const r = rng(seed)
  const x0 = Math.min(a[0], b[0])
  const y0 = Math.min(a[1], b[1])
  const x1 = Math.max(a[0], b[0])
  const y1 = Math.max(a[1], b[1])
  const j = () => (r() - 0.5) * size * 0.5
  const corners: [number, number][] = [
    [x0 + j(), y0 + j()],
    [x1 + j(), y0 + j()],
    [x1 + j(), y1 + j()],
    [x0 + j(), y1 + j()],
  ]
  const pts: Pt[] = []
  for (let s = 0; s < 4; s++) {
    const p = corners[s]
    const q = corners[(s + 1) % 4]
    const n = 10
    for (let i = 0; i < n; i++) pts.push([lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)])
  }
  pts.push([corners[0][0] + size * 0.6, corners[0][1]])
  ctx.fillStyle = INK
  ctx.fill(strokePath(pts, size, { thinning: 0.1, taper: 0, simulate: false }))
}

/* ------------------------------------------------------------------ draw */

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = (((p % 1) + 1) % 1) * LOOP
  const L = layout(W, H, env)
  // Pull it in draws its own worlds and interface (tldraw's window moves).
  if (env.variant >= 2 && env.variant <= 4) return pullItIn(ctx, ms, env, L, env.variant >= 3, env.variant === 4)
  // Layers, for exporting the end state piece by piece (lab ?layers=bg,card,logo,welcome,selection; variant 1).
  const bg = !env.layers || env.layers.includes('bg')
  if (bg) background(ctx, L)
  if (env.variant === 1) busyReal(ctx, ms, env, L)
  else {
    busy(ctx, ms, env, L)
    theirLogo(ctx, L, env, 1)
  }
  if (bg) chrome(ctx, L)
}
