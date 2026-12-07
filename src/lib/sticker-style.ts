import type { Material } from '../stickers/designs'

/**
 * The Stickers group (T10, Figma 188:1211): what every sticker in both films is made of, and the words on
 * Recommended's "Build on top" sticker. Also the Frame name's limit (T9, 188:1143), as the fields share their parts.
 */

export type StickerStyle = 'digital' | 'paper' | 'aluminium' | 'foil'

/** The four tiles, in the Figma's order, each one of peel's materials (src/stickers). Aluminium is peel's brushed. */
export const STICKER_STYLES: { id: StickerStyle; label: string; material: Material }[] = [
  { id: 'digital', label: 'Digital', material: 'digital' },
  { id: 'paper', label: 'Paper', material: 'paper' },
  { id: 'aluminium', label: 'Aluminium', material: 'brushed' },
  { id: 'foil', label: 'Foil', material: 'foil' },
]

/** The style by id; an unknown one (an older video) is Digital, the films' own. */
export function stickerStyleOf(id: string | undefined) {
  return STICKER_STYLES.find((s) => s.id === id) ?? STICKER_STYLES[0]
}

/** Recommended's sticker in its grid says this unless it's changed (Option D's own words). */
export const STICKER_TEXT = 'Build on top'
/** The Figma's counters: "12 / 16" for the sticker, "21 / 28" for the frame's name. */
export const STICKER_TEXT_MAX = 16
export const FRAME_NAME_MAX = 28
