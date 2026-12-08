import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { SAMPLE_LOGOS } from '../lib/samples'
import { Tip } from '../tool/designme'
import { ChevronDown } from '../tool/icons'
import { INK_BOX, inkTile, type InkTile } from './logos'
import { LOGO_WORDS } from './words'

/**
 * The Videos page's logo switcher ("Videos · the logo switcher": shut 238:1167, hover 238:1322, open 238:1349 with
 * its menu 238:1376, focus 238:1574, the longest name 238:1220). At the right end of the ratio switch's row, its right
 * edge on the film's.
 *
 * The button: "Logo" grey, the sample's name in ink, the chevron; #f2f2f2, #e6e6e6 under the pointer and while open,
 * the tool's focus ring. The menu, 4 below it and right edges lined up: the 18 samples A to Z, 3 across, each in ink
 * fitted in 76 × 24 on a 104 × 56 tile; the picked one #e6e6e6, the one under the pointer #f2f2f2.
 *
 * Keys: the arrows move through the grid (up and down by a row), Home and End go to the first and last, Return or
 * Space picks and shuts it, Esc shuts it; either way the focus goes back to the button.
 *
 * `locked` (her call, 8 Dec): on a saved video, which has its logo in it, the button names that logo, dimmed as the
 * editor's dimmed Export is (50%), and opens nothing; `locked` is the reason, its tooltip on hover and on keyboard
 * focus and its description for a screen reader. It stays focusable (aria-disabled), so the reason can be reached.
 */

const COLUMNS = 3

export function LogoSwitcher({
  value,
  onChange,
  locked,
}: {
  value: string
  onChange: (fileName: string) => void
  locked?: string
}) {
  const [open, setOpen] = useState(false)
  const reasonId = useId()
  const found = SAMPLE_LOGOS.findIndex((s) => s.fileName === value)
  const picked = SAMPLE_LOGOS[found] as (typeof SAMPLE_LOGOS)[number] | undefined
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const pickedIndex = Math.max(0, found)
  // The one tile in the tab order (a roving tab stop): the picked one, until the arrows move it.
  const [active, setActive] = useState(pickedIndex)

  const move = (e: KeyboardEvent, i: number) => {
    const last = SAMPLE_LOGOS.length - 1
    const to =
      e.key === 'ArrowRight' ? Math.min(last, i + 1)
      : e.key === 'ArrowLeft' ? Math.max(0, i - 1)
      : e.key === 'ArrowDown' ? (i + COLUMNS <= last ? i + COLUMNS : i)
      : e.key === 'ArrowUp' ? (i - COLUMNS >= 0 ? i - COLUMNS : i)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (to === null) return
    e.preventDefault()
    setActive(to)
    tiles.current[to]?.focus()
  }

  const face = (
    <>
      {/* The grey word in main's grey for a label on a grey field (#5c5c5c, 5.97:1 on the button's #f2f2f2; the
          lighter grey was 4.24:1): her call, 8 Dec, for every grey word on grey, the tool's too. The chevron keeps
          the lighter grey, as the tool's chevrons do: an icon needs 3:1. */}
      <span className="text-field-label">{LOGO_WORDS.button}</span>
      <span>{picked?.name ?? value}</span>
      <ChevronDown className="text-muted-foreground" />
    </>
  )
  const BUTTON =
    'flex h-8 shrink-0 items-center gap-1.5 rounded bg-muted pr-2 pl-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring'

  if (locked) {
    return (
      <>
        <Tip label={locked}>
          <button type="button" aria-disabled aria-describedby={reasonId} className={`${BUTTON} cursor-default opacity-50`}>
            {face}
          </button>
        </Tip>
        <span id={reasonId} className="sr-only">
          {locked}
        </span>
      </>
    )
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setActive(pickedIndex)
        setOpen(next)
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" className={`${BUTTON} hover:bg-field-focus data-[state=open]:bg-field-focus`}>
          {face}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          // Open on the picked logo, so Return straight away keeps it.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            tiles.current[pickedIndex]?.focus()
          }}
          className="z-50 rounded bg-popover p-1 text-popover-foreground shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)] outline-none"
        >
          <div role="listbox" aria-label={LOGO_WORDS.menu} className="grid grid-cols-[repeat(3,104px)] gap-1">
            {SAMPLE_LOGOS.map((s, i) => (
              <button
                key={s.fileName}
                ref={(el) => {
                  tiles.current[i] = el
                }}
                type="button"
                role="option"
                aria-selected={s.fileName === value}
                aria-label={s.name}
                tabIndex={i === active ? 0 : -1}
                onKeyDown={(e) => move(e, i)}
                onFocus={() => setActive(i)}
                onClick={() => {
                  onChange(s.fileName)
                  setOpen(false)
                }}
                className="grid h-14 place-items-center rounded-[3px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-selected:bg-field-focus"
              >
                <InkLogo fileName={s.fileName} name={s.name} />
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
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
