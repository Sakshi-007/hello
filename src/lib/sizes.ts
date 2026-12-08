import type { Settings } from './types'

/**
 * A video's sizes (N14, 228:1164 rows 2 and 3): the size switch over the film shows them, the "+" beside it adds one
 * from the menu, and a size's × (on hover) takes it away. Her comments: "no custom size", and "you can remove any,
 * you can add any, you can just not remove the last one. When everything is added the plus button gets disabled."
 *
 * Seven in all. A video starts with the first four on; the menu offers whatever isn't on, in this order. The switch
 * keeps the order they were added in (an added size joins its end). Ids are FORMATS' (types.ts), so each size is
 * also what Export makes.
 */
export const ALL_SIZES = [
  { id: 'landscape', ratio: '16:9', use: 'Website' },
  { id: 'square', ratio: '1:1', use: 'Feed' },
  { id: 'vertical', ratio: '9:16', use: 'Stories' },
  { id: 'classic', ratio: '4:3', use: 'Slides' },
  { id: 'portrait', ratio: '4:5', use: 'Tall feed' },
  { id: 'tall', ratio: '2:3', use: 'Pins' },
  { id: 'cinema', ratio: '21:9', use: 'Banners' },
] as const

export type SizeDef = (typeof ALL_SIZES)[number]

/** The four a video starts with, in the switch's order (16:9 first: the editor opens on it). */
export const START_SIZES: readonly string[] = ALL_SIZES.slice(0, 4).map((s) => s.id)

export function sizeDef(id: string): SizeDef | undefined {
  return ALL_SIZES.find((s) => s.id === id)
}

/** A video's sizes as the switch shows them: only known ones, each once, never none (an older video has the four). */
export function sizesOf(sizes: readonly string[] | undefined): string[] {
  const known = [...new Set(sizes ?? [])].filter((id) => sizeDef(id))
  return known.length ? known : [...START_SIZES]
}

/** What the "+" menu offers: every size not on, in the menu's own order. */
export function sizesLeft(sizes: readonly string[] | undefined): SizeDef[] {
  const on = sizesOf(sizes)
  return ALL_SIZES.filter((s) => !on.includes(s.id))
}

/** The size the stage shows: the one picked if it's on, else the first (an older video's 4:5, or one just taken away). */
export function shownSize(previewFormat: string, sizes: readonly string[] | undefined): string {
  const on = sizesOf(sizes)
  return on.includes(previewFormat) ? previewFormat : on[0]
}

/**
 * A size added from the menu: it joins the end of the switch, it's picked (S2: "4:5 added and picked"), and it joins
 * Export (its tick, `formats`).
 */
export function addSize(s: Settings, id: string): Settings {
  const on = sizesOf(s.sizes)
  if (on.includes(id) || !sizeDef(id)) return s
  return {
    ...s,
    sizes: [...on, id],
    previewFormat: id,
    formats: s.formats.includes(id) ? s.formats : [...s.formats, id],
  }
}

/**
 * The size shown once `id` is taken away from `on`: the one shown stays, unless it's the one going; then the one to
 * its left, or the new first one (her notes, not drawn). The switch says it ("4:5 removed. 1:1 shown.") from this too.
 */
export function shownAfterRemove(on: readonly string[], shown: string, id: string): string {
  if (shown !== id) return shown
  const rest = on.filter((x) => x !== id)
  return rest[Math.max(0, on.indexOf(id) - 1)]
}

/**
 * A size taken away with its ×: never the last one (S6). It leaves Export too. Its Size (logoSizes) is kept, so
 * adding it back brings it back as it was.
 */
export function removeSize(s: Settings, id: string): Settings {
  const on = sizesOf(s.sizes)
  if (!on.includes(id) || on.length <= 1) return s
  return {
    ...s,
    sizes: on.filter((x) => x !== id),
    previewFormat: shownAfterRemove(on, shownSize(s.previewFormat, on), id),
    formats: s.formats.filter((x) => x !== id),
  }
}
