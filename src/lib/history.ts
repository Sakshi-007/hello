import { useCallback, useEffect, useRef, useState } from 'react'
import { getFormat, type Settings } from './types'
import { shownSize, sizesOf } from './sizes'
import type { PreparedLogo } from './logo'

/**
 * Undo and Redo for a video (N13, her call, Tue 8 Dec: "undo redo is very important").
 *
 * What a step is: anything that changes the video. Every setting (the style, the logo's Size, Use case, the stickers,
 * the cursors, the sizes) and the logo's file itself, which the editor puts back into storage when it's undone. Not
 * a step: which size the stage shows and the Export ticks (`previewFormat`, `formats`). They follow the sizes when a
 * step adds or takes one away, and are left as they are otherwise, so undoing a cursor's name doesn't move the stage.
 *
 * Typing in one field, or nudging the Size with the keys, makes one step until it pauses for a second (MERGE_MS).
 * A Size drag is taken when it's let go (`hold`), so a drag is one step (one let go within that second of a nudge or
 * another drag joins it, as a typed run does). The first logo a video gets isn't a step: there's no logo to go back
 * to (a moment without one never takes the logo away, see withView). A new video starts a new history; it isn't kept
 * between visits.
 */

export interface Moment {
  settings: Settings
  logo: PreparedLogo | null
  logoName: string | null
  /** The logo's file as it's stored, kept with it so an undone logo can always go back into storage. */
  logoFile: Blob | null
}

/** A pause this long ends a run of typing or nudging: the next change is a new step. */
const MERGE_MS = 1000
/** Settings that change a little at a time (typed, nudged), so a run of them is one step. */
const RUNS = new Set<string>(['frameName', 'cursorNames', 'logoSizes'])
/** Settings that are only the view: they don't make a step of their own. */
const VIEW = new Set<string>(['previewFormat', 'formats'])
/** How many steps back it goes. */
const DEPTH = 100

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

function changed(a: Moment, b: Moment): string[] {
  const keys = new Set([...Object.keys(a.settings), ...Object.keys(b.settings)])
  const out = [...keys].filter(
    (k) => !VIEW.has(k) && !same(a.settings[k as keyof Settings], b.settings[k as keyof Settings]),
  )
  if (a.logo !== b.logo) out.push('logo')
  return out.sort()
}

/**
 * The moment to go back (or forward) to, with the view carried over from now: the size shown and the Export ticks
 * stay as they are, unless the step changed the sizes. Then the moment's own come back (undoing "4:5 added" shows
 * what was shown before; redoing it shows 4:5 again, as adding it did), and only the ticks of sizes it brings back
 * are taken from it. A Size undone on a ratio the stage isn't showing switches the stage to that ratio, so the
 * undo is seen.
 */
function withView(to: Moment, now: Moment): Moment {
  const sizes = sizesOf(to.settings.sizes)
  const nowSizes = sizesOf(now.settings.sizes)
  let { previewFormat, formats } = now.settings
  if (!same(sizes, nowSizes)) {
    previewFormat = to.settings.previewFormat
    const back = sizes.filter((s) => !nowSizes.includes(s))
    formats = [
      ...now.settings.formats.filter((f) => sizes.includes(f)),
      ...to.settings.formats.filter((f) => back.includes(f) && !now.settings.formats.includes(f)),
    ]
  } else if (!same(to.settings.logoSizes, now.settings.logoSizes)) {
    const a = to.settings.logoSizes ?? {}
    const b = now.settings.logoSizes ?? {}
    const ratios = new Set(
      [...Object.keys(a), ...Object.keys(b)].filter((r) => a[r as keyof typeof a] !== b[r as keyof typeof b]),
    )
    const shown = shownSize(previewFormat, sizes)
    if (!ratios.has(getFormat(shown).ratio)) previewFormat = sizes.find((s) => ratios.has(getFormat(s).ratio)) ?? shown
  }
  // A moment with no logo (the stored one couldn't be opened) never takes away the one in now.
  const { logo, logoName, logoFile } = to.logo ? to : now
  return { settings: { ...to.settings, previewFormat, formats }, logo, logoName, logoFile }
}

export function useHistory({
  id,
  now,
  hold,
  apply,
}: {
  /** The video: another one starts a new history. */
  id: string | undefined
  /** The video as it is (memoised: a new object only when something in it changed). null until it's loaded. */
  now: Moment | null
  /** The Size is held (a drag, or a key that moves it): its step is taken when it's let go. */
  hold: boolean
  /** Put a moment back (settings, the logo, its name and file), from the one it replaces. */
  apply: (m: Moment, from: Moment) => void
}) {
  const past = useRef<Moment[]>([])
  const future = useRef<Moment[]>([])
  // Where the latest step ended: the video as last recorded.
  const base = useRef<Moment | null>(null)
  // The latest step's settings and when it last grew, so a run of typing joins it; null = the next change is new.
  const last = useRef<{ keys: string; at: number } | null>(null)
  const [, redraw] = useState(0)

  useEffect(() => {
    past.current = []
    future.current = []
    base.current = null
    last.current = null
    redraw((n) => n + 1)
  }, [id])

  useEffect(() => {
    if (!now || hold) return
    const keys = base.current ? changed(base.current, now) : []
    // Nothing to undo to: the video's first moment, a change that isn't a step, or its first logo.
    if (!base.current || !keys.length || (!base.current.logo && now.logo)) {
      base.current = now
      return
    }
    const at = performance.now()
    const run = keys.join()
    // A run of the same small change joins the step before it: typing, or the Size nudged with the keys (each
    // press is a hold of its own, taken when it's let go).
    const joins =
      last.current !== null &&
      last.current.keys === run &&
      at - last.current.at < MERGE_MS &&
      keys.every((k) => RUNS.has(k))
    // Undo and Redo only look different when one turns on or off: the editor is drawn again for that alone.
    const flips = !past.current.length || future.current.length > 0
    if (!joins) {
      past.current.push(base.current)
      if (past.current.length > DEPTH) past.current.shift()
    }
    future.current = []
    base.current = now
    last.current = { keys: run, at }
    if (flips) redraw((n) => n + 1)
  }, [now, hold])

  const go = useCallback(
    (from: Moment[], to: Moment[]) => {
      const cur = base.current
      if (!cur || hold || !from.length) return false
      const moment = withView(from.pop()!, cur)
      to.push(cur)
      base.current = moment
      last.current = null
      apply(moment, cur)
      redraw((n) => n + 1)
      return true
    },
    [apply, hold],
  )

  return {
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    undo: useCallback(() => go(past.current, future.current), [go]),
    redo: useCallback(() => go(future.current, past.current), [go]),
  }
}
