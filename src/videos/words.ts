/**
 * Every word on the Videos page, in one place, so Sakshi can change any of them here. Where her words aren't written
 * yet, a bracketed placeholder stands in (the Figma's own, "[Why it was dropped, in your words]").
 *
 * Keyed by the lab's film id (films.ts), so each film finds its title and the text under it.
 */

export interface FilmWords {
  /** The name on its card and over its text (Semibold 16). */
  title: string
  /** The few lines under the film (Regular 13). */
  text: string
}

export const FILM_WORDS: Record<string, FilmWords> = {
  // Selected: the two the tool makes.
  'figma-d': {
    title: 'Recommended',
    // Claude's draft from her Option D notes (the Figma's text, 238:1190).
    text: 'Three people make one welcome together on tldraw’s canvas: one sticks it on, one moves it, one draws the frame round their logo.',
  },
  selection: {
    title: 'Calm',
    text: '[What Calm is, in your words]',
  },
  // Behind the scenes · Not chosen.
  snap: {
    title: 'Snap open',
    text: '[Why it was dropped, in your words]',
  },
  pull: {
    title: 'Pull it in',
    text: '[Why it was dropped, in your words]',
  },
  'rec-b': {
    title: 'Recommended B',
    text: '[Why it was dropped, in your words]',
  },
}

/** The rail's two tabs. */
export const TABS = {
  selected: 'Selected',
  behind: 'Behind the scenes',
}

/** The headers of Behind the scenes' three groups (228:1243, 228:1260, 228:1269). Selected's one group has none. */
export const GROUP_WORDS = {
  notChosen: 'Not chosen',
  madeOnTheWay: 'Made on the way',
  whatsNext: 'What’s next',
}

/** The two sheets: the name on each card, and what the stage says until the sheet is built (V4, V5). */
export const SHEET_WORDS = {
  'sticker-sheet': { title: 'Sticker sheet', soon: '[The sticker sheet comes in V4]' },
  'art-direction': { title: 'Art direction', soon: '[The art direction comes in V5]' },
}

/** The logo switcher (238:1167): the grey word on its button, and the menu's name for screen readers. */
export const LOGO_WORDS = {
  button: 'Logo',
  menu: 'Sample logos',
}
