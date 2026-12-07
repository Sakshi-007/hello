import { opticalShift, prepareLogo, type PreparedLogo } from '../lib/logo'
import { loadSampleLogo, SAMPLE_LOGOS } from '../lib/samples'

/**
 * The Videos page's sample logos: each prepared once (the same trimmed raster the films draw, from src/lib/logo.ts),
 * kept, and drawn small in ink for the logo switcher's menu ("Videos · the logo switcher", menu 238:1376).
 *
 * Kept, so a logo picked twice (or picked from the menu, where it was already drawn) swaps in at once. All 18 kept is
 * what /lab does too.
 */

const prepared = new Map<string, Promise<PreparedLogo>>()

/** A sample's logo, prepared once. Rejects if the file can't be read (the menu then shows its name instead). */
export function preparedSample(fileName: string): Promise<PreparedLogo> {
  let p = prepared.get(fileName)
  if (!p) {
    const sample = SAMPLE_LOGOS.find((s) => s.fileName === fileName)
    p = sample ? loadSampleLogo(sample).then(prepareLogo) : Promise.reject(new Error(`No sample ${fileName}.`))
    // A failure isn't kept, so a later try can work.
    p.catch(() => prepared.delete(fileName))
    prepared.set(fileName, p)
  }
  return p
}

/* ---------------------------------------------------------------- the menu's tiles */

/** Each logo is fitted in this box, in the middle of its 104 × 56 tile (238:1377…). */
export const INK_BOX = { w: 76, h: 24 }

/** The ink: the tool's foreground, #0a0a0a. */
const INK: [number, number, number] = [10, 10, 10]

export interface InkTile {
  /** A PNG of the logo in ink, at twice its size on screen. */
  url: string
  /** Its size on screen, fitted in INK_BOX. */
  w: number
  h: number
  /** How far down it moves to look centred (its tail counts less: src/lib/logo.ts, opticalShift). */
  dy: number
}

const inks = new Map<string, Promise<InkTile>>()

/** A sample's tile picture, drawn once. */
export function inkTile(fileName: string): Promise<InkTile> {
  let p = inks.get(fileName)
  if (!p) {
    p = preparedSample(fileName).then(drawInk)
    p.catch(() => inks.delete(fileName))
    inks.set(fileName, p)
  }
  return p
}

/** Every tile, one at a time when the page is idle, so they're there when the menu first opens. */
export function warmInks(): () => void {
  let stopped = false
  const idle =
    window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 50) as unknown as number)
  const queue = SAMPLE_LOGOS.map((s) => s.fileName)
  const next = () => {
    const fileName = queue.shift()
    if (stopped || !fileName) return
    inkTile(fileName)
      .catch(() => {})
      .finally(() => idle(next))
  }
  idle(next)
  return () => {
    stopped = true
  }
}

/**
 * The logo in one colour, ink, as the Figma's menu draws them: everything coloured or dark becomes ink, and white
 * inside a logo stays white (Baidu's "du" in its paw, Endless's keycap face, Roam's circle). A logo that is only
 * white (Aries, Snaptrude: made for dark backgrounds) becomes ink all over, so it still shows on the white menu.
 */
function drawInk(logo: PreparedLogo): InkTile {
  const fit = Math.min(INK_BOX.w / logo.width, INK_BOX.h / logo.height)
  const w = logo.width * fit
  const h = logo.height * fit
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * 2))
  canvas.height = Math.max(1, Math.round(h * 2))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(logo.image, 0, 0, canvas.width, canvas.height)

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const { data } = image
  // White-ness: a pixel's darkest channel. Any colour, however bright (Google's yellow), has one dark channel.
  let dark = 0
  let seen = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    seen++
    if (Math.min(data[i], data[i + 1], data[i + 2]) < 204) dark++
  }
  const whiteOnly = seen > 0 && dark / seen < 0.02
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    // 0 = ink, 1 = white; a soft step from 0.8 to 0.95 keeps the edges between them smooth.
    const white = whiteOnly ? 0 : clamp01((Math.min(data[i], data[i + 1], data[i + 2]) / 255 - 0.8) / 0.15)
    data[i] = INK[0] + (255 - INK[0]) * white
    data[i + 1] = INK[1] + (255 - INK[1]) * white
    data[i + 2] = INK[2] + (255 - INK[2]) * white
  }
  ctx.putImageData(image, 0, 0)

  return { url: canvas.toDataURL('image/png'), w, h, dy: opticalShift(logo, h) }
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}
