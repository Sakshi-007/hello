import { useSyncExternalStore } from 'react'

/**
 * The rail cards' picked and hover look (her idea, 7 Dec): the blue sheet behind the picked card, how it moves, and
 * the lift under the pointer. One set of values, `CARD_LOOK`, is what the page ships with; on the dev server the card
 * lab (CardLab) changes them live, so she can try colours, motion, where the sheet comes from and the shadow, then
 * pick. Every choice here is a real one from the page or from tldraw, none borrowed.
 */

/** tldraw's blues (the lab's kit, `TL`): its selection blue, its light blue, its blue. */
export const BLUES = {
  'Light blue': '#4ba1f1',
  Selection: '#3182ed',
  Blue: '#4465e9',
} as const

/**
 * The sheet's slide. Drawer: a long, soft stop (the first build). Ease out: quicker to arrive. In and out: starts
 * slow too. Overshoot: goes a touch past the card and settles back.
 */
export const EASES = {
  Drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
  'Ease out': 'cubic-bezier(0.23, 1, 0.32, 1)',
  'In and out': 'cubic-bezier(0.77, 0, 0.175, 1)',
  Overshoot: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const

/**
 * The lift's shadow. Paper: the sticker sheet's and art direction's (y 1 blur 2 at 6%, y 4 blur 12 at 4%). Menu: the
 * logo switcher's menu. tldraw: its shadow-2, the first build's, which she found too harsh.
 */
export const SHADOWS = {
  Paper: '0 1px 2px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.04)',
  Menu: '0 1px 3px rgba(0,0,0,0.06), 0 8px 24px rgba(0,0,0,0.1)',
  tldraw: '0 0 2px hsl(0 0% 0% / 16%), 0 2px 3px hsl(0 0% 0% / 24%), 0 2px 6px hsl(0 0% 0% / 10%)',
  None: 'none',
} as const

/**
 * Where the sheet comes from when the pick was on the other tab (on the same tab it always slides from the card it
 * was on). Tab's side, her rule (7 Dec): from the side of the tab the pick was on, so on Selected it comes in from the
 * right (Behind the scenes' side) and on Behind the scenes from the left. Grow: it swells out from behind the card.
 * Fade: it shows where it is.
 */
export const ENTERS = ["Tab's side", 'Right', 'Left', 'Top', 'Bottom', 'Grow', 'Fade'] as const
export type Enter = (typeof ENTERS)[number]

export type CardLook = {
  /** The sheet's colour, a hex, and how strong it shows over the white (1 = full). */
  color: string
  strength: number
  /** How far the sheet shows past the card, all round, in px. Its corners are the card's 4 plus this. */
  inset: number
  /** The sheet's slide: its time in ms and its ease (a key of EASES). */
  duration: number
  ease: keyof typeof EASES
  enter: Enter
  /** The lift: how far the card rises, in px, and its shadow (a key of SHADOWS). */
  rise: number
  shadow: keyof typeof SHADOWS
}

/** What the page ships with: her notes on the first build (7 Dec): a lighter blue, the sheets' shadow, tab's side. */
export const CARD_LOOK: CardLook = {
  color: BLUES['Light blue'],
  strength: 1,
  inset: 6,
  duration: 450,
  ease: 'Drawer',
  enter: "Tab's side",
  rise: 4,
  shadow: 'Paper',
}

/** The sheet's colour at its strength, as one CSS colour. */
export function sheetColor(look: CardLook) {
  return `color-mix(in srgb, ${look.color} ${Math.round(look.strength * 100)}%, transparent)`
}

// The store: the shipped look, or on the dev server what the lab last left (kept over reloads).
const KEY = 'vid-card-lab'
let look: CardLook = CARD_LOOK
if (import.meta.env.DEV) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<CardLook> | null
    if (saved) look = { ...CARD_LOOK, ...saved }
  } catch {
    // A bad saved value: start from the shipped look.
  }
}
const listeners = new Set<() => void>()

export function setCardLook(next: Partial<CardLook> | null) {
  look = next ? { ...look, ...next } : CARD_LOOK
  if (import.meta.env.DEV) localStorage.setItem(KEY, JSON.stringify(look))
  listeners.forEach((l) => l())
}

export function useCardLook() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => look,
  )
}
