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
 * The light is a side (left, right, or head-on) so the same sticker can be shown
 * twice, lit from each side, and the surface answers: different flakes catch, the
 * rainbow shifts, the reflection moves.
 */
import { type Ctx } from '../lab/kit'

const TAU = Math.PI * 2

export type Side = 'left' | 'right' | 'front'

/** Where the light is, seen from above (x right, y down). Shadows fall the other way. */
export const LIGHTS: Record<Side, { x: number; y: number }> = {
  left: { x: -0.42, y: -0.91 },
  right: { x: 0.42, y: -0.91 },
  // From where you stand, like a flash: the shadow tucks in under the sticker.
  front: { x: 0, y: -0.45 },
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

/** The light in 3D (z toward you), and the half-way vector a mirror-like spot needs to face to flash. */
function lightVectors(side: Side) {
  const l = LIGHTS[side]
  const L = side === 'front' ? norm(0, -0.22, 1) : norm(l.x * 0.8, l.y * 0.8, 0.6)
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

/* ---------------------------------------------------------------- surfaces */

/** What the surface looks like at a spot (u, v in sticker units), before any ink. */
interface Surface {
  at(u: number, v: number): V3
  /** How the ink sits on it: coloured ink is see-through, black stays dark. */
  inkOn(ink: V3, s: V3, u: number, v: number): V3
}

interface SurfaceInfo {
  w: number
  h: number
  seed: number
  side: Side
}

/** Coloured ink printed straight onto a surface, with no white under it. */
function seeThrough(lift: number, gain: number, shine = 0): Surface['inkOn'] {
  return (ink, s) => {
    const l = (s[0] + s[1] + s[2]) / 3
    return [ink[0] * (lift + gain * s[0]) + shine * l, ink[1] * (lift + gain * s[1]) + shine * l, ink[2] * (lift + gain * s[2]) + shine * l]
  }
}

function surface(m: LightPlay, o: SurfaceInfo): Surface {
  const { w, h, seed, side } = o
  const { L, H } = lightVectors(side)
  const s = side === 'right' ? 1 : side === 'left' ? -1 : 0
  const diag = Math.hypot(w, h)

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

    case 'chrome':
      // A mirror: it shows the room, walls and soft-boxes, laid across the sticker;
      // vinyl is never perfectly flat, so the reflection wavers. From the other side,
      // the room is seen the other way round.
      return {
        at(u, v) {
          const wob = (vnoise(u / 30, v / 30, seed + 61) - 0.5) * 0.07 + (vnoise(u / 9, v / 9, seed + 62) - 0.5) * 0.012
          const t = ((u - w / 2) * (s >= 0 ? -0.5 : 0.5) + (v - h / 2) * 0.86) / (diag * 0.62) + 0.5 + wob
          const e = studio(side === 'front' ? t * 0.8 + 0.12 : t)
          const g = 0.14 + 0.86 * e
          return [g * 0.97, g * 0.985, g * 1.02]
        },
        // Black printed on chrome: a dark mirror, the room faint in it.
        inkOn: (ink, sf) => {
          const l = (sf[0] + sf[1] + sf[2]) / 3
          return [ink[0] * (0.4 + 0.6 * l) + 0.13 * l * l, ink[1] * (0.4 + 0.6 * l) + 0.13 * l * l, ink[2] * (0.4 + 0.6 * l) + 0.14 * l * l]
        },
      }

    case 'foil':
      // Silver foil stamped onto the blue parts only: a softer mirror than chrome,
      // crinkled a little where it was pressed on.
      return {
        at(u, v) {
          const cr = vnoise(u / 2.6, v / 2.6, seed + 71) - 0.5
          const cr2 = vnoise(u / 0.9, v / 0.9, seed + 72) - 0.5
          const t = ((u - w / 2) * (s >= 0 ? -0.55 : 0.55) + (v - h / 2) * 0.83) / (diag * 0.7) + 0.5 + cr * 0.06
          const e = studio(side === 'front' ? t * 0.8 + 0.12 : t)
          const g = 0.3 + 0.62 * e + cr * 0.1 + cr2 * 0.05
          return [g * 0.97, g * 0.985, g * 1.02]
        },
        inkOn: (ink) => ink,
      }

    case 'brushed':
      // Aluminium brushed side to side: fine straight lines, and a soft highlight
      // stretched across them that slides with the light.
      return {
        at(u, v) {
          const grain = (vnoise(u / 60, v * 1.7, seed + 81) - 0.5) * 0.09 + (vnoise(u / 14, v * 4.5, seed + 82) - 0.5) * 0.06 + (hash2(Math.floor(u / 3), Math.floor(v * 6), seed + 83) - 0.5) * 0.025
          const cx = w * (0.5 + 0.3 * s)
          const band = Math.exp(-(((u - cx) / (w * 0.2)) ** 2)) * 0.32 + Math.exp(-(((u - cx + s * w * 0.4) / (w * 0.12)) ** 2)) * 0.1
          const g = 0.56 + band + grain
          return [g * 0.97, g * 0.985, g * 1.01]
        },
        // Ink on brushed metal: the grain still shows through, even under black.
        inkOn: (ink, sf) => {
          const l = (sf[0] + sf[1] + sf[2]) / 3
          return [ink[0] * (0.45 + 0.75 * sf[0]) + (l - 0.56) * 0.35, ink[1] * (0.45 + 0.75 * sf[1]) + (l - 0.56) * 0.35, ink[2] * (0.45 + 0.75 * sf[2]) + (l - 0.56) * 0.37]
        },
      }

    case 'reflective': {
      // Road-sign film: tiny glass beads that send light straight back where it came
      // from. Lit from the side it's a dull grey-white; lit from where you stand, it
      // lights up.
      const back = Math.pow(Math.max(0, L[2]), 8)
      return {
        at(u, v) {
          const c = cell(u / 0.8, v / 0.8, seed + 91)
          const bead = c.d1 < 0.3 ? 1 : 0
          const glint = bead * Math.pow(c.id, 5) * back
          const g = 0.79 + 0.2 * back + bead * (0.03 + 0.04 * back) + (c.id2 - 0.5) * 0.04 + glint * 0.3
          return [g, g, g * 1.005]
        },
        inkOn: (ink, sf) => {
          const l = (sf[0] + sf[1] + sf[2]) / 3
          const k = 0.72 + 0.4 * back
          return [ink[0] * k * (l / 0.9) + 0.02, ink[1] * k * (l / 0.9) + 0.02, ink[2] * k * (l / 0.9) + 0.02]
        },
      }
    }

    default:
      // Cracked ice and lenticular keep the plain print; their plastic goes on top.
      return { at: () => [1, 1, 1], inkOn: (ink) => ink }
  }
}

/* ---------------------------------------------------------------- finishing */

export interface FinishInput {
  material: LightPlay
  body: Ctx
  /** The printed art, alone, on a clear canvas the body's size. */
  ink: Ctx
  /** The second picture, for lenticular (its other frame). */
  inkB?: Ctx
  w: number
  h: number
  /** Pixels per sticker unit, and the art's offset in the canvas. */
  k: number
  pad: number
  artW: number
  artH: number
  seed: number
  side: Side
}

/**
 * Paint the material across the sticker, under and through the print. The body
 * already holds the cut filled with stock and the art on it; this replaces it.
 */
export function finishLightPlay(o: FinishInput) {
  const { material: m, body, w, h, k, pad, seed, side } = o
  const bd = body.getImageData(0, 0, w, h)
  const ad = o.ink.getImageData(0, 0, w, h).data
  const bdB = o.inkB?.getImageData(0, 0, w, h).data
  const sf = surface(m, { w: o.artW, h: o.artH, seed, side })
  const { L, H } = lightVectors(side)
  const s = side === 'right' ? 1 : side === 'left' ? -1 : 0
  const glints: [number, number, number][] = []
  const ice = m === 'ice' ? crackedIce(o.artW, o.artH, seed, L, H, s) : null

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (bd.data[i + 3] === 0) continue
      const u = (x - pad) / k
      const v = (y - pad) / k

      // The print: the art's colour where it has ink, the white stock elsewhere.
      let a = ad[i + 3] / 255
      let ink: V3 = [ad[i] / 255, ad[i + 1] / 255, ad[i + 2] / 255]
      if (m === 'lenticular' && bdB) {
        // Two pictures cut into thin strips under ridged plastic: from one side
        // you see one, from the other side the other, and always a ghost of both.
        const see = side === 'left' ? 0.9 : side === 'right' ? 0.1 : 0.5
        const aB = bdB[i + 3] / 255
        const inkB: V3 = [bdB[i] / 255, bdB[i + 1] / 255, bdB[i + 2] / 255]
        const pa: V3 = mix3([1, 1, 1], ink, a)
        const pb: V3 = mix3([1, 1, 1], inkB, aB)
        ink = mix3(pb, pa, see)
        a = 1
      }
      const print: V3 = mix3([1, 1, 1], ink, a)

      let out: V3
      if (m === 'foil') {
        // Only the blue is foil: a pixel counts as much as it is tldraw's blue.
        const blueness = clamp01((ink[2] - Math.max(ink[0], ink[1]) - 0.25) / 0.3) * a
        out = blueness > 0 ? mix3(print, sf.at(u, v), blueness) : print
      } else if (ice) {
        out = ice(print, u, v)
      } else if (m === 'lenticular') {
        out = ridges(print, u, v, s)
      } else {
        // White ink counts as no ink: the surface shows there.
        const white = smooth(0.8, 0.95, Math.min(ink[0], ink[1], ink[2]))
        const ia = a * (1 - white)
        const bare = sf.at(u, v)
        out = ia > 0 ? mix3(bare, sf.inkOn(ink, bare, u, v), ia) : bare
        if (m === 'glitter' && (x + y * 7) % 2 === 0) {
          const l = (bare[0] + bare[1] + bare[2]) / 3
          if (l > 1.15) glints.push([x, y, l])
        }
      }
      bd.data[i] = out[0] * 255
      bd.data[i + 1] = out[1] * 255
      bd.data[i + 2] = out[2] * 255
    }
  }
  body.putImageData(bd, 0, 0)
  if (glints.length) drawGlints(body, glints, k, seed)
}

/**
 * Cracked ice: a clear laminate shattered like a pane of glass. Long straight cracks
 * run right across it and cut it into angular shards; shorter ones splinter them.
 * Each shard is tilted its own way: the ones that face the light flash a rainbow.
 */
function crackedIce(w: number, h: number, seed: number, L: V3, H: V3, s: number) {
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
  return (print: V3, u: number, v: number): V3 => {
    let bits = 0
    let near = 9
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]
      const dx = u - l.px
      const dy = v - l.py
      const d = dx * l.nx + dy * l.ny
      if (i < long) {
        if (d > 0) bits |= 1 << i
      }
      const along = Math.abs(dx * l.ny - dy * l.nx)
      if (along < l.half) {
        // Splinters taper off toward their ends.
        const fade = l.half > 1e8 ? 1 : 1 - along / l.half
        const nd = Math.abs(d) / Math.max(0.2, fade)
        if (nd < near) near = nd
      }
    }
    const id = hash2(bits, 3, seed + 103)
    const id2 = hash2(bits, 4, seed + 103)
    const n = tilted(id * TAU, 0.12 + 0.4 * id2)
    const flash = Math.pow(Math.max(0, dot(n, H)), 9)
    const hue = id * 2 + (n[0] * L[0] + n[1] * L[1]) * 1.5 + s * 0.2
    const tint = mix3([1, 1, 1], rainbow(hue), 0.6)
    const shard = 0.08 + 0.62 * flash
    const crack = 1 - smooth(0.1, 0.55, near)
    return [0, 1, 2].map((c) => {
      const tinted = print[c] * (1 + (tint[c] * 1.08 - 1) * shard)
      const lit = tinted + (1 - tinted) * (0.04 + flash * 0.28)
      return lit * (1 - crack * 0.22) + crack * (0.2 + flash * 0.5)
    }) as V3
  }
}

/** Lenticular: fine upright ridges, each with its own bright line that moves with the light. */
function ridges(print: V3, u: number, _v: number, s: number): V3 {
  const P = 1.4
  const ph = (u / P + s * 0.22) % 1
  const r = 0.5 + 0.5 * Math.cos(TAU * ph)
  const line = Math.pow(r, 14) * 0.22
  const shade = 0.94 + 0.06 * r
  return print.map((c) => c * shade + line * (1 - c * 0.5)) as V3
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
