/**
 * Reads the construction out of any logo, the way a type designer draws it:
 *
 * - the text's lines: baseline, x-height, cap height, ascender (the top of a d)
 *   and descender (the bottom of a p), each measured from the letters themselves;
 * - the mark's two sides, when there is a mark beside the words;
 * - the outlines, to trace like a pen path, and their anchor points.
 *
 * Every shape is measured on its own, at the logo's anti-aliased edge, to a
 * fraction of a pixel. A line sits exactly where the flat letters touch it;
 * round letters (o, e, c, G) cross it by a hair on purpose, as type does
 * ("overshoot"). Works from the rasterised logo, so SVGs and PNGs are handled
 * the same way.
 *
 * Coordinates are in the trimmed logo's own pixels (`logo.width` × `logo.height`),
 * origin at its top-left corner.
 */
import type { PreparedLogo } from '../lib/logo'
import { idOf, memo } from '../lab/kit'

/** Long side of the coarse copy the corners are found on. */
const ANALYSIS = 480

/** A horizontal guide and what it marks. 'top' and 'bottom' bound a mark that has no words. */
export interface Row {
  y: number
  kind: 'ascender' | 'cap' | 'x' | 'base' | 'desc' | 'top' | 'bottom'
  /** How many letters touch it. */
  n?: number
}

/** A vertical guide: one side of the mark. */
export interface Col {
  x: number
  kind: 'mark'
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
  anchors: Anchor[]
  rows: Row[]
  cols: Col[]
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


/* ---------------------------------------------------------------- analysis */

function analyse(logo: PreparedLogo): LogoGeometry {
  const W = logo.width
  const H = logo.height

  // The drawn outlines and the measurements: read from a large copy, at the logo's soft edge.
  const fk = OUTLINE / Math.max(W, H)
  const fw = Math.max(8, Math.round(W * fk))
  const fh = Math.max(8, Math.round(H * fk))
  const fsx = W / fw
  const fsy = H / fh
  const fine = fineContours(coverage(logo, fw, fh), fw, fh)
  const outlines = fine.map((raw) => toOutline(raw, 0.12, fsx, fsy))
  const { rows, cols } = construct(partsOf(fine))

  // Corners, for the anchor points: found on a coarse copy, then moved onto the drawn outline.
  const k = ANALYSIS / Math.max(W, H)
  const w = Math.max(8, Math.round(W * k))
  const h = Math.max(8, Math.round(H * k))
  const loops = contours(mask(logo, w, h), w, h).map((raw) => smoothResample(raw, 1.5))
  const anchors = pickAnchors(cornersOf(loops), loops, Math.max(w, h), 44)
    .map((a) => ({ ...a, x: a.x * (W / w), y: a.y * (H / h) }))
    .map((a) => (outlines.length ? snapAnchor(a, outlines) : a))

  return {
    w: W,
    h: H,
    outlines,
    anchors,
    rows: rows.map((r) => ({ ...r, y: r.y * fsy })),
    cols: cols.map((c) => ({ ...c, x: c.x * fsx })),
  }
}

/** Where each outline turns sharply over a short window. */
function cornersOf(loops: Float32Array[]): (Anchor & { sharp: number })[] {
  const out: (Anchor & { sharp: number })[] = []
  loops.forEach((pts, li) => {
    const n = pts.length / 2
    const X = (i: number) => pts[((i + n) % n) * 2]
    const Y = (i: number) => pts[((i + n) % n) * 2 + 1]
    const K = 4
    const turn = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const ax = X(i) - X(i - K)
      const ay = Y(i) - Y(i - K)
      const bx = X(i + K) - X(i)
      const by = Y(i + K) - Y(i)
      turn[i] = Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
    }
    for (let i = 0; i < n; i++) {
      const a = Math.abs(turn[i])
      if (a < 0.62) continue
      let isMax = true
      for (let j = -K; j <= K && isMax; j++) if (j && Math.abs(turn[(i + j + n) % n]) > a) isMax = false
      if (isMax) out.push({ x: X(i), y: Y(i), loop: li, at: i / n, sharp: a })
    }
  })
  return out
}

/* ---------------------------------------------------------------- the pieces of a logo */

/** One solid piece of ink: a letter, the dot of an i, a part of the mark. */
export interface Part {
  x0: number
  y0: number
  x1: number
  y1: number
  /** A flat top or bottom (as on l, x, E) rather than a round one (o, e, G) or a point (A). */
  flatTop: boolean
  flatBottom: boolean
}

/** The solid pieces among closed outlines: every outline that isn't the hole of another (e, o, R's counters). */
export function partsOf(loops: number[][]): Part[] {
  const boxes = loops.map((pts) => {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let i = 0; i < pts.length; i += 2) {
      x0 = Math.min(x0, pts[i])
      x1 = Math.max(x1, pts[i])
      y0 = Math.min(y0, pts[i + 1])
      y1 = Math.max(y1, pts[i + 1])
    }
    return { x0, y0, x1, y1 }
  })
  const parts: Part[] = []
  loops.forEach((pts, i) => {
    // A hole sits inside an odd number of other outlines; an island inside a hole, an even number.
    const b = boxes[i]
    let depth = 0
    loops.forEach((other, j) => {
      if (j === i) return
      const o = boxes[j]
      if (o.x0 > b.x0 || o.y0 > b.y0 || o.x1 < b.x1 || o.y1 < b.y1) return
      if (inside(pts[0], pts[1], other)) depth++
    })
    if (depth % 2) return
    const e = Math.max(0.5, (b.y1 - b.y0) * 0.006)
    parts.push({ ...b, flatTop: flatAt(pts, b, b.y0, e), flatBottom: flatAt(pts, b, b.y1, e) })
  })
  return parts
}

function inside(x: number, y: number, pts: number[]): boolean {
  let c = false
  const n = pts.length / 2
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2]
    const yi = pts[i * 2 + 1]
    const xj = pts[j * 2]
    const yj = pts[j * 2 + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** True when the outline runs along the line y = at for a good part of its width, not just touching it. */
function flatAt(pts: number[], b: { x0: number; x1: number }, at: number, e: number): boolean {
  let lo = Infinity
  let hi = -Infinity
  for (let i = 0; i < pts.length; i += 2) {
    if (Math.abs(pts[i + 1] - at) > e) continue
    lo = Math.min(lo, pts[i])
    hi = Math.max(hi, pts[i])
  }
  return hi - lo >= 0.2 * (b.x1 - b.x0)
}

/* ---------------------------------------------------------------- the construction */

interface TextLine {
  base: number
  top: number
  /** Baseline to the top of the tallest letter. */
  height: number
  /** Letters that sit on the baseline, left to right. */
  sitters: Part[]
  /** Letters that hang below it: p, g, y. */
  hang: Part[]
  x0: number
  x1: number
}

const median = (v: number[]) => {
  if (!v.length) return 0
  const s = [...v].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * The guides for a logo's pieces: the lines of its words (a type designer's
 * baseline, x-height, cap height, ascender and descender) and the two sides of its
 * mark. A logo with no words gets its mark's four sides.
 */
export function construct(parts: Part[]): { rows: Row[]; cols: Col[] } {
  const rows: Row[] = []
  const cols: Col[] = []
  if (!parts.length) return { rows, cols }
  // Dots of i's and j's, ® and full stops: too small to carry a line.
  const size = (p: Part) => Math.max(p.x1 - p.x0, p.y1 - p.y0)
  const med = median(parts.map(size))
  const majors = parts.filter((p) => size(p) >= 0.35 * med)

  // Words are pieces in a row on a shared baseline. A cluster of pieces that mostly
  // doesn't sit on one is the mark, even where a piece of it happens to.
  let lines = findLines(majors)
  if (lines.length) {
    const inText = new Set(lines.flatMap((l) => [...l.sitters, ...l.hang]))
    const sits = new Set(lines.flatMap((l) => l.sitters))
    const notText = new Set<Part>()
    for (const g of groupsOf(majors, 0.3 * lines[0].height)) {
      // The cluster that holds most of the letters is the words (Baidu's paw sits among them).
      if (g.filter((p) => sits.has(p)).length * 2 >= sits.size) continue
      // Otherwise: mostly not letters; or, with nothing sitting on the line, no more than half letters.
      const n = g.filter((p) => inText.has(p)).length * 2
      if (n < g.length || (n === g.length && !g.some((p) => sits.has(p)))) for (const p of g) notText.add(p)
    }
    if (notText.size) lines = findLines(majors.filter((p) => !notText.has(p)))
  }

  // The mark: every piece that isn't part of the words. Pieces inside the words' span
  // and not above their top (a smile under the letters) belong to the wordmark.
  const mark = majors.filter((p) => {
    for (const l of lines) {
      if (l.sitters.includes(p) || l.hang.includes(p)) return false
      const cx = (p.x0 + p.x1) / 2
      if (cx >= l.x0 && cx <= l.x1 && p.y0 >= l.top - 0.04 * l.height) return false
    }
    return true
  })
  if (mark.length) {
    const x0 = Math.min(...mark.map((p) => p.x0))
    const x1 = Math.max(...mark.map((p) => p.x1))
    cols.push({ x: x0, kind: 'mark' }, { x: x1, kind: 'mark' })
    if (!lines.length) {
      rows.push({ y: Math.min(...mark.map((p) => p.y0)), kind: 'top' }, { y: Math.max(...mark.map((p) => p.y1)), kind: 'bottom' })
    }
  }

  for (const l of lines) {
    for (const r of rowsOf(l)) {
      // Two lines of words can share a line (one's baseline, the other's descender): draw it once.
      if (rows.some((o) => Math.abs(o.y - r.y) < 0.02 * l.height)) continue
      rows.push(r)
    }
  }
  return { rows, cols }
}

/** Up to three lines of words, the clearest first. */
function findLines(pool: Part[]): TextLine[] {
  const lines: TextLine[] = []
  for (let n = 0; n < 3; n++) {
    const line = findLine(pool, n === 0 ? 2 : 3)
    if (!line) break
    lines.push(line)
    pool = pool.filter((p) => !line.sitters.includes(p) && !line.hang.includes(p))
  }
  return lines
}

/** The baseline the most pieces sit on, side by side, and the letters that sit on and hang from it. */
function findLine(pool: Part[], least: number): TextLine | null {
  if (pool.length < least) return null
  const hs = median(pool.map((p) => p.y1 - p.y0))
  // Round letters dip a little below the baseline; flat ones sit exactly on it.
  const dip = 0.045 * hs
  const eps = Math.max(0.6, 0.004 * hs)
  let best: { b: number; run: Part[]; span: [number, number]; score: number } | null = null
  for (const p of pool) {
    const b = p.y1
    const on = pool.filter((q) => q.y1 >= b - eps && q.y1 <= b + dip)
    // Side by side: the run with the most letters on the line and no gap wider than a
    // letter is tall. Letters that hang across the line (the g in Google) keep a run going.
    const gap = median(on.map((q) => q.y1 - q.y0))
    const hangs = (q: Part) => q.y0 >= b - 1.15 * gap && q.y0 < b - 0.3 * gap && q.y1 > b + dip && q.y1 - b <= 0.7 * gap
    const row = pool.filter((q) => on.includes(q) || hangs(q)).sort((a, c) => a.x0 - c.x0)
    let run: Part[] = []
    let span: [number, number] = [0, 0]
    let cur: Part[] = []
    let left = Infinity
    let right = -Infinity
    for (const q of row) {
      if (q.x0 - right > gap) {
        cur = []
        left = q.x0
      }
      if (on.includes(q)) cur.push(q)
      right = Math.max(right, q.x1)
      if (cur.length > run.length) run = [...cur]
      if (cur === run || cur.length === run.length) span = [Math.min(left, q.x0), right]
    }
    if (run.length < least) continue
    const score = run.length + 0.5 * run.filter((q) => q.flatBottom && Math.abs(q.y1 - b) <= eps).length
    if (!best || score > best.score) best = { b, run, span, score }
  }
  if (!best) return null
  const { b, span } = best
  const flat = best.run.filter((q) => q.flatBottom && Math.abs(q.y1 - b) <= eps)
  const base = flat.length ? median(flat.map((q) => q.y1)) : b
  // Every letter on the settled baseline, across the words' whole span.
  const run = pool.filter((q) => best.run.includes(q) || (q.y1 >= base - eps && q.y1 <= base + dip && q.x0 >= span[0] && q.x1 <= span[1]))
  const top = Math.min(...run.map((q) => q.y0))
  const height = base - top
  // The words' span, with the letters that hang across the line (a p that starts them).
  const x0 = Math.min(span[0], ...run.map((q) => q.x0)) - 0.3 * height
  const x1 = Math.max(span[1], ...run.map((q) => q.x1)) + 0.3 * height
  // Letters that hang below: they start inside the words' height and end below the baseline.
  const hang = pool.filter(
    (q) =>
      !run.includes(q) &&
      q.y1 > base + dip &&
      q.y1 - base <= 0.7 * height &&
      q.y0 >= top - 0.04 * height &&
      q.y0 <= base - 0.3 * height &&
      q.x1 >= x0 &&
      q.x0 <= x1,
  )
  return { base, top, height, sitters: run, hang, x0, x1 }
}

/** Pieces that touch or nearly touch, gathered into clusters. */
function groupsOf(parts: Part[], gap: number): Part[][] {
  const parent = parts.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i]
      const b = parts[j]
      const dx = Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1))
      const dy = Math.max(0, Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1))
      if (Math.max(dx, dy) <= gap) parent[find(i)] = find(j)
    }
  }
  const out = new Map<number, Part[]>()
  parts.forEach((p, i) => {
    const r = find(i)
    const g = out.get(r)
    if (g) g.push(p)
    else out.set(r, [p])
  })
  return [...out.values()]
}

/**
 * A line of words' guides: the top of its tallest letters (the ascender, or the cap
 * height in capitals), the cap height of its first letter when that is lower, the
 * x-height, the baseline and the descender. Not a line for every letter: a t's top
 * gets none.
 */
function rowsOf(l: TextLine): Row[] {
  const rows: (Row & { n: number })[] = []
  const letters = [...l.sitters, ...l.hang]
  const tops = clusterEdges(letters, 'top', l.height)
  const first = letters.reduce((a, b) => (b.x0 < a.x0 ? b : a))
  const topmost = tops[0]
  rows.push({ y: topmost.y, kind: 'ascender', n: topmost.members.length })
  // When the tallest letter is round (the G of Google), the flat ascender below it gets a line too.
  const flatTop = topmost.members.some((p) => p.flatTop) ? null : tops.find((c) => c.members.some((p) => p.flatTop) && c.y < l.base - 0.6 * l.height)
  // x-height: where most of the short letters reach, well below the top.
  const xh = tops
    .filter((c) => c !== topmost && c.y >= l.top + 0.12 * l.height && c.y <= l.base - 0.3 * l.height && c.members.length >= 2)
    .sort((a, b) => b.members.length - a.members.length)[0]
  // A capital that starts the words and is shorter than the ascenders (the E of Endless):
  // nearer the top than the x-height, so a w that starts the words isn't one.
  const firstC = tops.find((c) => c.members.includes(first))
  const tall = (c: { y: number }) => c.y < (xh ? (topmost.y + xh.y) / 2 : l.base - 0.5 * l.height)
  if (firstC && firstC !== topmost && firstC !== xh && firstC !== flatTop && tall(firstC)) rows.push({ y: firstC.y, kind: 'cap', n: firstC.members.length })
  if (flatTop && flatTop !== xh) rows.push({ y: flatTop.y, kind: 'cap', n: flatTop.members.length })
  if (xh) rows.push({ y: xh.y, kind: 'x', n: xh.members.length })
  rows.push({ y: l.base, kind: 'base', n: l.sitters.length })
  if (l.hang.length) {
    const bottoms = clusterEdges(l.hang, 'bottom', l.height)
    rows.push({ y: bottoms[bottoms.length - 1].y, kind: 'desc', n: l.hang.length })
  }
  // Two lines a hair apart (an E a little shorter than the l beside it) read as one thick
  // line on screen: keep the one more letters touch.
  const keep = rows.filter((r) => !rows.some((o) => o !== r && Math.abs(o.y - r.y) < 0.02 * l.height && (o.n > r.n || (o.n === r.n && rows.indexOf(o) < rows.indexOf(r)))))
  return keep
}

/**
 * Letters' tops (or bottoms) gathered into the lines they share. Flat edges set a
 * line exactly; a round edge joins the flat line it overshoots by a hair, or makes
 * its own line when there is none. Sorted top to bottom.
 */
function clusterEdges(letters: Part[], side: 'top' | 'bottom', height: number): { y: number; members: Part[] }[] {
  const edge = (p: Part) => (side === 'top' ? p.y0 : p.y1)
  const flatOf = (p: Part) => (side === 'top' ? p.flatTop : p.flatBottom)
  const tight = Math.max(0.6, 0.006 * height)
  const over = 0.025 * height
  const out: { y: number; members: Part[] }[] = []
  for (const p of letters.filter(flatOf).sort((a, b) => edge(a) - edge(b))) {
    const last = out[out.length - 1]
    if (last && edge(p) - last.y <= tight) {
      last.members.push(p)
      last.y = median(last.members.map(edge))
    } else out.push({ y: edge(p), members: [p] })
  }
  const round = letters.filter((p) => !flatOf(p)).sort((a, b) => (side === 'top' ? edge(a) - edge(b) : edge(b) - edge(a)))
  const own: { y: number; members: Part[] }[] = []
  for (const p of round) {
    const e = edge(p)
    // Tops overshoot upwards, bottoms downwards: look for the flat line just past it.
    const home = out
      .filter((c) => (side === 'top' ? c.y >= e && c.y - e <= over : c.y <= e && e - c.y <= over))
      .sort((a, b) => Math.abs(a.y - e) - Math.abs(b.y - e))[0]
    if (home) {
      home.members.push(p)
      continue
    }
    const near = own.find((c) => Math.abs(c.y - e) <= over)
    if (near) near.members.push(p)
    else own.push({ y: e, members: [p] })
  }
  return [...out, ...own].sort((a, b) => a.y - b.y)
}

/* ---------------------------------------------------------------- the same, for a line of type */

/**
 * The guides for words set in a CSS font (at `size` px), as offsets from the
 * baseline in px: measured from the rendered letters, exactly like a logo's.
 */
export function typeRows(text: string, font: string, size: number): Row[] {
  return memo(`type-rows:${text}:${font}:${size}`, () => {
    const R = 240
    const c = document.createElement('canvas')
    const x = c.getContext('2d', { willReadFrequently: true })!
    const f = font.replace(/\d+(\.\d+)?px/, `${R}px`)
    x.font = f
    const w = Math.ceil(x.measureText(text).width + R)
    const h = Math.ceil(R * 2)
    c.width = w
    c.height = h
    x.font = f
    x.textBaseline = 'alphabetic'
    x.fillStyle = '#000'
    const base = Math.round(R * 1.3)
    x.fillText(text, R / 2, base)
    const d = x.getImageData(0, 0, w, h).data
    const cov = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) cov[i] = d[i * 4 + 3] / 255
    const { rows } = construct(partsOf(fineContours(cov, w, h)))
    return rows.filter((r) => r.kind !== 'top' && r.kind !== 'bottom').map((r) => ({ ...r, y: ((r.y - base) * size) / R }))
  })
}

/* ---------------------------------------------------------------- anchor points */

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
