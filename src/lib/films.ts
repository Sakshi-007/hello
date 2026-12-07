import { optionD } from '../lab/directions/option-d'
import { pull } from '../lab/directions/pull'
import { recommendedB } from '../lab/directions/recommended-b'
import { selection } from '../lab/directions/selection'
import { snap } from '../lab/directions/snap'
import { loopSeconds, type Direction } from '../lab/kit'
import { FPS } from './types'

/**
 * The films the tool makes: the lab's "Final" two, each at the take Sakshi picked.
 *
 * Connect, don't copy: the tool draws with the lab's own code, so a fix made in the lab is a
 * fix in the tool, and the tool's preview and export are the frames she approved in the lab.
 * Their sliders stay at their defaults, which are her settings.
 */
export interface Film {
  /** The lab's direction id, so `/lab?d=<id>` opens the same film. */
  id: string
  /** Its short name, as the lab's title starts ("Snap open: …" → "Snap open"). */
  label: string
  direction: Direction
  /** The take she picked, in the lab's list of variants. */
  variant: number
  /** It has the "Build on top" sticker, so the Stickers group offers its text (T10). */
  stickerText?: boolean
}

const film = (direction: Direction, variant = 0, more: Partial<Film> = {}): Film => ({
  id: direction.id,
  label: direction.title.split(':')[0].trim(),
  direction,
  variant,
  ...more,
})

/** 7 Dec night: she kept two, "we are only going with 3 and 5". */
export const FILMS: Film[] = [
  film(optionD, 0, { stickerText: true }), // Recommended (Option D): three people, three things, the hand on tldraw's sticky-note blue (her pick, 7 Dec)
  film(selection), // Selection: opens into tldraw (take 0)
]

/**
 * The films she didn't choose, for the Behind the scenes page (an unchosen film playing, with
 * why it was dropped). The tool doesn't offer them; they're kept so that page can play them.
 */
export const BEHIND_THE_SCENES: Film[] = [
  film(snap), // Snap open
  film(pull), // Pull it in
  film(recommendedB), // Recommended B: the tiles moved in tldraw
]

export const DEFAULT_FILM = FILMS[0].id

/** The film by id; an unknown id (an older project, a film since removed) gets the first. */
export function filmOf(id: string | undefined): Film {
  return FILMS.find((f) => f.id === id) ?? FILMS[0]
}

/** How long the film's loop is, in seconds (Selection is 8; Option D is 9). */
export function filmSeconds(f: Film): number {
  return loopSeconds(f.direction, f.variant)
}

/** How many frames an export of the film has. */
export function filmFrames(f: Film): number {
  return Math.round(filmSeconds(f) * FPS)
}
