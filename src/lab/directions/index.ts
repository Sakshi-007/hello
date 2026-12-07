import type { Direction } from '../kit'
import { builder } from './builder'
import { cutout } from './cutout'
import { cyanotype } from './cyanotype'
import { dots } from './dots'
import { emboss } from './emboss'
import { optionD } from './option-d'
import { notes } from './notes'
import { pull } from './pull'
import { recommendedB } from './recommended-b'
import { riso } from './riso'
import { selection } from './selection'
import { snap } from './snap'
import { split } from './split'
import { splitArt } from './split-art'

/**
 * In the order of Sakshi's notes on the board (top to bottom, then the two on
 * the right), then her split-screen idea.
 */
const BOARD_ORDER: Direction[] = [emboss, dots, cutout, cyanotype, riso, notes, builder, split, splitArt]

/**
 * The films going to tldraw. 6 Dec: Sakshi moved to one shared "making" scene with four films that
 * differ only in their intro and outro: Snap open (she's happy with it), Pull it in (outro), and two
 * of her own from Figma (Option D, task 5; Selection, task 6). Recommended B (7 Dec) is D with its bento
 * made in tldraw, by people. Pull it in keeps the split screen's intro and outro, with the
 * shared making as its middle (task 3b; the split keeps its own variant 4 under Explorations).
 */
const FINAL: Direction[] = [snap, pull, optionD, recommendedB, selection]

/**
 * Everything else, still playable; nothing is deleted. First the two that were in her final three
 * until 6 Dec: the welcome wall (promising, to be improved, 5 Dec) and the split screen (it
 * keeps all its variants, Pull it in: outro included). Then the rest, in board order.
 */
const EXPLORATIONS: Direction[] = [notes, split, ...BOARD_ORDER.filter((d) => d !== notes && d !== split)]

/** The lab's list, under these headings. */
export const GROUPS: { title: string; directions: Direction[] }[] = [
  { title: 'Final', directions: FINAL },
  { title: 'Explorations', directions: EXPLORATIONS },
]
export const DIRECTIONS: Direction[] = GROUPS.flatMap((g) => g.directions)
