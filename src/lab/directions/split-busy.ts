import { clamp, cursor, drawInk, lerp, loopAround, rng, TL, type Box, type Ctx, type Env, type Pt } from '../kit'
import {
  arrow,
  arrowEnd,
  collaboratorOutline,
  drawFont,
  geoOutline,
  geoShape,
  laserTrail,
  LASER_DELAY,
  LASER_FADE,
  selectionBox,
  TEXT,
  TLC,
  type GeoStyle,
} from '../tl-shapes'
import { DEFAULT_NOTE, drawNote, MOVE, NOTE_FILLS, OUT, type Person } from './notes'
import { crew, type Layout } from './split'
import { logoWhite } from './split-pull'

/*
 * "Busy building, real tldraw": Sakshi's notes on busy building (5 Dec, night).
 *
 * Their half starts as their black world with their logo in white, as in Pull it in.
 * Then it turns out to be a tldraw rectangle all along: it's selected (tldraw's blue
 * box and handles) and shrinks around the logo, which stays exactly where it is, and
 * the canvas shows round it. "Welcome to tldraw" is just there once it has settled,
 * not typed: our half is busy enough. No cursor on their half: the resize is tldraw's
 * own animateShapes (easeInOutCubic), the way an SDK app moves a shape.
 *
 * Our half is busy building as she liked it (the same people, steps and camera), with
 * every shape now drawn the way tldraw draws it (../tl-shapes.ts), after her screen
 * recording: a dashed rectangle with the hatch fill, a thick pill in grey (her
 * favourite), an ellipse, dotted arrows bound to them, notes. The hand-made marks stay
 * (the red circle, the tick), and one collaborator points at the ellipse with tldraw's
 * laser before it gets its tick. Collaborators' selections are outlines of the shape in
 * their colour, as tldraw shows them.
 *
 * Choreography (the choreograph skill), their half, in ms:
 *    650  selected                          Support: the cause, before the move
 *    900  shrinks to the card (800)         Lead; the selection rides with it (carry)
 *   1800  "Welcome to tldraw" appears       Support: after the box settles (sequence)
 *   6900  the words go; 7000 the box grows back (750), deselected at 7800 = frame one
 *   Static: the logo, never moves.
 */

const LOOP = 8000
const STEP = 2000
const STEP_MOVE = 700
const INK = TLC.black.solid
const WELCOME = 'Welcome to tldraw'

const SELECT = 650
const SHRINK = 900
const SHRINK_DUR = 800
const WORDS_ON = 1800
const WORDS_OFF = 6900
const GROW = 7000
const GROW_DUR = 750
const DESELECT = 7800

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)
const pressAt = (ms: number, at: number) => Math.sin(Math.PI * win(ms, at, 110))
/** tldraw's EASINGS.easeInOutCubic, the default for animateShapes. */
const inOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const breathe = (ms: number, phase: number, amp: number): [number, number] => [
  Math.sin((ms / LOOP) * Math.PI * 2 * 2 + phase) * amp,
  Math.sin((ms / LOOP) * Math.PI * 2 * 3 + phase * 1.7) * amp * 0.7,
]

function clip(ctx: Ctx, b: Box) {
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
}

export function busyReal(ctx: Ctx, ms: number, env: Env, L: Layout) {
  const Z = L.S * 0.62 // canvas zoom, as in busy building
  theirSide(ctx, ms, env, L, Z)
  if (want(env, 'bg')) ourSide(ctx, ms, env, L, Z)
}

/** Layers, for exporting the end state piece by piece: bg (everything else), card, logo, welcome, selection. */
const want = (env: Env, id: string) => !env.layers || env.layers.includes(id)

/* ------------------------------------------------------------- their half */

function theirSide(ctx: Ctx, ms: number, env: Env, L: Layout, Z: number) {
  const T = L.theirs
  ctx.save()
  clip(ctx, T)
  if (want(env, 'bg')) {
    ctx.fillStyle = TLC.background
    ctx.fillRect(T.x, T.y, T.w, T.h)
  }

  // The card it settles into: the logo with an even margin round it.
  const lg = L.logo
  const P = Math.max(36 * Z, 0.09 * Math.min(T.w, T.h))
  const card: Box = lg
    ? { x: lg.x - P, y: lg.y - P, w: lg.w + P * 2, h: lg.h + P * 2 }
    : { x: T.x + T.w * 0.2, y: T.y + T.h * 0.3, w: T.w * 0.6, h: T.h * 0.4 }
  const k = inOutCubic(win(ms, SHRINK, SHRINK_DUR)) - inOutCubic(win(ms, GROW, GROW_DUR))
  const box: Box = {
    x: lerp(T.x, card.x, k),
    y: lerp(T.y, card.y, k),
    w: lerp(T.w, card.w, k),
    h: lerp(T.h, card.h, k),
  }
  // A tldraw rectangle: black, solid fill, solid line.
  if (want(env, 'card')) geoShape(ctx, box.x, box.y, box.w, box.h, Z, { geo: 'rectangle', dash: 'solid', fill: 'fill', size: 'm', seed: 1 })
  if (env.logo && lg && want(env, 'logo')) ctx.drawImage(logoWhite(env.logo, lg.w, lg.h), lg.x, lg.y, lg.w, lg.h)

  if (ms >= WORDS_ON && ms < WORDS_OFF && want(env, 'welcome')) {
    // A tldraw text shape, size xl, centred under the card.
    const size = TEXT.xl * Z
    ctx.fillStyle = INK
    ctx.font = drawFont(size)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const below = card.y + card.h + Math.max(28 * Z, 0.05 * Math.min(T.w, T.h)) + size * 0.68
    ctx.fillText(WELCOME, T.x + T.w / 2, Math.min(below, T.y + T.h - size))
  }
  if (ms >= SELECT && ms < DESELECT && want(env, 'selection')) selectionBox(ctx, box.x, box.y, box.w, box.h, L.S)
  ctx.restore()
}

/* --------------------------------------------------------------- our half */

/*
 * As busy building: a camera that steps on four times a loop (700 MOVE, then 1300 still),
 * parallel to the line; things get made in the still moments near the incoming edge.
 * `al` runs along the camera's travel, `ac` across it, in canvas units.
 */
type Kind = 'geo' | 'note' | 'arrow' | 'ink' | 'tick' | 'laser'
interface Item {
  kind: Kind
  who: number
  t: number
  dur: number
  /** Centre, as (step it's made in, fraction of the viewport along, fraction across). */
  at?: [number, number, number]
  /** Width and height on screen, in units. */
  size?: [number, number]
  style?: Omit<GeoStyle, 'seed'>
  text?: string
  from?: [number, number] // arrow: [item index, tile offset]
  to?: number
  of?: number // ink, tick, laser: the item it marks
  color?: string
  fill?: string
}

function items(env: Env): Item[] {
  const r = rng(env.seed + 23)
  const fill = NOTE_FILLS[Math.floor(r() * NOTE_FILLS.length)]
  return [
    /* 0 */ { kind: 'geo', who: 0, t: 760, dur: 720, at: [0, 0.6, 0.3], size: [220, 112], text: 'sketch', style: { geo: 'rectangle', dash: 'dashed', fill: 'pattern', size: 'l' } },
    /* 1 */ { kind: 'note', who: 1, t: 1050, dur: 600, at: [0, 0.7, 0.72], text: 'love this', fill: DEFAULT_NOTE },
    /* 2 */ { kind: 'arrow', who: 2, t: 1500, dur: 420, from: [5, -1], to: 0 },
    /* 3 */ { kind: 'geo', who: 0, t: 2780, dur: 760, at: [1, 0.64, 0.42], size: [256, 116], text: 'prototype', style: { geo: 'oval', dash: 'draw', fill: 'solid', size: 'xl' } },
    /* 4 */ { kind: 'arrow', who: 2, t: 3350, dur: 400, from: [0, 0], to: 3 },
    /* 5 */ { kind: 'geo', who: 0, t: 4760, dur: 680, at: [2, 0.64, 0.56], size: [196, 124], text: 'ship', style: { geo: 'ellipse', dash: 'draw', fill: 'semi', size: 'l' } },
    /* 6 */ { kind: 'ink', who: 1, t: 4800, dur: 650, of: 3, color: TL.red },
    /* 7 */ { kind: 'arrow', who: 2, t: 5520, dur: 400, from: [3, 0], to: 5 },
    /* 8 */ { kind: 'note', who: 1, t: 6800, dur: 700, at: [3, 0.66, 0.76], text: `hi ${env.name} 👋`, fill },
    /* 9 */ { kind: 'laser', who: 2, t: 6720, dur: 640, of: 5 },
    /* 10 */ { kind: 'tick', who: 0, t: 7360, dur: 380, of: 5, color: TL.green },
  ]
}

const NOTE_U = 200

function ourSide(ctx: Ctx, ms: number, env: Env, L: Layout, Z: number) {
  const { S, ours, land } = L
  const span = (land ? ours.h : ours.w) / Z
  const wide = (land ? ours.w : ours.h) / Z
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
  /** Half sizes as [along, across]. */
  const half = (i: number): [number, number] => {
    const it = list[i]
    if (it.kind === 'note') return [NOTE_U / 2, NOTE_U / 2]
    const [w, h] = it.size!
    return land ? [h / 2, w / 2] : [w / 2, h / 2]
  }
  /** Screen box of a finished shape. */
  const screenBox = (i: number, k: number): Box => {
    const [al, ac] = centre(i)
    const [ha, hc] = half(i)
    const a = toScreen(al - ha, ac - hc, k)
    const b = toScreen(al + ha, ac + hc, k)
    return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }
  }
  /** A bound arrow's ends, in canvas units: from the outline of one shape to the next. */
  const arrowEnds = (it: Item): [[number, number], [number, number]] => {
    const [fi, fk] = it.from!
    const a0 = centre(fi)
    const a: [number, number] = [a0[0] + fk * span, a0[1]]
    const b = centre(it.to!)
    const end = (j: number, c: [number, number], other: [number, number]) => {
      const it2 = list[j]
      const [ha, hc] = half(j)
      if (it2.kind === 'note') return arrowEnd('rectangle', c[0], c[1], ha, hc, other, 1)
      return arrowEnd(it2.style!.geo, c[0], c[1], ha, hc, other, 1)
    }
    return [end(fi, a, b), end(it.to!, b, a)]
  }
  const markPts = (it: Item): [number, number][] => {
    const [al, ac] = centre(it.of!)
    const [ha, hc] = half(it.of!)
    if (it.kind === 'ink') return loopAround(0, 0, ha + 16, hc + 18, 5, 1.08).map(([x, y]) => [al + x, ac + y])
    if (it.kind === 'laser') {
      // Three quick swipes under the shape, "this one", authored upright on screen.
      const [hw, hh] = land ? [hc, ha] : [ha, hc]
      const pts: [number, number][] = []
      for (let i = 0; i <= 90; i++) {
        const t = i / 90
        pts.push([-hw * 0.95 * Math.cos(Math.PI * 3 * t), hh + 24 + 9 * t + 4 * Math.sin(Math.PI * 6 * t)])
      }
      return pts.map(([x, y]) => (land ? [al + y, ac + x] : [al + x, ac + y]) as [number, number])
    }
    // A tick just past the shape's far side, upright on screen.
    const o: [number, number] = [al + ha * 0.2, ac + hc + 34]
    const pts: [number, number][] = []
    const A: [number, number] = [-14, -10]
    const B: [number, number] = [0, 6]
    const C: [number, number] = [26, -30]
    for (let i = 0; i <= 8; i++) pts.push([lerp(A[0], B[0], i / 8), lerp(A[1], B[1], i / 8)])
    for (let i = 1; i <= 14; i++) pts.push([lerp(B[0], C[0], i / 14), lerp(B[1], C[1], i / 14)])
    return pts.map((p) => {
      const q = land ? [p[1], p[0]] : p
      return [o[0] + q[0], o[1] + q[1]] as [number, number]
    })
  }

  /** The cursor's canvas position while making item `i`, at progress `f`. */
  const handAt = (i: number, f: number): [number, number] => {
    const it = list[i]
    if (it.kind === 'geo') {
      const [al, ac] = centre(i)
      const [ha, hc] = half(i)
      const drag = MOVE(clamp(f / 0.58))
      return [al - ha + 2 * ha * drag, ac - hc + 2 * hc * drag]
    }
    if (it.kind === 'note') {
      const [al, ac] = centre(i)
      const t = OUT(clamp((f - 0.15) / 0.5))
      return [al + NOTE_U * 0.62 * t, ac + NOTE_U * 0.3 * t]
    }
    if (it.kind === 'arrow') {
      const [a, b] = arrowEnds(it)
      const t = MOVE(f)
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
    }
    const pts = markPts(it)
    return pts[Math.min(pts.length - 1, Math.round(f * (pts.length - 1)))]
  }
  const restAt = (i: number): [number, number] => {
    const it = list[i]
    const h = handAt(i, 1)
    if (it.kind !== 'arrow') return h
    const [a, b] = arrowEnds(it)
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const d: [number, number] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    return [h[0] - d[0] * 70 - d[1] * 30, h[1] - d[1] * 70 + d[0] * 30]
  }
  const after = (i: number, sinceEnd: number): [number, number] => {
    const p = handAt(i, 1)
    const q = restAt(i)
    const t = OUT(clamp(sinceEnd / 380))
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]
  }
  const handOf = (who: number): [number, number] | null => {
    const mine = list.map((it, i) => ({ it, i })).filter(({ it }) => it.who === who)
    const ext = [-1, 0, 1].flatMap((k) => mine.map((a) => ({ ...a, t: a.it.t + k * LOOP, k })))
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
  clip(ctx, ours)
  // Older copies first, so newer work sits on top.
  for (const k of [-2, -1, 0]) {
    list.forEach((it, i) => {
      if (k === 0 && ms < it.t) return
      drawItem(it, i, k, k === 0 ? clamp((ms - it.t) / it.dur) : 1)
    })
  }
  // Each collaborator's selection: the outline of what they just made, until they move on.
  people.forEach((p, who) => {
    list.forEach((it, i) => {
      if (it.who !== who || (it.kind !== 'geo' && it.kind !== 'note')) return
      const next = list.filter((o) => o.who === who && o.t > it.t)[0]
      const until = next ? Math.max(it.t + it.dur + 180, next.t - 620) : list.filter((o) => o.who === who)[0].t - 620 + LOOP
      for (const off of [0, -LOOP]) {
        const s = ms - off
        const from = it.kind === 'geo' ? it.t + it.dur * 0.58 : it.t // a shape is selected once it's drawn
        if (s < from || s > until) continue
        const b = screenBox(i, off ? -1 : 0)
        const path = it.kind === 'geo' ? geoOutline(it.style!.geo, b.x, b.y, b.w, b.h) : geoOutline('rectangle', b.x, b.y, b.w, b.h)
        collaboratorOutline(ctx, path, p.color, S)
      }
    })
  })
  // The laser: drawn while the pointer moves, held, then eaten from its tail.
  list.forEach((it) => {
    if (it.kind !== 'laser') return
    for (const k of [0, -1]) {
      const s = ms - k * LOOP
      const stop = it.t + it.dur
      if (s < it.t || s > stop + LASER_DELAY + LASER_FADE) continue
      const pts = markPts(it)
      const n = Math.max(2, Math.round(clamp((s - it.t) / it.dur) * (pts.length - 1)) + 1)
      const fade = win(s, stop + LASER_DELAY, LASER_FADE)
      const gone = Math.floor(fade * fade * n)
      if (n - gone < 2) continue
      laserTrail(ctx, pts.slice(gone, n).map(([al, ac]) => toScreen(al, ac, k)), S)
    }
  })
  people.forEach((p, who) => {
    const h = handOf(who)
    if (!h) return
    const [x, y] = toScreen(h[0], h[1])
    const press = Math.max(0, ...list.filter((it) => it.who === who && it.kind === 'note').map((it) => pressAt(ms, it.t - 40)))
    cursor(ctx, x, y, S, p.color, p.name, press)
  })
  ctx.restore()

  function drawItem(it: Item, i: number, k: number, f: number) {
    if (it.kind === 'geo') {
      // Drawn by dragging from one corner to the other, as tldraw's geo tool does.
      const [al, ac] = centre(i)
      const [ha, hc] = half(i)
      const drag = MOVE(clamp(f / 0.58))
      const a = toScreen(al - ha, ac - hc, k)
      const b0 = toScreen(al + ha, ac + hc, k)
      const b: [number, number] = [lerp(a[0], b0[0], drag), lerp(a[1], b0[1], drag)]
      const x = Math.min(a[0], b[0])
      const y = Math.min(a[1], b[1])
      const w = Math.abs(b[0] - a[0])
      const h = Math.abs(b[1] - a[1])
      if (w < 2 || h < 2) return
      const typed = Math.floor(clamp((f - 0.62) / 0.34) * it.text!.length)
      geoShape(ctx, x, y, w, h, Z, { ...it.style!, seed: i * 13 + 5 }, it.text!.slice(0, typed))
    } else if (it.kind === 'note') {
      const [al, ac] = centre(i)
      const [x, y] = toScreen(al, ac, k)
      const land = OUT(clamp(f / 0.3))
      const typed = Math.floor(clamp((f - 0.25) / 0.7) * [...it.text!].length)
      const person = { fill: it.fill!, text: it.text!, lift: 0.8 } as Person
      drawNote(ctx, x, y, Z, person, [...it.text!].slice(0, typed).join(''), land, 1)
    } else if (it.kind === 'arrow') {
      const [a, b0] = arrowEnds(it)
      const t = MOVE(f)
      const bb: [number, number] = [lerp(a[0], b0[0], t), lerp(a[1], b0[1], t)]
      const A = toScreen(a[0], a[1], k)
      const B = toScreen(bb[0], bb[1], k)
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 6 * Z) return
      arrow(ctx, A, B, Z, 'l', 'dotted', TLC.black, i)
    } else if (it.kind === 'ink' || it.kind === 'tick') {
      const pts = markPts(it).map(([al, ac]) => toScreen(al, ac, k)) as Pt[]
      drawInk(ctx, pts, f, 3.5 * Z * 1.1, it.color!, { thinning: 0.4, taper: 3.5 * Z * 2 })
    }
  }
}
