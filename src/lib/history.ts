import { useCallback, useEffect, useRef, useState } from 'react'
import { getLogo, putLogo } from './db'
import { getFormat, type Settings } from './types'
import { sizesOf } from './sizes'
import type { PreparedLogo } from './logo'

/**
 * Undo and Redo for a video (N13, her call, Tue 8 Dec: "undo redo is very important").
 *
 * What a step is: anything that changes the video. Every setting (the style, the logo's Size, Use case, the stickers,
 * the cursors, the sizes) and the logo's file itself, which goes back into the video's storage when it's undone. Not
 * a step: which size the stage shows and the Export ticks (`previewFormat`, `formats`). They follow the sizes when a
 * step adds or takes one away, and are left as they are otherwise, so undoing a cursor's name doesn't move the stage.
 *
 * Typing in one field, or nudging the Size with the keys, makes one step until it pauses for a second (MERGE_MS).
 * A Size drag is one step, taken when it's let go (`hold`). A new video starts a new history; it isn't kept between
 * visits.
 */

export interface Moment {
  settings: Settings
  logo: PreparedLogo | null
  logoName: string | null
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
    const shown = sizes.includes(previewFormat) ? previewFormat : sizes[0]
    if (!ratios.has(getFormat(shown).ratio)) previewFormat = sizes.find((s) => ratios.has(getFormat(s).ratio)) ?? shown
  }
  // A moment with no logo (the stored one couldn't be opened) never takes away the one in now.
  const logo = to.logo ?? now.logo
  const logoName = to.logo ? to.logoName : now.logoName
  return { settings: { ...to.settings, previewFormat, formats }, logo, logoName }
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
  /** A Size drag is under way: its step is taken when it's let go. */
  hold: boolean
  /** Put a moment back (settings, logo and its name), from the one it replaces. */
  apply: (m: Moment, from: Moment) => void
}) {
  const past = useRef<Moment[]>([])
  const future = useRef<Moment[]>([])
  // Where the latest step ended: the video as last recorded.
  const base = useRef<Moment | null>(null)
  // The latest step's settings and when it last grew, so a run of typing joins it; null = the next change is new.
  const last = useRef<{ keys: string; at: number } | null>(null)
  const held = useRef(false)
  // Each logo's file, so a replaced logo can be put back in storage when it's undone.
  const files = useRef(new WeakMap<PreparedLogo, Blob>())
  const [, redraw] = useState(0)

  useEffect(() => {
    past.current = []
    future.current = []
    base.current = null
    last.current = null
    redraw((n) => n + 1)
  }, [id])

  // A logo's file is read back once it's in storage (a new file is stored before it's shown).
  const logo = now?.logo
  useEffect(() => {
    if (!id || !logo || files.current.has(logo)) return
    void getLogo(id).then((blob) => {
      if (blob && !files.current.has(logo)) files.current.set(logo, blob)
    })
  }, [id, logo])

  useEffect(() => {
    if (!now) return
    if (hold) {
      held.current = true
      return
    }
    if (!base.current) {
      base.current = now
      return
    }
    const keys = changed(base.current, now)
    if (!keys.length) {
      base.current = now
      return
    }
    const at = performance.now()
    const run = keys.join()
    const joins =
      !held.current &&
      last.current !== null &&
      last.current.keys === run &&
      at - last.current.at < MERGE_MS &&
      keys.every((k) => RUNS.has(k))
    if (!joins) {
      past.current.push(base.current)
      if (past.current.length > DEPTH) past.current.shift()
    }
    future.current = []
    base.current = now
    // A drag is a step of its own: nothing joins it.
    last.current = held.current ? null : { keys: run, at }
    held.current = false
    redraw((n) => n + 1)
  }, [now, hold])

  const go = useCallback(
    (from: Moment[], to: Moment[]) => {
      const cur = base.current
      if (!cur || hold || !from.length) return false
      const moment = withView(from.pop()!, cur)
      to.push(cur)
      base.current = moment
      last.current = null
      if (moment.logo && moment.logo !== cur.logo) {
        const file = files.current.get(moment.logo)
        if (file && id) void putLogo(id, file)
      }
      apply(moment, cur)
      redraw((n) => n + 1)
      return true
    },
    [apply, hold, id],
  )

  return {
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    undo: useCallback(() => go(past.current, future.current), [go]),
    redo: useCallback(() => go(future.current, past.current), [go]),
  }
}
