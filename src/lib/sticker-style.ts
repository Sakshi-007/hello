import type { Material } from '../stickers/designs'

/**
 * The Stickers group (T10, Figma 188:1211): what every sticker in both films is made of. Also the Frame name's limit
 * (T9, 188:1143), as the fields share their parts.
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

/** The Figma's counter for the frame's name: "21 / 28". (The sticker's text, and its 16, went in N9a.) */
export const FRAME_NAME_MAX = 28
