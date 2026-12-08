import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { DropdownMenu } from 'radix-ui'
import { shownAfterRemove, sizesLeft } from '../lib/sizes'
import { getFormat } from '../lib/types'
import { Tip } from './designme'
import { Plus, Remove } from './icons'
import './size-switch.css'

/**
 * The size switch over the film, and the "+" beside it (N14, rows 2 and 3; her pick S3b).
 *
 * - The switch shows the video's sizes, in the order they were added. Picking one shows the film at it.
 * - Every size is 60 wide. Under the pointer, while more than one is left, its × fades in, and nothing else moves
 *   (S3b). The × is a small badge on the size's top-right corner, mostly outside it (her idea, 8 Dec: inside the
 *   size, it took its right 24 and a pick aimed a little right took the size away). The × takes the size away: it
 *   goes back into the menu in its usual place (S4). With one size left there's no ×, and a tooltip says "Keep at
 *   least one size" (S6).
 * - The "+" sits 8 right of the switch, and the two are centred over the film together (her pick A, 8 Dec: with only
 *   the switch centred, the row as a whole sat 20 right of the film). It opens the menu of what isn't on (S1,
 *   S2: no Custom size). A size picked there joins the end and is picked. With all seven on, the "+" turns off (icon
 *   at 30%, no hover, no menu) and its tooltip says "All sizes added" (S5).
 *
 * Not drawn, closed here: a size coming in grows from nothing and one going out shrinks away, so the switch glides
 * to its new width instead of jumping; the "+" takes the sizes' hover grey (#e6e6e6, its open state's) and names
 * itself in a tooltip, as the tool's other icon-only buttons do. From the keyboard: the arrows pick (a radio group),
 * Delete or Backspace takes the focused size away, and the "+" opens its menu with Enter, Space or the down arrow.
 *
 * A stage too narrow for it (six or seven sizes, at 200 % zoom or in a window under about 820 across: C2 break-ui,
 * finding 2, her pick A): every size narrows alike, down to 48, so all of them and the "+" stay on the stage, as
 * macOS's segmented controls narrow, the × staying on each size's corner. Still too wide at 48 (seven sizes, 200 % on a
 * 1440 screen), the row moves left of centre just enough to keep the "+" on the stage.
 */

/** A size's width, the least it narrows to, and the track's inset. */
const SEG_W = 60
const SEG_MIN = 48
const INSET = 2
/** The "+" and its gap (size-switch.css), and the least room kept between the switch and the stage's sides. */
const MORE_W = 8 + 32
const SIDE = 12

/**
 * Each size's width and how far left of centre the switch moves, for this many sizes on a stage this wide. The row
 * (the track and the "+") is centred, so the switch sits half the "+" and its gap left of centre; a row wider than
 * the stage moves further left, just enough to keep the "+" on it, never past the stage's left side.
 */
function fitSwitch(count: number, stageW: number): { segW: number; shift: number } {
  const segW = Math.max(SEG_MIN, Math.min(SEG_W, Math.floor((stageW - MORE_W - 2 * SIDE - 2 * INSET) / count)))
  const half = (count * segW + 2 * INSET) / 2
  const over = half + MORE_W - (stageW / 2 - SIDE)
  return { segW, shift: Math.max(0, Math.min(Math.max(MORE_W / 2, over), stageW / 2 - half - SIDE)) }
}
/** How long a size takes to go (size-switch.css --ss-out), and a little over, before it leaves the page. */
const OUT_MS = 200

export function SizeSwitch({
  sizes,
  value,
  onValueChange,
  onAdd,
  onRemove,
}: {
  /** The video's sizes (format ids), in the switch's order (lib/sizes.ts sizesOf). */
  sizes: string[]
  /** The one shown. */
  value: string
  onValueChange: (id: string) => void
  onAdd: (id: string) => void
  onRemove: (id: string) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  // The stage's width, which the switch fits (fitSwitch).
  const [stageW, setStageW] = useState(Infinity)
  useLayoutEffect(() => {
    const stage = rootRef.current?.parentElement
    if (!stage) return
    // Measured before the first paint too, so the knob doesn't slide from a 60's place.
    setStageW(stage.clientWidth)
    const ro = new ResizeObserver(() => setStageW(stage.clientWidth))
    ro.observe(stage)
    return () => ro.disconnect()
  }, [])
  const { segW, shift } = fitSwitch(sizes.length, stageW)
  // Sizes on their way out, where they were, so they can shrink away in place.
  const [going, setGoing] = useState<{ id: string; at: number }[]>([])
  // A size just added, which grows in; one just taken away at or left of the picked one, so the knob moves with it.
  const [coming, setComing] = useState<string | null>(null)
  const [knobWith, setKnobWith] = useState(false)
  // What a screen reader hears after a change.
  const [said, setSaid] = useState('')
  // Where the focus goes once the menu has shut, or after a size went: the size picked now.
  const focusNext = useRef<string | null>(null)
  // Whether the menu was last used with the pointer: a size picked by a click leaves the focus alone, as the × does.
  // Moved by script after the menu, Chrome counts the focus as the keys' and rings the new size, which S2 doesn't draw.
  const byPointer = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms))

  // The size just picked: the switch shows it at once, and the film follows a frame later (pick, below).
  const [picking, setPicking] = useState<string | null>(null)
  const shown = picking && sizes.includes(picking) ? picking : value
  useEffect(() => {
    if (picking && value === picking) setPicking(null)
  }, [value, picking])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  /**
   * Picks a size. Changing the film holds the page up for about 0.4 s (seen frame by frame, 8 Dec), and the knob used
   * to slide on `left`, which only moves when the page is free: it froze on the old size, then lurched across, while
   * the new size's name had already turned ink, so the two landed out of step. Now the knob slides on `transform`, which the browser
   * keeps moving while the page is busy, and the film is changed a frame after the knob sets off, so the slide is
   * under way before the wait starts.
   */
  const pick = (id: string) => {
    if (id === shown) return
    setPicking(id)
    requestAnimationFrame(() => alive.current && later(0, () => onValueChange(id)))
  }

  const left = sizesLeft(sizes)
  const full = left.length === 0
  const removable = sizes.length > 1
  const ratio = (id: string) => getFormat(id).ratio

  // The sizes as drawn: the video's, with any going out still in their old places.
  const drawn = sizes.map((id) => ({ id, out: false }))
  for (const g of going) if (!sizes.includes(g.id)) drawn.splice(Math.min(g.at, drawn.length), 0, { id: g.id, out: true })

  const focusSize = (id: string) =>
    requestAnimationFrame(() => trackRef.current?.querySelector<HTMLElement>(`[data-v="${CSS.escape(id)}"]`)?.focus())

  const add = (id: string) => {
    setComing(id)
    later(260, () => setComing((c) => (c === id ? null : c)))
    focusNext.current = id
    setSaid(`${ratio(id)} added`)
    onAdd(id)
  }

  const remove = (id: string, refocus: boolean) => {
    const at = sizes.indexOf(id)
    if (at < 0 || !removable) return
    const shownAt = sizes.indexOf(shown)
    // The picked one stays picked and moves left with the sizes after the one going: the knob keeps pace with it.
    // The picked one going: the knob takes the shrink's pace too. On the switch's slower slide it hung past the
    // track's end, under the "+", while the last size shrank away (seen frame by frame, Tue 8 Dec).
    setKnobWith(at <= shownAt)
    setGoing((g) => [...g.filter((x) => x.id !== id), { id, at }])
    later(OUT_MS, () => {
      setGoing((g) => g.filter((x) => x.id !== id))
      setKnobWith(false)
    })
    const next = shownAfterRemove(sizes, shown, id)
    setSaid(`${ratio(id)} removed. ${ratio(next)} shown.`)
    onRemove(id)
    if (refocus) focusSize(next)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sizes.indexOf(shown)
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const id = (e.target as HTMLElement).dataset.v
      if (!id || !removable) return
      e.preventDefault()
      remove(id, true)
      return
    }
    const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: sizes.length - 1 } as Record<string, number>)[e.key]
    if (to === undefined) return
    e.preventDefault()
    const id = sizes[(to + sizes.length) % sizes.length]
    pick(id)
    focusSize(id)
  }

  const knobAt = Math.max(0, sizes.indexOf(shown))

  // The hover fill: one grey pill under the knob that slides from size to size under the pointer, instead of each
  // size cutting its own fill on and off (her ask, 8 Dec). It fades in where the pointer comes in (no slide from
  // where it last was), and out when it leaves. Clicked, the knob slides over it: the size's own fill no longer
  // fades out under the arriving knob, which read as the two clashing.
  const [hover, setHover] = useState<{ id: string; snap: boolean } | null>(null)
  const hoverAt = hover ? drawn.findIndex((d) => d.id === hover.id && !d.out) : -1
  // Where it last was: fading out, it stays there instead of sliding back to the first size.
  const hoverWas = useRef(0)
  if (hoverAt >= 0) hoverWas.current = hoverAt
  useEffect(() => {
    if (!hover?.snap) return
    const f = requestAnimationFrame(() => setHover((h) => (h ? { ...h, snap: false } : h)))
    return () => cancelAnimationFrame(f)
  }, [hover])

  const track = (
    <div
      ref={trackRef}
      className="ss-track"
      role="radiogroup"
      aria-label="Preview size"
      onKeyDown={onKey}
      onPointerLeave={() => setHover(null)}
    >
      <span
        className="ss-hover"
        data-on={hoverAt >= 0 ? '' : undefined}
        data-snap={hover?.snap ? '' : undefined}
        style={{ transform: `translateX(${hoverWas.current * segW}px)` }}
        aria-hidden="true"
      />
      <span
        className="ss-knob"
        data-move={knobWith ? 'with' : undefined}
        style={{ transform: `translateX(${knobAt * segW}px)` }}
        aria-hidden="true"
      />
      {drawn.map(({ id, out }) => {
        const on = !out && id === shown
        return (
          <div
            key={id}
            className="ss-seg"
            data-in={id === coming ? '' : undefined}
            data-out={out ? '' : undefined}
            data-removable={removable && !out ? '' : undefined}
            onPointerEnter={(e) => {
              if (out || e.pointerType !== 'mouse') return
              setHover((h) => ({ id, snap: !h }))
            }}
          >
            <button
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-v={out ? undefined : id}
              aria-keyshortcuts={removable ? 'Delete' : undefined}
              className="ss-pick"
              onClick={() => !out && pick(id)}
            >
              <span className="ss-name">{ratio(id)}</span>
            </button>
            {removable && !out && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Remove ${ratio(id)}`}
                className="ss-remove"
                onClick={() => remove(id, false)}
              >
                <Remove />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )

  const more = (
    <button
      type="button"
      className="ss-more"
      aria-label={full ? 'More sizes, all added' : 'More sizes'}
      aria-disabled={full || undefined}
      // Turned off, it still takes the pointer and the focus, so its tooltip can say why.
      onPointerDown={full ? (e) => e.preventDefault() : undefined}
      onKeyDown={full ? (e) => (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') && e.preventDefault() : undefined}
    >
      <Plus />
    </button>
  )

  return (
    <div
      ref={rootRef}
      className="size-switch relative"
      style={{ '--ss-w': `${segW}px`, transform: shift ? `translateX(${-shift}px)` : undefined } as CSSProperties}
    >
      {removable ? track : <Tip label="Keep at least one size">{track}</Tip>}
      {full ? (
        <Tip label="All sizes added">{more}</Tip>
      ) : (
        <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
          <Tip label="More sizes" off={menuOpen}>
            <DropdownMenu.Trigger asChild>{more}</DropdownMenu.Trigger>
          </Tip>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              side="bottom"
              align="start"
              sideOffset={4}
              collisionPadding={8}
              className="z-50 flex w-40 flex-col rounded bg-popover p-1 text-popover-foreground shadow-popover focus-visible:outline-hidden"
              onPointerDownCapture={() => (byPointer.current = true)}
              onKeyDownCapture={() => (byPointer.current = false)}
              onCloseAutoFocus={(e) => {
                // A size was added from the keys: the focus goes to it, on the switch, not back to the "+".
                // By a click: nowhere, so no ring and no "More sizes" tooltip.
                const id = focusNext.current
                if (!id) return
                e.preventDefault()
                focusNext.current = null
                if (!byPointer.current) focusSize(id)
              }}
            >
              {left.map((s) => (
                <DropdownMenu.Item
                  key={s.id}
                  onSelect={() => add(s.id)}
                  className="flex h-9 shrink-0 cursor-default items-center gap-2 rounded-[3px] px-3 text-sm focus-visible:outline-hidden select-none data-highlighted:bg-field"
                >
                  <RatioIcon ratio={s.ratio} />
                  {s.ratio}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {said}
      </span>
    </div>
  )
}

/**
 * A size's shape in the menu: a 1 px #404040 outline, corners 1.5, centred in 16. Its long side is
 * 12 (4:5 9.6 × 12, 2:3 8 × 12, 21:9 12 × 5.1), a square 11, so it doesn't look bigger than the rest.
 */
function RatioIcon({ ratio }: { ratio: string }) {
  const [a, b] = ratio.split(':').map(Number)
  const w = a === b ? 11 : a > b ? 12 : (12 * a) / b
  const h = a === b ? 11 : a > b ? (12 * b) / a : 12
  return (
    <span className="relative size-4 shrink-0" aria-hidden="true">
      <span
        className="absolute rounded-[1.5px] border border-quiet"
        style={{ width: w, height: h, left: (16 - w) / 2, top: (16 - h) / 2 }}
      />
    </span>
  )
}
