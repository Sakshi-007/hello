/**
 * Shared drawing kit for the lab's directions.
 *
 * Every direction draws one frame of an 8-second loop onto a 2D canvas, the same
 * contract as Hello's renderer (`renderFrame`), so a direction that wins can move
 * into the real tool and its exporter without being rewritten.
 *
 * Sizes are expressed in `u`: one unit is 1/1080 of the frame's short side, so a
 * composition holds its proportions at every output size.
 */
import { getStroke } from 'perfect-freehand'
import type { PreparedLogo } from '../lib/logo'

export const TAU = Math.PI * 2

export type Ctx = CanvasRenderingContext2D

export interface Env {
  logo: PreparedLogo | null
  /** Customer name, from the logo file. Seeds anything generative. */
  name: string
  seed: number
  variant: number
  /** Stand-in photograph for directions that use one (may still be loading). */
  photo: HTMLImageElement | null
}

export interface Direction {
  id: string
  title: string
  /** Sakshi's note on the board that this answers, word for word. */
  note: string
  /** One line: what happens. */
  idea: string
  /** Other notes it mixes in, if any. */
  combines?: string
  variants: string[]
  /** Sakshi kept it: listed first, in the lab's shortlist. */
  shortlisted?: boolean
  draw(ctx: Ctx, W: number, H: number, p: number, env: Env): void
}

/* ---------------------------------------------------------------- maths */

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Progress of `p` through the window [a, b], clamped to 0 – 1. */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)

export const ease = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  outQuint: (t: number) => 1 - Math.pow(1 - t, 5),
  in: (t: number) => t * t * t,
  outBack: (t: number) => {
    const c1 = 1.5
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  },
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
}

/** Small, fast, seeded random numbers (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/* ---------------------------------------------------------------- colour */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}
export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return rgbToHex(lerp(ca[0], cb[0], t), lerp(ca[1], cb[1], t), lerp(ca[2], cb[2], t))
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${clamp(a)})`
}
export function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h /= 6
  return [h, s, l]
}
export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 1) + 1) % 1
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))
  }
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255)
}

/** The logo's main brand colour, or a fallback when it is black, white or grey only. */
export function brandOf(logo: PreparedLogo | null, fallback = '#1d1d1d'): string {
  return logo?.brandColors[0] ?? fallback
}

/** tldraw's own colours (its style panel). */
export const TL = {
  black: '#1d1d1d',
  grey: '#9fa8b2',
  lightViolet: '#e085f4',
  violet: '#ae3ec9',
  blue: '#4465e9',
  lightBlue: '#4ba1f1',
  yellow: '#f1ac4b',
  orange: '#e16919',
  green: '#099268',
  lightGreen: '#4cb05e',
  lightRed: '#f87777',
  red: '#e03131',
  canvas: '#f9fafb',
  selection: '#3182ed',
}
export const TL_COLOURS = [TL.blue, TL.lightBlue, TL.violet, TL.lightViolet, TL.red, TL.lightRed, TL.orange, TL.yellow, TL.green, TL.lightGreen]

/* ---------------------------------------------------------------- canvases and caching */

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}
export function ctx2d(c: HTMLCanvasElement): Ctx {
  return c.getContext('2d', { willReadFrequently: false })!
}

const ids = new WeakMap<object, number>()
let nextId = 1
/** A stable id for an object (a logo, an image) so it can be part of a cache key. */
export function idOf(o: object | null): number {
  if (!o) return 0
  let id = ids.get(o)
  if (!id) {
    id = nextId++
    ids.set(o, id)
  }
  return id
}

const cache = new Map<string, unknown>()
/** Build something expensive once per key (textures, masks, samplings). */
export function memo<T>(key: string, build: () => T): T {
  if (cache.has(key)) {
    const v = cache.get(key) as T
    cache.delete(key)
    cache.set(key, v)
    return v
  }
  const v = build()
  cache.set(key, v)
  if (cache.size > 240) cache.delete(cache.keys().next().value!)
  return v
}

const scratch = new Map<string, HTMLCanvasElement>()
/** A reusable, cleared offscreen canvas for per-frame compositing. */
export function scratchCanvas(name: string, w: number, h: number): [HTMLCanvasElement, Ctx] {
  const key = name
  let c = scratch.get(key)
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  if (!c) {
    c = makeCanvas(w, h)
    scratch.set(key, c)
  }
  if (c.width !== w || c.height !== h) {
    c.width = w
    c.height = h
  }
  const x = ctx2d(c)
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = 'source-over'
  x.globalAlpha = 1
  x.filter = 'none'
  x.clearRect(0, 0, w, h)
  return [c, x]
}

/* ---------------------------------------------------------------- the logo */

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Size the logo by area, so wide wordmarks and square marks carry similar weight
 * (the same rule as the tool's renderer). `scale` is relative to the short side.
 */
export function fitLogo(logo: PreparedLogo, W: number, H: number, scale: number, maxW = 0.8, maxH = 0.55): { w: number; h: number } {
  const minSide = Math.min(W, H)
  const aspect = logo.width / logo.height
  const target = Math.pow(scale * minSide, 2) * 0.9
  let h = Math.sqrt(target / aspect)
  let w = h * aspect
  const k = Math.min(1, (W * maxW) / w, (H * maxH) / h)
  w *= k
  h *= k
  return { w, h }
}

export function centredBox(W: number, H: number, w: number, h: number, dy = 0): Box {
  return { x: (W - w) / 2, y: (H - h) / 2 + dy, w, h }
}

/** The logo filled with one colour, at an exact pixel size. */
export function logoTinted(logo: PreparedLogo, w: number, h: number, color: string): HTMLCanvasElement {
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  return memo(`tint:${idOf(logo)}:${w}:${h}:${color}`, () => {
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 0, 0, w, h)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = color
    x.fillRect(0, 0, w, h)
    return c
  })
}

/** The logo in its own colours at an exact pixel size (high-quality downscale, cached). */
export function logoAt(logo: PreparedLogo, w: number, h: number): HTMLCanvasElement {
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  return memo(`logo:${idOf(logo)}:${w}:${h}`, () => {
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 0, 0, w, h)
    return c
  })
}

/** A thin outline of the logo's silhouette (dilate minus the shape). */
export function logoOutline(logo: PreparedLogo, w: number, h: number, color: string, t: number): HTMLCanvasElement {
  w = Math.round(w)
  h = Math.round(h)
  const pad = Math.ceil(t * 2) + 2
  return memo(`outline:${idOf(logo)}:${w}:${h}:${color}:${t.toFixed(2)}`, () => {
    const mask = logoTinted(logo, w, h, '#000')
    const c = makeCanvas(w + pad * 2, h + pad * 2)
    const x = ctx2d(c)
    const steps = 16
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU
      x.drawImage(mask, pad + Math.cos(a) * t, pad + Math.sin(a) * t)
    }
    x.globalCompositeOperation = 'destination-out'
    x.drawImage(mask, pad, pad)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = color
    x.fillRect(0, 0, c.width, c.height)
    return c
  })
}

export interface Coverage {
  cols: number
  rows: number
  /** 0 – 1 per cell, row-major. */
  a: Float32Array
  /** Average colour per cell, as hex. */
  color: string[]
}

/** Sample the logo onto a coarse grid: how much of each cell is covered, and in what colour. */
export function logoCoverage(logo: PreparedLogo, cols: number, rows: number): Coverage {
  cols = Math.max(1, Math.round(cols))
  rows = Math.max(1, Math.round(rows))
  return memo(`cov:${idOf(logo)}:${cols}:${rows}`, () => {
    // Draw at 4x then average 4x4 blocks: smoother than one sample per cell.
    const k = 4
    const c = makeCanvas(cols * k, rows * k)
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 0, 0, cols * k, rows * k)
    const d = x.getImageData(0, 0, cols * k, rows * k).data
    const a = new Float32Array(cols * rows)
    const color: string[] = new Array(cols * rows)
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        let sa = 0
        let sr = 0
        let sg = 0
        let sb = 0
        for (let j = 0; j < k; j++) {
          for (let i = 0; i < k; i++) {
            const o = ((r * k + j) * cols * k + q * k + i) * 4
            const al = d[o + 3] / 255
            sa += al
            sr += d[o] * al
            sg += d[o + 1] * al
            sb += d[o + 2] * al
          }
        }
        a[r * cols + q] = sa / (k * k)
        color[r * cols + q] = sa > 0 ? rgbToHex(sr / sa, sg / sa, sb / sa) : '#000000'
      }
    }
    return { cols, rows, a, color }
  })
}

/* ---------------------------------------------------------------- textures */

/** Smooth value noise, 0 – 1. */
export function valueNoise(seed: number) {
  const perm = new Uint8Array(512)
  const r = rng(seed)
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const vals = Float32Array.from({ length: 256 }, () => r())
  const at = (x: number, y: number) => vals[perm[(perm[x & 255] + y) & 511]]
  return (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = smooth(x - xi)
    const yf = smooth(y - yi)
    const a = lerp(at(xi, yi), at(xi + 1, yi), xf)
    const b = lerp(at(xi, yi + 1), at(xi + 1, yi + 1), xf)
    return lerp(a, b, yf)
  }
}

/** Fractal noise built from value noise. */
export function fbm(seed: number, octaves = 4) {
  const ns = Array.from({ length: octaves }, (_, i) => valueNoise(seed + i * 101))
  return (x: number, y: number) => {
    let v = 0
    let amp = 0.5
    let f = 1
    let norm = 0
    for (const n of ns) {
      v += n(x * f, y * f) * amp
      norm += amp
      amp *= 0.5
      f *= 2.03
    }
    return v / norm
  }
}

/**
 * Uncoated paper: a base tone, low-frequency mottling, fine tooth and a few fibres.
 * Built at a reduced resolution for the mottling, full resolution for the tooth.
 */
export function paperTexture(W: number, H: number, base: string, seed = 1, strength = 1): HTMLCanvasElement {
  W = Math.round(W)
  H = Math.round(H)
  return memo(`paper:${W}:${H}:${base}:${seed}:${strength}`, () => {
    const c = makeCanvas(W, H)
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.fillStyle = base
    x.fillRect(0, 0, W, H)
    const img = x.getImageData(0, 0, W, H)
    const d = img.data
    const n = fbm(seed, 4)
    const r = rng(seed * 7 + 3)
    const sc = 1 / (Math.min(W, H) / 5)
    for (let y = 0; y < H; y++) {
      for (let q = 0; q < W; q++) {
        const o = (y * W + q) * 4
        const mott = (n(q * sc, y * sc) - 0.5) * 16 * strength
        const tooth = (r() - 0.5) * 14 * strength
        const v = mott + tooth
        d[o] += v
        d[o + 1] += v
        d[o + 2] += v * 0.92
      }
    }
    x.putImageData(img, 0, 0)
    // Fibres: short, faint curved hairs.
    const u = Math.min(W, H) / 1080
    const count = Math.round((W * H) / 9000) * strength
    for (let i = 0; i < count; i++) {
      const fx = r() * W
      const fy = r() * H
      const len = (8 + r() * 26) * u
      const ang = r() * TAU
      const bend = (r() - 0.5) * 0.8
      x.strokeStyle = r() < 0.5 ? 'rgba(90,70,40,0.07)' : 'rgba(255,255,255,0.35)'
      x.lineWidth = (0.5 + r() * 0.7) * u
      x.beginPath()
      x.moveTo(fx, fy)
      x.quadraticCurveTo(fx + Math.cos(ang + bend) * len * 0.5, fy + Math.sin(ang + bend) * len * 0.5, fx + Math.cos(ang) * len, fy + Math.sin(ang) * len)
      x.stroke()
    }
    return c
  })
}

/** Film-style grain as a transparent overlay. Several frames so it can flicker. */
export function grainFrames(W: number, H: number, amount = 0.08, frames = 4): HTMLCanvasElement[] {
  // Built at half resolution and scaled up: softer, cheaper, more film-like.
  const w = Math.max(1, Math.round(W / 2))
  const h = Math.max(1, Math.round(H / 2))
  return memo(`grain:${w}:${h}:${amount}:${frames}`, () =>
    Array.from({ length: frames }, (_, f) => {
      const c = makeCanvas(w, h)
      const x = c.getContext('2d', { willReadFrequently: true })!
      const img = x.createImageData(w, h)
      const d = img.data
      const r = rng(991 + f * 17)
      for (let i = 0; i < d.length; i += 4) {
        const v = r()
        const light = v > 0.5
        d[i] = d[i + 1] = d[i + 2] = light ? 255 : 0
        d[i + 3] = Math.abs(v - 0.5) * 2 * 255 * amount * 2.2
      }
      x.putImageData(img, 0, 0)
      return c
    }),
  )
}

export function drawGrain(ctx: Ctx, W: number, H: number, p: number, amount = 0.08) {
  const frames = grainFrames(W, H, amount)
  const f = frames[Math.floor(p * 240) % frames.length]
  ctx.drawImage(f, 0, 0, W, H)
}

/* ---------------------------------------------------------------- strokes (perfect-freehand) */

export type Pt = [number, number] | [number, number, number]

export function strokePath(points: Pt[], size: number, opts: { thinning?: number; taper?: number; last?: boolean; simulate?: boolean } = {}): Path2D {
  const outline = getStroke(points as number[][], {
    size,
    thinning: opts.thinning ?? 0.6,
    smoothing: 0.6,
    streamline: 0.4,
    simulatePressure: opts.simulate ?? true,
    last: opts.last ?? true,
    start: { taper: opts.taper ?? size * 2 },
    end: { taper: opts.taper ?? size * 3 },
  })
  const path = new Path2D()
  if (!outline.length) return path
  path.moveTo(outline[0][0], outline[0][1])
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i]
    const [x1, y1] = outline[(i + 1) % outline.length]
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
  }
  path.closePath()
  return path
}

/** Draw the first `t` (0 – 1) of a freehand stroke. */
export function drawInk(ctx: Ctx, points: Pt[], t: number, size: number, color: string, opts: { thinning?: number; taper?: number } = {}) {
  if (t <= 0 || points.length < 2) return
  const n = Math.max(2, Math.round(points.length * clamp(t)))
  ctx.fillStyle = color
  ctx.fill(strokePath(points.slice(0, n), size, { ...opts, last: t >= 1 }))
}

/** A slightly wobbly, hand-drawn loop around a box. */
export function loopAround(cx: number, cy: number, rx: number, ry: number, seed: number, turns = 1.1): Pt[] {
  const r = rng(seed)
  const start = -2.3 + r() * 0.4
  const pts: Pt[] = []
  const n = 120
  const w1 = r() * TAU
  const w2 = r() * TAU
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = start + t * turns * TAU
    const k = 1 + 0.045 * Math.sin(a * 3 + w1) + 0.03 * Math.sin(a * 5 + w2) + (t > 0.85 ? (t - 0.85) * 0.4 : 0)
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k])
  }
  return pts
}

export function quadPts(p0: [number, number], p1: [number, number], p2: [number, number], n = 40): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    out.push([(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]])
  }
  return out
}

/** A hand-drawn arrow along a curve, drawn up to `t`. */
export function inkArrow(ctx: Ctx, p0: [number, number], p1: [number, number], p2: [number, number], t: number, size: number, color: string) {
  const pts = quadPts(p0, p1, p2)
  const body = Math.min(1, t / 0.8)
  drawInk(ctx, pts, body, size, color, { thinning: 0.3, taper: size })
  if (t > 0.8) {
    const ht = seg(t, 0.8, 1)
    const [ax, ay] = pts[pts.length - 1] as [number, number]
    const [bx, by] = pts[pts.length - 5] as [number, number]
    const ang = Math.atan2(ay - by, ax - bx)
    const L = size * 3.4
    for (const s of [-1, 1]) {
      const a = ang + Math.PI + s * 0.5
      drawInk(ctx, [[ax + Math.cos(a) * L, ay + Math.sin(a) * L], [ax, ay]], ht, size, color, { thinning: 0.3, taper: size * 0.5 })
    }
  }
}

/* ---------------------------------------------------------------- tldraw's interface */

const MARK_PATH = new Path2D('M10.6 14.2h4.6c0 3.4-1.3 6-4.1 7.6l-1.1-1.4c1.4-1 2-2.1 2.1-3.4h-1.5z')

/** tldraw's mark: a black rounded square with a white dot and comma. */
export function tldrawMark(ctx: Ctx, x: number, y: number, size: number, bg = '#18181b', fg = '#ffffff') {
  const k = size / 26
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.fillStyle = bg
  roundRect(ctx, 0, 0, 26, 26, 6)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.beginPath()
  ctx.arc(13, 8.5, 3, 0, TAU)
  ctx.fill()
  ctx.fill(MARK_PATH)
  ctx.restore()
}

export function roundRect(ctx: Ctx | Path2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2)
  if (ctx instanceof Path2D) {
    ctx.roundRect(x, y, w, h, r)
    return
  }
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** "Made with tldraw" badge, anchored at its bottom-right corner. */
export function madeWith(ctx: Ctx, right: number, bottom: number, u: number, alpha = 1, dark = false) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const w = 132 * u
  const h = 40 * u
  const x = right - w
  const y = bottom - h
  ctx.fillStyle = dark ? '#1b1c1f' : '#ffffff'
  ctx.strokeStyle = dark ? '#3a3b40' : '#d4d4d8'
  ctx.lineWidth = 1.5 * u
  roundRect(ctx, x, y, w, h, 6 * u)
  ctx.fill()
  ctx.stroke()
  tldrawMark(ctx, x + 9 * u, y + 8 * u, 24 * u, dark ? '#ffffff' : '#18181b', dark ? '#18181b' : '#ffffff')
  ctx.fillStyle = dark ? '#a1a1aa' : '#71717a'
  ctx.font = `700 ${10 * u}px Inter, sans-serif`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('MADE WITH', x + 42 * u, y + 18 * u)
  ctx.fillStyle = dark ? '#fafafa' : '#18181b'
  ctx.font = `800 ${13 * u}px Inter, sans-serif`
  ctx.fillText('TLDRAW', x + 42 * u, y + 32 * u)
  ctx.restore()
}

function panel(ctx: Ctx, x: number, y: number, w: number, h: number, u: number, dark = false) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.16)'
  ctx.shadowBlur = 10 * u
  ctx.shadowOffsetY = 2 * u
  ctx.fillStyle = dark ? '#212227' : '#ffffff'
  roundRect(ctx, x, y, w, h, 11 * u)
  ctx.fill()
  ctx.restore()
}

type IconFn = (ctx: Ctx, cx: number, cy: number, s: number) => void
const ICONS: IconFn[] = [
  // select
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.35, y - s * 0.5)
    c.lineTo(x - s * 0.35, y + s * 0.4)
    c.lineTo(x - s * 0.1, y + s * 0.17)
    c.lineTo(x + s * 0.08, y + s * 0.52)
    c.lineTo(x + s * 0.22, y + s * 0.45)
    c.lineTo(x + s * 0.05, y + s * 0.12)
    c.lineTo(x + s * 0.38, y + s * 0.1)
    c.closePath()
    c.fill()
  },
  // hand
  (c, x, y, s) => {
    c.beginPath()
    c.roundRect(x - s * 0.32, y - s * 0.12, s * 0.64, s * 0.6, s * 0.22)
    for (let i = 0; i < 4; i++) c.roundRect(x - s * 0.32 + i * s * 0.165, y - s * 0.5, s * 0.13, s * 0.5, s * 0.07)
    c.stroke()
  },
  // draw
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.42, y + s * 0.42)
    c.lineTo(x - s * 0.34, y + s * 0.14)
    c.lineTo(x + s * 0.24, y - s * 0.44)
    c.lineTo(x + s * 0.44, y - s * 0.24)
    c.lineTo(x - s * 0.14, y + s * 0.34)
    c.closePath()
    c.stroke()
  },
  // eraser
  (c, x, y, s) => {
    c.save()
    c.translate(x, y)
    c.rotate(-Math.PI / 4)
    c.beginPath()
    c.roundRect(-s * 0.48, -s * 0.2, s * 0.96, s * 0.4, s * 0.08)
    c.moveTo(-s * 0.1, -s * 0.2)
    c.lineTo(-s * 0.1, s * 0.2)
    c.stroke()
    c.restore()
  },
  // arrow
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.4, y + s * 0.4)
    c.lineTo(x + s * 0.4, y - s * 0.4)
    c.moveTo(x + s * 0.02, y - s * 0.4)
    c.lineTo(x + s * 0.4, y - s * 0.4)
    c.lineTo(x + s * 0.4, y - s * 0.02)
    c.stroke()
  },
  // text
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.36, y - s * 0.3)
    c.lineTo(x - s * 0.36, y - s * 0.42)
    c.lineTo(x + s * 0.36, y - s * 0.42)
    c.lineTo(x + s * 0.36, y - s * 0.3)
    c.moveTo(x, y - s * 0.42)
    c.lineTo(x, y + s * 0.42)
    c.moveTo(x - s * 0.14, y + s * 0.42)
    c.lineTo(x + s * 0.14, y + s * 0.42)
    c.stroke()
  },
  // note
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.4, y - s * 0.4)
    c.lineTo(x + s * 0.4, y - s * 0.4)
    c.lineTo(x + s * 0.4, y + s * 0.12)
    c.lineTo(x + s * 0.12, y + s * 0.4)
    c.lineTo(x - s * 0.4, y + s * 0.4)
    c.closePath()
    c.moveTo(x + s * 0.12, y + s * 0.4)
    c.lineTo(x + s * 0.12, y + s * 0.12)
    c.lineTo(x + s * 0.4, y + s * 0.12)
    c.stroke()
  },
  // image
  (c, x, y, s) => {
    c.beginPath()
    c.roundRect(x - s * 0.42, y - s * 0.36, s * 0.84, s * 0.72, s * 0.08)
    c.moveTo(x - s * 0.42, y + s * 0.22)
    c.lineTo(x - s * 0.12, y - s * 0.06)
    c.lineTo(x + s * 0.12, y + s * 0.16)
    c.lineTo(x + s * 0.24, y + s * 0.06)
    c.lineTo(x + s * 0.42, y + s * 0.22)
    c.stroke()
    c.beginPath()
    c.arc(x + s * 0.16, y - s * 0.14, s * 0.07, 0, TAU)
    c.fill()
  },
  // rectangle
  (c, x, y, s) => {
    c.beginPath()
    c.roundRect(x - s * 0.4, y - s * 0.34, s * 0.8, s * 0.68, s * 0.06)
    c.stroke()
  },
  // more
  (c, x, y, s) => {
    c.beginPath()
    c.moveTo(x - s * 0.3, y + s * 0.12)
    c.lineTo(x, y - s * 0.16)
    c.lineTo(x + s * 0.3, y + s * 0.12)
    c.stroke()
  },
]
export const TOOL = { select: 0, hand: 1, draw: 2, eraser: 3, arrow: 4, text: 5, note: 6, image: 7, rect: 8 }

/** tldraw's bottom toolbar, centred on `cx`, sitting on `bottom`. */
export function toolbar(ctx: Ctx, cx: number, bottom: number, u: number, active = 0, alpha = 1, dark = false) {
  const b = 40 * u
  const padX = 6 * u
  const w = ICONS.length * b + padX * 2
  const h = b + 12 * u
  const x = cx - w / 2
  const y = bottom - h
  ctx.save()
  ctx.globalAlpha *= alpha
  panel(ctx, x, y, w, h, u, dark)
  ICONS.forEach((icon, i) => {
    const icx = x + padX + i * b + b / 2
    const icy = y + h / 2
    const on = i === active
    if (on) {
      ctx.fillStyle = TL.selection
      roundRect(ctx, icx - b / 2 + 3 * u, icy - b / 2 + 3 * u, b - 6 * u, b - 6 * u, 8 * u)
      ctx.fill()
    }
    const col = on ? '#ffffff' : dark ? '#d4d4d8' : '#2e2e33'
    ctx.strokeStyle = col
    ctx.fillStyle = col
    ctx.lineWidth = 1.7 * u
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    icon(ctx, icx, icy, 17 * u)
  })
  ctx.restore()
}

/** tldraw's top-left page menu. */
export function pageMenu(ctx: Ctx, x: number, y: number, u: number, alpha = 1, dark = false, label = 'Page 1') {
  ctx.save()
  ctx.globalAlpha *= alpha
  const h = 40 * u
  ctx.font = `500 ${13 * u}px Inter, sans-serif`
  const tw = ctx.measureText(label).width
  const w = 44 * u + tw + 30 * u + 76 * u
  panel(ctx, x, y, w, h, u, dark)
  const col = dark ? '#d4d4d8' : '#2e2e33'
  ctx.strokeStyle = col
  ctx.fillStyle = col
  ctx.lineWidth = 1.6 * u
  ctx.lineCap = 'round'
  // menu
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(x + 14 * u, y + (14 + i * 6) * u)
    ctx.lineTo(x + 28 * u, y + (14 + i * 6) * u)
    ctx.stroke()
  }
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + 44 * u, y + h / 2 + 0.5 * u)
  const cx = x + 44 * u + tw + 12 * u
  ctx.beginPath()
  ctx.moveTo(cx - 4 * u, y + h / 2 - 2 * u)
  ctx.lineTo(cx, y + h / 2 + 2 * u)
  ctx.lineTo(cx + 4 * u, y + h / 2 - 2 * u)
  ctx.stroke()
  // undo / redo
  for (const [i, dir] of [[0, -1], [1, 1]] as const) {
    const ux = x + 44 * u + tw + 40 * u + i * 30 * u
    ctx.beginPath()
    ctx.arc(ux, y + h / 2 + 2 * u, 6 * u, dir < 0 ? Math.PI * 1.1 : Math.PI * 1.9, dir < 0 ? Math.PI * 2.1 : Math.PI * 0.9, dir > 0)
    ctx.stroke()
  }
  ctx.restore()
}

// tldraw's collaborator cursor glyph, path for path from @tldraw/editor 5.7.0 (LiveCollaborators.tsx).
const CURSOR_BODY = [
  new Path2D('m12 24.4219v-16.015l11.591 11.619h-6.781l-.411.124z'),
  new Path2D('m21.0845 25.0962-3.605 1.535-4.682-11.089 3.686-1.553z'),
]
const CURSOR_INK = [new Path2D('m19.751 24.4155-1.844.774-3.1-7.374 1.841-.775z'), new Path2D('m13 10.814v11.188l2.969-2.866.428-.139h4.768z')]

/**
 * tldraw's cursor: a white arrow with the person's colour inside and a soft 20%
 * shadow one unit down-right. With a name, the name tag tldraw shows for a
 * collaborator: 12px Inter, 3/6 padding, radius 6, at +13,+16 from the tip.
 * `u` is the UI scale (1 = tldraw at 100%); `press` dips it for a click.
 */
export function cursor(ctx: Ctx, x: number, y: number, u: number, color = '#000000', name?: string, press = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(u, u)
  ctx.save()
  const k = 1 - press * 0.1
  ctx.scale(k, k)
  ctx.translate(-11, -9)
  ctx.fillStyle = 'rgba(0,0,0,0.2)'
  for (const p of CURSOR_BODY) ctx.fill(p)
  ctx.translate(-1, -1)
  ctx.fillStyle = '#ffffff'
  for (const p of CURSOR_BODY) ctx.fill(p)
  ctx.fillStyle = color
  for (const p of CURSOR_INK) ctx.fill(p)
  ctx.restore()
  if (name) {
    ctx.font = `400 12px Inter, sans-serif`
    const tw = ctx.measureText(name).width
    const h = 12 * 1.35 + 6
    ctx.fillStyle = color
    roundRect(ctx, 13, 16, tw + 12, h, 6)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.fillText(name, 19, 16 + h / 2 + 0.5)
  }
  ctx.restore()
}

/** tldraw's selection: a thin blue box with square handles. */
export function selection(ctx: Ctx, b: Box, u: number, alpha = 1, color = TL.selection) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * u
  ctx.strokeRect(b.x, b.y, b.w, b.h)
  const hs = 8 * u
  const pts = [
    [b.x, b.y],
    [b.x + b.w, b.y],
    [b.x, b.y + b.h],
    [b.x + b.w, b.y + b.h],
  ]
  for (const [px, py] of pts) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs)
    ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs)
  }
  ctx.restore()
}

/** tldraw's canvas: the near-white background with its dot grid. */
export function tldrawCanvas(ctx: Ctx, W: number, H: number, u: number, offX = 0, offY = 0, spacing = 28, bg: string = TL.canvas, dot = '#d4d4d8') {
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const s = spacing * u
  const ox = ((offX % s) + s) % s
  const oy = ((offY % s) + s) % s
  ctx.fillStyle = dot
  ctx.beginPath()
  const r = 1.35 * u
  for (let y = oy - s; y < H + s; y += s) {
    for (let x = ox - s; x < W + s; x += s) {
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, TAU)
    }
  }
  ctx.fill()
}

/** Cover-fit an image into a box, with an optional zoom about a focal point (0 – 1). */
export function drawCover(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, b: Box, zoom = 1, fx = 0.5, fy = 0.5) {
  const iw = (img as HTMLImageElement).naturalWidth || img.width
  const ih = (img as HTMLImageElement).naturalHeight || img.height
  const s = Math.max(b.w / iw, b.h / ih) * zoom
  const dw = iw * s
  const dh = ih * s
  const x = b.x + (b.w - dw) * fx
  const y = b.y + (b.h - dh) * fy
  ctx.save()
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
  ctx.drawImage(img, x, y, dw, dh)
  ctx.restore()
  return { x, y, s }
}

/** Text with letter spacing (canvas `letterSpacing` where supported). */
export function spacedText(ctx: Ctx, text: string, x: number, y: number, spacingPx: number) {
  const c = ctx as Ctx & { letterSpacing?: string }
  const prev = c.letterSpacing
  c.letterSpacing = `${spacingPx}px`
  ctx.fillText(text, x, y)
  c.letterSpacing = prev ?? '0px'
}
