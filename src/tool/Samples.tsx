import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Popover } from 'radix-ui'
import { SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { INK_BOX, inkTile, type InkTile } from '../videos/logos'
import { Upload } from './icons'

/**
 * The sample logos (N18, her ask, Mon 7 Dec, night): every logo the tool comes with, one click from the video. Her pick
 * of three ways: the menu. The logo's file button (Replace) opens it under itself, as wide as the button: an upload on
 * top, then the samples, two across, six in view (three rows and the top of a fourth, so it says it scrolls),
 * scrolling inside the menu. Her picks after "a bit cleaner, fewer logos in one view": two across, over a list.
 *
 * Each logo is the Videos page's ink tile (videos/logos.ts inkTile: their logo in one ink, fitted in 76 × 24, centred
 * as the eye sees it), so the tool and the Videos page show the samples the same way. Picking one is the same as
 * dropping its file in.
 */

/* ---------------------------------------------------------------- the menu */

/** A tile's height, and how many rows show (the half row says there's more). */
const TILE_H = 64
const ROWS_SEEN = 3.5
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
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          // A dialog by Radix's role, so it needs a name: what it's for (C4).
          aria-label="Replace logo"
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 flex w-(--radix-popover-trigger-width) flex-col rounded bg-popover p-1 text-popover-foreground shadow-popover focus-visible:outline-hidden"
        >
          <button
            type="button"
            onClick={onUpload}
            className="flex h-10 shrink-0 items-center gap-2 rounded-[3px] px-3 text-sm font-medium focus-visible:outline-hidden hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Upload />
            Upload an SVG or PNG
          </button>
          <div className="mx-3 my-1 h-px shrink-0 bg-border" />
          <span className="px-3 pt-1.5 pb-1 text-xs text-muted-foreground">Samples</span>
          <SampleList picked={picked} onPick={onPick} />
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
function SampleList({ picked, onPick }: { picked: string | null; onPick: (s: SampleLogo) => void }) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const box = useRef<HTMLDivElement>(null)
  const pickedIndex = SAMPLE_LOGOS.findIndex((s) => s.fileName === picked)
  const [active, setActive] = useState(Math.max(0, pickedIndex))
  const columns = 2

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
      e.key === 'ArrowRight' ? Math.min(last, i + 1)
      : e.key === 'ArrowLeft' ? Math.max(0, i - 1)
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

  const seen = ROWS_SEEN * TILE_H + Math.floor(ROWS_SEEN) * GAP
  return (
    <div
      ref={box}
      role="listbox"
      aria-label="Sample logos"
      style={{ maxHeight: seen }}
      className="grid grid-cols-2 gap-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
    >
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
          style={{ height: TILE_H }}
          className="grid shrink-0 place-items-center rounded-[3px] focus-visible:outline-hidden transition-colors duration-100 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-selected:bg-field-focus"
        >
          <InkLogo fileName={s.fileName} name={s.name} />
        </button>
      ))}
    </div>
  )
}

/** One sample in ink, fitted in 76 × 24 (centred as the eye sees it); its name until it's drawn (or if it fails). */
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
