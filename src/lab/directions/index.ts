import type { Direction } from '../kit'
import { builder } from './builder'
import { cutout } from './cutout'
import { cyanotype } from './cyanotype'
import { dots } from './dots'
import { emboss } from './emboss'
import { notes } from './notes'
import { riso } from './riso'
import { split } from './split'

/**
 * In the order of Sakshi's notes on the board (top to bottom, then the two on
 * the right), then her split-screen idea. Whatever she has shortlisted goes
 * first, so the lab opens on it.
 */
const BOARD_ORDER: Direction[] = [emboss, dots, cutout, cyanotype, riso, notes, builder, split]
export const DIRECTIONS: Direction[] = [...BOARD_ORDER.filter((d) => d.shortlisted), ...BOARD_ORDER.filter((d) => !d.shortlisted)]
