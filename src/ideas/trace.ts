/**
 * Reads the construction out of any logo: its outlines, the horizontal and
 * vertical lines it sits on, its diagonals, the circles its curves follow and
 * its corner points. Works from the rasterised logo, so SVGs and PNGs are
 * handled the same way.
 *
 * Coordinates are in "analysis pixels": the logo scaled so its long side is
 * ANALYSIS px, origin at its top-left corner.
 */
import type { PreparedLogo } from '../lib/logo'
import { idOf, memo } from '../lab/kit'

const ANALYSIS = 480

export interface Guide {
  /** 'h' horizontal at y = v, 'v' vertical at x = v, 'd' diagonal through (x, y) along angle a. */
  kind: 'h' | 'v' | 'd'
  v: number
  x: number
  y: number
  a: number
  weight: number
}

export interface Circle {
  cx: number
  cy: number
  r: number
  weight: number
}

export interface Anchor {
  x: number
  y: number
  /** Which outline it sits on, and how far along it (0 – 1), so it can appear as the trace passes. */
  loop: number
  at: number
}

/** A closed outline, exact to a fraction of a pixel, for drawing. */
export interface Outline {
  /** Corner points [x0, y0, x1, y1, …], starting at the top-most point; closes back to the first. */
  pts: Float32Array
  /** Distance along the outline to each point. */
  at: Float32Array
  length: number
}

export interface LogoGeometry {
  w: number
  h: number
  /** The outlines to draw: sharp corners, smooth curves. */
  outlines: Outline[]
  guides: Guide[]
  circles: Circle[]
  anchors: Anchor[]
}

export function logoGeometry(logo: PreparedLogo): LogoGeometry {
  return memo(`geometry:${idOf(logo)}`, () => analyse(logo))
}

/* ---------------------------------------------------------------- mask */

function mask(logo: PreparedLogo, w: number, h: number): Uint8Array {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'
  x.drawImage(logo.image, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  const m = new Uint8Array(w * h)
  if (!logo.isOpaque) {
    for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0
    return m
  }
  // A logo on a solid box: separate it from the box's colour, read from the corners.
  const corners = [0, w - 1, (h - 1) * w, h * w - 1]
  const bg = [0, 1, 2].map((k) => corners.reduce((s, i) => s + d[i * 4 + k], 0) / 4)
  for (let i = 0; i < w * h; i++) {
    const dist = Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2])
    m[i] = dist > 60 ? 1 : 0
  }
  return m
}

/* ---------------------------------------------------------------- outlines (marching squares) */

/** Edge midpoints per case, as pairs of edges: 0 top, 1 right, 2 bottom, 3 left. */
const CASES: number[][] = [
  [],
  [3, 2],
  [2, 1],
  [3, 1],
  [0, 1],
  [0, 1, 3, 2],
  [0, 2],
  [0, 3],
  [0, 3],
  [0, 2],
  [0, 3, 2, 1],
  [0, 1],
  [3, 1],
  [1, 2],
  [3, 2],
  [],
]

function contours(m: Uint8Array, w: number, h: number): number[][] {
  // Pad by one pixel so every shape is closed.
  const W = w + 2
  const H = h + 2
  const at = (i: number, j: number) => (i < 1 || j < 1 || i > w || j > h ? 0 : m[(j - 1) * w + (i - 1)])
  const segs: number[] = [] // x0, y0, x1, y1 in doubled coordinates (integers)
  const edgePt = (i: number, j: number, e: number): [number, number] => {
    // doubled coords of the edge midpoint of cell (i, j)
    if (e === 0) return [2 * i + 1, 2 * j]
    if (e === 1) return [2 * i + 2, 2 * j + 1]
    if (e === 2) return [2 * i + 1, 2 * j + 2]
    return [2 * i, 2 * j + 1]
  }
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const c = at(i, j) * 8 + at(i + 1, j) * 4 + at(i + 1, j + 1) * 2 + at(i, j + 1)
      const e = CASES[c]
      for (let k = 0; k < e.length; k += 2) {
        const a = edgePt(i, j, e[k])
        const b = edgePt(i, j, e[k + 1])
        segs.push(a[0], a[1], b[0], b[1])
      }
    }
  }
  const n = segs.length / 4
  const key = (x: number, y: number) => x * 65536 + y
  const byPt = new Map<number, number[]>()
  for (let s = 0; s < n; s++) {
    for (const end of [0, 1]) {
      const k = key(segs[s * 4 + end * 2], segs[s * 4 + end * 2 + 1])
      const list = byPt.get(k)
      if (list) list.push(s)
      else byPt.set(k, [s])
    }
  }
  const used = new Uint8Array(n)
  const loops: number[][] = []
  for (let s0 = 0; s0 < n; s0++) {
    if (used[s0]) continue
    used[s0] = 1
    const pts: number[] = [segs[s0 * 4], segs[s0 * 4 + 1]]
    let cx = segs[s0 * 4 + 2]
    let cy = segs[s0 * 4 + 3]
    for (let guard = 0; guard < n; guard++) {
      pts.push(cx, cy)
      const next = byPt.get(key(cx, cy))?.find((s) => !used[s])
      if (next === undefined) break
      used[next] = 1
      const ax = segs[next * 4]
      const ay = segs[next * 4 + 1]
      if (ax === cx && ay === cy) {
        cx = segs[next * 4 + 2]
        cy = segs[next * 4 + 3]
      } else {
        cx = ax
        cy = ay
      }
    }
    if (pts.length < 40) continue
    // Back to analysis pixels: doubled coords / 2, minus the padding, plus half a pixel.
    for (let i = 0; i < pts.length; i++) pts[i] = pts[i] / 2 - 0.5
    loops.push(pts)
  }
  return loops
}

/** Smooth a closed polyline and resample it at an even spacing. */
function smoothResample(raw: number[], step: number): Float32Array {
  const n = raw.length / 2
  const sx = new Float32Array(n)
  const sy = new Float32Array(n)
  const R = 3
  const wts = [1, 3, 6, 7, 6, 3, 1]
  const wsum = wts.reduce((a, b) => a + b, 0)
  for (let i = 0; i < n; i++) {
    let ax = 0
    let ay = 0
    for (let k = -R; k <= R; k++) {
      const j = (i + k + n) % n
      ax += raw[j * 2] * wts[k + R]
      ay += raw[j * 2 + 1] * wts[k + R]
    }
    sx[i] = ax / wsum
    sy[i] = ay / wsum
  }
  // Resample by arc length.
  let total = 0
  const seg = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    seg[i] = Math.hypot(sx[j] - sx[i], sy[j] - sy[i])
    total += seg[i]
  }
  const count = Math.max(8, Math.round(total / step))
  const out = new Float32Array(count * 2)
  let i = 0
  let acc = 0
  for (let k = 0; k < count; k++) {
    const target = (k / count) * total
    while (acc + seg[i] < target && i < n - 1) {
      acc += seg[i]
      i++
    }
    const t = seg[i] ? (target - acc) / seg[i] : 0
    const j = (i + 1) % n
    out[k * 2] = sx[i] + (sx[j] - sx[i]) * t
    out[k * 2 + 1] = sy[i] + (sy[j] - sy[i]) * t
  }
  // Start every outline at its top-most point, so traces read top-down.
  let top = 0
  for (let k = 1; k < count; k++) if (out[k * 2 + 1] < out[top * 2 + 1] - 0.01) top = k
  const rotated = new Float32Array(count * 2)
  for (let k = 0; k < count; k++) {
    const s = (k + top) % count
    rotated[k * 2] = out[s * 2]
    rotated[k * 2 + 1] = out[s * 2 + 1]
  }
  return rotated
}

/* ---------------------------------------------------------------- the drawn outline, to a fraction of a pixel */

/**
 * The analysis above works on a coarse yes/no mask, which is right for finding
 * lines and circles but leaves stair-steps in the outline. The outline that is
 * drawn is read separately: from a large copy, at the logo's own soft edge.
 */
const OUTLINE = 1600

/** How much of each pixel the logo covers, 0 – 1, from its own anti-aliased edge. */
function coverage(logo: PreparedLogo, w: number, h: number): Float32Array {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'
  x.drawImage(logo.image, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  const f = new Float32Array(w * h)
  if (!logo.isOpaque) {
    for (let i = 0; i < w * h; i++) f[i] = d[i * 4 + 3] / 255
    return f
  }
  // A logo on a solid box: how far each pixel is from the box's colour (60 = the edge, as in `mask`).
  const corners = [0, w - 1, (h - 1) * w, h * w - 1]
  const bg = [0, 1, 2].map((k) => corners.reduce((s, i) => s + d[i * 4 + k], 0) / 4)
  for (let i = 0; i < w * h; i++) f[i] = Math.min(1, Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]) / 120)
  return f
}

/**
 * Marching squares at coverage 0.5, with each crossing placed where the edge
 * really is between two pixels (linear interpolation), not at their midpoint.
 */
function fineContours(f: Float32Array, w: number, h: number): number[][] {
  // Pad by one pixel so every shape is closed.
  const W = w + 2
  const H = h + 2
  const val = (i: number, j: number) => (i < 1 || j < 1 || i > w || j > h ? 0 : f[(j - 1) * w + (i - 1)])
  // Each cell side has one id, shared by the two cells it separates: 2 × corner index for the
  // horizontal side from corner (i, j) to (i + 1, j), plus 1 for the vertical side down from it.
  const side = (i: number, j: number, e: number) =>
    e === 0 ? 2 * (j * W + i) : e === 1 ? 2 * (j * W + i + 1) + 1 : e === 2 ? 2 * ((j + 1) * W + i) : 2 * (j * W + i) + 1
  const segA: number[] = []
  const segB: number[] = []
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const c = (val(i, j) >= 0.5 ? 8 : 0) + (val(i + 1, j) >= 0.5 ? 4 : 0) + (val(i + 1, j + 1) >= 0.5 ? 2 : 0) + (val(i, j + 1) >= 0.5 ? 1 : 0)
      const e = CASES[c]
      for (let k = 0; k < e.length; k += 2) {
        segA.push(side(i, j, e[k]))
        segB.push(side(i, j, e[k + 1]))
      }
    }
  }
  const point = (id: number): [number, number] => {
    const vertical = id & 1
    const corner = id >> 1
    const i = corner % W
    const j = (corner - i) / W
    const a = val(i, j)
    const b = vertical ? val(i, j + 1) : val(i + 1, j)
    const t = a === b ? 0.5 : Math.min(1, Math.max(0, (0.5 - a) / (b - a)))
    // Corner (i, j) is the centre of image pixel (i − 1, j − 1), at (i − 0.5, j − 0.5).
    return vertical ? [i - 0.5, j + t - 0.5] : [i + t - 0.5, j - 0.5]
  }
  const n = segA.length
  const bySide = new Map<number, number[]>()
  for (let s = 0; s < n; s++) {
    for (const id of [segA[s], segB[s]]) {
      const list = bySide.get(id)
      if (list) list.push(s)
      else bySide.set(id, [s])
    }
  }
  const used = new Uint8Array(n)
  const loops: number[][] = []
  for (let s0 = 0; s0 < n; s0++) {
    if (used[s0]) continue
    used[s0] = 1
    const ids = [segA[s0]]
    let cur = segB[s0]
    for (let guard = 0; guard < n; guard++) {
      ids.push(cur)
      const next = bySide.get(cur)?.find((s) => !used[s])
      if (next === undefined) break
      used[next] = 1
      cur = segA[next] === cur ? segB[next] : segA[next]
    }
    if (ids.length > 1 && ids[ids.length - 1] === ids[0]) ids.pop()
    // Specks too small to matter.
    if (ids.length < 60) continue
    const pts: number[] = []
    for (const id of ids) pts.push(...point(id))
    loops.push(pts)
  }
  return loops
}

/**
 * A closed outline, started at its top-most point, with every point that adds
 * nothing (closer than `tol` to the line through its neighbours) dropped:
 * straight runs become single lines, curves keep just enough points.
 */
function toOutline(raw: number[], tol: number, sx: number, sy: number): Outline {
  const n = raw.length / 2
  let top = 0
  for (let k = 1; k < n; k++) if (raw[k * 2 + 1] < raw[top * 2 + 1] - 1e-6) top = k
  const X = (k: number) => raw[((k + top) % n) * 2]
  const Y = (k: number) => raw[((k + top) % n) * 2 + 1]
  // Douglas–Peucker over 0 … n, where n is the start again.
  const keep = new Uint8Array(n + 1)
  keep[0] = 1
  keep[n] = 1
  const stack: [number, number][] = [[0, n]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const ax = X(a)
    const ay = Y(a)
    const dx = X(b) - ax
    const dy = Y(b) - ay
    const len = Math.hypot(dx, dy)
    let far = -1
    let best = tol
    for (let k = a + 1; k < b; k++) {
      const d = len > 1e-9 ? Math.abs((X(k) - ax) * dy - (Y(k) - ay) * dx) / len : Math.hypot(X(k) - ax, Y(k) - ay)
      if (d > best) {
        best = d
        far = k
      }
    }
    if (far < 0) continue
    keep[far] = 1
    stack.push([a, far], [far, b])
  }
  const kept: number[] = []
  for (let k = 0; k < n; k++) if (keep[k]) kept.push(k)
  const pts = new Float32Array(kept.length * 2)
  const at = new Float32Array(kept.length)
  let length = 0
  kept.forEach((k, i) => {
    pts[i * 2] = X(k) * sx
    pts[i * 2 + 1] = Y(k) * sy
    if (i) length += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1])
    at[i] = length
  })
  const m = kept.length
  length += Math.hypot(pts[0] - pts[(m - 1) * 2], pts[1] - pts[(m - 1) * 2 + 1])
  return { pts, at, length }
}

/** Move an anchor onto the nearest point of the drawn outlines, and say how far along it sits. */
function snapAnchor(an: Anchor, outlines: Outline[]): Anchor {
  let best = Infinity
  let out = an
  outlines.forEach((o, li) => {
    const m = o.pts.length / 2
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m
      const ax = o.pts[i * 2]
      const ay = o.pts[i * 2 + 1]
      const dx = o.pts[j * 2] - ax
      const dy = o.pts[j * 2 + 1] - ay
      const l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.min(1, Math.max(0, ((an.x - ax) * dx + (an.y - ay) * dy) / l2)) : 0
      const px = ax + dx * t
      const py = ay + dy * t
      const d = Math.hypot(an.x - px, an.y - py)
      if (d < best) {
        best = d
        out = { x: px, y: py, loop: li, at: (o.at[i] + Math.sqrt(l2) * t) / o.length }
      }
    }
  })
  return out
}

/* ---------------------------------------------------------------- fitting */

function fitCircle(xs: number[], ys: number[]): { cx: number; cy: number; r: number; rms: number } | null {
  // Kåsa's algebraic fit.
  const n = xs.length
  let mx = 0
  let my = 0
  for (let i = 0; i < n; i++) {
    mx += xs[i]
    my += ys[i]
  }
  mx /= n
  my /= n
  let suu = 0
  let svv = 0
  let suv = 0
  let suuu = 0
  let svvv = 0
  let suvv = 0
  let svuu = 0
  for (let i = 0; i < n; i++) {
    const u = xs[i] - mx
    const v = ys[i] - my
    suu += u * u
    svv += v * v
    suv += u * v
    suuu += u * u * u
    svvv += v * v * v
    suvv += u * v * v
    svuu += v * u * u
  }
  const det = suu * svv - suv * suv
  if (Math.abs(det) < 1e-9) return null
  const b1 = 0.5 * (suuu + suvv)
  const b2 = 0.5 * (svvv + svuu)
  const uc = (b1 * svv - b2 * suv) / det
  const vc = (suu * b2 - suv * b1) / det
  const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n)
  const cx = uc + mx
  const cy = vc + my
  let e = 0
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(xs[i] - cx, ys[i] - cy) - r
    e += d * d
  }
  return { cx, cy, r, rms: Math.sqrt(e / n) }
}

/* ---------------------------------------------------------------- analysis */

function analyse(logo: PreparedLogo): LogoGeometry {
  const k = ANALYSIS / Math.max(logo.width, logo.height)
  const w = Math.max(8, Math.round(logo.width * k))
  const h = Math.max(8, Math.round(logo.height * k))
  const dim = Math.max(w, h)
  const STEP = 1.5
  const loops = contours(mask(logo, w, h), w, h).map((raw) => smoothResample(raw, STEP))

  const hCand: { v: number; weight: number }[] = []
  const vCand: { v: number; weight: number }[] = []
  const dCand: Guide[] = []
  const cCand: Circle[] = []
  const corners: (Anchor & { sharp: number })[] = []

  loops.forEach((pts, li) => {
    const n = pts.length / 2
    const X = (i: number) => pts[((i + n) % n) * 2]
    const Y = (i: number) => pts[((i + n) % n) * 2 + 1]

    // Corners: where the outline turns sharply over a short window.
    const K = 4
    const turn = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const ax = X(i) - X(i - K)
      const ay = Y(i) - Y(i - K)
      const bx = X(i + K) - X(i)
      const by = Y(i + K) - Y(i)
      turn[i] = Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
    }
    const cornerIdx: number[] = []
    for (let i = 0; i < n; i++) {
      const a = Math.abs(turn[i])
      if (a < 0.62) continue
      let isMax = true
      for (let j = -K; j <= K && isMax; j++) if (j && Math.abs(turn[(i + j + n) % n]) > a) isMax = false
      if (isMax) cornerIdx.push(i)
    }
    for (const i of cornerIdx) corners.push({ x: X(i), y: Y(i), loop: li, at: i / n, sharp: Math.abs(turn[i]) })

    // Split the outline at its corners into pieces, and read each piece.
    const cuts = cornerIdx.length ? cornerIdx : [0]
    for (let c = 0; c < cuts.length; c++) {
      const a = cuts[c]
      const b = cornerIdx.length ? cuts[(c + 1) % cuts.length] + (c + 1 === cuts.length ? n : 0) : a + n
      readPiece(a, b)
    }

    function readPiece(a: number, b: number) {
      const len = (b - a) * STEP
      if (len < 10) return
      const x0 = X(a)
      const y0 = Y(a)
      const x1 = X(b)
      const y1 = Y(b)
      const chord = Math.hypot(x1 - x0, y1 - y0)
      let dev = 0
      if (chord > 1) {
        for (let i = a; i <= b; i++) {
          const d = Math.abs((X(i) - x0) * (y1 - y0) - (Y(i) - y0) * (x1 - x0)) / chord
          if (d > dev) dev = d
        }
      }
      if (chord > 1 && dev < Math.max(1.1, len * 0.018)) {
        // A straight run.
        const ang = Math.atan2(y1 - y0, x1 - x0)
        const s = Math.abs(Math.sin(ang))
        const co = Math.abs(Math.cos(ang))
        if (s < 0.08) hCand.push({ v: (y0 + y1) / 2, weight: len })
        else if (co < 0.08) vCand.push({ v: (x0 + x1) / 2, weight: len })
        else if (len > dim * 0.07) dCand.push({ kind: 'd', v: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, a: ang, weight: len })
        return
      }
      // A curve: split where it changes direction, then fit circles to each bend.
      const KC = 3
      const sign: number[] = []
      for (let i = a; i <= b; i++) {
        const ax = X(i) - X(i - KC)
        const ay = Y(i) - Y(i - KC)
        const bx = X(i + KC) - X(i)
        const by = Y(i + KC) - Y(i)
        sign.push(Math.sign(ax * by - ay * bx))
      }
      let start = a
      for (let i = a + 1; i <= b + 1; i++) {
        const changed = i > b || (sign[i - a] !== sign[i - 1 - a] && sign[i - a] !== 0)
        if (!changed) continue
        if (i - start >= 10) fitBend(start, i - 1, 0)
        start = i
      }
    }

    function fitBend(a: number, b: number, depth: number) {
      const xs: number[] = []
      const ys: number[] = []
      for (let i = a; i <= b; i++) {
        xs.push(X(i))
        ys.push(Y(i))
      }
      const f = fitCircle(xs, ys)
      const len = (b - a) * STEP
      if (f && f.r > 5 && f.r < dim * 0.75 && f.rms < Math.max(0.7, f.r * 0.035) && len / f.r > 0.8) {
        cCand.push({ cx: f.cx, cy: f.cy, r: f.r, weight: len })
        // The bend's top, bottom, left and right extremes are where type designers put their lines.
        let it = a
        let ib = a
        let il = a
        let ir = a
        for (let i = a; i <= b; i++) {
          if (Y(i) < Y(it)) it = i
          if (Y(i) > Y(ib)) ib = i
          if (X(i) < X(il)) il = i
          if (X(i) > X(ir)) ir = i
        }
        const inside = (i: number) => i > a + 2 && i < b - 2
        if (inside(it)) hCand.push({ v: Y(it), weight: len * 0.6 })
        if (inside(ib)) hCand.push({ v: Y(ib), weight: len * 0.6 })
        if (inside(il)) vCand.push({ v: X(il), weight: len * 0.6 })
        if (inside(ir)) vCand.push({ v: X(ir), weight: len * 0.6 })
        return
      }
      if (depth < 2 && b - a >= 24) {
        const mid = Math.floor((a + b) / 2)
        fitBend(a, mid, depth + 1)
        fitBend(mid, b, depth + 1)
      }
    }
  })

  // The outer edges always count most.
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const pts of loops) {
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i])
      maxX = Math.max(maxX, pts[i])
      minY = Math.min(minY, pts[i + 1])
      maxY = Math.max(maxY, pts[i + 1])
    }
  }
  if (!loops.length) {
    minX = 0
    minY = 0
    maxX = w
    maxY = h
  }
  const big = dim * 100
  hCand.push({ v: minY, weight: big }, { v: maxY, weight: big })
  vCand.push({ v: minX, weight: big }, { v: maxX, weight: big })

  const guides: Guide[] = [
    ...pickLines(hCand, dim * 0.02, dim * 0.045, 6).map((c) => ({ kind: 'h' as const, v: c.v, x: 0, y: c.v, a: 0, weight: c.weight })),
    ...pickLines(vCand, dim * 0.02, dim * 0.045, 7).map((c) => ({ kind: 'v' as const, v: c.v, x: c.v, y: 0, a: Math.PI / 2, weight: c.weight })),
    ...pickDiagonals(dCand, dim, 3),
  ]
  const circles = pickCircles(cCand, dim, 5)

  // The outline that is drawn: read from a large copy, then put in analysis pixels.
  const fk = OUTLINE / Math.max(logo.width, logo.height)
  const fw = Math.max(8, Math.round(logo.width * fk))
  const fh = Math.max(8, Math.round(logo.height * fk))
  const outlines = fineContours(coverage(logo, fw, fh), fw, fh).map((raw) => toOutline(raw, 0.12, w / fw, h / fh))
  const anchors = pickAnchors(corners, loops, dim, 44).map((a) => (outlines.length ? snapAnchor(a, outlines) : a))
  return { w, h, outlines, guides, circles, anchors }
}

function pickLines(c: { v: number; weight: number }[], tol: number, sep: number, max: number) {
  const sorted = [...c].sort((a, b) => a.v - b.v)
  const clusters: { v: number; weight: number }[] = []
  for (const x of sorted) {
    const last = clusters[clusters.length - 1]
    if (last && x.v - last.v < tol) {
      const wsum = last.weight + x.weight
      last.v = (last.v * last.weight + x.v * x.weight) / wsum
      last.weight = wsum
    } else clusters.push({ ...x })
  }
  const chosen: { v: number; weight: number }[] = []
  for (const x of clusters.sort((a, b) => b.weight - a.weight)) {
    if (chosen.length >= max) break
    if (chosen.some((y) => Math.abs(y.v - x.v) < sep)) continue
    chosen.push(x)
  }
  return chosen
}

function pickDiagonals(c: Guide[], dim: number, max: number): Guide[] {
  const out: Guide[] = []
  for (const d of [...c].sort((a, b) => b.weight - a.weight)) {
    if (out.length >= max) break
    const same = out.some((o) => {
      let da = Math.abs(o.a - d.a) % Math.PI
      da = Math.min(da, Math.PI - da)
      const off = Math.abs((d.x - o.x) * Math.sin(o.a) - (d.y - o.y) * Math.cos(o.a))
      return da < 0.06 && off < dim * 0.03
    })
    if (!same) out.push(d)
  }
  return out
}

function pickCircles(c: Circle[], dim: number, max: number): Circle[] {
  const merged: Circle[] = []
  for (const x of [...c].sort((a, b) => b.weight - a.weight)) {
    const m = merged.find((y) => Math.hypot(y.cx - x.cx, y.cy - x.cy) < dim * 0.03 && Math.abs(y.r - x.r) < Math.max(3, y.r * 0.08))
    if (m) m.weight += x.weight
    else merged.push({ ...x })
  }
  return merged
    .filter((x) => x.weight > dim * 0.08)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, max)
}

function pickAnchors(corners: (Anchor & { sharp: number })[], loops: Float32Array[], dim: number, max: number): Anchor[] {
  const pool = [...corners]
  // Round shapes have no corners: mark their extremes instead.
  loops.forEach((pts, li) => {
    const n = pts.length / 2
    if (n * 1.5 < dim * 0.12) return
    const ext = [0, 0, 0, 0]
    for (let i = 0; i < n; i++) {
      if (pts[i * 2 + 1] < pts[ext[0] * 2 + 1]) ext[0] = i
      if (pts[i * 2] > pts[ext[1] * 2]) ext[1] = i
      if (pts[i * 2 + 1] > pts[ext[2] * 2 + 1]) ext[2] = i
      if (pts[i * 2] < pts[ext[3] * 2]) ext[3] = i
    }
    for (const i of ext) pool.push({ x: pts[i * 2], y: pts[i * 2 + 1], loop: li, at: i / n, sharp: 0.5 })
  })
  const out: Anchor[] = []
  for (const a of pool.sort((p, q) => q.sharp - p.sharp)) {
    if (out.length >= max) break
    if (out.some((o) => Math.hypot(o.x - a.x, o.y - a.y) < dim * 0.022)) continue
    out.push({ x: a.x, y: a.y, loop: a.loop, at: a.at })
  }
  return out
}
