import type { Direction } from '../kit'
import { builder } from './builder'
import { cutout } from './cutout'
import { cyanotype } from './cyanotype'
import { dots } from './dots'
import { emboss } from './emboss'
import { notes } from './notes'
import { riso } from './riso'
import { snap } from './snap'
import { split } from './split'
import { splitArt } from './split-art'

/**
 * In the order of Sakshi's notes on the board (top to bottom, then the two on
 * the right), then her split-screen idea. Whatever she has shortlisted goes
 * first, so the lab opens on it.
 */
const BOARD_ORDER: Direction[] = [emboss, dots, cutout, cyanotype, riso, notes, builder, split, splitArt]
/**
 * Sakshi's final three (5 Dec), in the order she's working through them. The rest stay below, playable.
 * 6 Dec: her own "Snap open" replaces the cutout as the third (the cutout stays playable below).
 */
const SHORTLIST: Direction[] = [notes, split, snap]
export const DIRECTIONS: Direction[] = [...SHORTLIST, ...BOARD_ORDER.filter((d) => !SHORTLIST.includes(d))]
