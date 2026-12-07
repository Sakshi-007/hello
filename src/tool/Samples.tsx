import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { INK_BOX, inkTile, type InkTile } from '../videos/logos'

/**
 * The sample logos in the Logo group (N18, her ask, Mon 7 Dec, night): every logo the tool comes with, one click from
 * the video. Three ways, on a dev switch until she picks (`?samples=a|b|c`, kept in this browser):
 * - A · Strip, her idea: one row under the logo's file, scrolling sideways, on the grey track of her New video dialog
 *   (206:1254: the picked one white).
 * - B · Grid, her New video dialog's own track (206:1254) at the panel's width: all of them at once, three across.
 * - C · Menu, Claude's pick: none in the panel; Replace opens a menu, an upload on top and the samples under it, in the
 *   Videos page's logo menu (238:1376: the picked one #e6e6e6). The panel stays the customer's file and its Size.
 *
 * Each logo is the Videos page's ink tile (videos/logos.ts inkTile: their logo in one ink, fitted in 76 × 24, centred
 * as the eye sees it), so the tool and the Videos page show the samples the same way. Picking one is the same as
 * dropping its file in.
 */

export type SampleWay = 'a' | 'b' | 'c'
export const SAMPLE_WAYS: [SampleWay, string][] = [
  ['a', 'Strip'],
  ['b', 'Grid'],
  ['c', 'Menu'],
]
const STORE = 'hello:samples'
const isWay = (v: string | null): v is SampleWay => v === 'a' || v === 'b' || v === 'c'
let way: SampleWay = (() => {
  const asked = new URLSearchParams(location.search).get('samples')
  if (isWay(asked)) {
    localStorage.setItem(STORE, asked)
    return asked
  }
  const kept = localStorage.getItem(STORE)
  return isWay(kept) ? kept : 'a'
})()
const listeners = new Set<() => void>()
function setWay(next: SampleWay) {
  way = next
  localStorage.setItem(STORE, next)
  listeners.forEach((l) => l())
}
export function useSampleWay(): SampleWay {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => way,
  )
}

/** Dev only, in the stage's bottom-left corner: which way the samples show. */
export function SampleSwitch() {
  const now = useSampleWay()
  return (
    <div className="absolute bottom-3 left-3 flex items-center gap-1 text-xs text-muted-foreground" aria-label="Samples (dev)">
      <span className="mr-1">Samples</span>
      {SAMPLE_WAYS.map(([w, name]) => (
        <button
          key={w}
          type="button"
          aria-pressed={w === now}
          className={`h-6 rounded px-2 font-medium ${w === now ? 'bg-foreground text-background' : 'hover:bg-field'}`}
          onClick={() => setWay(w)}
        >
          {w.toUpperCase()} · {name}
        </button>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- the tiles */

type Look = 'strip' | 'grid' | 'menu'

/**
 * The samples as one list box: one tab stop (the picked one, until the arrows move it), the arrows move through them
 * (up and down by a row in a grid), Home and End go to the ends, Return, Space or a click picks.
 */
export function SampleTiles({
  look,
  picked,
  onPick,
  focusPicked = false,
}: {
  look: Look
  picked: string | null
  onPick: (sample: SampleLogo) => void
  /** The menu opens on the picked logo, as the Videos page's does. */
  focusPicked?: boolean
}) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const box = useRef<HTMLDivElement>(null)
  const pickedIndex = SAMPLE_LOGOS.findIndex((s) => s.fileName === picked)
  const [active, setActive] = useState(Math.max(0, pickedIndex))
  const columns = look === 'strip' ? Infinity : 3

  // The strip opens with the picked logo in view, in its middle where it can be.
  useLayoutEffect(() => {
    const strip = box.current
    const tile = tiles.current[pickedIndex]
    if (look !== 'strip' || !strip || !tile) return
    strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2
    // Only on opening: a click picks a tile that's already in view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (focusPicked) tiles.current[Math.max(0, pickedIndex)]?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A mouse wheel (up and down only) scrolls the strip sideways while it can go that way; at its ends the panel scrolls.
  useEffect(() => {
    const strip = box.current
    if (look !== 'strip' || !strip) return
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      const end = strip.scrollWidth - strip.clientWidth
      if ((e.deltaY < 0 && strip.scrollLeft <= 0) || (e.deltaY > 0 && strip.scrollLeft >= end - 1)) return
      e.preventDefault()
      strip.scrollLeft += e.deltaY
    }
    strip.addEventListener('wheel', wheel, { passive: false })
    return () => strip.removeEventListener('wheel', wheel)
  }, [look])

  const move = (e: KeyboardEvent, i: number) => {
    const last = SAMPLE_LOGOS.length - 1
    const to =
      e.key === 'ArrowRight' ? Math.min(last, i + 1)
      : e.key === 'ArrowLeft' ? Math.max(0, i - 1)
      : e.key === 'ArrowDown' && columns !== Infinity ? (i + columns <= last ? i + columns : i)
      : e.key === 'ArrowUp' && columns !== Infinity ? (i - columns >= 0 ? i - columns : i)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (to === null) return
    e.preventDefault()
    setActive(to)
    tiles.current[to]?.focus({ preventScroll: look === 'strip' })
    if (look === 'strip') tiles.current[to]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  const frame =
    look === 'strip' ? 'flex gap-1 overflow-x-auto rounded bg-muted p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
    : look === 'grid' ? 'grid grid-cols-3 gap-1 rounded bg-muted p-1'
    : 'grid grid-cols-[repeat(3,104px)] gap-1'
  // On the grey track (A, B: her New video's): the picked one white, the one under the pointer a shade darker. In the
  // menu (C: the Videos page's): the picked one #e6e6e6, the one under the pointer #f2f2f2.
  const tile =
    look === 'menu'
      ? 'h-14 hover:bg-muted aria-selected:bg-field-focus'
      : `${look === 'strip' ? 'h-14 w-[104px] shrink-0' : 'h-[52px]'} hover:bg-field-hover aria-selected:bg-background`

  return (
    <div ref={box} role="listbox" aria-label="Sample logos" aria-orientation={look === 'strip' ? 'horizontal' : undefined} className={frame}>
      {SAMPLE_LOGOS.map((s, i) => (
        <button
          key={s.fileName}
          ref={(el) => {
            tiles.current[i] = el
          }}
          type="button"
          role="option"
          aria-selected={s.fileName === picked}
          aria-label={s.name}
          tabIndex={i === active ? 0 : -1}
          onKeyDown={(e) => move(e, i)}
          onFocus={() => setActive(i)}
          onClick={() => onPick(s)}
          className={`grid place-items-center rounded-[3px] outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ring ${tile}`}
        >
          <InkLogo fileName={s.fileName} name={s.name} />
        </button>
      ))}
    </div>
  )
}

/** One sample in ink, fitted in 76 × 24 and centred as the eye sees it; its name until it's drawn (or if it fails). */
function InkLogo({ fileName, name }: { fileName: string; name: string }) {
  const [tile, setTile] = useState<InkTile | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    inkTile(fileName).then(
      (t) => alive && setTile(t),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [fileName])

  if (failed) return <span className="text-xs text-muted-foreground">{name}</span>
  if (!tile) return <span style={{ width: INK_BOX.w, height: INK_BOX.h }} />
  return (
    <img
      src={tile.url}
      alt=""
      draggable={false}
      style={{ width: tile.w, height: tile.h, transform: tile.dy ? `translateY(${tile.dy}px)` : undefined }}
    />
  )
}
