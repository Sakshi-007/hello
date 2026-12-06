import { optionD } from '../lab/directions/option-d'
import { pull } from '../lab/directions/pull'
import { selection } from '../lab/directions/selection'
import { snap } from '../lab/directions/snap'
import { loopSeconds, type Direction } from '../lab/kit'
import { FPS } from './types'

/**
 * The films the tool makes: the lab's "Final" four, each at the take Sakshi picked.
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
}

const film = (direction: Direction, variant = 0): Film => ({
  id: direction.id,
  label: direction.title.split(':')[0].trim(),
  direction,
  variant,
})

export const FILMS: Film[] = [
  film(snap), // Snap open (6 Dec: she's happy with it)
  film(pull), // Pull it in
  film(optionD), // Option D: three people, three things, the hand on tldraw's sticky-note blue (her pick, 7 Dec)
  film(selection), // Selection: opens into tldraw (take 0)
]

export const DEFAULT_FILM = FILMS[0].id

/** The film by id; an unknown id (an older project, a film since removed) gets the first. */
export function filmOf(id: string | undefined): Film {
  return FILMS.find((f) => f.id === id) ?? FILMS[0]
}

/** How long the film's loop is, in seconds (most are 8; Option D is 9). */
export function filmSeconds(f: Film): number {
  return loopSeconds(f.direction, f.variant)
}

/** How many frames an export of the film has. */
export function filmFrames(f: Film): number {
  return Math.round(filmSeconds(f) * FPS)
}
