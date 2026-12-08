import { cursor, shuffle, type Ctx } from '../lab/kit'
import { loadFonts } from '../lib/fonts'
import { drawSticker, loadTextures, type Baked, type Light, type Pose } from '../stickers/bake'
import { colours, design, DESIGNS, icon, ICONS, typeOf, type DesignId, type IconId, type Look } from '../stickers/designs'
import { bakeFor, K_SHEET, type Sticker } from '../stickers/scene'
import * as frozen from './unchosen/bake'
import { type LightPlay } from './unchosen/materials'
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
 *
 * Her next ask (7 Dec): a fifth choice, Others, for the materials she tried and didn't choose, each under its name with
 * four stickers picked at random. Shiny is still in the sticker lab, so it's baked by the lab's code; the eight she
 * took out of it (f6751e9) are baked by a frozen copy of the code as it was before (unchosen/), the only place they
 * still exist.
 */

export type SheetMaterial = keyof typeof STICKER_WORDS.materials
/** What the switch can show: one of the four materials, or the materials not chosen. */
export type SheetView = SheetMaterial | 'others'

const lookOf = (material: SheetMaterial): Look => ({ face: 'shantell', material })

/** A sticker, baked, holding the code that draws it: the lab's, or the frozen copy's for a material taken out of it. */
export interface SheetSticker {
  /** Its die-cut, across and down, in the sheet's own pixels (the bake pads it for the shadows). */
  w: number
  h: number
  draw(ctx: Ctx, pose: Pose, light: Light, unit: number, relight: boolean): void
}

/** One of the sheet's groups: a name row, then its stickers, four to a row. */
export interface SheetGroup {
  id: string
  name: string
  stickers: SheetSticker[]
}

const done = new Map<SheetView, SheetGroup[]>()

/** The sheet in this view, if it's baked already. */
export const sheetNow = (view: SheetView): SheetGroup[] | null => done.get(view) ?? null

type Made = [Sticker, string]

/**
 * The stickers, made as scene.ts `layoutSheet` makes them for /stickers (the same ids and seeds), so each looks as it
 * does there: every design for the phrase, then the extras.
 */
function stickersOf(phrase: string): { text: Made[]; image: Made[] } {
  return {
    text: DESIGNS.map((d, j): Made => [{ id: `s0-${d.id}`, word: 0, design: d.id, rot: 0, seed: 100 + j }, phrase]),
    image: ICONS.map((d, j): Made => [{ id: `s3-${d.id}`, design: d.id, rot: 0, seed: 200 + j }, '']),
  }
}

const cutOf = (b: { w: number; h: number; shadows: { pad: number }[] }) => [b.w - 2 * b.shadows[0].pad, b.h - 2 * b.shadows[0].pad]

/** Baked by the sticker lab's own code. */
function lab(s: Sticker, text: string, look: Look): SheetSticker {
  const b: Baked = bakeFor(s, text, look, K_SHEET, 0)
  const [w, h] = cutOf(b)
  return { w, h, draw: (ctx, pose, light, unit, relight) => drawSticker(ctx, b, pose, light, unit, relight) }
}

/* ---------------------------------------------------------------- the materials not chosen */

type Unchosen = 'shiny' | Exclude<LightPlay, SheetMaterial>
const UNCHOSEN = Object.keys(STICKER_WORDS.others.materials) as Unchosen[]

/**
 * In the frozen copy's code, as scene.ts `bakeFor` did it then: the same colours, type and seeds, lit from the top left.
 * Lenticular holds a second picture for the crossed cursors, as the lab drew it then (designs.ts, 5c7873b): the two
 * have swapped places.
 */
function frozenBake(s: Sticker, text: string, material: Exclude<Unchosen, 'shiny'>): SheetSticker {
  const c = colours({ face: 'shantell', material: 'digital' })
  let art: frozen.Art = s.word === undefined ? icon(s.design as IconId, c) : design(s.design as DesignId, text, typeOf('shantell'), c)
  if (s.design === 'cursors') {
    const u = 3.6
    art = {
      ...art,
      drawB(ctx) {
        cursor(ctx, 6, 0, u, c.ink)
        cursor(ctx, 50, 40, u, c.blue)
      },
    }
  }
  const b = frozen.bake(art, { k: K_SHEET, material, colours: c, rot: 0, seed: s.seed, at: -1 })
  const [w, h] = cutOf(b)
  return { w, h, draw: (ctx, pose, light, unit, relight) => frozen.drawSticker(ctx, b, pose, light, unit, relight) }
}

/** A small seeded random, so the pick is the same on every visit. */
function shuffled<T>(list: T[], seed: number): T[] {
  let x = seed
  return shuffle(list, () => ((x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296)
}

/**
 * Four stickers for each material, at random: all 24 dealt out once across the first six, then a second deal for the
 * rest, so every sticker shows somewhere and none twice in a row of four. Lenticular always gets the crossed cursors,
 * the one sticker the lab gave a second picture.
 */
function dealOthers(made: Made[]): Made[][] {
  const deck = [...shuffled(made, 7), ...shuffled(made, 11)]
  const rows = UNCHOSEN.map((_, i) => deck.slice(i * 4, i * 4 + 4))
  const lent = rows[UNCHOSEN.indexOf('lenticular')]
  if (!lent.some(([s]) => s.design === 'cursors')) lent[0] = made.find(([s]) => s.design === 'cursors')!
  return rows
}

/* ---------------------------------------------------------------- baking */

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
  sheet: Promise<SheetGroup[]>
  /** Picked, so someone is waiting: baked in every frame, not only when the page is quiet. */
  urgent: boolean
}

const jobs = new Map<SheetView, Job>()

/** What to bake for a view, group by group: each sticker as a call that bakes it. */
function plan(view: SheetView): { id: string; name: string; bakes: (() => SheetSticker)[] }[] {
  const made = stickersOf(STICKER_WORDS.phrase)
  if (view !== 'others') {
    const look = lookOf(view)
    return (['text', 'image'] as const).map((id) => ({
      id,
      name: STICKER_WORDS.groups[id],
      bakes: made[id].map(([s, text]) => () => lab(s, text, look)),
    }))
  }
  const rows = dealOthers([...made.text, ...made.image])
  return UNCHOSEN.map((m, i) => ({
    id: m,
    name: STICKER_WORDS.others.materials[m],
    bakes: rows[i].map(([s, text]) => () =>
      m === 'shiny' ? lab(s, text, { face: 'shantell', material: 'shiny' }) : frozenBake(s, text, m),
    ),
  }))
}

/**
 * The sheet in this view, baked a few stickers at a time: in the page's quiet moments, or, once `urgent` (it's been
 * picked), in every frame.
 */
export function sheetFor(view: SheetView, urgent = false): Promise<SheetGroup[]> {
  const ready = done.get(view)
  if (ready) return Promise.resolve(ready)
  const running = jobs.get(view)
  if (running) {
    running.urgent ||= urgent
    return running.sheet
  }
  const job: Job = { sheet: null!, urgent }
  job.sheet = (async () => {
    try {
      // A sticker baked before its font or the paper's scans arrive stays wrong (the frozen copy keeps its own scans).
      await Promise.all([loadFonts(), loadTextures(), view === 'others' ? frozen.loadTextures() : null])
      const groups = plan(view)
      const queue = groups.flatMap((g) => g.bakes)
      const baked: SheetSticker[] = []
      while (baked.length < queue.length) {
        const slot = await (job.urgent ? frame() : idle())
        // At least one each time; more while the time lasts.
        do baked.push(queue[baked.length]())
        while (baked.length < queue.length && slot.timeRemaining() > 4)
      }
      let at = 0
      const sheet = groups.map((g) => ({ id: g.id, name: g.name, stickers: baked.slice(at, (at += g.bakes.length)) }))
      done.set(view, sheet)
      return sheet
    } finally {
      // Done or failed, the job goes: a failure isn't kept, so the next ask bakes it again.
      jobs.delete(view)
    }
  })()
  jobs.set(view, job)
  return job.sheet
}

/**
 * No one is waiting for this view any more (another material was picked): its bake goes back to the page's quiet
 * moments, so passing through the materials bakes only the one on screen in every frame.
 */
export function unhurried(view: SheetView) {
  const running = jobs.get(view)
  if (running) running.urgent = false
}
