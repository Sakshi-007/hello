/**
 * The films' slots: for each film, the moments where an edit is best seen. Opening a group in the panel, or putting
 * focus in one of its controls, pauses the film and jumps to that group's slot, so a change is always seen as it's
 * made (her interaction notes, 7 Dec: "Editor interaction prompt (latest)", sections 1 and 4). Pressing play hides
 * every handle and plays on from there.
 *
 * The simple version, from her cut list: one fixed moment per group, no "nearest frame where it shows".
 *
 * Each was picked from a contact sheet of the film every quarter second (Google's logo), at a moment when what the
 * group changes is on screen and at rest. Since N12 the player's track marks each group's slot, so no two groups
 * share a moment (her drawing, 307:1600, and her answer for Lite, 7 Dec, late night):
 * - Recommended (Option D, 9 s): the canvas settles into the stay from about 7.4 s, everyone at rest round the
 *   logo in its frame, until the close at about 8.6 s. The logo is never alone on the canvas (the welcome sticker
 *   is on it until Noor moves it out), so the logo, the frame's name and the cursors all land in the stay, spread
 *   through it: 7.5, 7.9 and 8.3 s. The "Build on top" sticker is only in the grid at the start: 2.0 s, the 3 × 2
 *   grid at rest.
 * - Lite (Selection, 8 s): the logo alone on tldraw's canvas at 2.5 s; the frame Kofi drew, its name on it,
 *   before the sticker comes, at 4.5 s; the welcome has landed by 6.25 s and everyone is at rest until the close
 *   starts at about 7.2 s: the sticker at 6.5 s, the cursors at 7.0 s.
 * The extra sticker (T11) goes on the canvas: its slot is the stay for now, until she places it. It has no mark.
 */

/** What a slot shows: the panel's groups by their ids (Panel.tsx), and the extra sticker (T11). */
export type SlotId = 'logo' | 'frame-name' | 'stickers' | 'cursors' | 'extra-sticker'

export interface Slot {
  id: SlotId
  /** When, in seconds from the film's start. */
  at: number
  /** What's seen there, in a few words (for her). */
  shows: string
}

/** By film id (films.ts). */
export const SLOTS: Record<string, Slot[]> = {
  'figma-d': [
    { id: 'stickers', at: 2.0, shows: 'the grid at rest, "Build on top" in it' },
    { id: 'logo', at: 7.5, shows: 'the stay: their logo in its frame' },
    { id: 'frame-name', at: 7.9, shows: 'the stay: the frame and its name' },
    { id: 'cursors', at: 8.3, shows: 'the stay: all three cursors at rest' },
    { id: 'extra-sticker', at: 7.75, shows: 'the stay (until the extra sticker is placed)' },
  ],
  selection: [
    { id: 'logo', at: 2.5, shows: 'their logo alone on the canvas' },
    { id: 'frame-name', at: 4.5, shows: 'the frame and its name, before the sticker' },
    { id: 'stickers', at: 6.5, shows: 'the welcome sticker, placed' },
    { id: 'cursors', at: 7.0, shows: 'all three cursors at rest' },
    { id: 'extra-sticker', at: 6.75, shows: 'the stay (until the extra sticker is placed)' },
  ],
}

/** The film's slot for a group, if it has one. */
export function slotOf(filmId: string, id: string): Slot | undefined {
  return SLOTS[filmId]?.find((s) => s.id === id)
}
