/*
 * The ring round a cursor and its name tag, as one shape (the tool's Cursors look, her note, 7 Dec, late night):
 * "imagine the entire thing was a PNG with a stroke, and a gap between the stroke and the PNG". So it's the outline of
 * the cursor and the tag together, pushed out by `gap` all round: it follows every edge, it isn't a circle or a box.
 *
 * Made from a distance field: how far each point is from the white arrow (its two parts) and the tag, joined with a
 * smooth minimum so the corner where the arrow's offset meets the tag's is a soft curve, not a pinch. The ring is that
 * field's line at `gap`, found on a fine grid (marching squares, interpolated) and kept as one closed path. All in the
 * cursor's own units (kit.ts `cursor`: the tip at 0,0, 1 = a CSS pixel of tldraw at 100%), so it scales with it.
 */

type P = [number, number]

/** The white arrow, from kit.ts CURSOR_BODY (tldraw's LiveCollaborators glyph), where `cursor` draws it: −12, −10. */
const HEAD: P[] = [
  [0, 14.4219],
  [0, -1.5931],
  [11.591, 10.0259],
  [4.81, 10.0259],
  [4.399, 10.1499],
]
const TAIL: P[] = [
  [9.0845, 15.0962],
  [5.4795, 16.6312],
  [0.7975, 5.5422],
  [4.4835, 3.9892],
]
/** The name tag as `cursor` draws it: at +13, +16 from the tip, 12px Inter at 1.35 plus 3 above and below, radius 6. */
export const TAG = { x: 13, y: 16, h: 12 * 1.35 + 6, r: 6 }

/** The grid's step, in cursor units: fine enough that the line is smooth at the biggest the stage shows a cursor. */
const STEP = 0.35
/** How soft the join between the arrow's ring and the tag's is (the smooth minimum's reach), in cursor units. */
const SOFT = 3

/** Signed distance to a polygon (Inigo Quilez's): negative inside. */
function sdPoly(v: P[], x: number, y: number): number {
  let d = (x - v[0][0]) ** 2 + (y - v[0][1]) ** 2
  let s = 1
  for (let i = 0, j = v.length - 1; i < v.length; j = i, i++) {
    const ex = v[j][0] - v[i][0]
    const ey = v[j][1] - v[i][1]
    const wx = x - v[i][0]
    const wy = y - v[i][1]
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)))
    const bx = wx - ex * t
    const by = wy - ey * t
    d = Math.min(d, bx * bx + by * by)
    const a = y >= v[i][1]
    const b = y < v[j][1]
    const c = ex * wy > ey * wx
    if ((a && b && c) || (!a && !b && !c)) s = -s
  }
  return s * Math.sqrt(d)
}

/** Signed distance to a rounded box. */
function sdRound(x: number, y: number, bx: number, by: number, bw: number, bh: number, r: number): number {
  const qx = Math.abs(x - (bx + bw / 2)) - bw / 2 + r
  const qy = Math.abs(y - (by + bh / 2)) - bh / 2 + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** A smooth minimum (polynomial): `min`, rounded where the two are within `k` of each other. */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

export interface Ring {
  path: Path2D
  /** Its length, in cursor units: the dots are spaced so a whole number of them goes round. */
  length: number
}

const rings = new Map<string, Ring>()
const fields = new Map<number, Field>()

/** The widest gap a ring can have: the field's grid reaches this far past the cursor and its tag. */
export const MAX_GAP = 10

/** The distance field round a cursor with a tag `tagW` wide, on the grid: worked out once per tag width. */
interface Field {
  f: Float32Array
  nx: number
  ny: number
  x0: number
  y0: number
}

/**
 * The ring round a cursor with a tag `tagW` wide (its text and padding), `gap` out from it (up to MAX_GAP). Kept, by
 * both: a name being typed, or the gap opening as the ring comes in, makes a few, each once, from one field per name.
 */
export function cursorRing(tagW: number, gap: number): Ring {
  const w = Math.round(tagW * 4) / 4
  const g = Math.min(MAX_GAP, Math.round(gap * 8) / 8)
  const key = `${w} ${g}`
  let r = rings.get(key)
  if (!r) {
    let field = fields.get(w)
    if (!field) {
      if (fields.size > 40) fields.clear()
      fields.set(w, (field = makeField(w)))
    }
    if (rings.size > 400) rings.clear()
    rings.set(key, (r = makeRing(field, g)))
  }
  return r
}

function makeField(tagW: number): Field {
  const dist = (x: number, y: number) => {
    const arrow = smin(sdPoly(HEAD, x, y), sdPoly(TAIL, x, y), 1)
    return smin(arrow, sdRound(x, y, TAG.x, TAG.y, tagW, TAG.h, TAG.r), SOFT)
  }
  // The grid, a little past everything the widest ring can reach.
  const m = MAX_GAP + SOFT + 2 * STEP
  const x0 = -m
  const y0 = -1.6 - m
  const nx = Math.ceil((TAG.x + tagW + 2 * m) / STEP) + 1
  const ny = Math.ceil((TAG.y + TAG.h + 1.6 + 2 * m) / STEP) + 1
  const f = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[j * nx + i] = dist(x0 + i * STEP, y0 + j * STEP)
  return { f, nx, ny, x0, y0 }
}

function makeRing({ f: field, nx, ny, x0, y0 }: Field, gap: number): Ring {
  const f = (n: number) => field[n] - gap
  // Marching squares: each cell's crossing points, on its edges, joined in pairs. An edge's point is keyed by the edge,
  // so the two cells that share it meet there, and the pieces chain into loops.
  const pt = new Map<number, P>()
  const next = new Map<number, number[]>()
  const hKey = (i: number, j: number) => (j * nx + i) * 2 // the edge from (i, j) to (i + 1, j)
  const vKey = (i: number, j: number) => (j * nx + i) * 2 + 1 // the edge from (i, j) to (i, j + 1)
  const cross = (key: number, ax: number, ay: number, a: number, bx: number, by: number, b: number) => {
    if (!pt.has(key)) {
      const t = a / (a - b)
      pt.set(key, [x0 + (ax + (bx - ax) * t) * STEP, y0 + (ay + (by - ay) * t) * STEP])
    }
    return key
  }
  const join = (a: number, b: number) => {
    next.set(a, [...(next.get(a) ?? []), b])
    next.set(b, [...(next.get(b) ?? []), a])
  }
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = f(j * nx + i) // top left
      const b = f(j * nx + i + 1) // top right
      const c = f((j + 1) * nx + i + 1) // bottom right
      const d = f((j + 1) * nx + i) // bottom left
      const k = (a < 0 ? 8 : 0) | (b < 0 ? 4 : 0) | (c < 0 ? 2 : 0) | (d < 0 ? 1 : 0)
      if (k === 0 || k === 15) continue
      const top = () => cross(hKey(i, j), i, j, a, i + 1, j, b)
      const right = () => cross(vKey(i + 1, j), i + 1, j, b, i + 1, j + 1, c)
      const bottom = () => cross(hKey(i, j + 1), i, j + 1, d, i + 1, j + 1, c)
      const left = () => cross(vKey(i, j), i, j, a, i, j + 1, d)
      const centre = (a + b + c + d) / 4
      switch (k) {
        case 1: case 14: join(left(), bottom()); break
        case 2: case 13: join(bottom(), right()); break
        case 3: case 12: join(left(), right()); break
        case 4: case 11: join(top(), right()); break
        case 6: case 9: join(top(), bottom()); break
        case 7: case 8: join(left(), top()); break
        case 5: // top right and bottom left inside
          if (centre < 0) { join(left(), top()); join(bottom(), right()) } else { join(top(), right()); join(left(), bottom()) }
          break
        case 10: // top left and bottom right inside
          if (centre < 0) { join(top(), right()); join(left(), bottom()) } else { join(left(), top()); join(bottom(), right()) }
          break
      }
    }
  }

  // The longest loop is the ring (a stray island, if the field ever made one, is left out).
  const seen = new Set<number>()
  let best: P[] = []
  for (const start of next.keys()) {
    if (seen.has(start)) continue
    const loop: P[] = []
    let prev = -1
    let at = start
    while (!seen.has(at)) {
      seen.add(at)
      loop.push(pt.get(at)!)
      const ns = next.get(at) ?? []
      const to = ns.find((n) => n !== prev && !seen.has(n))
      if (to === undefined) break
      prev = at
      at = to
    }
    if (loop.length > best.length) best = loop
  }

  const path = new Path2D()
  let length = 0
  best.forEach(([x, y], n) => {
    if (n === 0) path.moveTo(x, y)
    else {
      path.lineTo(x, y)
      length += Math.hypot(x - best[n - 1][0], y - best[n - 1][1])
    }
  })
  if (best.length > 1) length += Math.hypot(best[0][0] - best[best.length - 1][0], best[0][1] - best[best.length - 1][1])
  path.closePath()
  return { path, length }
}
