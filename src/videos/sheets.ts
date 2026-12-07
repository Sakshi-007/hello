import { loadFonts } from '../lib/fonts'
import { loadTextures, type Baked } from '../stickers/bake'
import { DESIGNS, ICONS, type Look } from '../stickers/designs'
import { bakeFor, K_SHEET, type Sticker } from '../stickers/scene'
import { STICKER_WORDS } from './words'

/**
 * The sticker sheet's stickers in each of the four materials, baked by the sticker code (scene.ts `bakeFor`, the
 * stickers exactly as /stickers makes them) and kept, so going back to a material is instant. The page lays them out
 * on its own grid (StickerSheet.tsx).
 *
 * Baking a material's 24 stickers takes about 300 ms in one go (measured 7 Dec, headless): long enough to freeze the
 * switch and the light. So they're baked a few at a time, and handed over once they're all there. A material that's been picked is baked in every frame, a little at a time (8 ms of each), while
 * the last sheet sweeps on, so it comes in about half a second later; one warmed ahead only in the page's quiet
 * moments. A material is about 26 MB of canvases, so only Digital, the one the sheet opens on, is warmed before it's
 * asked for (the page does it once its first film is up); the rest when they're picked.
 */

export type SheetMaterial = keyof typeof STICKER_WORDS.materials

export const lookOf = (material: SheetMaterial): Look => ({ face: 'shantell', material })

/** The sheet's two groups, baked: every design carrying the phrase, then the extras (pictures, no words). */
export interface SheetStickers {
  text: Baked[]
  image: Baked[]
}

const done = new Map<SheetMaterial, SheetStickers>()

/** The stickers in this material, if they're baked already. */
export const sheetNow = (material: SheetMaterial): SheetStickers | null => done.get(material) ?? null

/**
 * The stickers, made as scene.ts `layoutSheet` makes them for /stickers (the same ids and seeds), so each looks as it
 * does there: every design for the phrase, then the extras.
 */
function stickersOf(phrase: string): { text: [Sticker, string][]; image: [Sticker, string][] } {
  return {
    text: DESIGNS.map((d, j): [Sticker, string] => [{ id: `s0-${d.id}`, word: 0, design: d.id, rot: 0, seed: 100 + j }, phrase]),
    image: ICONS.map((d, j): [Sticker, string] => [{ id: `s3-${d.id}`, design: d.id, rot: 0, seed: 200 + j }, '']),
  }
}

type Deadline = { timeRemaining: () => number }

/** The page's next quiet moment (or a tenth of a second, if it never gets one). */
const idle = () =>
  new Promise<Deadline>((resolve) => {
    if (window.requestIdleCallback) window.requestIdleCallback(resolve, { timeout: 100 })
    else window.setTimeout(() => resolve({ timeRemaining: () => 8 }), 16)
  })

/** The next frame, with 8 ms of it to spend. */
const frame = () =>
  new Promise<Deadline>((resolve) =>
    requestAnimationFrame(() => {
      const until = performance.now() + 8
      resolve({ timeRemaining: () => until - performance.now() })
    }),
  )

interface Job {
  sheet: Promise<SheetStickers>
  /** Picked, so someone is waiting: baked in every frame, not only when the page is quiet. */
  urgent: boolean
}

const jobs = new Map<SheetMaterial, Job>()

/**
 * The stickers in this material, baked a few at a time: in the page's quiet moments, or, once `urgent` (it's been
 * picked), in every frame.
 */
export function sheetFor(material: SheetMaterial, urgent = false): Promise<SheetStickers> {
  const ready = done.get(material)
  if (ready) return Promise.resolve(ready)
  const running = jobs.get(material)
  if (running) {
    running.urgent ||= urgent
    return running.sheet
  }
  const job: Job = { sheet: null!, urgent }
  job.sheet = (async () => {
    // A sticker baked before its font or the paper's scans arrive stays wrong.
    await Promise.all([loadFonts(), loadTextures()])
    const look = lookOf(material)
    const made = stickersOf(STICKER_WORDS.phrase)
    const queue = [...made.text, ...made.image]
    const baked: Baked[] = []
    while (baked.length < queue.length) {
      const slot = await (job.urgent ? frame() : idle())
      // At least one each time; more while the time lasts.
      do {
        const [s, text] = queue[baked.length]
        baked.push(bakeFor(s, text, look, K_SHEET, 0))
      } while (baked.length < queue.length && slot.timeRemaining() > 4)
    }
    const stickers = { text: baked.slice(0, made.text.length), image: baked.slice(made.text.length) }
    done.set(material, stickers)
    jobs.delete(material)
    return stickers
  })()
  jobs.set(material, job)
  return job.sheet
}
