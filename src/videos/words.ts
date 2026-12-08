/**
 * Every word on the Videos page, in one place, so Sakshi can change any of them here. Where her words aren't written
 * yet, a bracketed placeholder stands in (the Figma's own, e.g. "[Why it was dropped, in your words]").
 *
 * Keyed by the lab's film id (films.ts), so each film finds its title and the text under it.
 */

import type { StageName } from './StageLine'

export interface FilmWords {
  /** The name on its card and over its text (Semibold 16). */
  title: string
  /** The few lines under the film (Regular 13). */
  text: string
  /** A dropped film's: the stage it got to before it was dropped, drawn as the stage line under its text (V5b). */
  stoppedAt?: StageName
}

export const FILM_WORDS: Record<string, FilmWords> = {
  // Selected: the two the tool makes.
  'figma-d': {
    title: 'Recommended',
    // Her words (7 Dec, Notion "Art Direction Polish", locked, as written), in place of Claude's draft.
    text: 'It opens and closes on tldraw, so the brand frames the whole video. The customer’s logo appears in the first half second, on its own brand colour. That’s the hook: people see who tldraw is now working with, so they don’t scroll past. When the welcome sticker drops, that colour block turns into a canvas, and as you zoom in you see it was a tldraw canvas all along.',
  },
  // Calm is now Lite (her name, 7 Dec: "it is a bit light, a lighter version of the same thing"). The tool's own Style
  // card still says Calm (src/tool/Panel.tsx, inkwell's).
  selection: {
    title: 'Lite',
    // Her words (7 Dec, locked, as written).
    text: 'The same story with less going on. The logo still lands in the first half second, and the whole thing plays as one piece in 8 seconds, as the brief asked. The motion comes from the canvas’s own selection handles, so the tool itself does the reveal.',
  },
  // Behind the scenes · Not chosen. Her final copy and names (7 Dec, Notion "Art Direction Polish", "use as written"):
  // Snap open is now "A splash of colour", Recommended B "Canvas in canvas"; Pull it in keeps its name.
  // `stoppedAt`: hers (7 Dec): A splash of colour and Canvas in canvas at Timing, Pull it in at Blocking.
  // A splash of colour's "Nothing wrong with the idea or the motion" is "Nothing wrong with the video" (her edit, 8 Dec).
  snap: {
    title: 'A splash of colour',
    text: 'The only cut with colour in it, made to see how it would look. Nothing wrong with the video, but the others were stronger, and for a brand that barely uses colour, this was the one to let go.',
    stoppedAt: 'Timing',
  },
  pull: {
    title: 'Pull it in',
    text: 'A Mac screen where the logo gets pulled into tldraw, acting out exactly what’s happening: a customer coming into tldraw to build on top of it. I liked that the motion tells the story, but visually it felt too simple, and the selected ones were stronger.',
    stoppedAt: 'Blocking',
  },
  'rec-b': {
    title: 'Canvas in canvas',
    text: 'A nod to tldraw’s canvas-in-canvas feature: the black screen is one canvas, and you zoom into another one inside it. The movement felt native to the tool, but in 8 seconds it was too much at once. It could work in a 12-second cut with more room to breathe.',
    stoppedAt: 'Timing',
  },
  // Behind the scenes · Not chosen, two more (her call, 8 Dec): ideas 1 and 2 of the "quill" session, drawn on a
  // canvas, dropped 6 Dec, shown as the videos saved then (her picks: round 4 of each, B and H). Titles, texts and
  // stages are Claude's drafts (8 Dec), from her words when she dropped them; hers to change.
  // Idea 1 stopped at Sketch: four rounds, and the drawing itself never came right. Idea 2 at Timing: its last round
  // was tuning the mask's spring.
  'idea-guides': {
    title: 'Built on guides',
    text: 'The logo drawn the way a designer constructs one: lines, circles and a grid laid over it with tldraw’s own shapes, then a zoom out to the welcome. I liked showing the craft behind a logo, but every logo is built differently, so the guides never sat on the letters, and it ended up nowhere close to what I had in mind.',
    stoppedAt: 'Sketch',
  },
  'idea-canvas': {
    title: 'A canvas full of work',
    text: 'A tldraw canvas full of what teams make on it, notes, charts, slides and tables. tldraw’s hand drags it along, and it closes into a window on black around the logo. It showed everything people build on tldraw, but it was too busy: too much on the canvas, and too much movement.',
    stoppedAt: 'Timing',
  },
}

/**
 * A saved video's switches (the two ideas above): locked, as the video was saved (her call, 8 Dec: lock them rather
 * than make the video again for every logo and size). The one note shows on hovering either. Claude's words, hers to
 * change.
 */
export const SAVED_WORDS = {
  locked: 'Saved as it was when I dropped it, with Google’s logo, at 16:9.',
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

/** The two sheets: the name on each card. */
export const SHEET_WORDS = {
  'sticker-sheet': { title: 'Sticker sheet' },
  'art-direction': { title: 'Art direction' },
}

/**
 * The art direction sheet (V5; 228:1331): the words before the photos, top to bottom. Her final copy (7 Dec, Notion "Plan,
 * next steps and parked ideas", "Use the copy as written"), with the heading cut to "An art-directed cut" and nothing
 * about branding (her words, 7 Dec: "This is about just the video"). The canvases' group names, captions and credits are
 * in canvases.ts, with the photos.
 */
export const ART_WORDS = {
  label: 'What’s next',
  heading: 'An art-directed cut',
  /**
   * Her words, as written, in three paragraphs: her second and third are one since 8 Dec ("so it reads like one
   * paragraph, and then ending with one line").
   */
  body: [
    'People have always found a canvas for their work. A cave wall held a story. A chalkboard held a proof. A city wall held a voice.',
    'The canvas was never for one thing. tldraw brings that range to software. The same canvas sits under Google Stitch, Canary’s floor plans and Padlet’s classrooms. Every new customer is one more example of that. This cut would tell each announcement as part of that longer story: a new kind of work, finding its canvas.',
    'It didn’t make this round. I put my time into two styles marketing can run on their own.',
  ],
  /** The images' note: the Cosmos section's own (79:51), as the stand-in's spoke of the open-licence set. */
  note: 'Images for representation only: each belongs to its photographer and is credited under its pair. Found on Cosmos (cosmos.so); where the photographer isn’t known, the credit says where the image was found.',
  /** Before each pair's two credits. */
  photos: 'Photos:',
}

/**
 * The sticker sheet (V4). One phrase, every sticker made for it, then the extras (Sakshi, 7 Dec: "just one phrase"),
 * in Shantell Sans, with a switch at the top for the four materials the tool offers (her ask: "a long list would be a
 * bad idea but also don't want to hide"). The names are the editor's Sticker style's (Figma, round 7b).
 */
export const STICKER_WORDS = {
  /** The words on the text stickers. */
  phrase: 'Build on top',
  /** The sheet's two groups (her names, 7 Dec): the stickers with words, then the pictures (the extras). */
  groups: {
    text: 'Text stickers',
    image: 'Image stickers',
  },
  /** The switch's name for screen readers. */
  switch: 'Sticker material',
  materials: {
    digital: 'Digital',
    paper: 'Paper',
    brushed: 'Aluminium',
    foil: 'Foil',
  },
  /**
   * The switch's fifth choice (her ask, 7 Dec): the materials she tried and didn't choose, each under its name with
   * four stickers, and her line beside the switch. Named as the sticker lab named them.
   */
  others: {
    tab: 'Others',
    note: 'Other materials that I experimented with but did not choose.',
    materials: {
      shiny: 'Shiny',
      holo: 'Holographic',
      prism: 'Prismatic',
      ice: 'Cracked ice',
      glitter: 'Glitter',
      pixie: 'Pixie dust',
      chrome: 'Mirror',
      reflective: 'Reflective',
      lenticular: 'Lenticular',
    },
  },
  /** The sheet, for screen readers. */
  sheet: (material: string) => `Sticker sheet in ${material}: text stickers saying “Build on top”, then image stickers`,
  /** The materials not chosen, for screen readers. */
  othersSheet: 'Sticker sheet of the materials not chosen: Shiny, Holographic, Prismatic, Cracked ice, Glitter, Pixie dust, Mirror, Reflective and Lenticular, four stickers each',
}

/** The logo switcher (238:1167): the grey word on its button, and the menu's name for screen readers. */
export const LOGO_WORDS = {
  button: 'Logo',
  menu: 'Sample logos',
}

/**
 * The message under a desktop window (DesktopOnly.tsx), her words (7 Dec): "This is an interactive tool built for
 * desktop. Please visit it from a desktop. In the meantime you can see some video examples here", "here" leading to a
 * Google Drive of videos she'll share. Until `href` is set, "here" shows as plain text.
 */
export const DESKTOP_ONLY = {
  title: 'This is an interactive tool built for desktop.',
  text: 'Please visit it from a desktop. In the meantime you can see some video examples',
  link: 'here',
  href: '',
}

/**
 * The stage when the film can't be made ready (VideosPage.tsx LoadFailed): Claude's words (8 Dec), hers to change.
 */
export const LOAD_FAILED = {
  title: 'The video couldn’t load.',
  text: 'Something went wrong while getting it ready. Reloading the page usually fixes it.',
  button: 'Reload',
}

/** The videos side's name, in the browser tab (her name, 7 Dec: "call it project hello"). */
export const PAGE_TITLE = 'Project Hello'
