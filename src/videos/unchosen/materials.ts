/*
 * Frozen copy (Videos page, Behind the scenes): src/stickers/materials.ts as it was in 5c7873b (6 Dec 2026), before
 * her pick took these materials out of the sticker lab (f6751e9). Only the import's path changed. It isn't kept up to
 * date: the sticker code in use is src/stickers/.
 */
/**
 * The light-play materials (peel, 6 Dec 2026): stickers whose surface changes as the
 * light moves. Holographic, prismatic, cracked ice, glitter, pixie dust, mirror,
 * foil, brushed aluminium, reflective and lenticular, from her materials research
 * (sakshi-assets hello/stickers/materials-research.md). All drawn here in code,
 * from noise and cells: no scans.
 *
 * Each one is a surface under the print. Where the sticker has no ink, or white ink,
 * the surface shows bare (the way a printer leaves white areas unprinted on foil);
 * coloured ink is see-through, so the surface glints through it; black stays black.
 * Foil is the other way round: the print sits on white vinyl and only the blue parts
 * are stamped in metal. Cracked ice and lenticular are clear plastic over the print.
 *
 * The light moves (her ask, 6 Dec: to see them moving). It sweeps from the left,
 * past the front (where you stand), to the right, and a sticker can be lit again for
 * any point of that sweep. The five she liked (mirror, foil, brushed aluminium,
 * reflective, cracked ice) work out once what doesn't change with the light, so they
 * can be lit again every frame; the other five work it all out each time, slower.
 */
import { type Ctx } from '../../lab/kit'

const TAU = Math.PI * 2

/** The three stills the first round showed, by name (the URL's ?light=). */
export type Side = 'left' | 'right' | 'front'

/**
 * Where the light is along its sweep: -1 is the left (the light every sticker had
 * before), 0 straight in front, where you stand, 1 the right.
 */
export const SIDE_AT: Record<Side, number> = { left: -1, front: 0, right: 1 }

/** A light given either way, as a point of the sweep. */
export const atOf = (light: Side | number = 'left') => (typeof light === 'number' ? light : SIDE_AT[light])

/**
 * Where the light is, seen from above (x right, y down), at a point of its sweep;
 * shadows fall the other way. From the front, like a flash, the shadow tucks in
 * under the sticker.
 */
export function lightFrom(at: number): { x: number; y: number } {
  return { x: 0.42 * at, y: -0.45 - 0.46 * at * at }
}

export type LightPlay = 'holo' | 'prism' | 'ice' | 'glitter' | 'pixie' | 'chrome' | 'foil' | 'brushed' | 'reflective' | 'lenticular'

export const LIGHT_PLAY: { id: LightPlay; label: string }[] = [
  { id: 'holo', label: 'Holographic' },
  { id: 'prism', label: 'Prismatic' },
  { id: 'ice', label: 'Cracked ice' },
  { id: 'glitter', label: 'Glitter' },
  { id: 'pixie', label: 'Pixie dust' },
  { id: 'chrome', label: 'Mirror' },
  { id: 'foil', label: 'Foil' },
  { id: 'brushed', label: 'Brushed aluminium' },
  { id: 'reflective', label: 'Reflective' },
  { id: 'lenticular', label: 'Lenticular' },
]

export const isLightPlay = (m: string): m is LightPlay => LIGHT_PLAY.some((l) => l.id === m)

/* ---------------------------------------------------------------- noise */

export function hash2(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function vnoise(x: number, y: number, s: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi, s)
  const b = hash2(xi + 1, yi, s)
  const c = hash2(xi, yi + 1, s)
  const d = hash2(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** Cells round scattered points: which cell a spot is in, and how near its border. */
interface Cell {
  /** 0–1, the same for the whole cell. */
  id: number
  id2: number
  /** Distance to the nearest point, and the gap to the second: small near a border. */
  d1: number
  edge: number
  /** The cell's point. */
  cx: number
  cy: number
}

function cell(u: number, v: number, seed: number): Cell {
  const xi = Math.floor(u)
  const yi = Math.floor(v)
  let d1 = 9
  let d2 = 9
  let gx1 = 0
  let gy1 = 0
  let cx = 0
  let cy = 0
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const gx = xi + dx
      const gy = yi + dy
      const px = gx + 0.1 + hash2(gx, gy, seed) * 0.8
      const py = gy + 0.1 + hash2(gx, gy, seed + 1) * 0.8
      const d = (px - u) ** 2 + (py - v) ** 2
      if (d < d1) {
        d2 = d1
        d1 = d
        gx1 = gx
        gy1 = gy
        cx = px
        cy = py
      } else if (d < d2) d2 = d
    }
  }
  const a = Math.sqrt(d1)
  return { id: hash2(gx1, gy1, seed + 2), id2: hash2(gx1, gy1, seed + 3), d1: a, edge: Math.sqrt(d2) - a, cx, cy }
}

/* ---------------------------------------------------------------- light and colour */

type V3 = [number, number, number]

const norm = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** The light in 3D (z toward you) from the right, and from the front, as the stills had them. */
const L_RIGHT = norm(0.42 * 0.8, -0.91 * 0.8, 0.6)
const L_FRONT = norm(0, -0.22, 1)

/**
 * The light in 3D at a point of its sweep, and the half-way vector a mirror-like spot
 * needs to face to flash. It swings across in front of the sticker, nearest you in
 * the middle, so the left, right and front stills are where they always were.
 */
function lightVectors(at: number) {
  const q = at * at
  const L = norm(L_RIGHT[0] * at, L_FRONT[1] + (L_RIGHT[1] - L_FRONT[1]) * q, L_FRONT[2] + (L_RIGHT[2] - L_FRONT[2]) * q)
  const H = norm(L[0], L[1], L[2] + 1)
  return { L, H }
}

/** A tilted normal: `tilt` away from straight up, toward `angle`. */
function tilted(angle: number, tilt: number): V3 {
  return norm(Math.cos(angle) * tilt, Math.sin(angle) * tilt, 1)
}

/** A holographic rainbow: soft, bright, never muddy. Hue 0–1, wraps. */
function rainbow(h: number): V3 {
  return [0.5 + 0.5 * Math.cos(TAU * h), 0.5 + 0.5 * Math.cos(TAU * (h - 0.33)), 0.5 + 0.5 * Math.cos(TAU * (h - 0.67))]
}

const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** A studio as a mirror sees it: walls, two soft-boxes, a dark gap. t runs 0–1 across. */
const STUDIO: [number, number][] = [
  [0, 0.7],
  [0.14, 0.92],
  [0.24, 0.6],
  [0.36, 0.2],
  [0.48, 0.1],
  [0.56, 0.42],
  [0.61, 0.97],
  [0.66, 0.55],
  [0.8, 0.26],
  [1, 0.5],
]

function studio(t: number): number {
  t = clamp01(t)
  for (let i = 1; i < STUDIO.length; i++) {
    const [t1, v1] = STUDIO[i]
    if (t <= t1) {
      const [t0, v0] = STUDIO[i - 1]
      const f = (t - t0) / (t1 - t0)
      return v0 + (v1 - v0) * f * f * (3 - 2 * f)
    }
  }
  return STUDIO[STUDIO.length - 1][1]
}

/** The studio looked up from a table, for lighting every pixel every frame. */
const STUDIO_N = 2048
const STUDIO_LUT = Float32Array.from({ length: STUDIO_N + 1 }, (_, i) => studio(i / STUDIO_N))
function studioAt(t: number): number {
  return STUDIO_LUT[t <= 0 ? 0 : t >= 1 ? STUDIO_N : (t * STUDIO_N + 0.5) | 0]
}

/* ---------------------------------------------------------------- the slower five */

/** What the surface looks like at a spot (u, v in sticker units), before any ink. */
interface Surface {
  at(u: number, v: number): V3
  /** How the ink sits on it: coloured ink is see-through, black stays dark. */
  inkOn(ink: V3, s: V3, u: number, v: number): V3
}

/** Coloured ink printed straight onto a surface, with no white under it. */
function seeThrough(lift: number, gain: number, shine = 0): Surface['inkOn'] {
  return (ink, s) => {
    const l = (s[0] + s[1] + s[2]) / 3
    return [ink[0] * (lift + gain * s[0]) + shine * l, ink[1] * (lift + gain * s[1]) + shine * l, ink[2] * (lift + gain * s[2]) + shine * l]
  }
}

/**
 * Holographic, prismatic, glitter and pixie dust: worked out whole for each light,
 * every pixel. Out after round one (too playful for tldraw); kept as chips in the lab.
 */
function surface(m: 'holo' | 'prism' | 'glitter' | 'pixie', seed: number, at: number): Surface {
  const { L, H } = lightVectors(at)
  const s = at

  switch (m) {
    case 'holo':
      // A swirl of rainbow on silver. Each spot's colour depends on where the light
      // comes from, so the bands slide along when it moves; a glare blooms where the
      // (never quite flat) vinyl faces the light.
      return {
        at(u, v) {
          const wx = vnoise(u / 46, v / 46, seed + 21) - 0.5
          const wy = vnoise(u / 46 + 9, v / 46, seed + 22) - 0.5
          const along = (u * 0.6 + v * 0.8) / 120 + wx * 1.1
          const ripple = 0.025 * Math.sin(u * 2.4 + v * 0.9 + wy * 14)
          const n = norm(wx * 0.9, wy * 0.9, 1)
          const hue = along + ripple + s * 0.3 + (n[0] * L[0] + n[1] * L[1]) * 0.8
          const glare = Math.pow(Math.max(0, dot(n, H)), 40)
          const col = mix3([0.82, 0.84, 0.88], rainbow(hue), 0.55)
          const g = 0.9 + glare * 0.35
          return [col[0] * g + glare * 0.2, col[1] * g + glare * 0.2, col[2] * g + glare * 0.2]
        },
        inkOn: seeThrough(0.56, 0.5, 0.04),
      }

    case 'prism':
      // Small triangles, each tilted its own way: each catches its own colour and
      // brightness, and they all change together when the light moves.
      return {
        at(u, v) {
          const S = 7
          const q = u / S - v / (S * Math.sqrt(3))
          const r = (2 * v) / (S * Math.sqrt(3))
          const qi = Math.floor(q)
          const ri = Math.floor(r)
          const up = q - qi + (r - ri) > 1 ? 1 : 0
          const id = hash2(qi * 2 + up, ri, seed + 31)
          const n = tilted(id * TAU, 0.25 + 0.35 * hash2(qi * 2 + up, ri, seed + 32))
          const lit = Math.max(0, dot(n, L))
          const flash = Math.pow(Math.max(0, dot(n, H)), 14)
          const hue = id * 0.35 + (n[0] * L[0] + n[1] * L[1]) * 1.6 + s * 0.15
          const col = mix3([0.8, 0.82, 0.86], rainbow(hue), 0.48)
          const g = 0.62 + 0.35 * lit + 0.45 * flash
          return [col[0] * g, col[1] * g, col[2] * g]
        },
        inkOn: seeThrough(0.5, 0.56, 0.05),
      }

    case 'glitter':
      // Flakes set in the vinyl, each at its own tilt: most sit dark silver, and the
      // few that face the light flash white. Another side, other flakes.
      return {
        at(u, v) {
          const c = cell(u / 1.5, v / 1.5, seed + 41)
          const n = tilted(c.id * TAU, 0.15 + 0.55 * c.id2)
          const flash = Math.pow(Math.max(0, dot(n, H)), 90)
          const lit = Math.max(0, dot(n, L))
          const base = 0.55 + 0.25 * lit * lit + 0.12 * c.id2
          const rim = smooth(0, 0.12, c.edge)
          const g = base * (0.7 + 0.3 * rim)
          const tint = rainbow(c.id * 3)
          const f = flash * 1.6
          return [g + f * (0.85 + 0.15 * tint[0]), g + f * (0.85 + 0.15 * tint[1]), g + f * (0.88 + 0.12 * tint[2])]
        },
        inkOn: (ink, sf) => {
          // The ink tints the flakes; the brightest still break through almost white.
          const l = (sf[0] + sf[1] + sf[2]) / 3
          const over = Math.max(0, l - 0.85) * 1.4
          return [ink[0] * (0.15 + 1.0 * sf[0]) + over, ink[1] * (0.15 + 1.0 * sf[1]) + over, ink[2] * (0.15 + 1.0 * sf[2]) + over]
        },
      }

    case 'pixie':
      // Pearl-white vinyl with a fine dust in it: tiny coloured points, most too
      // faint to see, a few lit by the light. Quieter than glitter.
      return {
        at(u, v) {
          const pearl = vnoise(u / 70, v / 70, seed + 51)
          const hue = pearl + (u + v) / 260 + s * 0.2
          const base = mix3([0.965, 0.965, 0.97], rainbow(hue), 0.07)
          const c = cell(u / 0.9, v / 0.9, seed + 52)
          if (c.id2 > 0.55 || c.d1 > 0.34) return base
          const n = tilted(c.id * TAU, 0.2 + 0.4 * hash2(Math.floor(u / 0.9), Math.floor(v / 0.9), seed + 53))
          const flash = Math.pow(Math.max(0, dot(n, H)), 30)
          const dust = rainbow(c.id * 5)
          const a = 0.26 + 0.74 * flash
          const tone: V3 = [0.55 + 0.5 * dust[0], 0.55 + 0.5 * dust[1], 0.55 + 0.5 * dust[2]]
          return mix3(base, [tone[0] * (0.8 + flash * 0.5), tone[1] * (0.8 + flash * 0.5), tone[2] * (0.8 + flash * 0.5)], a)
        },
        inkOn: (ink, sf) => {
          const b: V3 = [0.965, 0.965, 0.97]
          return [ink[0] + (sf[0] - b[0]) * 0.8, ink[1] + (sf[1] - b[1]) * 0.8, ink[2] + (sf[2] - b[2]) * 0.8]
        },
      }
  }
}

/* ---------------------------------------------------------------- lighting a sticker */

export interface LightPlayInput {
  material: LightPlay
  /** The cut filled with stock and the art printed on it; lit in place. */
  body: Ctx
  /** The printed art, alone, on a clear canvas the body's size. */
  ink: Ctx
  /** The second picture, for lenticular (its other frame). */
  inkB?: Ctx
  /** The solid cut, for the edge facing away from the light. */
  cut: HTMLCanvasElement
  w: number
  h: number
  /** Pixels per sticker unit, and the art's offset in the canvas. */
  k: number
  pad: number
  artW: number
  artH: number
  seed: number
  /** The rotation it is drawn at, so its edge faces the world's light. */
  rot: number
}

/** Light a sticker's body again for a point of the sweep (-1 left … 1 right). */
export type Relight = (at: number) => void

/** Paint the material into the body's pixels (d) for a light; glitter also lists its brightest flakes. */
type Frame = (at: number, d: Uint8ClampedArray, glints: [number, number, number][]) => void

/** The pixels inside the cut, and what's printed on each. */
interface Prints {
  n: number
  /** Pixel index in the canvas, and its place in sticker units. */
  P: Int32Array
  X: Uint16Array
  Y: Uint16Array
  U: Float32Array
  V: Float32Array
  /** The ink's colour and cover, 0–1. */
  IR: Float32Array
  IG: Float32Array
  IB: Float32Array
  IA: Float32Array
  /** Ink cover with white ink counted as none (the surface shows through white). */
  IW: Float32Array
  /** The print: ink on the white stock. */
  PR: Float32Array
  PG: Float32Array
  PB: Float32Array
}

function readPrints(o: LightPlayInput, body: Uint8ClampedArray, ink: Uint8ClampedArray): Prints {
  const { w, h, k, pad } = o
  let n = 0
  for (let i = 3; i < body.length; i += 4) if (body[i] > 0) n++
  const f = () => new Float32Array(n)
  const p: Prints = { n, P: new Int32Array(n), X: new Uint16Array(n), Y: new Uint16Array(n), U: f(), V: f(), IR: f(), IG: f(), IB: f(), IA: f(), IW: f(), PR: f(), PG: f(), PB: f() }
  let j = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (body[i * 4 + 3] === 0) continue
      const r = ink[i * 4] / 255
      const g = ink[i * 4 + 1] / 255
      const b = ink[i * 4 + 2] / 255
      const a = ink[i * 4 + 3] / 255
      p.P[j] = i
      p.X[j] = x
      p.Y[j] = y
      p.U[j] = (x - pad) / k
      p.V[j] = (y - pad) / k
      p.IR[j] = r
      p.IG[j] = g
      p.IB[j] = b
      p.IA[j] = a
      p.IW[j] = a * (1 - smooth(0.8, 0.95, Math.min(r, g, b)))
      p.PR[j] = 1 + (r - 1) * a
      p.PG[j] = 1 + (g - 1) * a
      p.PB[j] = 1 + (b - 1) * a
      j++
    }
  }
  return p
}

/**
 * Get a light-play sticker ready to be lit from anywhere along the sweep, and return
 * what lights it. The body already holds the cut filled with stock and the art on it;
 * each call paints the material across it, under and through the print, and the
 * faint dark lip along the edge facing away from the light.
 */
export function lightPlay(o: LightPlayInput): Relight {
  const { material: m, body, w, h, k, seed } = o
  const img = body.getImageData(0, 0, w, h)
  const d = img.data
  const ink = o.ink.getImageData(0, 0, w, h).data
  const p = readPrints(o, d, ink)
  const frame = shader(m, o, p, o.inkB?.getImageData(0, 0, w, h).data)

  // The edge's thickness (as edgeShade in bake.ts): the cut, a touch blurred, less
  // itself moved toward the light, leaves a lip on the far side.
  const lipPx = Math.max(1.2, k * 1.1)
  const blurred = document.createElement('canvas')
  blurred.width = w
  blurred.height = h
  const bc = blurred.getContext('2d', { willReadFrequently: true })!
  bc.filter = `blur(${lipPx * 0.5}px)`
  bc.drawImage(o.cut, 0, 0)
  const cd = bc.getImageData(0, 0, w, h).data
  const CA = new Float32Array(w * h)
  for (let i = 0; i < CA.length; i++) CA[i] = cd[i * 4 + 3] / 255
  const cutAt = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : CA[y * w + x])
  // Only pixels this near the edge can get any lip: the rest are left as painted.
  const near = nearEdge(CA, w, h, Math.ceil(lipPx) + 2)
  const edge: number[] = []
  for (let j = 0; j < p.n; j++) if (near[p.P[j]]) edge.push(p.P[j])
  const EDGE = Int32Array.from(edge)
  const cos = Math.cos(-o.rot)
  const sin = Math.sin(-o.rot)

  const glints: [number, number, number][] = []
  const LIP = 0.16
  const [lr, lg, lb] = [20, 22, 30]

  return (at) => {
    frame(at, d, glints)
    const l = lightFrom(at)
    // Where to look for the cut, in this sticker's own frame: toward the light.
    const ox = -(l.x * cos - l.y * sin) * lipPx
    const oy = -(l.x * sin + l.y * cos) * lipPx
    const ix = Math.floor(ox)
    const iy = Math.floor(oy)
    const fx = ox - ix
    const fy = oy - iy
    for (let e = 0; e < EDGE.length; e++) {
      const q = EDGE[e]
      const x0 = q % w
      const x = x0 + ix
      const y = (q - x0) / w + iy
      const there = (cutAt(x, y) * (1 - fx) + cutAt(x + 1, y) * fx) * (1 - fy) + (cutAt(x, y + 1) * (1 - fx) + cutAt(x + 1, y + 1) * fx) * fy
      const rim = CA[q] * (1 - there) * LIP
      if (rim <= 0) continue
      const i = q * 4
      d[i] += (lr - d[i]) * rim
      d[i + 1] += (lg - d[i + 1]) * rim
      d[i + 2] += (lb - d[i + 2]) * rim
    }
    body.putImageData(img, 0, 0)
    if (glints.length) drawGlints(body, glints, k, seed)
  }
}

/** Which pixels lie within r of anywhere the (blurred) cut isn't solid. */
function nearEdge(CA: Float32Array, w: number, h: number, r: number): Uint8Array {
  const open = new Uint8Array(w * h)
  for (let i = 0; i < open.length; i++) open[i] = CA[i] < 0.995 ? 1 : 0
  // Grow it by r across, then down.
  const across = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    let last = -1e9
    for (let x = 0; x < w; x++) {
      if (open[y * w + x]) last = x
      if (x - last <= r) across[y * w + x] = 1
    }
    last = 1e9
    for (let x = w - 1; x >= 0; x--) {
      if (open[y * w + x]) last = x
      if (last - x <= r) across[y * w + x] = 1
    }
  }
  const out = new Uint8Array(w * h)
  for (let x = 0; x < w; x++) {
    let last = -1e9
    for (let y = 0; y < h; y++) {
      if (across[y * w + x]) last = y
      if (y - last <= r) out[y * w + x] = 1
    }
    last = 1e9
    for (let y = h - 1; y >= 0; y--) {
      if (across[y * w + x]) last = y
      if (last - y <= r) out[y * w + x] = 1
    }
  }
  return out
}

/**
 * Each material: what it works out once, and what it makes of a pixel for a given
 * light. The five she liked keep everything that doesn't move with the light in
 * arrays, so a frame is a few sums a pixel.
 */
function shader(m: LightPlay, o: LightPlayInput, p: Prints, inkB?: Uint8ClampedArray): Frame {
  const { artW: w, artH: h, seed } = o
  const { n, P, U, V, IR, IG, IB, IW, PR, PG, PB } = p
  const diag = Math.hypot(w, h)

  switch (m) {
    case 'chrome': {
      // A mirror: it shows the room, walls and soft-boxes, laid across the sticker;
      // vinyl is never perfectly flat, so the reflection wavers. As the light swings
      // across, the room's reflection slides along and turns with it.
      const A = new Float32Array(n)
      const B = new Float32Array(n)
      for (let j = 0; j < n; j++) {
        const u = U[j]
        const v = V[j]
        const wob = (vnoise(u / 30, v / 30, seed + 61) - 0.5) * 0.07 + (vnoise(u / 9, v / 9, seed + 62) - 0.5) * 0.012
        A[j] = (u - w / 2) / (diag * 0.62)
        B[j] = ((v - h / 2) * 0.86) / (diag * 0.62) + 0.5 + wob
      }
      return (at, d) => {
        const { slant, off } = mirrorMove(at)
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const e = studioAt(A[j] * slant + B[j] + off)
          const g = 0.14 + 0.86 * e
          const br = g * 0.97
          const bg = g * 0.985
          const bb = g * 1.02
          const ia = IW[j]
          if (ia <= 0) {
            d[i] = (br) * 255
            d[i + 1] = (bg) * 255
            d[i + 2] = (bb) * 255
            continue
          }
          // Black printed on chrome: a dark mirror, the room faint in it.
          const l = (br + bg + bb) / 3
          const f = 0.4 + 0.6 * l
          const sh = 0.13 * l * l
          d[i] = (br + (IR[j] * f + sh - br) * ia) * 255
          d[i + 1] = (bg + (IG[j] * f + sh - bg) * ia) * 255
          d[i + 2] = (bb + (IB[j] * f + 0.14 * l * l - bb) * ia) * 255
        }
      }
    }

    case 'foil': {
      // Silver foil stamped onto the blue parts only: a softer mirror than chrome,
      // crinkled a little where it was pressed on. Its reflection moves as chrome's
      // does. (A glint on each crinkle was tried, 6 Dec: it showed the noise's square
      // grid, so it went.)
      const A = new Float32Array(n)
      const B = new Float32Array(n)
      const C = new Float32Array(n)
      const BL = new Float32Array(n)
      for (let j = 0; j < n; j++) {
        const blue = clamp01((IB[j] - Math.max(IR[j], IG[j]) - 0.25) / 0.3) * p.IA[j]
        BL[j] = blue
        if (blue <= 0) continue
        const u = U[j]
        const v = V[j]
        const cr = vnoise(u / 2.6, v / 2.6, seed + 71) - 0.5
        const cr2 = vnoise(u / 0.9, v / 0.9, seed + 72) - 0.5
        A[j] = (u - w / 2) / (diag * 0.7)
        B[j] = ((v - h / 2) * 0.83) / (diag * 0.7) + 0.5 + cr * 0.06
        C[j] = cr * 0.1 + cr2 * 0.05
      }
      return (at, d) => {
        const { slant, off } = mirrorMove(at, 0.55)
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const blue = BL[j]
          if (blue <= 0) {
            d[i] = (PR[j]) * 255
            d[i + 1] = (PG[j]) * 255
            d[i + 2] = (PB[j]) * 255
            continue
          }
          const g = 0.3 + 0.62 * studioAt(A[j] * slant + B[j] + off) + C[j]
          d[i] = (PR[j] + (g * 0.97 - PR[j]) * blue) * 255
          d[i + 1] = (PG[j] + (g * 0.985 - PG[j]) * blue) * 255
          d[i + 2] = (PB[j] + (g * 1.02 - PB[j]) * blue) * 255
        }
      }
    }

    case 'brushed': {
      // Aluminium brushed side to side: fine straight lines, and a soft highlight
      // stretched across them that slides with the light.
      const G = new Float32Array(n)
      for (let j = 0; j < n; j++) {
        const u = U[j]
        const v = V[j]
        G[j] = (vnoise(u / 60, v * 1.7, seed + 81) - 0.5) * 0.09 + (vnoise(u / 14, v * 4.5, seed + 82) - 0.5) * 0.06 + (hash2(Math.floor(u / 3), Math.floor(v * 6), seed + 83) - 0.5) * 0.025
      }
      // The highlight only changes across, so one value per column.
      const band = new Float32Array(o.w)
      return (at, d) => {
        const cx = w * (0.5 + 0.3 * at)
        for (let x = 0; x < o.w; x++) {
          const u = (x - o.pad) / o.k
          band[x] = Math.exp(-(((u - cx) / (w * 0.2)) ** 2)) * 0.32 + Math.exp(-(((u - cx + at * w * 0.4) / (w * 0.12)) ** 2)) * 0.1
        }
        const X = p.X
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const g = 0.56 + band[X[j]] + G[j]
          const br = g * 0.97
          const bg = g * 0.985
          const bb = g * 1.01
          const ia = IW[j]
          if (ia <= 0) {
            d[i] = (br) * 255
            d[i + 1] = (bg) * 255
            d[i + 2] = (bb) * 255
            continue
          }
          // Ink on brushed metal: the grain still shows through, even under black.
          const l = (br + bg + bb) / 3 - 0.56
          d[i] = (br + (IR[j] * (0.45 + 0.75 * br) + l * 0.35 - br) * ia) * 255
          d[i + 1] = (bg + (IG[j] * (0.45 + 0.75 * bg) + l * 0.35 - bg) * ia) * 255
          d[i + 2] = (bb + (IB[j] * (0.45 + 0.75 * bb) + l * 0.37 - bb) * ia) * 255
        }
      }
    }

    case 'reflective': {
      // Road-sign film: tiny glass beads that send light straight back where it came
      // from. Lit from the side it's a dull grey-white; as the light comes round in
      // front, where you stand, it lights up.
      const G0 = new Float32Array(n)
      const GB = new Float32Array(n)
      for (let j = 0; j < n; j++) {
        const c = cell(U[j] / 0.8, V[j] / 0.8, seed + 91)
        const bead = c.d1 < 0.3 ? 1 : 0
        G0[j] = 0.79 + bead * 0.03 + (c.id2 - 0.5) * 0.04
        GB[j] = 0.2 + bead * 0.04 + bead * Math.pow(c.id, 5) * 0.3
      }
      return (at, d) => {
        const { L } = lightVectors(at)
        const back = Math.pow(Math.max(0, L[2]), 8)
        const kk = 0.72 + 0.4 * back
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const g = G0[j] + GB[j] * back
          const ia = IW[j]
          const f = (kk * (g * 1.00167)) / 0.9
          d[i] = (g + (IR[j] * f + 0.02 - g) * ia) * 255
          d[i + 1] = (g + (IG[j] * f + 0.02 - g) * ia) * 255
          d[i + 2] = (g * 1.005 + (IB[j] * f + 0.02 - g * 1.005) * ia) * 255
        }
      }
    }

    case 'ice': {
      // Cracked ice: a clear laminate shattered like a pane of glass. Long straight
      // cracks run right across it and cut it into angular shards; shorter ones
      // splinter them. Each shard is tilted its own way: the ones that face the light
      // flash a rainbow, and as the light moves, shard after shard catches.
      const r = (i: number) => hash2(i, 7, seed + 101)
      const lines: { px: number; py: number; nx: number; ny: number; half: number }[] = []
      const long = 22
      for (let i = 0; i < 64; i++) {
        const a = r(i * 3) * Math.PI
        lines.push({
          px: r(i * 3 + 1) * w,
          py: r(i * 3 + 2) * h,
          nx: -Math.sin(a),
          ny: Math.cos(a),
          // The first ones run right across; the rest are splinters, 10–40 units long.
          half: i < long ? 1e9 : 5 + r(i * 3 + 200) * 15,
        })
      }
      const SH = new Int32Array(n)
      const CR = new Float32Array(n)
      const shardOf = new Map<number, number>()
      const ids: number[] = []
      const id2s: number[] = []
      for (let j = 0; j < n; j++) {
        const u = U[j]
        const v = V[j]
        let bits = 0
        let near = 9
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i]
          const dx = u - l.px
          const dy = v - l.py
          const dd = dx * l.nx + dy * l.ny
          if (i < long && dd > 0) bits |= 1 << i
          const along = Math.abs(dx * l.ny - dy * l.nx)
          if (along < l.half) {
            // Splinters taper off toward their ends.
            const fade = l.half > 1e8 ? 1 : 1 - along / l.half
            const nd = Math.abs(dd) / Math.max(0.2, fade)
            if (nd < near) near = nd
          }
        }
        let s = shardOf.get(bits)
        if (s === undefined) {
          s = ids.length
          shardOf.set(bits, s)
          ids.push(hash2(bits, 3, seed + 103))
          id2s.push(hash2(bits, 4, seed + 103))
        }
        SH[j] = s
        CR[j] = 1 - smooth(0.1, 0.55, near)
      }
      const ns = ids.length
      const normals = ids.map((id, s) => tilted(id * TAU, 0.12 + 0.4 * id2s[s]))
      // Per shard, for this light: how much it flashes, and its tint.
      const FL = new Float32Array(ns)
      const TR = new Float32Array(ns)
      const TG = new Float32Array(ns)
      const TB = new Float32Array(ns)
      return (at, d) => {
        const { L, H } = lightVectors(at)
        for (let s = 0; s < ns; s++) {
          const nn = normals[s]
          const flash = Math.pow(Math.max(0, dot(nn, H)), 9)
          const hue = ids[s] * 2 + (nn[0] * L[0] + nn[1] * L[1]) * 1.5 + at * 0.2
          const tint = mix3([1, 1, 1], rainbow(hue), 0.6)
          const shard = 0.08 + 0.62 * flash
          FL[s] = flash
          TR[s] = (tint[0] * 1.08 - 1) * shard
          TG[s] = (tint[1] * 1.08 - 1) * shard
          TB[s] = (tint[2] * 1.08 - 1) * shard
        }
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const s = SH[j]
          const flash = FL[s]
          const crack = CR[j]
          const glow = 0.04 + flash * 0.28
          const keep = 1 - crack * 0.22
          const line = crack * (0.2 + flash * 0.5)
          const r0 = PR[j] * (1 + TR[s])
          const g0 = PG[j] * (1 + TG[s])
          const b0 = PB[j] * (1 + TB[s])
          d[i] = ((r0 + (1 - r0) * glow) * keep + line) * 255
          d[i + 1] = ((g0 + (1 - g0) * glow) * keep + line) * 255
          d[i + 2] = ((b0 + (1 - b0) * glow) * keep + line) * 255
        }
      }
    }

    case 'lenticular':
      // Two pictures cut into thin strips under ridged plastic: from one side you see
      // one, from the other side the other, and always a ghost of both. Fine upright
      // ridges, each with its own bright line that moves with the light.
      return (at, d) => {
        const see = 0.5 - 0.4 * at
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          let pr = PR[j]
          let pg = PG[j]
          let pb = PB[j]
          if (inkB) {
            const aB = inkB[i + 3] / 255
            const qr = 1 + (inkB[i] / 255 - 1) * aB
            const qg = 1 + (inkB[i + 1] / 255 - 1) * aB
            const qb = 1 + (inkB[i + 2] / 255 - 1) * aB
            pr = qr + (pr - qr) * see
            pg = qg + (pg - qg) * see
            pb = qb + (pb - qb) * see
          }
          const ph = (((U[j] / 1.4 + at * 0.22) % 1) + 1) % 1
          const rr = 0.5 + 0.5 * Math.cos(TAU * ph)
          const line = Math.pow(rr, 14) * 0.22
          const shade = 0.94 + 0.06 * rr
          d[i] = (pr * shade + line * (1 - pr * 0.5)) * 255
          d[i + 1] = (pg * shade + line * (1 - pg * 0.5)) * 255
          d[i + 2] = (pb * shade + line * (1 - pb * 0.5)) * 255
        }
      }

    default: {
      // Holographic, prismatic, glitter, pixie dust: the whole surface again, each frame.
      return (at, d, glints) => {
        const sf = surface(m as 'holo' | 'prism' | 'glitter' | 'pixie', seed, at)
        glints.length = 0
        const inkV: V3 = [0, 0, 0]
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const ia = IW[j]
          const bare = sf.at(U[j], V[j])
          let res = bare
          if (ia > 0) {
            inkV[0] = IR[j]
            inkV[1] = IG[j]
            inkV[2] = IB[j]
            res = mix3(bare, sf.inkOn(inkV, bare, U[j], V[j]), ia)
          }
          d[i] = (res[0]) * 255
          d[i + 1] = (res[1]) * 255
          d[i + 2] = (res[2]) * 255
          if (m === 'glitter') {
            const x = p.X[j]
            const y = p.Y[j]
            if ((x + y * 7) % 2 === 0) {
              const l = (bare[0] + bare[1] + bare[2]) / 3
              if (l > 1.15) glints.push([x, y, l])
            }
          }
        }
      }
    }
  }
}

/**
 * How a mirror's reflection moves with the light: at the left the room is laid
 * across at a slant, as the first stills had it; as the light swings right it turns
 * through level to the other slant, so the stills at either end are as before.
 */
function mirrorMove(at: number, slant0 = 0.5) {
  return { slant: -slant0 * at, off: 0 }
}

/** The few flakes that flash brightest get a little four-point star, as a camera sees them. */
function drawGlints(body: Ctx, pts: [number, number, number][], k: number, seed: number) {
  pts.sort((a, b) => b[2] - a[2])
  // One star per small patch at most, the brightest first.
  const taken = new Set<string>()
  const cellPx = 14 * k
  let n = 0
  body.save()
  body.globalCompositeOperation = 'source-atop'
  for (const [x, y, l] of pts) {
    const key = `${Math.floor(x / cellPx)},${Math.floor(y / cellPx)}`
    if (taken.has(key)) continue
    taken.add(key)
    if (hash2(x, y, seed + 111) > 0.5) continue
    const len = (2.5 + Math.min(1, l - 1.15) * 7) * k
    const a = 0.75
    for (const [dx, dy, f] of [
      [1, 0, 1],
      [0, 1, 1],
      [0.7, 0.7, 0.45],
      [0.7, -0.7, 0.45],
    ] as const) {
      const g = body.createLinearGradient(x - dx * len * f, y - dy * len * f, x + dx * len * f, y + dy * len * f)
      g.addColorStop(0, 'rgba(255,255,255,0)')
      g.addColorStop(0.5, `rgba(255,255,255,${a})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      body.strokeStyle = g
      body.lineWidth = Math.max(0.6, 0.45 * k)
      body.beginPath()
      body.moveTo(x - dx * len * f, y - dy * len * f)
      body.lineTo(x + dx * len * f, y + dy * len * f)
      body.stroke()
    }
    if (++n > 60) break
  }
  body.restore()
}
