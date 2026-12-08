import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { DropdownMenu } from 'radix-ui'
import { sizeDef, sizesLeft } from '../lib/sizes'
import { getFormat } from '../lib/types'
import { Tip } from './designme'
import { Plus, Remove } from './icons'
import './size-switch.css'

/**
 * The size switch over the film, and the "+" beside it (N14, 228:1164 rows 2 and 3; her pick S3b, 232:1335).
 *
 * - The switch shows the video's sizes, in the order they were added. Picking one shows the film at it.
 * - Every size is 60 wide. Under the pointer, while more than one is left, its name slides 9 to the left and its ×
 *   fades in, and nothing else moves (S3b). The × takes the size away: it goes back into the menu in its usual place
 *   (S4). With one size left there's no ×, and a tooltip says "Keep at least one size" (S6).
 * - The "+" sits 8 right of the switch, which stays centred over the film. It opens the menu of what isn't on (S1,
 *   S2: no Custom size). A size picked there joins the end and is picked. With all seven on, the "+" turns off (icon
 *   at 30%, no hover, no menu) and its tooltip says "All sizes added" (S5).
 *
 * Not drawn, closed here: a size coming in grows from nothing and one going out shrinks away, so the switch glides
 * to its new width instead of jumping; the "+" takes the sizes' hover grey (#e6e6e6, its open state's) and names
 * itself in a tooltip, as the tool's other icon-only buttons do. From the keyboard: the arrows pick (a radio group),
 * Delete or Backspace takes the focused size away, and the "+" opens its menu with Enter, Space or the down arrow.
 */

/** A size's width, and the track's inset. */
const SEG_W = 60
const INSET = 2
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
  const [menuOpen, setMenuOpen] = useState(false)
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

  const left = sizesLeft(sizes)
  const full = left.length === 0
  const removable = sizes.length > 1
  const ratio = (id: string) => sizeDef(id)?.ratio ?? getFormat(id).ratio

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
    const shownAt = sizes.indexOf(value)
    // The picked one stays picked and moves left with the sizes after the one going: the knob keeps pace with it.
    // The picked one going: the knob takes the shrink's pace too. On the switch's slower slide it hung past the
    // track's end, under the "+", while the last size shrank away (seen frame by frame, Tue 8 Dec).
    setKnobWith(at <= shownAt)
    setGoing((g) => [...g.filter((x) => x.id !== id), { id, at }])
    later(OUT_MS, () => {
      setGoing((g) => g.filter((x) => x.id !== id))
      setKnobWith(false)
    })
    // The picked one going: the one to its left is picked, or the new first one (lib/sizes.ts removeSize).
    const rest = sizes.filter((x) => x !== id)
    const next = value === id ? rest[Math.max(0, at - 1)] : value
    setSaid(`${ratio(id)} removed. ${ratio(next)} shown.`)
    onRemove(id)
    if (refocus) focusSize(next)
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sizes.indexOf(value)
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
    onValueChange(id)
    focusSize(id)
  }

  const knobAt = Math.max(0, sizes.indexOf(value))

  const track = (
    <div
      ref={trackRef}
      className="ss-track"
      role="radiogroup"
      aria-label="Preview size"
      onKeyDown={onKey}
    >
      <span
        className="ss-knob"
        data-move={knobWith ? 'with' : undefined}
        style={{ left: INSET + knobAt * SEG_W }}
        aria-hidden="true"
      />
      {drawn.map(({ id, out }) => {
        const on = !out && id === value
        return (
          <div
            key={id}
            className="ss-seg"
            data-in={id === coming ? '' : undefined}
            data-out={out ? '' : undefined}
            data-removable={removable && !out ? '' : undefined}
          >
            <button
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-v={out ? undefined : id}
              aria-keyshortcuts={removable ? 'Delete' : undefined}
              className="ss-pick"
              onClick={() => !out && onValueChange(id)}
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
    <div className="size-switch relative">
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
              className="z-50 flex w-40 flex-col rounded bg-popover p-1 text-popover-foreground shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)] outline-none"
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
                  className="flex h-9 shrink-0 cursor-default items-center gap-2 rounded-[3px] px-3 text-sm outline-none select-none data-highlighted:bg-field"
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
 * A size's shape in the menu (232:1215 and on): a 1 px #404040 outline, corners 1.5, centred in 16. Its long side is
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
