import { BEHIND_THE_SCENES, FILMS, filmSeconds, type Film } from '../lib/films'
import { CROP } from '../tool/FilmLoop'
import { FILM_WORDS, GROUP_WORDS, SHEET_WORDS, type TABS } from './words'

/**
 * The rail's cards (V3; rails of 216:1165, 216:1206, 216:1268, 228:1213), tab by tab and group by group: Selected in
 * the Figma's order, Behind the scenes' groups in hers (8 Dec): What's next, Not chosen, Made on the way. A card is a
 * film (its loop, drawn by the films' own code) or a sheet (a picture of its top).
 * One card is picked at a time across both tabs, and its id is what the page remembers.
 */

export type Tab = keyof typeof TABS
export type SheetId = keyof typeof SHEET_WORDS

export type Card =
  | {
      kind: 'film'
      /** The film's id, as in films.ts and the lab (`/lab?d=<id>`). */
      id: string
      name: string
      film: Film
      /** The moment the card rests on, 0 to 1 of the film (FilmLoop's `from`). */
      from: number
      /** How much closer than the whole frame (FilmLoop's `crop`). */
      crop: number
      /** Recommended's star (as on the editor's Style card). */
      badge?: boolean
    }
  | {
      kind: 'sheet'
      id: SheetId
      name: string
      /**
       * The card's picture, shown at 288 × 162 (rail A): for the sticker sheet a still of its top, 560 × 316 (made for
       * V3's 280 × 158 cards); for the art direction the first napkin photo, cropped, 576 × 324.
       */
      picture: string
    }

export interface CardGroup {
  id: string
  /** The group's header (48 tall); Selected's one group has none. */
  header?: string
  cards: Card[]
}

const filmCard = (film: Film, from: number, crop: number, badge = false): Card => ({
  kind: 'film',
  id: film.id,
  name: FILM_WORDS[film.id]?.title ?? film.label,
  film,
  from,
  crop,
  badge,
})

const behind = (id: string) => BEHIND_THE_SCENES.find((f) => f.id === id)!

/** A card resting `seconds` into its film. */
const restingAt = (film: Film, seconds: number, crop: number) => filmCard(film, seconds / filmSeconds(film), crop)

const sheetCard = (id: SheetId, picture: string): Card => ({ kind: 'sheet', id, name: SHEET_WORDS[id].title, picture })

export const RAIL: Record<Tab, CardGroup[]> = {
  selected: [
    {
      id: 'selected',
      cards: [
        // The editor's two Style cards, bigger: the same 1.6× closer crop and the same moments (Panel.tsx STYLES: her
        // Figma stills, 3.8 s of 9 and 5.8 s of 8). Their names say "loop (closer crop, 1.6×)" in the Figma.
        filmCard(FILMS[0], 0.42, CROP, true),
        filmCard(FILMS[1], 0.73, CROP),
      ],
    },
  ],
  behind: [
    {
      id: 'whats-next',
      header: GROUP_WORDS.whatsNext,
      // The sheet's first napkin sketch (08-napkin, Marcus Jones, credited on the sheet), her pick (7 Dec) over V5's
      // capture of the sheet's top, which was mostly its heading. Cropped from the Cosmos original (1080 × 1341) to a
      // 16:9 band round the sketch (y 453 to 1061), saved at 576 × 324 (2x the picture), WebP 90. Before V5 it was the
      // Figma's still, an open-licence napkin sketch, gone with the open-licence set. Her vision doesn't change it.
      cards: [sheetCard('art-direction', '/videos/cards/art-direction.webp')],
    },
    {
      id: 'not-chosen',
      header: GROUP_WORDS.notChosen,
      // The whole frame, as the Figma's pictures for these three are (whole 1920 × 1080 frames). Each rests on its
      // main part (Sakshi, 7 Dec):
      cards: [
        // the colour: the mark selected on her noisy blue, a hard cut held from 0.61 to 0.99 s, so its middle;
        restingAt(behind('snap'), 0.8, 1),
        // the split view: the logo on the dark half, tldraw's empty canvas beside it, held from 7.75 s through the
        // loop to 0.12 s, so the film's first frame;
        restingAt(behind('pull'), 0, 1),
        // her moment, "at 1.4, where alignment lines are forming": the red line from the mark's tile to the cursor's.
        restingAt(behind('rec-b'), 1.4, 1),
      ],
    },
    {
      id: 'made-on-the-way',
      header: GROUP_WORDS.madeOnTheWay,
      // The sheet's own top (V4): the page's sheet as it opens (Digital, the light held at the top left by reduced
      // motion), its top 880 × 497 captured at 560 × 316 (DevTools screenshot, clip scale 0.318 at 2x, WebP 90), so
      // the card needs no baking. Capture it again if the sheet changes.
      cards: [sheetCard('sticker-sheet', '/videos/cards/sticker-sheet.webp')],
    },
  ],
}

const ALL: [Tab, Card][] = (Object.keys(RAIL) as Tab[]).flatMap((tab) =>
  RAIL[tab].flatMap((g) => g.cards.map((c): [Tab, Card] => [tab, c])),
)

/** The card with this id, or nothing. */
export function cardOf(id: string): Card | undefined {
  return ALL.find(([, c]) => c.id === id)?.[1]
}

/** Which group a card is in. */
export function groupOf(id: string): string | undefined {
  return (Object.values(RAIL) as CardGroup[][]).flat().find((g) => g.cards.some((c) => c.id === id))?.id
}

/** Which tab a card is in. */
export function tabOf(id: string): Tab {
  return ALL.find(([, c]) => c.id === id)?.[0] ?? 'selected'
}

/** Every film the page plays, in the rail's order. */
export const RAIL_FILMS: Film[] = ALL.flatMap(([, c]) => (c.kind === 'film' ? [c.film] : []))
