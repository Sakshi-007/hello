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

export interface LogoGeometry {
  w: number
  h: number
  /** Smoothed outlines, as flat [x0, y0, x1, y1, …] arrays, each starting at its top-most point. */
  loops: Float32Array[]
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
  const anchors = pickAnchors(corners, loops, dim, 44)
  return { w, h, loops, guides, circles, anchors }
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
