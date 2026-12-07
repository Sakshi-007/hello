import { loadFonts } from '../lib/fonts'
import { loadTextures } from '../stickers/bake'
import { DESIGNS, ICONS, type Look } from '../stickers/designs'
import { bakeFor, K_SHEET, layoutSheet, type Sheet, type Sticker } from '../stickers/scene'
import { STICKER_WORDS } from './words'

/**
 * The sticker sheet's four materials, each laid out once by the sticker code (scene.ts `layoutSheet`) and kept, so
 * going back to one is instant.
 *
 * Laying a sheet out bakes its 24 stickers, about 300 ms in one go (measured 7 Dec, headless): long enough to freeze
 * the switch and the light. So the stickers are baked a few at a time first, and the sheet is laid out from them once
 * they're all there. A material that's been picked is baked in every frame, a little at a time (8 ms of each), while
 * the last sheet sweeps on, so it comes in about half a second later; one warmed ahead only in the page's quiet
 * moments. A material is about 26 MB of canvases, so only Digital, the one the sheet opens on, is warmed before it's
 * asked for (the page does it once its first film is up); the rest when they're picked.
 */

export type SheetMaterial = keyof typeof STICKER_WORDS.materials

export const lookOf = (material: SheetMaterial): Look => ({ face: 'shantell', material })

const laid = new Map<SheetMaterial, Sheet>()

/** The sheet in this material, if it's laid out already. */
export const sheetNow = (material: SheetMaterial): Sheet | null => laid.get(material) ?? null

/**
 * Its stickers as `layoutSheet` makes them (every design for each word, then the extras), so each can be baked on its
 * own ahead of it. Should scene.ts ever make them differently, `layoutSheet` bakes whatever is missing itself: slower,
 * never wrong.
 */
function stickersOf(words: string[]): [Sticker, string][] {
  return [
    ...words.flatMap((text, i) =>
      DESIGNS.map((d, j): [Sticker, string] => [{ id: `s${i}-${d.id}`, word: i, design: d.id, rot: 0, seed: 100 + i * 10 + j }, text]),
    ),
    ...ICONS.map((d, j): [Sticker, string] => [{ id: `s3-${d.id}`, design: d.id, rot: 0, seed: 200 + j }, '']),
  ]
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
  sheet: Promise<Sheet>
  /** Picked, so someone is waiting: baked in every frame, not only when the page is quiet. */
  urgent: boolean
}

const jobs = new Map<SheetMaterial, Job>()

/**
 * The sheet in this material, its stickers baked a few at a time: in the page's quiet moments, or, once `urgent`
 * (it's been picked), in every frame.
 */
export function sheetFor(material: SheetMaterial, urgent = false): Promise<Sheet> {
  const done = laid.get(material)
  if (done) return Promise.resolve(done)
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
    const queue = stickersOf([STICKER_WORDS.phrase])
    while (queue.length) {
      const slot = await (job.urgent ? frame() : idle())
      // At least one each time; more while the time lasts.
      do {
        const [s, text] = queue.shift()!
        bakeFor(s, text, look, K_SHEET, 0)
      } while (queue.length && slot.timeRemaining() > 4)
    }
    const sheet = layoutSheet([STICKER_WORDS.phrase], look)
    laid.set(material, sheet)
    jobs.delete(material)
    return sheet
  })()
  jobs.set(material, job)
  return job.sheet
}
