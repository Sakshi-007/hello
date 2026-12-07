import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import { Popover } from 'radix-ui'
import { SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { INK_BOX, inkTile, type InkTile } from '../videos/logos'
import { Check, Upload } from './icons'

/**
 * The sample logos (N18, her ask, Mon 7 Dec, night): every logo the tool comes with, one click from the video. Her pick
 * of three ways: the menu. The logo's file button (Replace) opens it under itself, as wide as the panel's column: an
 * upload on top, then the samples, a few at a time, scrolling inside the menu. Her ask after: "a bit cleaner, fewer
 * logos in one view", two versions, on a dev switch until she picks (`?menu=1|2`, kept in this browser):
 * - 1 · Two across: big tiles, six in view (three rows and the top of a fourth, so it says it scrolls).
 * - 2 · List: one logo a row, left-aligned, the picked one ticked, as a plain menu; six and a half in view.
 *
 * Each logo is the Videos page's ink tile (videos/logos.ts inkTile: their logo in one ink, fitted in 76 × 24, centred
 * as the eye sees it), so the tool and the Videos page show the samples the same way. Picking one is the same as
 * dropping its file in.
 */

export type MenuLook = 1 | 2
export const MENU_LOOKS: [MenuLook, string][] = [
  [1, 'Two across'],
  [2, 'List'],
]
const STORE = 'hello:sample-menu'
const asLook = (v: string | null): MenuLook | null => (v === '1' ? 1 : v === '2' ? 2 : null)
let look: MenuLook = (() => {
  const asked = asLook(new URLSearchParams(location.search).get('menu'))
  if (asked) {
    localStorage.setItem(STORE, String(asked))
    return asked
  }
  return asLook(localStorage.getItem(STORE)) ?? 1
})()
const listeners = new Set<() => void>()
function setLook(next: MenuLook) {
  look = next
  localStorage.setItem(STORE, String(next))
  listeners.forEach((l) => l())
}
export function useMenuLook(): MenuLook {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => look,
  )
}

/** Dev only, in the stage's bottom-left corner: which version of the menu. */
export function SampleSwitch() {
  const now = useMenuLook()
  return (
    <div className="absolute bottom-3 left-3 flex items-center gap-1 text-xs text-muted-foreground" aria-label="Sample menu (dev)">
      <span className="mr-1">Samples</span>
      {MENU_LOOKS.map(([l, name]) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === now}
          className={`h-6 rounded px-2 font-medium ${l === now ? 'bg-foreground text-background' : 'hover:bg-field'}`}
          onClick={() => setLook(l)}
        >
          {l} · {name}
        </button>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- the menu */

/** Two across: a tile's height, and how many rows show (the half row says there's more). */
const TILE_H = 64
const ROWS_SEEN = 3.5
/** List: a row's height, and how many show. */
const ROW_H = 44
const ROWS_SEEN_LIST = 6.5
const GAP = 4

/**
 * The menu round the logo's file button: a press on it opens the menu under it, the same width, its edges on the
 * button's. Upload first (where the focus goes), a hairline, then the samples.
 */
export function SampleMenu({
  open,
  onOpenChange,
  onUpload,
  picked,
  onPick,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpload: () => void
  /** The logo in now, if it's a sample (or the one just picked, while its file loads). */
  picked: string | null
  onPick: (s: SampleLogo) => void
  /** The button. */
  children: ReactNode
}) {
  const now = useMenuLook()
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 flex w-(--radix-popover-trigger-width) flex-col rounded bg-popover p-1 text-popover-foreground shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)] outline-none"
        >
          <button
            type="button"
            onClick={onUpload}
            className="flex h-10 shrink-0 items-center gap-2 rounded-[3px] px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Upload />
            Upload an SVG or PNG
          </button>
          <div className="mx-3 my-1 h-px shrink-0 bg-border" />
          <span className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">Samples</span>
          <SampleList key={now} look={now} picked={picked} onPick={onPick} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * The samples as one list box, scrolling inside the menu: one tab stop (the picked one, until the arrows move it), the
 * arrows move through them (up and down by a row), Home and End go to the ends, Return, Space or a click picks. It
 * opens with the picked one in view.
 */
function SampleList({ look, picked, onPick }: { look: MenuLook; picked: string | null; onPick: (s: SampleLogo) => void }) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const box = useRef<HTMLDivElement>(null)
  const pickedIndex = SAMPLE_LOGOS.findIndex((s) => s.fileName === picked)
  const [active, setActive] = useState(Math.max(0, pickedIndex))
  const columns = look === 1 ? 2 : 1

  useLayoutEffect(() => {
    const list = box.current
    const tile = tiles.current[pickedIndex]
    if (!list || !tile) return
    list.scrollTop = tile.offsetTop - list.offsetTop - (list.clientHeight - tile.offsetHeight) / 2
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const move = (e: KeyboardEvent, i: number) => {
    const last = SAMPLE_LOGOS.length - 1
    const to =
      e.key === 'ArrowRight' && columns > 1 ? Math.min(last, i + 1)
      : e.key === 'ArrowLeft' && columns > 1 ? Math.max(0, i - 1)
      : e.key === 'ArrowDown' ? (i + columns <= last ? i + columns : i)
      : e.key === 'ArrowUp' ? (i - columns >= 0 ? i - columns : i)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (to === null) return
    e.preventDefault()
    setActive(to)
    tiles.current[to]?.focus({ preventScroll: true })
    tiles.current[to]?.scrollIntoView({ block: 'nearest' })
  }

  const seen = look === 1 ? ROWS_SEEN * TILE_H + Math.floor(ROWS_SEEN) * GAP : ROWS_SEEN_LIST * ROW_H
  return (
    <div
      ref={box}
      role="listbox"
      aria-label="Sample logos"
      style={{ maxHeight: seen }}
      className={`overflow-y-auto overscroll-contain [scrollbar-width:thin] ${look === 1 ? 'grid grid-cols-2 gap-1' : 'flex flex-col'}`}
    >
      {SAMPLE_LOGOS.map((s, i) => {
        const on = s.fileName === picked
        return (
          <button
            key={s.fileName}
            ref={(el) => {
              tiles.current[i] = el
            }}
            type="button"
            role="option"
            aria-selected={on}
            aria-label={s.name}
            tabIndex={i === active ? 0 : -1}
            onKeyDown={(e) => move(e, i)}
            onFocus={() => setActive(i)}
            onClick={() => onPick(s)}
            style={{ height: look === 1 ? TILE_H : ROW_H }}
            className={`shrink-0 rounded-[3px] outline-none transition-colors duration-100 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${
              look === 1 ? 'grid place-items-center aria-selected:bg-field-focus' : 'flex items-center justify-between px-3'
            }`}
          >
            <InkLogo fileName={s.fileName} name={s.name} left={look === 2} />
            {look === 2 && on && <Check className="shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

/** One sample in ink, fitted in 76 × 24 (centred as the eye sees it); its name until it's drawn (or if it fails). */
function InkLogo({ fileName, name, left = false }: { fileName: string; name: string; left?: boolean }) {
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
      style={{ width: tile.w, height: tile.h, transform: tile.dy ? `translateY(${tile.dy}px)` : undefined, marginRight: left ? 'auto' : undefined }}
    />
  )
}
