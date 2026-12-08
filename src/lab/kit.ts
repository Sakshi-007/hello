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
import type { Material } from '../stickers/designs'
import { LOOP_SECONDS } from '../lib/types'
import { TL_ICONS, TL_ICON_SIZE, TL_WATERMARK, type IconPath, type TlIcon } from './tldraw-ui'
import { cursorRing } from './cursor-ring'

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
  /** Draw only these layers, on a transparent frame (a direction that supports it): for exporting pieces. */
  layers?: string[]
  /**
   * What the customer uses tldraw for, as marketing types it (the name on Snap open's frame).
   * Missing = the researched one for a sample logo (brands.ts tldrawUse), else tldraw's "Frame".
   */
  frame?: string
  /**
   * The logo's Size, as a share of the film's own (missing = 1, the film's own). The tool's Size slider (T7), per
   * ratio (lib/logo-size.ts). Films that lay out with making.ts read it there; it never goes past the safe area.
   */
  logoSize?: number
  /**
   * A quick frame, while the tool's Size slider is held: films reuse the logo and stickers they've already baked,
   * drawn to size, instead of baking new ones at every step (a bake takes longer than a frame). Let go and they bake
   * exactly again. Exports never draft.
   */
  draft?: boolean
  /**
   * Only the stickers drawn quick, from the nearest bake made so far (the tool's Use case zoom, landed: N6). The rest is
   * exact. A sticker baked at a new size takes longer than a frame, many times longer when zoomed in close.
   */
  stickersDraft?: boolean
  /**
   * A sticker at a size not baked yet is baked in the background (stickers/scene.ts bakeLater), drawn from the nearest
   * bake till then: the tool's stage, still, so a size switch's landing never waits on a bake (C3 finding 4). Exports
   * never set it.
   */
  stickersLater?: boolean
  /** What peel's stickers in the film are made of: the tool's Sticker style (T10). Missing = digital, the films' own. */
  stickers?: Material
  /**
   * The stickers picked for the slots that can change (N9a, lib/sticker-slots.ts): slot id → a shelf item's id. A slot
   * missing is at its start (Option D's own Select tool, Hand and "Build on top").
   */
  stickerPicks?: Record<string, string>
  /**
   * Stickers arriving (N9a, Pop + Press): slot id → the one it's replacing (null: none) and how far in, ms. Only the
   * tool's stage sets it, for the 460 ms after a pick; exports never.
   */
  stickerSwaps?: Record<string, { from: string | null; ms: number }>
  /**
   * The stage's dim (N9a): every tile but this slot's under black, 0–1 of the way in. Another row opened while dimmed,
   * the light moves across: `prev` (the slot it's leaving) is still lit by 1 − `p`, this slot by `p`. Only the tool's
   * stage sets it.
   */
  stickerDim?: { slot: string; v: number; prev?: string; p?: number }
  /** Reduced motion: a sticker's arrival is a cross-fade (N9a). */
  reduceMotion?: boolean
  /**
   * The three people's names, as typed in the tool's Cursors (N3), in the crew's order (split.ts crew). A missing or
   * empty one is the film's own, seeded from the customer's name.
   */
  names?: string[]
  /**
   * Their colours, as picked in the tool's Cursors (N4), in the same order: one of the seven's hex (notes.ts
   * CURSOR_COLOURS). A missing or empty one is the film's own.
   */
  colours?: string[]
  /** The lab's sliders for this direction, by tweak id (missing = the tweak's default). */
  tweaks?: Record<string, number>
  /**
   * A size switch under way between two layouts (the Videos page's stage, to or from 9:16): the frame is laid out a
   * share of each, `k` of the way from `from` to `to` (making.ts layout and mixOf), so every part glides with the box
   * and only what one end has and the other hasn't (tldraw's top bar, toolbar, style panel) fades. `land`: laid out
   * across, as a frame W >= H is; `phone`: tldraw's phone interface, as 9:16 is. Only a stage sets it; exports never.
   */
  between?: Between
}

/** A size switch between two layouts (Env.between). */
export interface Between {
  from: BetweenEnd
  to: BetweenEnd
  k: number
}

/**
 * One end of a switch: how it lays out, and its frame against the one drawn now (`w` and `h`: its width and height as
 * shares of W and H). Each end's sizes come from its own frame (her note, 8 Dec, on 8504805: laid out at the shape
 * between, the 9:16 end's sizes grew with the box, so mid-switch everything swelled past both ends and shrank back),
 * so every part is a share of the way between its two sizes.
 */
export interface BetweenEnd {
  land: boolean
  phone: boolean
  w: number
  h: number
}

/** A lab slider: a number a direction reads from env.tweaks, so Sakshi can tune it live. */
export interface Tweak {
  id: string
  label: string
  /** Sliders are shown in groups, in order. */
  group: string
  min: number
  max: number
  step: number
  /** The default: what the direction does with the slider untouched. */
  value: number
  unit?: string
}

/** A tweak's value: the slider's if it has moved, else its default. */
export function tweak(env: Env, tweaks: Tweak[], id: string): number {
  const v = env.tweaks?.[id]
  if (typeof v === 'number' && Number.isFinite(v)) return v
  return tweaks.find((t) => t.id === id)?.value ?? 0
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
  /** Sliders the lab shows under the player, read back through env.tweaks. */
  tweaks?: Tweak[]
  /** The lab shows a "Frame name" field (what the customer uses tldraw for), read back through env.frame. */
  frameName?: boolean
  /** A variant's loop, in seconds, where it isn't the film's 8 (Option D's three people: 9, a 1 s stay before the close). */
  seconds?: (variant: number) => number
  draw(ctx: Ctx, W: number, H: number, p: number, env: Env): void
  /**
   * Where their logo is on the screen W x H at its slot (lib/slots.ts), and tldraw's interface scale there: the
   * tool draws the logo's handles on it while its Size is being changed (T7). Films without one show none.
   */
  logoBox?: (ctx: Ctx, W: number, H: number, env: Env) => { box: Box; ui: number; safe?: SafeArea } | null
}

/**
 * Where a film keeps its logo, on the screen (N18; T8 had it as the frame's room): the tool shows it as soon as Logo
 * opens. The box is the most the logo may take; `least`, inside it, is the least it must fill one way (lib/logo-size.ts
 * SAFE_AREA). `notch` is a corner taken out of its top right (tldraw's style panel): right of x, above y.
 */
export interface SafeArea extends Box {
  least?: Box
  notch?: { x: number; y: number }
}

/** How long a variant's loop is, in seconds. */
export const loopSeconds = (d: Direction, variant: number) => d.seconds?.(variant) ?? LOOP_SECONDS

/* ---------------------------------------------------------------- maths */

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Progress of `p` through the window [a, b], clamped to 0 – 1. */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** `a` to `b`, `t` of the way, and exactly `a` at 0 and `b` at 1 (at rest a film draws as it always did). */
export const mixed = (a: number, b: number, t: number) => (t <= 0 ? a : t >= 1 ? b : lerp(a, b, t))

/** `a` to `b`, `k` of the way: every number between, the rest (a flag, a name, a drawing) the nearer end's. */
export function blend<T>(a: T, b: T, k: number): T {
  if (k <= 0) return a
  if (k >= 1) return b
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * k) as T
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => blend(v, b[i], k)) as T
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && Object.getPrototypeOf(a) === Object.prototype) {
    const x = a as Record<string, unknown>
    const y = b as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) out[key] = key in x && key in y ? blend(x[key], y[key], k) : (k < 0.5 ? x : y)[key]
    return out as T
  }
  return k < 0.5 ? a : b
}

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

/**
 * `list` shuffled by `r` (Fisher-Yates): the same order every time for the same `r`. Sorting with a
 * random comparator, as the crew's names were picked, isn't: Chrome's sort gave one order for the first
 * few hundred calls and another once it had warmed up, so the names changed partway through playing.
 */
export function shuffle<T>(list: readonly T[], r: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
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
/** What memo has kept for a key, if it still has it (nothing is built). */
export function memoGet<T>(key: string): T | undefined {
  return cache.get(key) as T | undefined
}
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

/* tldraw's interface tokens, from tldraw.css 5.7.0: light, then dark. */
export const UI = {
  light: {
    background: 'hsl(210, 20%, 98%)',
    low: 'hsl(204, 16%, 94%)',
    panel: 'hsl(0, 0%, 99%)',
    panelContrast: 'hsl(0, 0%, 100%)',
    text: 'hsl(0, 0%, 0%)',
    text1: 'hsl(0, 0%, 18%)',
    disabled: 'hsl(204, 4%, 55%)',
    selected: 'hsl(214, 84%, 56%)',
    // --tl-shadow-2, outer layers: [offsetY, blur, alpha]
    shadow: [[0, 2, 0.16], [2, 3, 0.24], [2, 6, 0.1]],
  },
  dark: {
    background: 'hsl(240, 5%, 6.5%)',
    low: 'hsl(260, 4.5%, 10.5%)',
    panel: 'hsl(235, 6.8%, 13.5%)',
    panelContrast: 'hsl(245, 12%, 23%)',
    text: 'hsl(210, 17%, 98%)',
    text1: 'hsl(0, 0%, 85%)',
    disabled: 'hsl(204, 4%, 50%)',
    selected: 'hsl(217, 89%, 61%)',
    shadow: [[1, 3, 0.666], [2, 6, 0.33]],
  },
}

/** Narrowest window that gets tldraw's desktop layout; below it the badge shrinks to a side tab. */
export const TL_DESKTOP_MIN = 700

/**
 * The scale to draw tldraw's interface at in a window `viewW` pixels wide. `want` is the
 * scale the composition asks for; it is capped so the window is never narrower than
 * tldraw's desktop layout, where the toolbar and the badge sit side by side.
 */
export function uiScale(viewW: number, want: number): number {
  return Math.min(want, viewW / TL_DESKTOP_MIN)
}

const iconPaths = new Map<string, Path2D>()

/** One of tldraw's own 30x30 icons, drawn `size` wide around (cx, cy) in one colour. */
export function tlIcon(ctx: Ctx, name: TlIcon, cx: number, cy: number, size: number, color: string) {
  drawPaths(ctx, TL_ICONS[name], cx - size / 2, cy - size / 2, size / TL_ICON_SIZE, color, TL_ICON_SIZE)
}

function drawPaths(ctx: Ctx, paths: IconPath[], x: number, y: number, k: number, color: string, box: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  for (const p of paths) {
    let path = iconPaths.get(p.d)
    if (!path) iconPaths.set(p.d, (path = new Path2D(p.d)))
    ctx.save()
    if (p.mirror) ctx.transform(-1, 0, 0, 1, box, 0)
    if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha
    if (p.fill) ctx.fill(path, p.evenodd ? 'evenodd' : 'nonzero')
    if (p.stroke) {
      ctx.lineWidth = p.stroke
      ctx.lineCap = p.cap ?? 'butt'
      ctx.lineJoin = p.join ?? 'miter'
      ctx.stroke(path)
    }
    ctx.restore()
  }
  ctx.restore()
}

/**
 * tldraw's "Made with tldraw" watermark, exactly as the SDK draws it: its artwork in the
 * text colour at 38% in a 96x32 box, on a 2px pad of 62% canvas colour, 4px from the
 * window's bottom-right corner (`right`, `bottom`).
 */
export function madeWith(ctx: Ctx, right: number, bottom: number, u: number, alpha = 1, dark = false) {
  const T = dark ? UI.dark : UI.light
  const w = 96 * u
  const h = 32 * u
  const x = right - 4 * u - 2 * u - w
  const y = bottom - 4 * u - 2 * u - h
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.save()
  ctx.globalAlpha *= 0.62
  ctx.fillStyle = T.background
  roundRect(ctx, x - 2 * u, y - 2 * u, w + 4 * u, h + 4 * u, 5 * u)
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha *= 0.38
  drawPaths(ctx, TL_WATERMARK.paths, x, y, w / TL_WATERMARK.w, T.text, TL_WATERMARK.w)
  ctx.restore()
}

/** A tldraw panel: radius 11 (the toolbar's; the style panel's is 9), --tl-shadow-2, its 1px inner edge. */
function panel(ctx: Ctx, x: number, y: number, w: number, h: number, u: number, dark = false, r = 11) {
  const T = dark ? UI.dark : UI.light
  ctx.save()
  for (const [dy, blur, a] of T.shadow) {
    ctx.save()
    ctx.shadowColor = `rgba(0,0,0,${a})`
    ctx.shadowBlur = blur * u
    ctx.shadowOffsetY = dy * u
    ctx.fillStyle = T.panel
    roundRect(ctx, x, y, w, h, r * u)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = T.panel
  roundRect(ctx, x, y, w, h, r * u)
  ctx.fill()
  ctx.strokeStyle = T.panelContrast
  ctx.lineWidth = u
  roundRect(ctx, x + 0.5 * u, y + 0.5 * u, w - u, h - u, (r - 0.5) * u)
  ctx.stroke()
  ctx.restore()
}

/** The tools on tldraw's toolbar, left to right, then its "more tools" chevron. */
const TOOLS: TlIcon[] = ['select', 'hand', 'draw', 'eraser', 'arrow', 'text', 'note', 'image', 'rect']
export const TOOL = { select: 0, hand: 1, draw: 2, eraser: 3, arrow: 4, text: 5, note: 6, image: 7, rect: 8 }

/* Toolbar geometry, in CSS pixels (ui.css 5.7.0): 48px tool buttons in a row that overlaps
   each by 2px, then the 40px overflow button. Its spot (right after the last tool, 4px of
   panel after it) is measured from Sakshi's screenshot of the SDK's toolbar. */
const TOOL_B = 48
const TOOL_STEP = TOOL_B - 2
const TOOLS_END = TOOL_B + (TOOLS.length - 1) * TOOL_STEP
const TOOLBAR_W = TOOLS_END + 40 + 4
const TOOLBAR_H = 48
/** Width of tldraw's toolbar, in CSS pixels. */
export const TOOLBAR_WIDTH = TOOLBAR_W

export interface ToolbarOptions {
  /** Something is selected, so delete and duplicate are live. */
  selected?: boolean
  /** Something can be redone. */
  redo?: boolean
  /** Show the quick-actions tray above the tools (undo, redo, delete, duplicate, comment, more). */
  actions?: boolean
  /** A tool under the pointer (TOOL index): tldraw's hover fill, muted-2, 4px in, radius 8. */
  hover?: number
  /** The hovered tool is being pressed: tldraw's :active fill, hint. */
  pressed?: boolean
}

/** Centre of a tool button on the toolbar `toolbar(ctx, cx, bottom, u)` draws. */
export function toolCentre(cx: number, bottom: number, u: number, tool: number): [number, number] {
  const x = cx - (TOOLBAR_W * u) / 2
  return [x + (tool * TOOL_STEP + TOOL_B / 2) * u, bottom - (TOOLBAR_H * u) / 2]
}

/**
 * tldraw's bottom toolbar, centred on `cx`, its tools `bottom` pixels down (the window's
 * bottom edge less tldraw's 8px). The quick-actions tray tucks behind its top-left.
 */
export function toolbar(ctx: Ctx, cx: number, bottom: number, u: number, active = 0, alpha = 1, dark = false, opts: ToolbarOptions = {}) {
  const T = dark ? UI.dark : UI.light
  const { selected = false, redo = false, actions = true, hover = -1, pressed = false } = opts
  const w = TOOLBAR_W * u
  const h = TOOLBAR_H * u
  const x = cx - w / 2
  const y = bottom - h
  ctx.save()
  ctx.globalAlpha *= alpha

  if (actions) {
    // .tlui-main-toolbar__extras: 48px tall, nudged 6px down so the tools cover its foot;
    // the tray inside starts 8px in, with a 2px border in the canvas colour.
    const quick: [TlIcon, boolean][] = [
      ['undo', true],
      ['redo', redo],
      ['trash', selected],
      ['duplicate', selected],
      ['comment', true],
      ['actions', true],
    ]
    const tw = (2 + 40 + (quick.length - 1) * 38 + 2 + 4) * u
    const tx = x + 8 * u
    const ty = y - 42 * u
    ctx.fillStyle = T.background
    ctx.beginPath()
    ctx.roundRect(tx, ty, tw, 44 * u, [11 * u, 11 * u, 0, 0])
    ctx.fill()
    ctx.fillStyle = T.low
    ctx.beginPath()
    ctx.roundRect(tx + 2 * u, ty + 2 * u, tw - 4 * u, 40 * u, [9 * u, 9 * u, 0, 0])
    ctx.fill()
    quick.forEach(([name, on], i) => {
      tlIcon(ctx, name, tx + (2 + 2 + 20 + i * 38) * u, ty + (2 + 20) * u, 18 * u, on ? T.text1 : T.disabled)
    })
  }

  panel(ctx, x, y, w, h, u, dark)
  TOOLS.forEach((name, i) => {
    const bx = x + (i * TOOL_STEP) * u
    const icx = bx + (TOOL_B / 2) * u
    const icy = y + h / 2
    const on = i === active
    if (i === hover && !on) {
      // .tlui-button::after on hover (muted-2), or while pressed (hint).
      ctx.fillStyle = pressed ? (dark ? 'hsla(0, 0%, 100%, 0.07)' : 'hsla(0, 0%, 0%, 0.055)') : dark ? 'hsla(0, 0%, 100%, 0.05)' : 'hsla(0, 0%, 0%, 0.043)'
      roundRect(ctx, bx + 4 * u, y + 4 * u, (TOOL_B - 8) * u, (TOOL_B - 8) * u, 8 * u)
      ctx.fill()
    }
    if (on) {
      ctx.fillStyle = T.selected
      roundRect(ctx, bx + 4 * u, y + 4 * u, (TOOL_B - 8) * u, (TOOL_B - 8) * u, 8 * u)
      ctx.fill()
    }
    tlIcon(ctx, name, icx, icy, 18 * u, on ? '#ffffff' : T.text1)
  })
  tlIcon(ctx, 'more', x + (TOOLS_END + 20) * u, y + h / 2, 18 * u, T.text1)
  ctx.restore()
}

/** tldraw's top-left page menu. */
export function pageMenu(ctx: Ctx, x: number, y: number, u: number, alpha = 1, dark = false, label = 'Page 1') {
  ctx.save()
  ctx.globalAlpha *= alpha
  const h = 40 * u
  ctx.font = `500 ${13 * u}px Inter, sans-serif`
  const tw = ctx.measureText(label).width
  // Menu and page name only: undo and redo live in the toolbar's quick-actions tray,
  // and tldraw shows them in one place or the other, never both.
  const w = 44 * u + tw + 30 * u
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
  ctx.restore()
}

// tldraw's collaborator cursor glyph, path for path from @tldraw/editor 5.7.0 (LiveCollaborators.tsx).
const CURSOR_BODY = [
  new Path2D('m12 24.4219v-16.015l11.591 11.619h-6.781l-.411.124z'),
  new Path2D('m21.0845 25.0962-3.605 1.535-4.682-11.089 3.686-1.553z'),
]
const CURSOR_INK = [new Path2D('m19.751 24.4155-1.844.774-3.1-7.374 1.841-.775z'), new Path2D('m13 10.814v11.188l2.969-2.866.428-.139h4.768z')]

/**
 * The tool's Cursors look (her note, 7 Dec, late night): while the Cursors group is open on its slot, every named
 * cursor is drawn a little bigger, about its tip, with a dotted ring in its own colour (her pick) round it and its tag
 * together, a gap out, the dots creeping slowly round. The stage sets it for its own frame only (render.ts, Scene.cursorLift); an export never does.
 */
export interface CursorLift {
  /** How far in, 0 to 1, already eased. */
  v: number
  /** Seconds, for the dots' creep. */
  t: number
}
let lift: CursorLift | null = null
/** Set while one frame is drawn (render.ts), and cleared after. */
export function setCursorLift(l: CursorLift | null) {
  lift = l && l.v > 0 ? l : null
}
/** How much bigger, the gap, the dots (their size and spacing) and how fast they creep, in the cursor's units. */
export const LIFT = { scale: 0.25, gap: 4.5, dot: 2, every: 5.5, speed: 2.4 }

/**
 * Where each named cursor's tag was last drawn: its centre on the canvas (the transform then included), by the
 * person's colour, lower case. The tool's stage reads it right after drawing a film (`takeCursorsDrawn`), to zoom onto
 * the name being typed in Cursors (her ask, 7 Dec, late night). Kept by colour, so it never grows past the crew.
 */
let cursorsDrawn = new Map<string, [number, number]>()
/** The named cursors drawn since this was last called. */
export function takeCursorsDrawn(): Map<string, [number, number]> {
  const c = cursorsDrawn
  cursorsDrawn = new Map()
  return c
}

/**
 * The screen name tags stay on (her pick, 8 Dec: the phone's cursors at 2×, every tag kept on the screen), its right
 * and bottom edges in the canvas's own pixels, and how much they're kept on (`k`), or null: tags sit where tldraw puts
 * them. Set by `keepTagsOn` while a phone film draws its people.
 */
let tagRoom: { r: number; b: number; k: number } | null = null
/** Run `f` with name tags kept on the w x h screen at the context's current transform (`cursor`); `k` of the way, mid-
 * switch to or from 9:16 (the phone's share), so a tag the desktop leaves cut by the edge glides to its place there. */
export function keepTagsOn(ctx: Ctx, w: number, h: number, f: () => void, k = 1) {
  const was = tagRoom
  const c = ctx.getTransform().transformPoint({ x: w, y: h })
  tagRoom = { r: c.x, b: c.y, k }
  try {
    f()
  } finally {
    tagRoom = was
  }
}
/** How far inside the screen's edges a kept tag stays, in the cursor's units. */
const TAG_EDGE = 4

/**
 * Where a name tag w x h goes from the cursor's tip, in its units: tldraw's place, +13,+16, unless the screen's edge
 * (tagRoom) would cut it. At the right edge it slides left, as far as it must and never past the tip, dropping a
 * little as it goes under the arrow so the two never touch; at the bottom it rises (it's right of the arrow there).
 * `lifted` (0 to 1) is how much of that it does as the cursor's lift lets it, times the screen's own share (keepTagsOn).
 */
function tagPlace(ctx: Ctx, w: number, h: number, lifted: number): [number, number] {
  const k = tagRoom ? lifted * tagRoom.k : 0
  if (!tagRoom || k <= 0) return [13, 16]
  const edge = ctx.getTransform().inverse().transformPoint({ x: tagRoom.r, y: tagRoom.b })
  const left = clamp(13 + w - (edge.x - TAG_EDGE), 0, 13 + w) * k
  const x = 13 - left
  const y = 16 + 3 * clamp((13 - x) / 6)
  const up = clamp(y + h - (edge.y - TAG_EDGE), 0, y + h) * k
  return [x, y - up]
}

/**
 * tldraw's cursor: a white arrow with the person's colour inside and a soft 20%
 * shadow one unit down-right. With a name, the name tag tldraw shows for a
 * collaborator: 12px Inter, 3/6 padding, radius 6, at +13,+16 from the tip
 * (on a phone film, kept on the screen: tagPlace).
 * `u` is the UI scale (1 = tldraw at 100%); `press` dips it for a click.
 */
export function cursor(ctx: Ctx, x: number, y: number, u: number, color = '#000000', name?: string, press = 0) {
  const lifted = name ? lift : null
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(u, u)
  if (lifted) ctx.scale(1 + LIFT.scale * lifted.v, 1 + LIFT.scale * lifted.v)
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
    const tag = tagText(ctx, name)
    const h = 12 * 1.35 + 6
    // Kept on the screen (a phone film), except while the tool's Cursors look rings it in tldraw's place.
    const [tx, ty] = tagPlace(ctx, tag.w + 2 * TAG_PAD, h, lifted ? 1 - lifted.v : 1)
    ctx.fillStyle = color
    roundRect(ctx, tx, ty, tag.w + 2 * TAG_PAD, h, 6)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.fillText(tag.text, tx + TAG_PAD, ty + h / 2 + 0.5)
    const mid = ctx.getTransform().transformPoint({ x: tx + tag.w / 2 + TAG_PAD, y: ty + h / 2 })
    cursorsDrawn.set(color.toLowerCase(), [mid.x, mid.y])
    if (lifted) cursorRingAt(ctx, tag.w + 2 * TAG_PAD, lifted, color)
  }
  ctx.restore()
}

/** The ring round a lifted cursor and its tag (CursorLift), in the cursor's units: it opens out from the cursor's own
 * edge to its gap as it comes in (and closes back as it goes), fading with it; the dots spaced so a whole number goes
 * round, so the creep never shows a seam. */
function cursorRingAt(ctx: Ctx, tagW: number, l: CursorLift, color: string) {
  const ring = cursorRing(tagW, LIFT.gap * l.v)
  const n = Math.max(1, Math.round(ring.length / LIFT.every))
  const every = ring.length / n
  ctx.save()
  ctx.globalAlpha *= Math.min(1, l.v * 1.5)
  ctx.strokeStyle = color
  ctx.lineWidth = LIFT.dot
  ctx.lineCap = 'round'
  ctx.setLineDash([0.001, every - 0.001])
  ctx.lineDashOffset = -((l.t * LIFT.speed) % every)
  ctx.stroke(ring.path)
  ctx.restore()
}

/** A name tag's side padding, and the widest tldraw lets a tag get (editor.css .tl-nametag: border-box, 120 wide). */
export const TAG_PAD = 6
export const TAG_MAX = 120

/**
 * A name as tldraw's tag shows it (the context's font already set): whole if it fits in the tag, else cut with "…",
 * as the tag's `text-overflow: ellipsis` does (a name typed in the tool can be long, N3). `w` is the text's width.
 */
export function tagText(ctx: Ctx, name: string): { text: string; w: number } {
  const room = TAG_MAX - 2 * TAG_PAD
  const w = ctx.measureText(name).width
  if (w <= room) return { text: name, w }
  const chars = [...name]
  for (let n = chars.length - 1; n > 0; n--) {
    const text = chars.slice(0, n).join('').trimEnd() + '…'
    const tw = ctx.measureText(text).width
    if (tw <= room) return { text, w: tw }
  }
  return { text: '…', w: ctx.measureText('…').width }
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

/* ------------------------------------------------------------ style panel */

/* tldraw's style panel as desktop tldraw shows it with nothing selected (useRelevantStyles:
   colour, dash, fill, size, plus opacity), from DefaultStylePanelContent and tldraw.css 5.7.0,
   checked against Sakshi's screenshot of tldraw.dev (5 Dec). 148px wide. Section 1: a 4-wide
   grid of 40px buttons on a 36px pitch (2px grid padding), then the opacity slider (44px
   track). A 1px divider, 7px, then three 40px rows: fill (none, semi, solid, and the extra
   fills' dropdown showing pattern), dash, size. Active buttons get the hint fill, 4px in. */
export const STYLE_PANEL_W = 148
export const STYLE_PANEL_H = 2 + 36 * 3 + 2 + 44 + 1 + 7 + 40 * 3 + 1
/** The style panel's 12 colours, in its order (light theme, solid). */
const PANEL_COLOURS = [TL.black, TL.grey, TL.lightViolet, TL.violet, TL.blue, TL.lightBlue, TL.yellow, TL.orange, TL.green, TL.lightGreen, TL.lightRed, TL.red]

export interface StylePanelState {
  color?: number // index into the panel's colours
  fill?: number
  dash?: number
  size?: number
  /** 0..1, the opacity slider. */
  opacity?: number
}

/** tldraw's style panel, its top-left corner at (x, y). */
export function stylePanel(ctx: Ctx, x: number, y: number, u: number, st: StylePanelState = {}, alpha = 1) {
  const T = UI.light
  const { color = 0, fill = 0, dash = 0, size = 1, opacity = 1 } = st
  const hint = 'hsla(0, 0%, 0%, 0.055)'
  ctx.save()
  ctx.globalAlpha *= alpha
  panel(ctx, x, y, STYLE_PANEL_W * u, STYLE_PANEL_H * u, u, false, 9)
  const button = (cx: number, cy: number, icon: TlIcon, col: string, on: boolean) => {
    if (on) {
      ctx.fillStyle = hint
      roundRect(ctx, cx - 16 * u, cy - 16 * u, 32 * u, 32 * u, 6 * u)
      ctx.fill()
    }
    tlIcon(ctx, icon, cx, cy, 18 * u, col)
  }
  const col = (i: number) => x + (20 + i * 36) * u
  PANEL_COLOURS.forEach((c, i) => button(col(i % 4), y + (20 + Math.floor(i / 4) * 36) * u, 'color', c, i === color))
  // Opacity: a 3px track in muted-1, its range in the selection blue, an 18px thumb with a 2px ring.
  const sy = y + (112 + 22) * u
  const tx0 = x + 12 * u
  const tx1 = x + (STYLE_PANEL_W - 12) * u
  const thumb = lerp(tx0 + 9 * u, tx1 - 9 * u, opacity)
  ctx.fillStyle = 'hsla(0, 0%, 0%, 0.1)'
  roundRect(ctx, tx0, sy - 1.5 * u, tx1 - tx0, 3 * u, 1.5 * u)
  ctx.fill()
  ctx.fillStyle = T.selected
  roundRect(ctx, tx0, sy - 1.5 * u, thumb - tx0, 3 * u, 1.5 * u)
  ctx.fill()
  ctx.fillStyle = T.panel
  ctx.beginPath()
  ctx.arc(thumb, sy - u, 9 * u, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = T.text1
  ctx.lineWidth = 2 * u
  ctx.beginPath()
  ctx.arc(thumb, sy - u, 8 * u, 0, TAU)
  ctx.stroke()
  // Divider, then fill, dash and size.
  ctx.fillStyle = 'hsl(0, 0%, 91%)'
  ctx.fillRect(x, y + 156 * u, STYLE_PANEL_W * u, u)
  const rows: [TlIcon[], number][] = [
    [['fill-none', 'fill-semi', 'fill-solid', 'fill-pattern'], fill],
    [['dash-draw', 'dash-dashed', 'dash-dotted', 'dash-solid'], dash],
    [['size-s', 'size-m', 'size-l', 'size-xl'], size],
  ]
  rows.forEach(([icons, on], r) => icons.forEach((icon, i) => button(col(i), y + (164 + 20 + r * 40) * u, icon, T.text1, i === on)))
  ctx.restore()
}
