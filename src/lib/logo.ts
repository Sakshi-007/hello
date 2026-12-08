import { contrastRatio, hexToRgb, luminance, mix, rgbToHex, saturation, type RGB } from './color'
import type { Palette } from './types'

/** Longest side of the rasterised logo. Large enough to stay crisp at 1920px output. */
const MAX_RASTER = 2048

export interface PreparedLogo {
  /** Trimmed, rasterised logo. */
  image: HTMLCanvasElement
  width: number
  height: number
  /** Weighted average colour of the visible pixels. */
  averageColor: RGB
  /** Most common saturated colours, best first. */
  brandColors: string[]
  /** A sample of visible pixel colours, used for contrast checks. */
  samples: RGB[]
  /** True when the file had no transparent pixels (e.g. a logo on a white box). */
  isOpaque: boolean
  /** A PNG on a white box whose box was taken away (T8, removeBackground): the editor asks to check its edges. */
  backgroundRemoved: boolean
  /** Where the eye puts its middle, from the top, as a share of its height (0.5 = its box's; see opticalOf). */
  optical: number
  /** How much of its box its ink covers, 0 to 1 (see inkOf): a thin, airy logo is low, a heavy one high. */
  ink: number
  /**
   * How thick its lines are, as a share of its height (see strokeOf): Walter P Moore's, Honeycomb's and Canary's are
   * the thinnest of the samples, BlackRock's the thickest. Its happy zone's least size comes from it (render.ts
   * logoZone). Missing on a logo made without prepareLogo (the films' stand-ins): those have no least but the floor.
   */
  stroke?: number
  /** An SVG: drawn at MAX_RASTER, so it's sharp at any size. A PNG is only as sharp as its own pixels (N8). */
  vector: boolean
  /** It fills a box the films will draw too, in the logo's one colour (N8, onBoxOf): coloured, or white left in. */
  onBox: boolean
  /** An SVG with live text (`<text>`, not outlined): drawn in a stand-in font (C5). */
  liveText?: boolean
}

/**
 * A prepared logo at most `maxSide` on its long side, for a picture that small (Home's cards: C2 break-ui, finding 8).
 * Its measures (colours, optical middle, ink, white or on a box) are the full size's, read before it was shrunk, so a
 * card's film places it exactly as the editor does. The full-size canvas is let go at once: 150 cards each held one,
 * about 3.9 MB on average, 590 MB in all.
 */
export function shrinkLogo(logo: PreparedLogo, maxSide: number): PreparedLogo {
  const k = maxSide / Math.max(logo.width, logo.height)
  if (k >= 1) return logo
  const small = makeCanvas(logo.width * k, logo.height * k)
  const ctx = small.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(logo.image, 0, 0, small.width, small.height)
  // A canvas's pixels are freed when it's sized to nothing, not when it's no longer referenced.
  logo.image.width = logo.image.height = 0
  return { ...logo, image: small, width: small.width, height: small.height }
}

/* ---------------------------------------------------------------- what can go wrong with a file (N8) */

/**
 * Why a file can't be the logo: not an SVG or PNG (`type`), can't be decoded (`broken`), nothing visible in it
 * (`empty`), couldn't be stored (`save`), or the video's own stored copy can't be opened any more (`stored`).
 */
export type LogoProblem = 'type' | 'broken' | 'empty' | 'save' | 'stored' | 'download' | 'svgAsPng'

export class LogoFileError extends Error {
  constructor(readonly problem: LogoProblem) {
    super(problem)
  }
}

/** A file's name, cut in the middle past 32 characters so the end (its type) still shows: “brand-kit-fin…-v3.jpg”. */
function shortName(name: string, max = 32): string {
  if (name.length <= max) return name
  const tail = Math.min(10, name.length - name.lastIndexOf('.') + 4)
  return `${name.slice(0, max - tail - 1)}…${name.slice(-tail)}`
}

/**
 * What the Logo group says when a file can't be used (N8): what happened, then what to do. Plain words, no blame,
 * the file named so it's clear which one (the design session's "“colab.svg” couldn't be read"). The logo already
 * in stays in, so nothing else needs saying.
 */
export function logoProblemText(problem: LogoProblem, fileName: string): string {
  const name = `“${shortName(fileName)}”`
  switch (problem) {
    case 'type':
      return `${name} can’t be used. Choose the logo as an SVG or a PNG.`
    case 'broken':
      return `${name} couldn’t be opened. It may be damaged; try another copy.`
    case 'empty':
      return `${name} is empty. Choose the file with the logo in it.`
    case 'save':
      return `${name} couldn’t be saved. Try again.`
    case 'stored':
      return 'This video’s logo couldn’t be opened. Choose it again.'
    case 'download':
      return `${name} couldn’t be loaded. Check the connection and try again.`
    case 'svgAsPng':
      return 'This looks like an SVG saved as .png. Save it as .svg and try again.'
  }
}

export const ACCEPTED_TYPES = 'image/svg+xml,image/png,.svg,.png'

export function isAcceptedFile(file: File): boolean {
  return /\.(svg|png)$/i.test(file.name) || file.type === 'image/svg+xml' || file.type === 'image/png'
}

/** The file's start reads like an SVG, whatever its name or type says. */
async function looksLikeSvg(blob: Blob): Promise<boolean> {
  return /<svg|<\?xml/i.test(await blob.slice(0, 512).text())
}

async function isSvg(blob: Blob): Promise<boolean> {
  if (blob.type === 'image/svg+xml') return true
  if (blob.type === 'image/png') return false
  return looksLikeSvg(blob)
}

/** Ensure the SVG has explicit width/height so it rasterises at a useful size. */
async function normalizeSvg(blob: Blob): Promise<Blob> {
  const text = await blob.text()
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') throw new LogoFileError('broken')

  let w = parseFloat(svg.getAttribute('width') ?? '')
  let h = parseFloat(svg.getAttribute('height') ?? '')
  const viewBox = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number)
  const hasPercent = /%/.test(svg.getAttribute('width') ?? '') || /%/.test(svg.getAttribute('height') ?? '')

  if (viewBox && viewBox.length === 4 && (!w || !h || hasPercent)) {
    w = viewBox[2]
    h = viewBox[3]
  }
  if (!w || !h) {
    w = 512
    h = 512
  }
  if (!viewBox) svg.setAttribute('viewBox', `0 0 ${w} ${h}`)

  const scale = MAX_RASTER / Math.max(w, h)
  svg.setAttribute('width', String(Math.round(w * scale)))
  svg.setAttribute('height', String(Math.round(h * scale)))
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new LogoFileError('broken'))
    }
    img.src = url
  })
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export async function prepareLogo(blob: Blob): Promise<PreparedLogo> {
  const svg = await isSvg(blob)
  // A .png that won't open but starts like an SVG was saved with the wrong name (C5).
  const img = await loadImage(svg ? await normalizeSvg(blob) : blob).catch(async (e) => {
    if (!svg && (await looksLikeSvg(blob))) throw new LogoFileError('svgAsPng')
    throw e
  })
  const nw = img.naturalWidth || img.width
  const nh = img.naturalHeight || img.height
  if (!nw || !nh) throw new LogoFileError('broken')

  const scale = Math.min(1, MAX_RASTER / Math.max(nw, nh))
  const full = makeCanvas(nw * scale, nh * scale)
  const fctx = full.getContext('2d', { willReadFrequently: true })!
  fctx.drawImage(img, 0, 0, full.width, full.height)

  const pixels = fctx.getImageData(0, 0, full.width, full.height)
  const { data, width, height } = pixels
  const wasOpaque = isOpaqueImage(data)
  // A PNG on a white box: the box goes (T8). An SVG is drawn on nothing, so it never has one.
  const backgroundRemoved = !svg && removeBackground(pixels)
  if (backgroundRemoved) fctx.putImageData(pixels, 0, 0)

  // Trim transparent padding so every logo is measured by its visible ink.
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3]
      if (a > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) throw new LogoFileError('empty')

  const tw = maxX - minX + 1
  const th = maxY - minY + 1
  const trimmed = makeCanvas(tw, th)
  trimmed.getContext('2d')!.drawImage(full, minX, minY, tw, th, 0, 0, tw, th)

  const { averageColor, brandColors, samples } = analyzeColors(trimmed)

  return {
    image: trimmed,
    width: tw,
    height: th,
    averageColor,
    brandColors,
    samples,
    isOpaque: wasOpaque,
    backgroundRemoved,
    optical: opticalOf(trimmed),
    ink: inkOf(trimmed),
    stroke: strokeOf(trimmed),
    vector: svg,
    // Whether it's a white logo needs all its ink, so it's read here from the pixels already in hand; onBoxOf reads
    // only the edge.
    onBox: onBoxOf(trimmed, allWhiteOf(data, width, minX, minY, maxX, maxY)),
    liveText: svg && /<text[\s>]/.test(await blob.text()),
  }
}

/** logoOne's white (split-pull.ts's oneFull reads it from here): from this light up a pixel starts to turn clear... */
const ONE_WHITE_FROM = 215
/** ...and over this much more it's wholly clear. */
const ONE_WHITE_OVER = 30
/** A logo whose ink is at least this share white is a white logo: the films draw its whole shape as ink. */
export const ONE_ALL_WHITE = 0.9

/** How much of a pixel logoOne turns clear: 0 for ink, 1 for white. */
export function oneWhite(d: Uint8ClampedArray, i: number): number {
  return Math.min(1, Math.max(0, (Math.min(d[i], d[i + 1], d[i + 2]) - ONE_WHITE_FROM) / ONE_WHITE_OVER))
}

/** logoOne takes the logo for a white one (ONE_ALL_WHITE), measured over the trimmed box x0..x1, y0..y1 of `d`. */
function allWhiteOf(d: Uint8ClampedArray, width: number, x0: number, y0: number, x1: number, y1: number): boolean {
  let ink = 0
  let lightInk = 0
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * width + x) * 4
      ink += d[i + 3]
      lightInk += d[i + 3] * oneWhite(d, i)
    }
  }
  return lightInk > ink * ONE_ALL_WHITE
}

/**
 * The films will draw the logo's box (N8): most of its outer edge comes out at least half solid in logoOne, which
 * draws every logo in one colour. A logo cut out round its ink touches its edge only at a few points; a box (a logo
 * on a coloured square, a screenshot, an app icon) touches all of it. The films draw that box in the logo's one
 * colour, the logo's own light parts cut out of it: right for a badge, wrong for a logo on a background.
 *
 * Measured as logoOne draws (8 Dec), so no box reaches the films unsaid: a coloured box, and also a white box the
 * background removal left in. That one turns clear in the films, unless the logo in it is so small that 90% of the
 * ink is white: then logoOne takes it for a white logo, made for dark backgrounds, and draws the whole box solid.
 */
function onBoxOf(c: HTMLCanvasElement, allWhite: boolean): boolean {
  const { width: w, height: h } = c
  if (w < 3 || h < 3) return false
  // Only the edge is looked at, so only the edge is read back: four strips a pixel wide, not the whole logo.
  const ctx = c.getContext('2d')!
  const strips = [
    ctx.getImageData(0, 0, w, 1).data,
    ctx.getImageData(0, h - 1, w, 1).data,
    ctx.getImageData(0, 1, 1, h - 2).data,
    ctx.getImageData(w - 1, 1, 1, h - 2).data,
  ]
  let solid = 0
  let all = 0
  for (const d of strips) {
    for (let i = 0; i < d.length; i += 4) {
      all++
      if ((allWhite ? d[i + 3] : d[i + 3] * (1 - oneWhite(d, i))) >= 128) solid++
    }
  }
  return solid >= all * 0.75
}

function isOpaqueImage(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return false
  return true
}

/* ---------------------------------------------------------------- background removal */

/** A pixel this light (its darkest channel) or lighter is white: none of it is ink. */
const WHITE_AT = 245
/** The flood from the edges goes through pixels at least this light: the box, and the soft rim of the ink round it. */
const FLOOD_AT = 225
/** How far past the flood the rim's pixels are unmixed from the white (at up to 2048 px across). */
const RIM = 2
/** Fewer pixels than this left after the flood (an 8 × 8 square) is a speck, not a logo: the box stays. */
const MIN_LEFT = 64

/**
 * A PNG on a white box loses its box (T8, her method, 7 Dec): a pixel pass that floods in from the image's edges
 * through near-white, so the white counters inside letters (not reached from the edges) survive. What the flood
 * reaches turns clear; the soft rim where ink meets white (the flood's, or a counter's) is unmixed from the white,
 * so edges stay smooth, not haloed, and the letters keep their weight.
 * The ink keeps its colours: the films draw every logo in one colour anyway (logoOne: black, or white on black).
 *
 * Only a box: most of the edge is near-white, and almost none of it is anything else. A logo on a coloured
 * box is left as it is, and so is a transparent PNG (its edges are clear). If the flood would leave only a speck
 * (MIN_LEFT), or nothing on a light grey box, nothing is removed; an all-white file loses it all, and reads as empty. Changes `img` in place; true when it did.
 *
 * Near-white at the edge counts as white however see-through it is (8 Dec): Meta's file, exported at a half-pixel
 * width, ends in a column of half-clear white, and counted as "something else" that column (17% of the edge) kept
 * the whole box in, which the films then drew as one black block.
 */
function removeBackground(img: ImageData): boolean {
  const { data, width: W, height: H } = img
  const lightest = (i: number) => Math.min(data[i], data[i + 1], data[i + 2])
  const clear = (i: number) => data[i + 3] < 8

  // The edge: white enough of it, and little else that isn't clear.
  let white = 0
  let other = 0
  let edge = 0
  const look = (x: number, y: number) => {
    const i = (y * W + x) * 4
    edge++
    if (clear(i)) return
    if (lightest(i) >= FLOOD_AT) white++
    else other++
  }
  for (let x = 0; x < W; x++) {
    look(x, 0)
    if (H > 1) look(x, H - 1)
  }
  for (let y = 1; y < H - 1; y++) {
    look(0, y)
    if (W > 1) look(W - 1, y)
  }
  if (white < edge * 0.5 || other > edge * 0.1) return false

  // The flood, from every edge pixel it can go through, to its four neighbours.
  const N = W * H
  const flooded = new Uint8Array(N)
  const queue = new Int32Array(N)
  let head = 0
  let tail = 0
  const through = (p: number) => {
    const i = p * 4
    return clear(i) || lightest(i) >= FLOOD_AT
  }
  const push = (p: number) => {
    if (flooded[p] || !through(p)) return
    flooded[p] = 1
    queue[tail++] = p
  }
  for (let x = 0; x < W; x++) {
    push(x)
    push((H - 1) * W + x)
  }
  for (let y = 0; y < H; y++) {
    push(y * W)
    push(y * W + W - 1)
  }
  while (head < tail) {
    const p = queue[head++]
    const x = p % W
    if (x > 0) push(p - 1)
    if (x < W - 1) push(p + 1)
    if (p >= W) push(p - W)
    if (p < N - W) push(p + W)
  }

  // The white the flood didn't reach (counters, white letters on a badge): it stays, opaque. But the soft rim where
  // ink meets it is unmixed too, or the films (which draw white as clear) would draw that rim solid, and the letters
  // a pixel bolder than the same logo as an SVG.
  const inside = new Uint8Array(N)
  for (let p = 0; p < N; p++) if (!flooded[p] && data[p * 4 + 3] >= 250 && lightest(p * 4) >= WHITE_AT) inside[p] = 1

  // The rim: the pixels within RIM of the flood or of that white (it scales with the image: RIM at 2048 across).
  const rim = Math.max(1, Math.round((RIM * Math.max(W, H)) / 2048))
  const near = new Uint8Array(N)
  for (let p = 0; p < N; p++) near[p] = flooded[p] | inside[p]
  for (let pass = 0; pass < rim; pass++) {
    const was = near.slice()
    for (let p = 0; p < N; p++) {
      if (was[p]) continue
      const x = p % W
      if ((x > 0 && was[p - 1]) || (x < W - 1 && was[p + 1]) || (p >= W && was[p - W]) || (p < N - W && was[p + W])) near[p] = 1
    }
  }

  // Next to nothing left: it wasn't a box round a logo, so the box stays. Counted in pixels, not as a share of the
  // image (C5, 8 Dec): a small mark on a big white artboard is a logo, and as a share (0.2 %) it kept its box, which
  // the films drew as a black block. Nothing left at all is a blank file when it's all white: then the box goes too,
  // and the file reads as empty. Nothing left on a light grey box (a white logo on #eee) keeps its box, as before.
  let left = 0
  for (let p = 0; p < N; p++) if (!flooded[p] && !clear(p * 4)) left++
  if (left === 0) {
    for (let p = 0; p < N; p++) if (!clear(p * 4) && lightest(p * 4) < WHITE_AT) return false
  } else if (left < MIN_LEFT) return false

  // Unmix: a pixel the flood reached, or on its rim, was ink laid over white. Its share of ink is how far it is from
  // white, out of how far the ink next to it is (the darkest pixel the flood didn't reach, close by: so Google's
  // blue keeps a whole edge, not a lighter one); its colour is the ink's, with the white taken out.
  const R = rim + 1
  const inkNear = (p: number) => {
    const x0 = p % W
    const y0 = (p - x0) / W
    let m = 255
    for (let y = Math.max(0, y0 - R); y <= Math.min(H - 1, y0 + R); y++)
      for (let x = Math.max(0, x0 - R); x <= Math.min(W - 1, x0 + R); x++) {
        const q = y * W + x
        if (!flooded[q] && !clear(q * 4)) m = Math.min(m, lightest(q * 4))
      }
    return m >= WHITE_AT ? 0 : m
  }
  for (let p = 0; p < N; p++) {
    if (!near[p] || inside[p]) continue
    const i = p * 4
    if (clear(i)) continue
    const L = lightest(i)
    const a = L >= WHITE_AT ? 0 : Math.min(1, (WHITE_AT - L) / (WHITE_AT - inkNear(p)))
    if (a <= 0) {
      data[i + 3] = 0
      continue
    }
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, Math.max(0, Math.round((data[i + c] - (1 - a) * 255) / a)))
    data[i + 3] = Math.round(data[i + 3] * a)
  }
  return true
}

/* ---------------------------------------------------------------- ink weight */

/**
 * How much of its box a logo's ink covers, 0 to 1: its alpha summed over its box, drawn with its long side 400 px
 * (how the sizing sheet measured all 18 samples, 7 Dec night: Google 0.29, Honeycomb 0.17, BlackRock 0.51). The films
 * even logos by it (Sakshi's pick C, making.ts logoSize): at one size a heavy logo looks bigger than a thin one.
 */
function inkOf(image: HTMLCanvasElement): number {
  const s = 400 / Math.max(image.width, image.height)
  const c = makeCanvas(image.width * s, image.height * s)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, c.width, c.height)
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  let t = 0
  for (let i = 3; i < data.length; i += 4) t += data[i]
  return t / 255 / (c.width * c.height)
}

/**
 * How thick a logo's lines are, as a share of its height: twice its ink's area over its outline's length (a line's
 * area is its length times its width; its outline runs both sides). The outline is counted along the pixels' edges,
 * which a curve's staircase makes longer than it is: 4/π takes that back. Read on its ink (alpha over half) at its own
 * size, up to 2048 on its long side. Her happy zone (8 Dec, late night): her eye put Walter P Moore, Honeycomb and
 * Canary as the ones that look small, the three with the thinnest lines of the 18 samples; ink (inkOf) didn't sort them.
 */
function strokeOf(image: HTMLCanvasElement): number {
  const { width: w, height: h } = image
  const { data } = image.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h)
  const on = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 127
  let area = 0
  let edges = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = on(x, y)
      if (a) area++
      if (x + 1 < w && a !== on(x + 1, y)) edges++
      if (y + 1 < h && a !== on(x, y + 1)) edges++
    }
  }
  return edges ? (((2 * area) / edges) * (4 / Math.PI)) / h : 0
}

/* ---------------------------------------------------------------- optical centring */

/** A part that hangs below the letters' baseline counts for this share of its height (Sakshi's pick, 7 Dec). */
const TAIL_COUNTS = 0.25

/**
 * Where the eye puts a logo's middle, from the top, as a share of its height: 0.5 is its box's middle.
 *
 * Sakshi, 7 Dec: Runway, centred by its box, didn't look centred. It was, by its box; it read high because
 * its y hangs below the line the other letters sit on, and the eye centres the letters, not the box. Her
 * answer: optical, everywhere a logo is centred. So a part that hangs below the baseline (Runway's y,
 * Google's g, Replit's p, Tooning's smile) counts for a quarter of its height, as type is centred on its
 * letters and not its descenders. A part that also reaches above the letters' tops in the same columns
 * is a mark, not a tail, and counts whole (Playground's circle, Canary's bird, Honeycomb's hexagons);
 * so does anything that only dips a little (under 10% of the height: overshoot, Luma's mark). A logo
 * with no tail keeps its box's middle exactly; of tldraw's 18 samples, 4 move (5 to 15% of their height).
 *
 * Measured on the logo's ink (alpha over half), at up to 640 px: each column's top and bottom; the
 * letters' tops and baseline are the rows most columns start and end on.
 */
function opticalOf(image: HTMLCanvasElement): number {
  const s = Math.min(1, 640 / Math.max(image.width, image.height))
  const W = Math.max(1, Math.round(image.width * s))
  const H = Math.max(1, Math.round(image.height * s))
  const c = makeCanvas(W, H)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, W, H)
  const { data } = ctx.getImageData(0, 0, W, H)
  const top = new Int32Array(W).fill(-1)
  const bottom = new Int32Array(W).fill(-1)
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 127) { top[x] = y; break }
    for (let y = H - 1; y >= 0; y--) if (data[(y * W + x) * 4 + 3] > 127) { bottom[x] = y; break }
  }
  // The row the most columns start (or end) on, give or take 1.5% of the height.
  const mostOn = (rows: Int32Array) => {
    const count = new Float64Array(H)
    for (const y of rows) if (y >= 0) count[y]++
    const r = Math.max(1, Math.round(H * 0.015))
    let best = -1
    let at = 0
    for (let y = 0; y < H; y++) {
      let n = 0
      for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) n += count[k]
      if (n > best) { best = n; at = y }
    }
    return at
  }
  const T = mostOn(top)
  const B = mostOn(bottom)
  const tol = Math.max(1, Math.round(0.05 * H))
  // The parts that reach below the baseline: runs of columns, a gap under 2% of the width joining them.
  const runs: { x0: number; x1: number }[] = []
  const gap = Math.max(1, Math.round(0.02 * W))
  for (let x = 0; x < W; x++) {
    if (bottom[x] <= B + tol) continue
    const last = runs[runs.length - 1]
    if (last && x - last.x1 <= gap) last.x1 = x
    else runs.push({ x0: x, x1: x })
  }
  const tail = new Uint8Array(W)
  for (const { x0, x1 } of runs) {
    let low = 0
    let mark = false
    for (let x = x0; x <= x1; x++) {
      low = Math.max(low, bottom[x])
      if (top[x] >= 0 && top[x] < T - tol) mark = true
    }
    if (!mark && low - B >= 0.1 * H) tail.fill(1, x0, x1 + 1)
  }
  if (!tail.includes(1)) return 0.5
  // Its bottom as the eye sees it: tails count for TAIL_COUNTS of their drop; its top is its ink's.
  let end = 0
  for (let x = 0; x < W; x++) if (bottom[x] >= 0) end = Math.max(end, tail[x] ? B + 1 + TAIL_COUNTS * (bottom[x] - B) : bottom[x] + 1)
  return end / 2 / H
}

/**
 * How far down to move a logo `h` tall from where its box would be centred, so that it looks centred
 * there (0 for a logo with no tail). `logo` can be a stand-in with only a size (no `optical`).
 */
export function opticalShift(logo: Pick<PreparedLogo, 'optical'> | null | undefined, h: number): number {
  return (0.5 - (logo?.optical ?? 0.5)) * h
}

function analyzeColors(source: HTMLCanvasElement): { averageColor: RGB; brandColors: string[]; samples: RGB[] } {
  const size = 64
  const s = Math.min(1, size / Math.max(source.width, source.height))
  const c = makeCanvas(source.width * s, source.height * s)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, c.width, c.height)
  const { data } = ctx.getImageData(0, 0, c.width, c.height)

  let r = 0
  let g = 0
  let b = 0
  let total = 0
  const samples: RGB[] = []
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>()

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255
    if (a < 0.5) continue
    r += data[i] * a
    g += data[i + 1] * a
    b += data[i + 2] * a
    total += a
    const rgb: RGB = [data[i], data[i + 1], data[i + 2]]
    samples.push(rgb)
    if (saturation(rgb) < 0.25) continue
    const lum = luminance(rgb)
    if (lum < 0.02 || lum > 0.9) continue
    const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4)
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bucket.count++
    bucket.r += rgb[0]
    bucket.g += rgb[1]
    bucket.b += rgb[2]
    buckets.set(key, bucket)
  }

  const averageColor: RGB = total ? [r / total, g / total, b / total] : [0, 0, 0]
  const sorted = [...buckets.values()].sort((x, y) => y.count - x.count)
  const brandColors: string[] = []
  for (const bucket of sorted) {
    const hex = rgbToHex([bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count])
    const tooClose = brandColors.some((existing) => colorDistance(existing, hex) < 60)
    if (!tooClose) brandColors.push(hex)
    if (brandColors.length >= 3) break
  }
  return { averageColor, brandColors, samples }
}

function colorDistance(a: string, b: string): number {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2])
}

/** Used when a logo has no clear brand colour (e.g. black, white or grey only). */
export const NEUTRAL_PALETTES: Palette[] = [
  { name: 'Neutral light', bgColor: '#f7f7f5', bgColor2: '#e6e6e1', accentColor: '#3a3a3c' },
  { name: 'Neutral dark', bgColor: '#141517', bgColor2: '#2b2e34', accentColor: '#9aa0aa' },
]

/** Palettes derived from the logo's main brand colour. */
export function logoPalettes(logo: PreparedLogo): Palette[] {
  const brand = logo.brandColors[0]
  if (!brand) return []
  return [
    {
      name: 'Logo light',
      bgColor: mix(brand, '#ffffff', 0.92),
      bgColor2: mix(brand, '#ffffff', 0.75),
      accentColor: brand,
    },
    {
      name: 'Logo dark',
      bgColor: mix(brand, '#000000', 0.72),
      bgColor2: mix(brand, '#000000', 0.35),
      accentColor: mix(brand, '#ffffff', 0.5),
    },
    {
      name: 'Logo bold',
      bgColor: brand,
      bgColor2: mix(brand, '#000000', 0.3),
      accentColor: mix(brand, '#ffffff', 0.7),
    },
  ]
}

/**
 * Share of the logo (0 – 1) that would be hard to see against `background`.
 * Checks individual pixels so a dark wordmark next to a bright icon is still caught.
 */
export function lowContrastShare(logo: PreparedLogo, background: RGB): number {
  if (!logo.samples.length) return 0
  let low = 0
  for (const px of logo.samples) if (contrastRatio(px, background) < 1.6) low++
  return low / logo.samples.length
}
