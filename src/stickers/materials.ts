/**
 * The light-play materials (peel, 6 Dec 2026): stickers whose surface changes as the
 * light moves. Ten were made from her materials research (sakshi-assets
 * hello/stickers/materials-research.md); after seeing them still, then moving, she
 * kept two: brushed aluminium and foil. The other eight (holographic, prismatic,
 * cracked ice, glitter, pixie dust, mirror, reflective, lenticular) are in commit
 * 7dd6b13 if they're ever wanted again. Both are drawn here in code, from noise: no
 * scans.
 *
 * Brushed aluminium is a surface under the print: where the sticker has no ink, or
 * white ink, the metal shows bare (the way a printer leaves white areas unprinted on
 * metal), coloured ink is see-through over it, black stays dark. Foil is the other
 * way round: the print sits on white vinyl and only the blue parts are stamped in
 * silver.
 *
 * The light moves (her ask, 6 Dec: to see them moving). It sweeps from the left,
 * past the front (where you stand), to the right, and a sticker can be lit again for
 * any point of that sweep. Each works out once what doesn't change with the light,
 * so it can be lit again every frame.
 */
import { type Ctx } from '../lab/kit'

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

export type LightPlay = 'brushed' | 'foil'

export const LIGHT_PLAY: { id: LightPlay; label: string }[] = [
  { id: 'brushed', label: 'Brushed aluminium' },
  { id: 'foil', label: 'Foil' },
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

/* ---------------------------------------------------------------- light */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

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

/* ---------------------------------------------------------------- lighting a sticker */

export interface LightPlayInput {
  material: LightPlay
  /** The cut filled with stock and the art printed on it; lit in place. */
  body: Ctx
  /** The printed art, alone, on a clear canvas the body's size. */
  ink: Ctx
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

/** Paint the material into the body's pixels (d) for a light. */
type Frame = (at: number, d: Uint8ClampedArray) => void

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
  const { material: m, body, w, h, k } = o
  const img = body.getImageData(0, 0, w, h)
  const d = img.data
  const ink = o.ink.getImageData(0, 0, w, h).data
  const p = readPrints(o, d, ink)
  const frame = shader(m, o, p)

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

  const LIP = 0.16
  const [lr, lg, lb] = [20, 22, 30]

  return (at) => {
    frame(at, d)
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
 * Each material: what it works out once, kept in arrays, and what it makes of every
 * pixel for a given light, so a frame is a few sums a pixel.
 */
function shader(m: LightPlay, o: LightPlayInput, p: Prints): Frame {
  const { artW: w, artH: h, seed } = o
  const { n, P, U, V, IR, IG, IB, IW, PR, PG, PB } = p
  const diag = Math.hypot(w, h)

  switch (m) {
    case 'foil': {
      // Silver foil stamped onto the blue parts only: a soft mirror, crinkled a little
      // where it was pressed on, showing the room. As the light swings across, the
      // room's reflection turns with it. (A glint on each crinkle was tried, 6 Dec: it
      // showed the noise's square grid, so it went.)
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
        const { slant, off } = reflection(at)
        for (let j = 0; j < n; j++) {
          const i = P[j] * 4
          const blue = BL[j]
          if (blue <= 0) {
            d[i] = PR[j] * 255
            d[i + 1] = PG[j] * 255
            d[i + 2] = PB[j] * 255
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
            d[i] = br * 255
            d[i + 1] = bg * 255
            d[i + 2] = bb * 255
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
  }
}

/**
 * How foil's reflection moves with the light: at the left the room is laid across at
 * a slant, as the first stills had it; as the light swings right it turns through
 * level to the other slant, so the stills at either end are as before.
 */
function reflection(at: number) {
  return { slant: -0.55 * at, off: 0 }
}
