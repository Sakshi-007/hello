import type { Sticker } from '../stickers/scene'

/**
 * The stickers that can change (N9, the sticker handoff, Figma 347:1164 §1): one list the films, the panel and (N9c) the
 * docked shelf on the film all read, so a pick in one shows in the others at once.
 *
 * Every sticker that can change is a **slot**: its place in the film, its moment, and its **shelf**, the stickers
 * made for that place. Recommended (2.0 s, the grid at rest) has three: its yellow, blue and grey tiles. Lite has none
 * (its extra sticker, N9b, was dropped: her call, 7 Dec night). Kofi's scribble and "Welcome to tldraw" are locked and
 * never listed.
 *
 * The pictures are peel's stickers (Figma page 1, Frame 5, Digital), drawn by peel's renderer in the video's Sticker
 * style. The word stickers' words are placeholders: marketing writes the real ones.
 */

/** One sticker on a shelf. */
export interface ShelfItem {
  id: string
  /** As the panel names it (her handoff's names). */
  name: string
  /** Peel's sticker: a picture (no `word`), or a word sticker's design with `text` on it. */
  sticker: Sticker
  text?: string
}

/** A place in a film whose sticker can change. */
export interface StickerSlot {
  id: string
  /** The film it's in (films.ts, by id). */
  film: string
  /** Where it is, for a screen reader: the panel's row shows only the pick's name ("Yellow tile"). */
  place: string
  /** The tile it sits on, for its thumbnail and its shelf's tiles (G2). Word stickers sit on the panel's grey (W2). */
  tile: string
  /** Pictures, or ready-made word stickers: their shelf tiles differ (G2, W2). */
  kind: 'picture' | 'word'
  /** The shelf, the start first. */
  shelf: ShelfItem[]
  /** What it shows until it's changed; null = nothing. */
  start: string | null
}

const pic = (id: string, name: string, design: Sticker['design'], seed: number): ShelfItem => ({
  id,
  name,
  sticker: { id: `slot-${id}`, design, rot: 0, seed },
})
const words = (id: string, text: string, design: Sticker['design'], seed: number): ShelfItem => ({
  id,
  name: text,
  text,
  sticker: { id: `slot-${id}`, word: 0, design, rot: 0, seed },
})

/** The yellow tile's: tldraw's sticky yellow (Option D's YELLOW). The starts keep the films' own seeds, so the film
 * looks as it did until something's picked. */
export const SLOT_YELLOW = '#fce19c'
/** The blue tile's: tldraw's blue sticky note (Option D's hand blue, her pick). */
export const SLOT_BLUE = '#8aa3ff'
/** The grey tile's: tldraw's canvas (TL.canvas). */
export const SLOT_GREY = '#f9fafb'

export const STICKER_SLOTS: StickerSlot[] = [
  {
    id: 'select',
    film: 'figma-d',
    place: 'Yellow tile',
    tile: SLOT_YELLOW,
    kind: 'picture',
    start: 'pointer',
    shelf: [pic('pointer', 'Select tool', 'pointer', 3), pic('pen', 'Pen', 'pen', 11), pic('doodle', 'Drawn star', 'doodle', 13)],
  },
  {
    id: 'hand',
    film: 'figma-d',
    place: 'Blue tile',
    tile: SLOT_BLUE,
    kind: 'picture',
    start: 'hand',
    shelf: [pic('hand', 'Hand', 'hand', 7), pic('cursors', 'Collaborators', 'cursors', 17), pic('sdk', 'SDK', 'sdk', 19)],
  },
  {
    id: 'build',
    film: 'figma-d',
    place: 'Grey tile',
    tile: SLOT_GREY,
    kind: 'word',
    start: 'note',
    shelf: [
      words('note', 'Build on top', 'note', 5),
      words('ship', 'Ship it', 'badge', 23),
      words('map', 'Map it out', 'cloud', 29),
      words('plan', 'Plan together', 'cursor', 31),
      words('collab', 'Collaborate', 'circled', 37),
      words('sketch', 'Sketch it', 'cloud', 41),
    ],
  },
]

/** A film's slots, in the panel's order. */
export function slotsOf(filmId: string): StickerSlot[] {
  return STICKER_SLOTS.filter((s) => s.film === filmId)
}

/** Picks by slot id: a shelf item's id. A slot not in it shows its start. */
export type StickerPicks = Record<string, string>

/** What a slot shows: its pick if that's on its shelf, else its start (null: nothing). */
export function pickOf(slot: StickerSlot, picks: StickerPicks | undefined): ShelfItem | null {
  const id = picks?.[slot.id]
  return slot.shelf.find((s) => s.id === id) ?? slot.shelf.find((s) => s.id === slot.start) ?? null
}

/** The slot by id, in any film. */
export function slotById(id: string): StickerSlot | undefined {
  return STICKER_SLOTS.find((s) => s.id === id)
}

/** Any slot of the film off its start. */
export function picksChanged(filmId: string, picks: StickerPicks | undefined): boolean {
  return slotsOf(filmId).some((s) => (pickOf(s, picks)?.id ?? null) !== s.start)
}

/** The picks with the film's slots back on their starts (the Stickers group's Reset): the other film's stay. */
export function picksReset(filmId: string, picks: StickerPicks | undefined): StickerPicks {
  const out = { ...picks }
  for (const s of slotsOf(filmId)) delete out[s.id]
  return out
}
