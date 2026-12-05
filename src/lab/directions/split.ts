import {
  clamp,
  cursor,
  drawInk,
  fitLogo,
  idOf,
  inkArrow,
  lerp,
  logoAt,
  loopAround,
  madeWith,
  makeCanvas,
  memo,
  pageMenu,
  rng,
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
import { DEFAULT_NOTE, drawNote, MOVE, NAMES, NOTE_FILLS, OUT, PEOPLE, type Person } from './notes'

/**
 * Sakshi's split screen, rebuilt with tldraw as the maker (5 Dec).
 *
 * Their half is plain white and holds only their logo, crisp, in its own
 * colours: no tldraw interface ever crosses into it. Our half is a tldraw
 * canvas (page menu, toolbar, collaborators' cursors), and it is where the
 * making happens. Three ways for our half to make, so she can feel each one:
 *
 *   0 Makes their logo  a collaborator traces the logo in ink on our half; the
 *                       moment the last stroke lands, the finished logo is there
 *                       on theirs. Workshop and gallery.
 *   1 Hands it across   the ink sketch is picked up and carried over the line;
 *                       whatever has crossed is the real logo, whatever hasn't
 *                       is still ink. The line is where sketch becomes product.
 *   2 Busy building     our half is a team at work (shapes, arrows, notes, ink),
 *                       moving past in steps; their logo stays still beside it.
 *
 * Everything on our side is tldraw's own vocabulary at tldraw's values, shared
 * with the welcome wall (notes.ts): its notes, cursors, curves and colours.
 */
export const split: Direction = {
  id: 'split',
  title: 'Split screen: their half, our half',
  note: 'split-pattern screen (from your voice note)',
  idea: 'Their half is plain white with their logo and nothing else. Our half is a tldraw canvas where the making happens: the logo traced in ink, handed across the line, or a team building beside it.',
  combines: 'ink (tldraw’s own reveal), multiplayer cursors, sticky notes',
  variants: ['Makes their logo', 'Hands it across', 'Busy building'],
  shortlisted: true, // Sakshi, 5 Dec: one of the final three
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

interface Layout {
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
  /** The same box, centred in our half. */
  sketch: Box | null
  /** Unit vector from our half towards theirs. */
  across: [number, number]
}

function layout(W: number, H: number, env: Env): Layout {
  const u = Math.min(W, H) / 1080
  const land = W >= H
  const theirs: Box = land ? { x: 0, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 }
  const ours: Box = land ? { x: W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: H / 2, w: W, h: H / 2 }
  const S = Math.min((land ? 1.7 : 2) * u, (ours.w * 0.88) / SCENE_UNITS)
  let logo: Box | null = null
  let sketch: Box | null = null
  if (env.logo) {
    const { w, h } = fitLogo(env.logo, theirs.w, theirs.h, 0.46, 0.66, 0.4)
    logo = { x: theirs.x + (theirs.w - w) / 2, y: theirs.y + (theirs.h - h) / 2, w, h }
    sketch = { x: ours.x + (ours.w - w) / 2, y: ours.y + (ours.h - h) / 2, w, h }
  }
  return { W, H, u, land, S, theirs, ours, logo, sketch, across: land ? [-1, 0] : [0, -1] }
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

/** Three collaborators, seeded from the customer's name: tldraw's own names and colours. */
function crew(env: Env) {
  const r = rng(env.seed + 11)
  const k = Math.floor(r() * PEOPLE.length)
  const names = [...NAMES].sort(() => r() - 0.5)
  return [0, 1, 2].map((i) => ({ color: PEOPLE[(k + i * 5) % PEOPLE.length], name: names[i] }))
}

/* ------------------------------------------------------- tracing the logo */

/**
 * The logo's outlines, read from its pixels (marching squares on the alpha, or
 * on darkness for a logo on an opaque box), in 0 – 1 logo coordinates, ordered
 * left to right the way a hand would trace a wordmark.
 */
function trace(env: Env): [number, number][][] {
  const logo = env.logo!
  return memo(`split-trace:${idOf(logo)}`, () => {
    const a = logo.width / logo.height
    const M = 260
    const iw = Math.max(8, Math.round(a >= 1 ? M : M * a))
    const ih = Math.max(8, Math.round(a >= 1 ? M / a : M))
    const gw = iw + 2
    const gh = ih + 2
    const c = makeCanvas(gw, gh)
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 1, 1, iw, ih)
    const d = x.getImageData(0, 0, gw, gh).data
    const v = new Float32Array(gw * gh)
    for (let i = 0; i < gw * gh; i++) {
      const al = d[i * 4 + 3] / 255
      if (logo.isOpaque) {
        const lum = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255
        v[i] = (1 - lum) * al
      } else v[i] = al
    }
    const T = 0.5
    const inside = (i: number) => (v[i] >= T ? 1 : 0)
    // Edge ids: 2·cell for the horizontal edge to the right of a pixel, +1 for the vertical one below.
    const hE = (cx: number, cy: number) => (cy * gw + cx) * 2
    const vE = (cx: number, cy: number) => (cy * gw + cx) * 2 + 1
    const point = (e: number): [number, number] => {
      const cell = e >> 1
      const px = cell % gw
      const py = Math.floor(cell / gw)
      const va = v[cell]
      const vb = e & 1 ? v[cell + gw] : v[cell + 1]
      const t = vb === va ? 0.5 : clamp((T - va) / (vb - va))
      return e & 1 ? [px, py + t] : [px + t, py]
    }
    const segs: [number, number][] = []
    for (let cy = 0; cy < gh - 1; cy++) {
      for (let cx = 0; cx < gw - 1; cx++) {
        const i = cy * gw + cx
        const code = (inside(i) << 3) | (inside(i + 1) << 2) | (inside(i + gw + 1) << 1) | inside(i + gw)
        if (code === 0 || code === 15) continue
        const Tp = hE(cx, cy)
        const B = hE(cx, cy + 1)
        const Lf = vE(cx, cy)
        const R = vE(cx + 1, cy)
        switch (code) {
          case 1: case 14: segs.push([Lf, B]); break
          case 2: case 13: segs.push([B, R]); break
          case 3: case 12: segs.push([Lf, R]); break
          case 4: case 11: segs.push([Tp, R]); break
          case 6: case 9: segs.push([Tp, B]); break
          case 7: case 8: segs.push([Tp, Lf]); break
          case 5: segs.push([Tp, R], [Lf, B]); break
          case 10: segs.push([Tp, Lf], [B, R]); break
        }
      }
    }
    const adj = new Map<number, number[]>()
    segs.forEach(([e1, e2], i) => {
      for (const e of [e1, e2]) {
        const l = adj.get(e)
        if (l) l.push(i)
        else adj.set(e, [i])
      }
    })
    const used = new Uint8Array(segs.length)
    const loops: [number, number][][] = []
    for (let s0 = 0; s0 < segs.length; s0++) {
      if (used[s0]) continue
      const loop: [number, number][] = []
      let s = s0
      let e = segs[s0][0]
      for (;;) {
        used[s] = 1
        loop.push(point(e))
        e = segs[s][0] === e ? segs[s][1] : segs[s][0]
        const nb = adj.get(e)?.find((k) => k !== s && !used[k])
        if (nb === undefined) break
        s = nb
      }
      if (loop.length > 6) loops.push(loop)
    }
    const len = (l: [number, number][]) => l.reduce((acc, p, i) => acc + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0)
    const minLen = Math.max(14, M * 0.05)
    return loops
      .filter((l) => len(l) >= minLen)
      .map((l) => {
        // Soften the pixel steps: two passes of a 5-point circular average.
        let p = l
        for (let pass = 0; pass < 2; pass++) {
          p = p.map((_, i) => {
            let sx = 0
            let sy = 0
            for (let k = -2; k <= 2; k++) {
              const q = p[(i + k + p.length) % p.length]
              sx += q[0]
              sy += q[1]
            }
            return [sx / 5, sy / 5] as [number, number]
          })
        }
        // Start where a hand would: the top-left of the shape.
        let best = 0
        p.forEach((q, i) => {
          if (q[0] + q[1] < p[best][0] + p[best][1]) best = i
        })
        p = [...p.slice(best), ...p.slice(0, best)]
        p.push(p[0])
        return p.map(([px, py]) => [(px - 0.5) / iw, (py - 0.5) / ih] as [number, number])
      })
      .sort((p, q) => Math.min(...p.map((t) => t[0])) - Math.min(...q.map((t) => t[0])))
  })
}

interface Ink {
  loops: [number, number][][]
  cum: number[][]
  lens: number[]
  hops: number[]
  total: number
}

/** The traced outlines at a size in pixels, with the lengths the pen schedule needs. */
function inkAt(env: Env, w: number, h: number): Ink {
  return memo(`split-ink:${idOf(env.logo!)}:${Math.round(w)}:${Math.round(h)}`, () => {
    const loops = trace(env).map((l) => l.map(([x, y]) => [x * w, y * h] as [number, number]))
    const cum = loops.map((l) => {
      const c = [0]
      for (let i = 1; i < l.length; i++) c.push(c[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]))
      return c
    })
    const lens = cum.map((c) => c[c.length - 1])
    const hops = loops.map((l, i) => {
      if (!i) return 0
      const a = loops[i - 1][loops[i - 1].length - 1]
      return Math.hypot(l[0][0] - a[0], l[0][1] - a[1])
    })
    // A lifted pen travels about twice as fast as a drawing one.
    const total = lens.reduce((a, b) => a + b, 0) + hops.reduce((a, b) => a + b, 0) * 0.5
    return { loops, cum, lens, hops, total }
  })
}

/** Where the pen is after `f` (0 – 1) of the whole tracing, and how much of each outline is drawn. */
function penAt(ink: Ink, f: number) {
  let s = clamp(f) * ink.total
  const done = ink.loops.map(() => 0)
  let pos: [number, number] = ink.loops[0]?.[0] ?? [0, 0]
  for (let i = 0; i < ink.loops.length; i++) {
    const hop = ink.hops[i] * 0.5
    if (s < hop) {
      const a = ink.loops[i - 1][ink.loops[i - 1].length - 1]
      const b = ink.loops[i][0]
      const t = MOVE(s / hop)
      return { done, pos: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] as [number, number] }
    }
    s -= hop
    if (s < ink.lens[i]) {
      done[i] = s
      const c = ink.cum[i]
      let k = 1
      while (k < c.length - 1 && c[k] < s) k++
      const t = (s - c[k - 1]) / Math.max(1e-6, c[k] - c[k - 1])
      const p0 = ink.loops[i][k - 1]
      const p1 = ink.loops[i][k]
      pos = [lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t)]
      return { done, pos }
    }
    s -= ink.lens[i]
    done[i] = ink.lens[i]
    pos = ink.loops[i][ink.loops[i].length - 1]
  }
  return { done, pos }
}

/** Draw the traced outlines (in tldraw's black, size m) as far as `done` says, at an offset. */
function drawSketch(ctx: Ctx, env: Env, ink: Ink, done: number[], x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = INK
  ink.loops.forEach((l, i) => {
    const d = done[i]
    if (d <= 0) return
    const full = d >= ink.lens[i] - 1e-3
    const path = full
      ? memo(`split-path:${idOf(env.logo!)}:${ink.total.toFixed(1)}:${i}:${size.toFixed(2)}`, () => strokePath(l as Pt[], size, { thinning: 0.35, taper: size * 1.5 }))
      : (() => {
          const c = ink.cum[i]
          let n = 1
          while (n < c.length - 1 && c[n] < d) n++
          return strokePath(l.slice(0, n + 1) as Pt[], size, { thinning: 0.35, taper: size * 1.5, last: false })
        })()
    ctx.fill(path)
  })
  ctx.restore()
}

/** Pen speed: steady, with a little run-up and a little slowing at the end. */
const penEase = (t: number) => 0.8 * t + 0.2 * (t * t * (3 - 2 * t))

/* ---------------------------------------------------- 0: makes their logo */

/*
 * Lead: their logo. Support: the ink that causes it. Static: tldraw's UI.
 *    100   a collaborator's cursor arrives from the far edge of our half (450 OUT)
 *    550   pen down: the logo is traced, outline by outline, left to right (1800)
 *   2350   last stroke lands → their logo is there (300 OUT: opacity, 0.97 → 1)
 *   2350   the cursor steps aside (500 OUT) and rests; the sketch stays
 *   6200   our camera pans away from the line (750 MOVE), carrying the sketch and the
 *          cursor off; their logo leaves with it (250 OUT, 1 → 0.98)
 *   6950 – 8000   both halves empty = the first frame
 */
function makes(ctx: Ctx, ms: number, env: Env, L: Layout) {
  const { S, ours } = L
  const who = crew(env)[0]
  const sk = L.sketch!
  const ink = inkAt(env, sk.w, sk.h)
  const PEN = 550
  const TRACE = 1800
  const DONE = PEN + TRACE
  const PAN = 6200
  const far: [number, number] = [-L.across[0], -L.across[1]]
  const panDist = L.land ? ours.x + ours.w - sk.x + 220 * S : ours.y + ours.h - sk.y + 120 * S
  const pan = MOVE(win(ms, PAN, 750)) * panDist

  ctx.save()
  clipTo(ctx, ours)
  ctx.translate(far[0] * pan, far[1] * pan)
  const pen = penAt(ink, penEase(win(ms, PEN, TRACE)))
  if (ms >= PEN) drawSketch(ctx, env, ink, pen.done, sk.x, sk.y, 3.5 * S * 0.8)

  const start: [number, number] = [sk.x + ink.loops[0][0][0], sk.y + ink.loops[0][0][1]]
  const enter: [number, number] = L.land ? [ours.x + ours.w + 40 * S, start[1] + 140 * S] : [start[0] + 160 * S, ours.y + ours.h + 40 * S]
  const end: [number, number] = [sk.x + pen.pos[0], sk.y + pen.pos[1]]
  const rest: [number, number] = [sk.x + sk.w + 18 * S, sk.y + sk.h + 10 * S]
  let c: [number, number]
  if (ms < PEN) {
    const t = OUT(win(ms, 100, PEN - 100))
    c = [lerp(enter[0], start[0], t), lerp(enter[1], start[1], t)]
  } else if (ms < DONE) c = end
  else {
    const t = OUT(win(ms, DONE, 500))
    const b = breathe(ms, 1, 2 * S)
    const k = win(ms, DONE + 500, 600)
    c = [lerp(end[0], rest[0], t) + b[0] * k, lerp(end[1], rest[1], t) + b[1] * k]
  }
  cursor(ctx, c[0], c[1], S, who.color, who.name)
  ctx.restore()

  const appear = OUT(win(ms, DONE, 300))
  const leave = OUT(win(ms, PAN, 250))
  theirLogo(ctx, L, env, appear * (1 - leave), lerp(0.97, 1, appear) - 0.02 * leave)
}

/* ---------------------------------------------------- 1: hands it across */

/*
 * Lead: the logo crossing the line. Support: the cursor that carries it.
 *      0   first frame: the ink sketch on our half, its maker resting beside it
 *    150   the cursor goes to it (400 MOVE) and clicks (560): their colour outlines it
 *    600   drag towards their half, speeding up (minimum-jerk start), let go as the
 *          hand reaches the line; it glides on with tldraw's camera friction and
 *          settles in the middle of their half. Whatever has crossed the line is
 *          the real logo; whatever hasn't is still ink. No tldraw UI crosses.
 *   ~2000 – 6000   hold
 *   6000   pen down for the next one (1650); their logo leaves as it starts (250 OUT)
 *   7650   the cursor steps back to where it rested (300 OUT) = the first frame
 */
function hands(ctx: Ctx, ms: number, env: Env, L: Layout) {
  const { S, ours, theirs } = L
  const who = crew(env)[0]
  const sk = L.sketch!
  const lg = L.logo!
  const ink = inkAt(env, sk.w, sk.h)
  const size = 3.5 * S * 0.8
  const dir = L.across
  const D = L.land ? sk.x - lg.x : sk.y - lg.y // distance to travel
  // Grab on the far side of the sketch, let go as the hand reaches the line.
  const grab: [number, number] = L.land ? [sk.x + sk.w * 0.74, sk.y + sk.h * 0.55] : [sk.x + sk.w * 0.55, sk.y + sk.h * 0.74]
  const line = L.land ? ours.x : ours.y
  const d1 = clamp((L.land ? grab[0] : grab[1]) - line - 24 * S, D * 0.4, D * 0.85)
  const K = -Math.log(0.91) / (1000 / 60) // tldraw's cameraSlideFriction, per ms
  const GLIDE = 900
  const norm = 1 - Math.exp(-K * GLIDE)
  const v0 = (K * (D - d1)) / norm
  const TD = clamp((2.2 * d1) / v0, 420, 900)
  const m = clamp((v0 * TD) / d1, 0, 2.9)
  const PICK = 560
  const DRAG = 600
  const REL = DRAG + TD
  const PEN = 6000
  const TRACE = 1650
  const BACK = PEN + TRACE

  let d = 0
  if (ms >= DRAG && ms < REL) {
    const s = (ms - DRAG) / TD
    d = d1 * ((m - 2) * s * s * s + (3 - m) * s * s)
  } else if (ms >= REL && ms < PEN) {
    d = d1 + ((D - d1) * (1 - Math.exp(-K * Math.min(GLIDE, ms - REL)))) / norm
  }
  const ox = dir[0] * d
  const oy = dir[1] * d

  const rest0: [number, number] = [sk.x + sk.w + 18 * S, sk.y + sk.h + 10 * S]
  const rest1: [number, number] = L.land ? [ours.x + ours.w * 0.62, sk.y + sk.h + 70 * S] : [sk.x + sk.w * 0.7, ours.y + ours.h * 0.8]
  const tracing = ms >= PEN
  const pen = penAt(ink, penEase(win(ms, PEN, TRACE)))
  const penStart: [number, number] = [sk.x + ink.loops[0][0][0], sk.y + ink.loops[0][0][1]]

  // Our half: the sketch wherever it is (and the new one being traced), its outline, the cursor.
  ctx.save()
  clipTo(ctx, ours)
  if (!tracing) {
    drawSketch(ctx, env, ink, ink.lens, sk.x + ox, sk.y + oy, size)
    if (ms >= PICK) {
      ctx.save()
      ctx.globalAlpha = 0.7
      ctx.strokeStyle = who.color
      ctx.lineWidth = 1.5 * S
      const pad = 6 * S
      ctx.strokeRect(sk.x + ox - pad, sk.y + oy - pad, sk.w + pad * 2, sk.h + pad * 2)
      ctx.restore()
    }
  } else drawSketch(ctx, env, ink, pen.done, sk.x, sk.y, size)

  let c: [number, number]
  if (ms < DRAG) {
    const t = MOVE(win(ms, 150, 400))
    c = [lerp(rest0[0], grab[0], t), lerp(rest0[1], grab[1], t)]
  } else if (ms < REL) c = [grab[0] + ox, grab[1] + oy]
  else if (ms < PEN - 320) {
    // The hand stops at the line, then wanders back to rest.
    const let_go: [number, number] = [grab[0] + dir[0] * d1, grab[1] + dir[1] * d1]
    const t = OUT(win(ms, REL + 120, 600))
    const b = breathe(ms, 2, 2 * S)
    const k = win(ms, REL + 720, 600)
    c = [lerp(let_go[0], rest1[0], t) + b[0] * k, lerp(let_go[1], rest1[1], t) + b[1] * k]
  } else if (ms < PEN) {
    const b = breathe(PEN - 320, 2, 2 * S)
    const from: [number, number] = [rest1[0] + b[0], rest1[1] + b[1]]
    const t = MOVE(win(ms, PEN - 320, 320))
    c = [lerp(from[0], penStart[0], t), lerp(from[1], penStart[1], t)]
  } else if (ms < BACK) c = [sk.x + pen.pos[0], sk.y + pen.pos[1]]
  else {
    const last = ink.loops[ink.loops.length - 1]
    const e: [number, number] = [sk.x + last[last.length - 1][0], sk.y + last[last.length - 1][1]]
    const t = OUT(win(ms, BACK, 300))
    c = [lerp(e[0], rest0[0], t), lerp(e[1], rest0[1], t)]
  }
  cursor(ctx, c[0], c[1], S, who.color, who.name, pressAt(ms, PICK - 40))
  ctx.restore()

  // Their half: the real logo, wherever the sketch has crossed.
  if (env.logo && ms >= DRAG) {
    const leave = OUT(win(ms, PEN, 250))
    ctx.save()
    clipTo(ctx, theirs)
    if (ms < PEN) ctx.drawImage(logoAt(env.logo, sk.w, sk.h), sk.x + ox, sk.y + oy)
    ctx.restore()
    if (ms >= PEN) theirLogo(ctx, L, env, 1 - leave, 1 - 0.02 * leave)
  }
}

/* ------------------------------------------------------ 2: busy building */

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
  background(ctx, L)
  const traced = env.logo && L.sketch && inkAt(env, L.sketch.w, L.sketch.h).loops.length > 0
  if (env.variant !== 2 && !traced) theirLogo(ctx, L, env, 1)
  if (traced) {
    if (env.variant === 0) makes(ctx, ms, env, L)
    else if (env.variant === 1) hands(ctx, ms, env, L)
  }
  if (env.variant === 2) {
    busy(ctx, ms, env, L)
    theirLogo(ctx, L, env, 1)
  }
  chrome(ctx, L)
}
