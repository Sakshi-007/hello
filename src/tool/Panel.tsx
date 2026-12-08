import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleCardBadge, ToggleCardName } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { CardFace, CardGroup } from '@/components/ui/card-pick'
import { cn } from 'cn'
import { Accordion as AccordionPrimitive, Slider as SliderPrimitive, ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import { LIGHT } from '../lab/directions/peel'
import { fitLogo } from '../lab/kit'
import { CURSOR_COLOURS } from '../lab/directions/notes'
import { logoOne } from '../lab/directions/split-pull'
import type { Who } from '../lab/making'
import { FILMS, filmOf } from '../lib/films'
import { ACCEPTED_TYPES, opticalShift, type PreparedLogo } from '../lib/logo'
import { loadSampleLogo, type SampleLogo } from '../lib/samples'
import { warmInks } from '../videos/logos'
import { LOGO_SIZE, LOGO_SIZE_STEP, sizeRange, type Ratio } from '../lib/logo-size'
import type { LogoZone } from '../lib/render'
import type { Scene } from '../lib/render'
import { CURSOR_NAME_MAX } from '../lib/types'
import { FRAME_NAME_MAX, STICKER_STYLES, stickerStyleOf, type StickerStyle } from '../lib/sticker-style'
import {
  pickOf,
  picksChanged,
  picksReset,
  slotsOf,
  type ShelfItem,
  type StickerPicks,
  type StickerSlot,
} from '../lib/sticker-slots'
import { drawSticker } from '../stickers/bake'
import type { Material } from '../stickers/designs'
import { bakeFor, type Sticker } from '../stickers/scene'
import { Tip } from './designme'
import { FilmLoop } from './FilmLoop'
import { DETENT_EASE, DETENT_MS, EASE_OUT, GLIDE_EASE, GLIDE_HELD_MS, GLIDE_MS, magnet, reducedMotion, SNAP_EASE, SNAP_MS } from './glide'
import { ExportButton, type ExportBlocked } from './ExportDialog'
import { MiddleCut } from './MiddleCut'
import { SampleMenu } from './Samples'
import { ScrollEdge } from './ScrollEdge'
import { Alert as AlertIcon, ChevronDown, ChevronUp, Download, Reset, Star, Upload } from './icons'

/**
 * The editor's panel ("Final final handoff"): 320 wide, docked to the right, full height. Style, then the
 * groups that open one at a time (Logo, Use case, Stickers, Cursors), scrolling; Export pinned under them.
 *
 * T3 builds its frame, T5 its groups (Group, below), T6 Style's looping cards. What's inside each group comes in its
 * own task: Logo T7–T8, Frame name T9, Stickers T10 and N9a (its slots),
 * Cursors N3 (their names) and N4 (their colours), the Export sheet N5.
 */

/**
 * The two Style cards, in the Figma's order: Recommended (Option D) and Lite (Selection; "Calm" until N15, renamed to
 * match the Videos page). Each rests on the moment her still in the Figma shows: Option D's grid with the welcome on
 * their logo (3.8 s of 9), Selection's frame as the welcome lands (5.8 s of 8).
 */
const STYLES = [
  { film: FILMS[0].id, name: 'Recommended', from: 0.42, badge: true },
  { film: FILMS[1].id, name: 'Lite', from: 0.73, badge: false },
]

/** The scene as it was while none of its parts changed, so what's made from it stays the same object too. */
function useSameScene(scene: Scene): Scene {
  const kept = useRef(scene)
  const was = kept.current as unknown as Record<string, unknown>
  const now = scene as unknown as Record<string, unknown>
  const keys = Object.keys(now)
  if (keys.length !== Object.keys(was).length || keys.some((k) => was[k] !== now[k])) kept.current = scene
  return kept.current
}

/**
 * Style: always open, so a plain header (no chevron) over the two cards, 8 apart, no track (the design
 * polish). Each card shows its film with the video's own logo and names, closer in (FilmLoop), and plays it only
 * while a pointer is on it (her note, 7 Dec: playing all the time was worse); under it, its name bar. The picked one
 * sits on the blue sheet and a card under the pointer rises, the Videos rail's look and the same code (card-pick.tsx;
 * her ask, 7 Dec, late night: until then the picked card's name bar went ink). Picking one switches the film.
 */
export function StyleGroup({ scene, onFilm }: { scene: Scene; onFilm: (id: string) => void }) {
  const [hovered, setHovered] = useState<string | null>(null)
  // Each card's scene, the same object until something in the video changes: a card's still is drawn again only
  // when its scene is a new one (FilmLoop), and the editor builds a new scene every render.
  const same = useSameScene(scene)
  const cards = useMemo(
    () => new Map(STYLES.map((s) => [s.film, { ...same, settings: { ...same.settings, film: s.film } }])),
    [same],
  )
  return (
    <div className="border-b px-4 pb-6">
      <div className="flex h-12 items-center text-sm font-semibold">Style</div>
      <div className="pt-2">
        <CardGroup value={scene.settings.film} onValueChange={(v) => v && onFilm(v)} aria-label="Style">
          {STYLES.map((s) => (
            <ToggleGroupItem
              key={s.film}
              value={s.film}
              aria-label={s.name}
              // A hover: a touch has none, so a tap only picks.
              onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(s.film)}
              onPointerLeave={() => setHovered((h) => (h === s.film ? null : h))}
            >
              <CardFace>
                <FilmLoop
                  scene={cards.get(s.film)!}
                  from={s.from}
                  playing={hovered === s.film}
                />
                <ToggleCardName>
                  {s.name}
                  {s.badge && (
                    <ToggleCardBadge>
                      <Star />
                    </ToggleCardBadge>
                  )}
                </ToggleCardName>
              </CardFace>
            </ToggleGroupItem>
          ))}
        </CardGroup>
      </div>
    </div>
  )
}

/** The pinned Export row as /kit draws it, shut: 60 tall, the ink button across it, its chevron saying it opens upward.
 * The editor's is ExportDialog's ExportButton (N21), which has no chevron now and opens the export dialog. */
export function ExportRow({ onExport }: { onExport?: () => void }) {
  return (
    <div className="border-t">
      <div className="flex h-[60px] items-center px-4">
        <Button className="w-full justify-between" onClick={onExport}>
          <span className="size-4" />
          <span className="flex items-center gap-1.5">
            <Download />
            Export
          </span>
          <ChevronUp />
        </Button>
      </div>
    </div>
  )
}

/**
 * A label row over its control: Regular 12 grey, an optional note on the right, 8 above the control.
 * The label names the control (`htmlFor`). A note is for the eye (a counter: the field says it in words, TextField),
 * unless it has an id (`noteId`): then it's a hint the controls point to (`aria-describedby`), as Cursors' is.
 */
function Field({
  label,
  htmlFor,
  note,
  noteId,
  children,
}: {
  label: string
  htmlFor?: string
  note?: string
  noteId?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-4 items-center justify-between text-xs text-muted-foreground">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {note && (
          <span id={noteId} aria-hidden={!noteId}>
            {note}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

/** Done typing a name the film shows (Enter, or Escape): focus goes back to the group's header, as in tldraw. */
function doneTyping(field: HTMLElement) {
  field
    .closest<HTMLElement>('[data-slot="accordion-item"]')
    ?.querySelector<HTMLElement>('[data-slot="accordion-trigger"]')
    ?.focus()
}

/**
 * A text the film shows, where the film's own stands in for an empty one (T9, T10, N3). `value` is as typed; empty
 * means the film shows its own (`fallback`), and the field shows that too, in ink, so it can be edited from there
 * ("imagining experiences" → "imagining better tools", the Figma's typing state). Emptied while typing, the film goes
 * back to its own and the field shows it greyed as a hint; leaving the field fills it in again. Typing the film's own
 * back counts as unchanged, so Reset goes. Returns what the field shows, and the props for its input.
 */
function useOwnOrTyped(value: string, fallback: string, onChange: (value: string) => void) {
  // While focused, the field holds exactly what's typed (it may be empty); otherwise it shows what the film shows.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value || fallback)
  return {
    shown,
    input: {
      value: shown,
      placeholder: fallback,
      onFocus: () => setDraft(value || fallback),
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value
        setDraft(v)
        // Only spaces, or the film's own typed back, is the film's own.
        onChange(v.trim() === '' || v.trim() === fallback ? '' : v)
      },
      onBlur: () => setDraft(null),
    },
  }
}

/**
 * A short text the film shows (T9 and T10: the frame's name, the sticker's words), with the Figma's live counter
 * ("21 / 28") that stops input at its limit. Empty, it's the film's own (useOwnOrTyped).
 */
function TextField({
  label,
  name,
  max,
  value,
  fallback,
  onChange,
  film,
}: {
  label: string
  /** The group's name, which the field is also called by a screen reader (with the label). */
  name: string
  max: number
  value: string
  fallback: string
  onChange: (value: string) => void
  /**
   * The thing in the film it renames, as tldraw renames it (N6): the stage finds the focused field by it
   * (`data-film-text`), zooms onto that thing and draws tldraw's editing look there (no caret: you type in the field, not on the film).
   * Enter or Escape is done, as in tldraw: focus goes back to the group's header, and the stage zooms back out.
   */
  film?: 'frame-name'
}) {
  const id = useId()
  const { shown, input } = useOwnOrTyped(value, fallback, onChange)
  return (
    <Field label={label} htmlFor={id} note={`${shown.length} / ${max}`}>
      <Input
        id={id}
        {...input}
        data-film-text={film}
        onKeyDown={
          film
            ? (e) => {
                if ((e.key !== 'Enter' && e.key !== 'Escape') || e.nativeEvent.isComposing) return
                e.preventDefault()
                doneTyping(e.currentTarget)
              }
            : undefined
        }
        maxLength={max}
        spellCheck={false}
        autoComplete="off"
        aria-label={`${name}: ${label}`}
        aria-description={`${shown.length} of ${max} characters`}
      />
    </Field>
  )
}

/**
 * Cursors (N3, N4, as the final final handoff draws them, and the design polish's palette):
 * "Names" with its hint, then a field for each of the three people, in the crew's order (split.ts crew), each with
 * their colour as a 16 chip in it. The films' tags take what's typed; empty, the film's own name (useOwnOrTyped). No
 * counter: a tag shows what fits in tldraw's 120 and ends in "…" (kit.ts tagText), which the hint heads off.
 *
 * The seven colours open under a person's field when their name is clicked or tabbed into, or their chip is pressed
 * (one person at a time); the chip shuts them again, and so do Escape, a press anywhere outside the names and focus
 * going to anything outside that person. Picking a colour leaves them open, so another can be tried.
 *
 * No two people share a colour (her call, Mon 7 Dec): another person's colour is taken, and can't be picked.
 */
function CursorNames({
  typed,
  colours,
  own,
  onChange,
  onColours,
}: {
  typed: string[]
  colours: string[]
  own: Who[]
  onChange: (names: string[]) => void
  onColours: (colours: string[]) => void
}) {
  const hint = useId()
  const [open, setOpen] = useState<number | null>(null)
  const rows = useRef<(HTMLDivElement | null)[]>([])
  // Each person's colour now (their pick, or the film's own), and the name they go by.
  const worn = own.map((who, i) => CURSOR_COLOURS.find((c) => c.id === colours[i]) ?? CURSOR_COLOURS.find((c) => c.hex === who.color) ?? null)
  const names = own.map((who, i) => (typed[i] ?? '').trim() || who.name)
  // Shut when a press lands outside every name, or focus goes anywhere outside the open one. A press on another name
  // opens that one instead (its own handlers), and an update queued by them wins, as `shut` only clears its own.
  useEffect(() => {
    if (open === null) return
    const was = open
    const shut = () => setOpen((o) => (o === was ? null : o))
    const inRow = (t: EventTarget | null, i: number) => t instanceof Node && !!rows.current[i]?.contains(t)
    const press = (e: PointerEvent) => {
      if (!own.some((_, i) => inRow(e.target, i))) shut()
    }
    const focus = (e: FocusEvent) => {
      if (!inRow(e.target, was)) shut()
    }
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('focusin', focus)
    return () => {
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('focusin', focus)
    }
  }, [open, own])
  return (
    <Field label="Names" note="First names read best." noteId={hint}>
      {own.map((who, i) => {
        const picked = worn[i]
        // The colours the others wear, and whose they are (one already shared stays this person's own to keep).
        const taken: Record<string, string> = {}
        worn.forEach((c, j) => {
          if (j !== i && c && c.id !== picked?.id) taken[c.id] = names[j]
        })
        return (
          <NameField
            key={i}
            rowRef={(el) => {
              rows.current[i] = el
            }}
            who={who}
            colour={picked ?? null}
            taken={taken}
            value={typed[i] ?? ''}
            hint={hint}
            open={open === i}
            onOpen={(o) => setOpen(o ? i : null)}
            onChange={(v) => onChange(own.map((_, j) => (j === i ? v : (typed[j] ?? ''))))}
            // The film's own colour picked back counts as unchanged, so Reset goes.
            onColour={(id) =>
              onColours(own.map((w, j) => (j === i ? (CURSOR_COLOURS.find((c) => c.id === id)?.hex === w.color ? '' : id) : (colours[j] ?? ''))))
            }
          />
        )
      })}
    </Field>
  )
}

type CursorColour = (typeof CURSOR_COLOURS)[number]

/**
 * One person's name: the field, 12 in, their chip, 8, then the name, so the text starts 36 in. The chip is
 * the palette's button (N4): a 32 target round it, the chip growing to 18 under the pointer (as the tiles' dots do),
 * and its colour changing in 160 ms when one is picked. Under the field, their palette, when open: it also opens by
 * itself as the name is clicked or tabbed into (her call, Mon 7 Dec), with the caret staying in the name.
 */
function NameField({
  rowRef,
  who,
  colour,
  taken,
  value,
  hint,
  open,
  onOpen,
  onChange,
  onColour,
}: {
  rowRef: (el: HTMLDivElement | null) => void
  who: Who
  colour: CursorColour | null
  taken: Record<string, string>
  value: string
  hint: string
  open: boolean
  onOpen: (open: boolean) => void
  onChange: (v: string) => void
  onColour: (id: string) => void
}) {
  const { shown, input } = useOwnOrTyped(value, who.name, onChange)
  const chip = useRef<HTMLButtonElement>(null)
  const palette = useId()
  // The name the palette is for: as typed, or the film's own (the handoff's "Cursor colour, Max").
  const name = shown.trim() || who.name
  const hex = colour?.hex ?? who.color
  // Opened from the keyboard, focus goes to the picked colour, so the arrows work straight away.
  const [focusIn, setFocusIn] = useState(false)
  // Opened from the name, focus stays in it.
  const openHere = () => {
    if (open) return
    setFocusIn(false)
    onOpen(true)
  }
  return (
    <div
      ref={rowRef}
      // Who this row is on the film: the stage zooms a little onto their tag while their name is focused, or anything
      // in the row is, or their colours are open (her ask, 7 Dec, late night). By their colour, as the film draws
      // them; the row by the film's own name for them, which never changes.
      data-film-cursor={hex}
      data-film-row={who.name}
      data-open={open || undefined}
    >
      <div className="relative">
        <Tip label="Change colour" off={open}>
          <button
            ref={chip}
            type="button"
            aria-label={`${name}’s colour, ${colour?.label ?? ''}`}
            aria-expanded={open}
            aria-controls={palette}
            onClick={(e) => {
              setFocusIn(!open && e.detail === 0)
              onOpen(!open)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && open) {
                e.preventDefault()
                onOpen(false)
              }
            }}
            className="group/chip absolute top-0.5 left-1 z-10 grid size-8 cursor-pointer place-items-center rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              aria-hidden
              className="cursor-chip size-4 rounded motion-safe:group-hover/chip:scale-[1.125]"
              style={{ backgroundColor: hex }}
            />
          </button>
        </Tip>
        <Input
          {...input}
          maxLength={CURSOR_NAME_MAX}
          spellCheck={false}
          autoComplete="off"
          className="pl-9"
          aria-label={colour ? `${colour.label} cursor’s name` : 'Cursor’s name'}
          aria-describedby={hint}
          onFocus={() => {
            input.onFocus()
            openHere()
          }}
          // Already focused (shut with the chip or Escape), a click opens it again.
          onPointerDown={openHere}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape' && open) {
              e.preventDefault()
              onOpen(false)
            } else if (e.key === 'Enter' || e.key === 'Escape') {
              // Done, as with Use case's name: back to the group's header, and the stage zooms back out.
              e.preventDefault()
              doneTyping(e.currentTarget)
            }
          }}
        />
      </div>
      <Palette
        id={palette}
        open={open}
        focusIn={focusIn}
        name={name}
        picked={colour?.id ?? null}
        taken={taken}
        onPick={onColour}
        onClose={() => {
          onOpen(false)
          chip.current?.focus()
        }}
      />
    </div>
  )
}

/** How long the palette takes to open or shut: not drawn in the Figma, so the tiles' own curve, quick (Claude's). */
const PALETTE_MS = 200
const PALETTE_EASE = EASE_OUT

/**
 * The seven colours under a name (handoff 4): 36 tiles spread across the 288 row, 6 apart, 8 under the field. It opens
 * by growing to its height (the rows below move down with it) and fading in; it shuts the same way. Open and still,
 * nothing clips it, so the focus rings show whole.
 *
 * A radio group, "Cursor colour, Max": the arrows move between tiles (round the ends), Home and End go to the ends,
 * Enter or Space picks, as on the live page; Escape shuts it and hands focus back to the chip. The arrows step over
 * the colours others have taken, as a radio group steps over disabled radios.
 */
function Palette({
  id,
  open,
  focusIn,
  name,
  picked,
  taken,
  onPick,
  onClose,
}: {
  id: string
  open: boolean
  focusIn: boolean
  name: string
  picked: string | null
  /** Colour id → the name of who has it. */
  taken: Record<string, string>
  onPick: (id: string) => void
  onClose: () => void
}) {
  const group = useRef<HTMLDivElement>(null)
  // Clipped while it moves, not once it's open and still.
  const [still, setStill] = useState(open)
  // The tile Tab lands on: the picked one, or where the arrows last went.
  const [tab, setTab] = useState(() => Math.max(0, CURSOR_COLOURS.findIndex((c) => c.id === picked)))
  useEffect(() => {
    setTab(Math.max(0, CURSOR_COLOURS.findIndex((c) => c.id === picked)))
  }, [picked])
  // With reduced motion it doesn't grow (it fades in 120 ms), so it's still at once.
  const reduce = reducedMotion()
  useEffect(() => {
    setStill(open && reduce)
    if (open && focusIn) group.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [open, focusIn, reduce])
  // To the first colour from `to` that's free, going `dir`, round the ends.
  const move = (to: number, dir: 1 | -1) => {
    const all = CURSOR_COLOURS.length
    for (let k = 0; k < all; k++) {
      const n = (((to + dir * k) % all) + all) % all
      if (taken[CURSOR_COLOURS[n].id]) continue
      setTab(n)
      group.current?.querySelectorAll<HTMLElement>('[role=radio]')[n]?.focus()
      return
    }
  }
  return (
    <div
      className="grid"
      style={{
        gridTemplateRows: open ? '1fr' : '0fr',
        opacity: open ? 1 : 0,
        transition: reduce
          ? 'opacity 120ms linear'
          : `grid-template-rows ${PALETTE_MS}ms ${PALETTE_EASE}, opacity ${open ? PALETTE_MS : 120}ms ${PALETTE_EASE}`,
      }}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === 'grid-template-rows') setStill(true)
      }}
      inert={!open}
    >
      <div className={open && still ? 'min-h-0' : 'min-h-0 overflow-hidden'}>
        <div
          ref={group}
          id={id}
          role="radiogroup"
          aria-label={`Cursor colour, ${name}`}
          className="flex justify-between pt-2"
          onKeyDown={(e) => {
            const i = CURSOR_COLOURS.findIndex((c) => c.id === (e.target as HTMLElement).dataset.colour)
            if (i < 0) return
            const end = CURSOR_COLOURS.length - 1
            const to = ({ ArrowRight: [i + 1, 1], ArrowDown: [i + 1, 1], ArrowLeft: [i - 1, -1], ArrowUp: [i - 1, -1], Home: [0, 1], End: [end, -1] } as const)[
              e.key as 'Home'
            ]
            if (to !== undefined) {
              e.preventDefault()
              move(...to)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              onClose()
            }
          }}
        >
          {CURSOR_COLOURS.map((c, i) => (
            <Swatch key={c.id} colour={c} picked={c.id === picked} takenBy={taken[c.id]} tabbable={i === tab} onPick={() => onPick(c.id)} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** The Flood (handoff 5): 240 ms on the tiles' curve; the pick lands at 85% of it; then the circle fades in 60 ms. */
const FLOOD_MS = 240
const FLOOD_LANDS = 0.85
const FLOOD_FADE_MS = 60
const PRESS_MS = 110

/**
 * One colour's tile (the look and its motion are in tool.css). Picking it floods it: a circle of its colour
 * grows from the point pressed (from the keyboard, its centre) until it covers the farthest corner, clipped by the
 * tile, and the pick lands as it nearly does, so the tick draws in on a full tile. The picked one does nothing. With
 * reduced motion, no circle: the pick lands at once and the tile fades to picked in 120 ms.
 *
 * Taken by someone else, it fades back, doesn't answer the pointer, and says whose it is under the pointer.
 */
function Swatch({
  colour,
  picked,
  takenBy,
  tabbable,
  onPick,
}: {
  colour: CursorColour
  picked: boolean
  takenBy?: string
  tabbable: boolean
  onPick: () => void
}) {
  const button = useRef<HTMLButtonElement>(null)
  const tile = useRef<HTMLSpanElement>(null)
  // The pick waiting for its Flood to land: if the tile goes first (the group shuts), it lands at once.
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; land: () => void } | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  useEffect(
    () => () => {
      const p = pending.current
      if (!p) return
      clearTimeout(p.timer)
      p.land()
    },
    [],
  )
  const flood = (cx: number | null, cy: number | null) => {
    const b = button.current!
    const t = tile.current!
    b.dataset.pressed = ''
    setTimeout(() => delete b.dataset.pressed, PRESS_MS)
    if (reducedMotion()) {
      pick.current()
      return
    }
    // The point pressed, in the tile's own 36 (it may be dipped to 94% just now).
    const r = t.getBoundingClientRect()
    const s = r.width / t.offsetWidth || 1
    const w = t.offsetWidth
    const h = t.offsetHeight
    const x = cx == null ? w / 2 : Math.max(0, Math.min(w, (cx - r.left) / s))
    const y = cy == null ? h / 2 : Math.max(0, Math.min(h, (cy - r.top) / s))
    const R = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y))
    const circle = document.createElement('span')
    circle.className = 'swatch-flood'
    Object.assign(circle.style, { left: `${x - R}px`, top: `${y - R}px`, width: `${2 * R}px`, height: `${2 * R}px` })
    t.appendChild(circle)
    const grow = circle.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: FLOOD_MS,
      easing: EASE_OUT,
      fill: 'forwards',
    })
    const land = () => {
      pending.current = null
      pick.current()
    }
    pending.current = { timer: setTimeout(land, FLOOD_MS * FLOOD_LANDS), land }
    grow.finished
      .then(() => circle.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLOOD_FADE_MS, easing: 'ease-out', fill: 'forwards' }).finished)
      .catch(() => {})
      .finally(() => circle.remove())
  }
  return (
    <Tip label={`Taken by ${takenBy ?? ''}`} off={!takenBy}>
      <button
        ref={button}
        type="button"
        role="radio"
        aria-checked={picked}
        aria-label={colour.label}
        aria-disabled={takenBy ? true : undefined}
        aria-description={takenBy ? `Taken by ${takenBy}` : undefined}
        data-colour={colour.id}
        data-taken={takenBy ? '' : undefined}
        tabIndex={tabbable && !takenBy ? 0 : -1}
        onClick={(e) => {
          if (picked || takenBy) return
          const keyboard = e.detail === 0
          flood(keyboard ? null : e.clientX, keyboard ? null : e.clientY)
        }}
        className="swatch grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[taken]:cursor-not-allowed"
        style={{ '--c': colour.hex } as CSSProperties}
      >
        <span ref={tile} className="swatch-tile">
          <span className="swatch-dot" />
          <svg className="swatch-tick" viewBox="0 0 16 16" aria-hidden>
            <path pathLength={1} d="M4.2 8.4 6.9 11 11.8 5.4" />
          </svg>
        </span>
      </button>
    </Tip>
  )
}

/**
 * A Sticker style tile's picture: the films' own Select sticker (Option D's grid, the same seed), baked by
 * peel's renderer in that material, 40 px, so the tile shows what the films will. The Figma's stand-ins were renders
 * of the same sticker.
 */
const TILE_STICKER: Sticker = { id: 'tile-select', design: 'pointer', rot: 0, seed: 3 }
/** Its die-cut across this much of the 40 px tile, as in the stand-ins (180 of 240). */
const TILE_CUT = 30

function StickerTile({ material }: { material: Material }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const size = 40
    c.width = size * dpr
    c.height = size * dpr
    const ctx = c.getContext('2d')!
    // Baked at the size it's drawn: the pointer's cut is 124 units wide (104 and its 10-unit edge each side).
    const k = (TILE_CUT * dpr) / 124
    const b = bakeFor(TILE_STICKER, '', { face: 'plex', material }, k)
    ctx.clearRect(0, 0, c.width, c.height)
    drawSticker(ctx, b, { x: c.width / 2, y: c.height / 2 - dpr, rot: 0, scale: 1, lift: 0, opacity: 1 }, LIGHT, k)
  }, [material])
  return <canvas ref={ref} className="size-10" aria-hidden />
}

/** Sticker style: the four tiles on their grey track; the picked one white, its name in ink. */
function StickerStyles({ value, onChange }: { value: StickerStyle; onChange: (v: StickerStyle) => void }) {
  return (
    <ToggleGroup
      type="single"
      size="tile"
      value={value}
      onValueChange={(v) => v && onChange(v as StickerStyle)}
      aria-label="Sticker style"
      className="w-full"
    >
      {STICKER_STYLES.map((s) => (
        <ToggleGroupItem key={s.id} value={s.id}>
          <StickerTile material={s.material} />
          {s.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** The room round a shelf sticker's cut, in sticker units, across and down (the Figma's renders). */
const SHELF_PAD_W = 57
const SHELF_PAD_H = 56

/**
 * A shelf item's sticker on a canvas `w` × `h` (N9a): its die-cut fitted inside `fitW` × `fitH` in the middle, baked by
 * peel's renderer in the video's Sticker style, so the panel shows what the film will. The room round the box is
 * for the sticker's shadow.
 */
export function ShelfSticker({
  item,
  material,
  w,
  h,
  fitW,
  fitH,
}: {
  item: ShelfItem
  material: Material
  w: number
  h: number
  fitW: number
  fitH: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
    const ctx = c.getContext('2d')!
    const look = { face: 'plex' as const, material }
    const text = item.text ?? ''
    // The cut at k = 1 gives its shape (the bake pads 3 units round it); then baked at the size it's drawn. The box
    // holds the cut with its shadow's room, as the Figma's renders do (measured on them: 26 units left, 31 right, 23
    // above, 33 below), so the cut sits a little up and left of the box's middle.
    const one = bakeFor(item.sticker, text, look, 1)
    const k = Math.min(fitW / (one.w - 6 + SHELF_PAD_W), fitH / (one.h - 6 + SHELF_PAD_H)) * dpr
    const b = bakeFor(item.sticker, text, look, k)
    ctx.clearRect(0, 0, c.width, c.height)
    const pose = { x: c.width / 2 - 2.5 * k, y: c.height / 2 - 5 * k, rot: 0, scale: 1, lift: 0, opacity: 1 }
    drawSticker(ctx, b, pose, LIGHT, k / 2)
  }, [item, material, w, h, fitW, fitH])
  return <canvas ref={ref} style={{ width: w, height: h }} aria-hidden />
}

/**
 * The film's stickers that can change, one row each (N9a, the sticker handoff §2): "In the
 * grid", then per slot a 48 tall row, its pick's thumbnail on the tile's own colour (36, the sticker 26; the grey
 * tile with its 1 px line), the pick's name, a chevron. One row open at a time (`open`, held by the editor, so the
 * stage can dim the rest): its shelf sits under it, three across, 64 tall, the pick ringed in 2 px ink. Pictures sit on
 * their tile's colour (G2), word stickers on the panel's grey as ready-made tiles (W2), with "Pick one · 6 to pick
 * from" over them. Under the pointer a tile wears the docked shelf's ring (ink at 20%, build note 3), and a row's
 * chevron goes ink (no hover is drawn for the rows: the Logo tile's). Esc shuts the open row.
 *
 * A shelf is a radio group (one pick), its row the button that opens it; the row says where the slot is (a screen
 * reader hears "Yellow tile: Pen").
 */
function StickerSlots({
  slots,
  picks,
  onPick,
  open,
  onOpen,
  material,
}: {
  slots: StickerSlot[]
  picks: StickerPicks
  onPick: (slot: string, item: string) => void
  open: string | null
  onOpen: (slot: string | null) => void
  material: Material
}) {
  const rows = useRef<HTMLDivElement>(null)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-4 items-center text-xs text-muted-foreground">In the grid</div>
      <AccordionPrimitive.Root
        ref={rows}
        type="single"
        collapsible
        value={open ?? ''}
        onValueChange={(v) => onOpen(v || null)}
        className="flex flex-col gap-2"
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !open) return
          e.stopPropagation()
          onOpen(null)
          rows.current?.querySelector<HTMLButtonElement>(`[data-slot-row="${open}"]`)?.focus()
        }}
      >
        {slots.map((slot) => {
          const pick = pickOf(slot, picks)
          const word = slot.kind === 'word'
          return (
            <AccordionPrimitive.Item
              key={slot.id}
              value={slot.id}
              // The word shelf ends the list: the room under a shelf (for the next row, and its tiles' focus rings)
              // is the group's own there.
              className="last:data-[state=open]:-mb-2.5"
            >
              <AccordionPrimitive.Header asChild>
                <div>
                  <AccordionPrimitive.Trigger
                    data-slot-row={slot.id}
                    className="group/slot flex h-12 w-full items-center gap-3 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        'grid size-9 shrink-0 place-items-center rounded',
                        word && 'border border-border',
                      )}
                      style={{ background: slot.tile }}
                    >
                      {pick && <ShelfSticker item={pick} material={material} w={34} h={34} fitW={26} fitH={26} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="sr-only">{slot.place}: </span>
                      {pick?.name ?? 'None'}
                    </span>
                    {/* Under the pointer the chevron goes ink, as the Logo tile's Replace does (150 ms). */}
                    <ChevronDown className="shrink-0 text-muted-foreground transition-colors duration-150 group-hover/slot:text-foreground group-data-[state=open]/slot:hidden" />
                    <ChevronUp className="hidden shrink-0 text-muted-foreground transition-colors duration-150 group-hover/slot:text-foreground group-data-[state=open]/slot:block" />
                  </AccordionPrimitive.Trigger>
                </div>
              </AccordionPrimitive.Header>
              {/* Out to the panel's edges and 10 under the tiles, so a focus ring 2 out shows whole while it clips. */}
              <AccordionContent className="gap-2 pb-2.5">
                {word && (
                  <div className="flex h-4 items-center justify-between text-xs text-muted-foreground">
                    <span>Pick one</span>
                    <span>{slot.shelf.length} to pick from</span>
                  </div>
                )}
                <ToggleGroupPrimitive.Root
                  type="single"
                  value={pick?.id ?? ''}
                  onValueChange={(v) => v && onPick(slot.id, v)}
                  aria-label={`${slot.place}: ${slot.shelf.length} to pick from`}
                  className="grid grid-cols-3 gap-2"
                >
                  {slot.shelf.map((it) => (
                    <ToggleGroupPrimitive.Item
                      key={it.id}
                      value={it.id}
                      aria-label={it.name}
                      className="grid h-16 place-items-center rounded transition-shadow duration-150 focus-visible:outline-hidden hover:shadow-tile-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=on]:shadow-[inset_0_0_0_2px_var(--foreground)]"
                      style={{ background: word ? 'var(--field)' : slot.tile }}
                    >
                      <ShelfSticker
                        item={it}
                        material={material}
                        w={88}
                        h={62}
                        fitW={word ? 78 : 74}
                        fitH={word ? 52 : 48}
                      />
                    </ToggleGroupPrimitive.Item>
                  ))}
                </ToggleGroupPrimitive.Root>
              </AccordionContent>
            </AccordionPrimitive.Item>
          )
        })}
      </AccordionPrimitive.Root>
    </div>
  )
}

/**
 * One of the groups that open one at a time (all shut, then with long values). Shut, its row shows what it's
 * set to, cut in the middle to fit. Open, Reset shows only if something in it differs from its default; pressing it
 * puts everything back and hands focus to the group's row, since Reset itself goes away.
 *
 * Editing it (T7a): opening it (the Accordion's change), focus coming into one of its controls from outside them, or
 * Reset, calls `onEdit`, and the film pauses on the group's slot (src/lib/slots.ts). Moving between its own controls
 * doesn't, so a moment found by scrubbing stays until focus comes back from the film.
 */
function Group({
  id,
  name,
  value,
  cut,
  changed = false,
  onReset,
  onEdit,
  children,
}: {
  id: string
  name: string
  value?: string
  /** Where its shut value is cut: "end" for a list (AccordionTrigger). */
  cut?: 'middle' | 'end'
  changed?: boolean
  onReset?: () => void
  onEdit: (id: string) => void
  children: ReactNode
}) {
  const row = useRef<HTMLButtonElement>(null)
  return (
    <AccordionItem value={id}>
      <AccordionTrigger
        ref={row}
        value={value}
        cut={cut}
        actions={
          changed && onReset ? (
            <Button
              variant="quiet"
              aria-label={`Reset ${name}`}
              onClick={() => {
                onReset()
                onEdit(id)
                row.current?.focus()
              }}
            >
              <Reset />
              Reset
            </Button>
          ) : undefined
        }
      >
        {name}
      </AccordionTrigger>
      <AccordionContent
        onFocus={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onEdit(id)
        }}
      >
        {children}
      </AccordionContent>
    </AccordionItem>
  )
}

/** The Logo group's one amber note (N8): which, logoNoteOf decides. */
export type LogoNote = 'removed' | 'box' | 'small' | 'text'

/**
 * A PNG drawn more than this many times its own pixels, in the largest export, looks blurry (N8): the Logo group says
 * so. Half again is about where a sharp black edge starts to look soft in a 1080 video.
 */
export const STRETCH_BLURRY = 1.5

/**
 * The one amber note for a logo, the most telling first (N8): the box the films will draw, then blur, then T8's, then
 * live text. `stretch` is how far the largest export stretches it (lib/render.ts, logoStretch). The editor and New
 * video both ask here.
 */
export function logoNoteOf(logo: PreparedLogo, stretch: number): LogoNote | null {
  if (logo.onBox) return 'box'
  if (stretch > STRETCH_BLURRY) return 'small'
  if (logo.backgroundRemoved) return 'removed'
  if (logo.liveText) return 'text'
  return null
}

/**
 * Its words. Each says what the video will do with this file, then what would do better, as T8's note does (the
 * Figma's). Only one shows: the Editor picks the most telling.
 */
export const LOGO_NOTES: Record<LogoNote, string> = {
  removed: 'We removed the background. Check the edges look clean.',
  box: 'This file’s background will show in the video as a black block. For just the logo, use an SVG or a PNG with a white or see-through background.',
  small: 'This logo is small, so it may look blurry in the video. A bigger PNG, or an SVG, will look sharp.',
  text: 'Outline the text in this SVG so it shows in its own font.',
}

export function Panel({
  scene,
  onFilm,
  logo,
  logoName,
  logoError,
  logoErrorAt,
  logoNote,
  onLogoFile,
  sizeRatio,
  logoSize,
  logoZone,
  onLogoSize,
  onLogoSizeHeld,
  onLogoSizeDrag,
  logoSizeHeld,
  logoSizeGlide,
  logoChanged,
  onLogoReset,
  frameName,
  frameNameShown,
  onFrameName,
  stickerStyle,
  onStickerStyle,
  stickerPicks,
  onStickerPicks,
  openSticker,
  onOpenSticker,
  cursorNames,
  cursorCrew,
  onCursorNames,
  cursorColours,
  onCursorColours,
  onEdit,
  openGroup,
  openedAt,
  onOpenGroup,
  onExport,
  exportBlocked,
}: {
  /** What the films draw (its film is the one picked): Style's cards play it in each film. */
  scene: Scene
  onFilm: (id: string) => void
  logo: PreparedLogo | null
  logoName: string | null
  /** Why the latest file couldn't be the logo (N8), in words; null when there's nothing to say. */
  logoError: string | null
  /** When that was: each new one opens the Logo group, wherever the file came from (a drop on the stage too). */
  logoErrorAt: number
  /** The amber note under the logo, if any. */
  logoNote: LogoNote | null
  /** A file to be the logo; a sample comes as its download, with its file's name for when it can't be loaded. */
  onLogoFile: (file: File | Promise<File>, sampleName?: string) => Promise<void>
  /** The ratio the stage shows: the Size row changes that ratio's size, and says which (T7). */
  sizeRatio: Ratio
  /** That ratio's size, a share of the film's own (1 = 100%). */
  logoSize: number
  /** The logo's happy zone in that ratio (render.ts logoZone): out of it the Size field turns red. Null: no logo. */
  logoZone: LogoZone | null
  /** A new size, and how long it glides there (ms): quick while held, longer for a key pressed once (N2). */
  onLogoSize: (size: number, glideMs: number) => void
  /** The Size slider is held (dragged, or an arrow key held down) or let go: the films draw quick frames meanwhile. */
  onLogoSizeHeld: (held: boolean) => void
  /** Dragged: the size the pointer has it at, pulled toward its stop, between stops too (the stage follows it); null
   * once it's let go, as onLogoSize lands it on the stop. */
  onLogoSizeDrag: (size: number | null) => void
  /** It's held now: its knob wears the halo. False as soon as it's let go, or when play is pressed mid-drag. */
  logoSizeHeld: boolean
  /** How long the latest size change glides (ms), so the field's fill lands with the stage's logo. */
  logoSizeGlide: number
  /** The shown ratio's Size differs from where it starts: Reset sets back only that one. */
  logoChanged: boolean
  onLogoReset: () => void
  /** As typed; empty means the film shows its own (frameNameShown). */
  frameName: string
  /** What the film shows as the frame's name when none is typed. */
  frameNameShown: string
  onFrameName: (name: string) => void
  /** What every sticker in both films is made of (T10). */
  stickerStyle: StickerStyle
  onStickerStyle: (style: StickerStyle) => void
  /** Which sticker each slot shows (N9a), by slot id; a slot not in it shows its start. */
  stickerPicks: StickerPicks
  onStickerPicks: (picks: StickerPicks) => void
  /** The slot whose row is open in Stickers, or null (held by the editor: the stage dims the rest round it). */
  openSticker: string | null
  onOpenSticker: (slot: string | null) => void
  /** The three cursors' names as typed (N3), in the crew's order; an empty one is the film's own. */
  cursorNames: string[]
  /** The three people the film shows when nothing is typed: their own names and their colours (split.ts crew). */
  cursorCrew: Who[]
  onCursorNames: (names: string[]) => void
  /** Their colours as picked (N4): ids from the seven, in the crew's order; an empty one is the film's own. */
  cursorColours: string[]
  onCursorColours: (colours: string[]) => void
  /** A group is being edited (opened, or a control in it focused or reset): the film jumps to its slot. Null when
   * the open group shuts. */
  onEdit: (group: string | null) => void
  /** The open group, or '' (held by the editor since N12: a mark on the player's track opens its group too). */
  openGroup: string
  /** When it was last opened (from the panel or a mark), so opening Use case again focuses its field again. */
  openedAt: number
  onOpenGroup: (group: string) => void
  /** Open the export dialog. */
  onExport: () => void
  /** What stops an export (no logo, or a browser that can't make videos); null when nothing. */
  exportBlocked: ExportBlocked | null
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  // The picked film's stickers that can change (N9a): Recommended's three. Lite has none (its extra sticker was dropped).
  const filmId = filmOf(scene.settings.film).id
  const slots = slotsOf(filmId)
  // N18: the samples (Samples.tsx), in a menu the file's button opens (her pick). A picked one shows as picked at
  // once, while its file loads; then it's the logo's own name that says so.
  const [sampleMenu, setSampleMenu] = useState(false)
  const [pendingSample, setPendingSample] = useState<string | null>(null)
  const pickSample = (s: SampleLogo) => {
    setPendingSample(s.fileName)
    setSampleMenu(false)
    void onLogoFile(loadSampleLogo(s), s.fileName).finally(() => setPendingSample(null))
  }
  const pickedSample = pendingSample ?? (logo ? logoName : null)
  // Their ink tiles, drawn one at a time when the page is idle, so they're there when Logo opens.
  useEffect(() => warmInks(), [])
  // The open group (N8) is held by the editor, so a file that can't be used can open Logo to say why, even when it
  // was dropped on the stage with another group open, or none, and so a mark on the track can open its group (N12).
  // Opening one is an edit like any (the film goes to its slot).
  const openTo = (group: string) => {
    onOpenGroup(group)
    onEdit(group || null)
  }
  useEffect(() => {
    if (logoErrorAt && openGroup !== 'logo') openTo('logo')
    // Only a new error opens it; shutting Logo afterwards is hers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logoErrorAt])
  // Opening Use case (its header or its mark) goes straight into its field, so the stage zooms onto the frame's name
  // at once (N6) and typing renames it: opening it means editing it (her ask, 7 Dec, late night). The caret goes at
  // the end of the name. Once the field is in, after the commit that opened it.
  const aside = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (openGroup !== 'frame-name') return
    const raf = requestAnimationFrame(() => {
      const field = aside.current?.querySelector<HTMLInputElement>('[data-film-text="frame-name"]')
      if (!field || document.activeElement === field) return
      field.focus({ preventScroll: true })
      field.setSelectionRange(field.value.length, field.value.length)
    })
    return () => cancelAnimationFrame(raf)
    // Each opening, not each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedAt])
  return (
    <aside ref={aside} className="relative flex w-80 shrink-0 flex-col bg-background" aria-label="Video settings">
      {/* The scroller, and its edge's cue over its last rows, above Export's line (C2 finding 5). */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {/* Tab scrolls what it lands on to 48 clear of the bottom edge, so the scroll edge's pill (40 up from it) never
            sits on it (C4: WCAG 2.4.11 and 2.4.12). Nothing else scrolls by it. */}
        <div ref={scroller} className="min-h-0 flex-1 scroll-pb-12 overflow-y-auto">
          <StyleGroup scene={scene} onFilm={onFilm} />
          <Accordion type="single" collapsible value={openGroup} onValueChange={openTo}>
            {/* No Reset on the header (N2): Size has its own, beside it. The logo itself has nothing to set back. A stored
                logo that can't be opened any more isn't named (N8): there's no logo in. */}
            <Group onEdit={onEdit} id="logo" name="Logo" value={(logo && logoName) || undefined}>
              <input
                ref={fileInput}
                type="file"
                accept={ACCEPTED_TYPES}
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onLogoFile(file)
                  e.target.value = ''
                }}
              />
              <div className="flex flex-col gap-2">
                {/* The file as a preview tile (the design polish): tile, name and Replace are one
                    button, one tab stop. A click anywhere on it opens the menu under it (N18, her pick of three ways): an
                    upload, then the samples. Replace stays in view, for touch and the keyboard. Hover anywhere: the tile
                    and Replace darken; the logo doesn't change. */}
                <SampleMenu
                  open={sampleMenu}
                  onOpenChange={setSampleMenu}
                  onUpload={() => {
                    setSampleMenu(false)
                    fileInput.current?.click()
                  }}
                  picked={pickedSample}
                  onPick={pickSample}
                >
                <button
                  type="button"
                  aria-label="Replace logo, or try a sample"
                  className="group/file flex flex-col gap-2 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span className="relative block h-28 w-full overflow-hidden rounded bg-field transition-colors group-hover/file:bg-field-hover">
                    {logo && <LogoThumb logo={logo} />}
                  </span>
                  <span className="flex h-6 w-full items-center justify-between gap-3">
                    <MiddleCut text={(logo && logoName) || 'No logo yet'} className="w-40 text-xs text-muted-foreground" />
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-quiet transition-colors group-hover/file:text-foreground">
                      <Upload />
                      Replace
                      <ChevronDown className="-mr-1 size-3.5" />
                    </span>
                  </span>
                </button>
                </SampleMenu>
                {/* N8: the file that couldn't be used, in the panel's red line, said as it comes (role alert); the logo
                    already in stays, with its own note (if any) under it. */}
                {logoError && (
                  <p role="alert" className="text-xs text-destructive">
                    {logoError}
                  </p>
                )}
                {/* What the video will do with the logo that's in: T8's box taken away, the Figma's amber note, and N8's two more in the same look. Held back while a red line shows: one thing at a
                    time, as before. */}
                {logoNote && !logoError && (
                  <Alert>
                    <AlertIcon />
                    <AlertDescription>{LOGO_NOTES[logoNote]}</AlertDescription>
                  </Alert>
                )}
              </div>
              <SizeRow
                ratio={sizeRatio}
                size={logoSize}
                zone={logoZone}
                onSize={onLogoSize}
                onHeld={onLogoSizeHeld}
                onDrag={onLogoSizeDrag}
                held={logoSizeHeld}
                glideMs={logoSizeGlide}
                changed={logoChanged}
                onReset={onLogoReset}
                disabled={!logo}
              />
            </Group>
            <Group
              onEdit={onEdit}
              id="frame-name"
              name="Use case"
              value={frameName.trim() || frameNameShown}
              changed={frameName !== ''}
              onReset={() => onFrameName('')}
            >
              {/* Her names (7 Dec): the group is the use case, the field asks what they're building. */}
              <TextField
                label="What they’re building"
                name="Use case"
                max={FRAME_NAME_MAX}
                value={frameName}
                fallback={frameNameShown}
                onChange={onFrameName}
                film="frame-name"
              />
            </Group>
            <Group
              onEdit={onEdit}
              id="stickers"
              name="Stickers"
              value={stickerStyleOf(stickerStyle).label}
              changed={stickerStyle !== STICKER_STYLES[0].id || picksChanged(filmId, stickerPicks)}
              onReset={() => {
                // N9a: the style, and this film's slots back on their starts; an open row shuts.
                onStickerStyle(STICKER_STYLES[0].id)
                onStickerPicks(picksReset(filmId, stickerPicks))
                onOpenSticker(null)
              }}
            >
              <Field label="Sticker style">
                <StickerStyles value={stickerStyle} onChange={onStickerStyle} />
              </Field>
              {/* N9a: the Sticker text field went; words come only as ready-made stickers, on the grey tile's shelf.
                  Opening a row, or picking, is an edit: the film goes to the grid at rest (2.0 s) and stays. */}
              {slots.length > 0 && (
                <StickerSlots
                  slots={slots}
                  picks={stickerPicks}
                  onPick={(slot, item) => {
                    onStickerPicks({ ...stickerPicks, [slot]: item })
                    onEdit('stickers')
                  }}
                  open={openSticker}
                  onOpen={(slot) => {
                    onOpenSticker(slot)
                    if (slot) onEdit('stickers')
                  }}
                  material={stickerStyleOf(stickerStyle).material}
                />
              )}
            </Group>
            <Group
              onEdit={onEdit}
              id="cursors"
              name="Cursors"
              value={cursorCrew.map((who, i) => cursorNames[i]?.trim() || who.name).join(', ')}
              cut="end"
              changed={cursorNames.some((n) => n !== '') || cursorColours.some((c) => c !== '')}
              onReset={() => {
                onCursorNames(cursorCrew.map(() => ''))
                onCursorColours(cursorCrew.map(() => ''))
              }}
            >
              <CursorNames
                typed={cursorNames}
                colours={cursorColours}
                own={cursorCrew}
                onChange={onCursorNames}
                onColours={onCursorColours}
              />
            </Group>
          </Accordion>
        </div>
        <ScrollEdge scroller={scroller} />
      </div>
      <ExportButton onExport={onExport} blocked={exportBlocked} />
    </aside>
  )
}

/**
 * Size as a field (N2, the design polish's handoff 3; every state): one grey field 244 × 36, "Size · 16:9"
 * on the left, the % on the right, and the size as a fill from the left with an ink edge at its end. Stops 50% to 130%
 * in 10s, a mark at each inner one. Dragged, each stop holds the fill, which leans a little toward the pointer and snaps
 * to the next stop past halfway (magnetic stops, glide.ts, her pick, 8 Dec), and settles on it when let go; arrows move one stop (its
 * tooltip says ↑ ↓), Page Up/Down (and Shift with an arrow) three, Home/End the ends. Reset sits beside it in a 36
 * square slot that stays while it's hidden, so the field never moves under the pointer.
 *
 * Radix's slider does the pointer and what a screen reader hears, on its thumb; the keys are ours, a stop at a time.
 * The thumb is the edge's invisible twin, so the fill and the edge can glide (GLIDE_EASE) with the stage's logo: 90 ms
 * for a key held, 220 ms for a key pressed once or Reset; dragged, they lean and snap (DETENT_EASE); let go, they spring (SNAP_EASE). The
 * ring of the keyboard's focus goes round the whole field.
 *
 * `onHeld` says when it's held: from the press to the release (Radix holds the pointer, so the release always comes
 * here), or while a key that moves it is down. The editor draws quick frames meanwhile (Env.draft).
 */
const MOVE_KEYS = /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/
/** Page Up/Down, and Shift with an arrow, move this many stops (Radix's own jump, 10, would cross the whole field). */
const BIG_MOVE = 3
/** The Size field's red coming in or going as the size leaves or comes back into its zone (her ask: a smooth change; 240 ms read as
 * instant to her), the fill and the edge together. */
const LOW_FADE = '450ms cubic-bezier(0.4, 0, 0.2, 1)'

function SizeRow({
  ratio,
  size,
  zone,
  onSize,
  onHeld,
  onDrag,
  held,
  glideMs,
  changed,
  onReset,
  disabled,
}: {
  ratio: Ratio
  size: number
  zone: LogoZone | null
  onSize: (size: number, glideMs: number) => void
  onHeld: (held: boolean) => void
  onDrag: (size: number | null) => void
  held: boolean
  glideMs: number
  changed: boolean
  onReset: () => void
  disabled: boolean
}) {
  const { min, max } = sizeRange(ratio)
  const stops = Math.round((max - min) / LOGO_SIZE_STEP)
  const start = Math.round((LOGO_SIZE[ratio].start - min) / LOGO_SIZE_STEP)
  // Dragged (magnetic stops, glide.ts): where the pointer has it, pulled toward its stop; null at rest and for keys.
  const [drag, setDrag] = useState<number | null>(null)
  const dragging = useRef(false)
  // Just let go of a drag: the fill springs onto the stop (till the next change).
  const [snapping, setSnapping] = useState(false)
  const onStop = (v: number) => Math.round(Math.min(max, Math.max(min, min + Math.round((v - min) / LOGO_SIZE_STEP) * LOGO_SIZE_STEP)) * 100) / 100
  const shown = drag ?? size
  // What the label, the red and Reset's spoken value say: the stop it lands on.
  const stop = onStop(shown)
  const f = (shown - min) / (max - min)
  const recommended = Math.abs(stop - LOGO_SIZE[ratio].start) < 1e-6
  // Out of the logo's happy zone (her rule, 8 Dec, late night: render.ts logoZone): too small for its lines, or its
  // frame too near the screen's edge. Red either way.
  const low = !!zone && (stop < zone.min - 1e-6 || stop > zone.max + 1e-6)
  const thumb = useRef<HTMLSpanElement>(null)
  // How the next change was made: a held key glides quick, a key pressed once takes its time.
  const quick = useRef(true)
  const put = (v: number, ms = quick.current ? GLIDE_HELD_MS : GLIDE_MS) => {
    setSnapping(false)
    const next = onStop(v)
    if (next !== size) onSize(next, ms)
  }
  const grab = (v: number) => {
    if (!dragging.current) return
    const pulled = Math.min(max, Math.max(min, magnet(v, min, LOGO_SIZE_STEP)))
    setDrag(pulled)
    onDrag(pulled)
  }
  // Let go (or the pointer lost): onto the nearest stop, the field with a spring, the stage gliding there with it.
  const letGo = () => {
    if (!dragging.current) return onHeld(false)
    dragging.current = false
    const v = drag ?? size
    const reduce = reducedMotion()
    setDrag(null)
    onDrag(null)
    put(v, reduce ? 0 : SNAP_MS)
    setSnapping(!reduce && Math.abs(onStop(v) - v) > 1e-4)
    onHeld(false)
  }
  const glide =
    drag !== null
      ? `transform ${DETENT_MS}ms ${DETENT_EASE}`
      : snapping
        ? `transform ${SNAP_MS}ms ${SNAP_EASE}`
        : `transform ${glideMs}ms ${GLIDE_EASE}`
  return (
    <div className="flex h-9 items-center gap-2">
      {/* The keys, shown where they're used (her call, 7 Dec): pointed at, or reached by the keyboard, the field says
          ↑ ↓ change the size, as Pause says Space. Gone while it's held. Page Up/Down and Shift work too, unsaid. */}
      <Tip label="Change size" kbd="↑ ↓" off={held}>
      <SliderPrimitive.Root
        min={min}
        max={max}
        // Fine, so a drag moves smoothly (the magnet, glide.ts); every key still moves whole stops (below).
        step={0.001}
        value={[shown]}
        onValueChange={([v]) => grab(v)}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          dragging.current = true
          onHeld(true)
        }}
        onPointerUp={letGo}
        onLostPointerCapture={letGo}
        onKeyDown={(e) => {
          if (!MOVE_KEYS.test(e.key)) return
          // Every key is ours (Radix's own would move a thousandth): a stop, three with Page or Shift, the ends.
          e.preventDefault()
          quick.current = e.repeat
          onHeld(true)
          if (e.key === 'Home') return put(min)
          if (e.key === 'End') return put(max)
          const big = /^Page/.test(e.key) || (e.shiftKey && /^Arrow/.test(e.key))
          put(size + (/Up|Right/.test(e.key) ? 1 : -1) * (big ? BIG_MOVE : 1) * LOGO_SIZE_STEP)
        }}
        onKeyUp={() => onHeld(false)}
        onBlur={() => onHeld(false)}
        disabled={disabled}
        data-held={held ? '' : undefined}
        className="group/size relative h-9 w-61 shrink-0 cursor-ew-resize touch-none overflow-hidden rounded bg-field select-none has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:outline-hidden data-disabled:cursor-default data-disabled:opacity-50"
      >
        {/* The fill, as far as the size goes. Its colour changes at once: rest, hover, held. */}
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-size-fill group-hover/size:bg-size-fill-hover group-data-held/size:bg-size-fill-held group-data-disabled/size:bg-size-fill"
          style={{ transform: `scaleX(${f})`, transition: glide }}
        />
        {/* Out of its zone, a light red over it (her ask, 8 Dec, late night: not recommended, still allowed; light,
            "not dull"): it fades in and out as the size crosses the line, its own rest, hover and held at once. */}
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-size-fill-low group-hover/size:bg-size-fill-low-hover group-data-held/size:bg-size-fill-low-held group-data-disabled/size:bg-size-fill-low"
          style={{ transform: `scaleX(${f})`, opacity: low ? 1 : 0, transition: `${glide}, opacity ${LOW_FADE}` }}
        />
        {Array.from({ length: stops - 1 }, (_, i) => i + 1).map((k) => (
          <span
            key={k}
            aria-hidden
            className={`absolute bottom-1 h-1 w-0.5 rounded-[1px] ${k === start ? 'bg-size-stop-start' : 'bg-size-stop'}`}
            style={{ left: `calc(${(k / stops) * 100}% - 1px)` }}
          />
        ))}
        {/* The edge, 2 × 16 ink, centred on the fill's end; at 50% and 130% it stays whole inside the field, against
            its side (her call, 7 Dec: "a black line stuck to the left edge"; the Figma drew none at 50%). */}
        <span aria-hidden className="absolute inset-0" style={{ transform: `translateX(${f * 100}%)`, transition: glide }}>
          {/* Out of its zone, bright red, with the fill (her ask). */}
          <span
            className={`absolute top-2.5 -left-px h-4 w-0.5 rounded-[1px] ${low ? 'bg-size-edge-low' : 'bg-foreground'}`}
            style={{ transform: `translateX(${f <= 0 ? 1 : f >= 1 ? -1 : 0}px)`, transition: `${glide}, background-color ${LOW_FADE}` }}
          />
        </span>
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-between px-3">
          {/* At 100% the label says what that is: the recommended size (her ask, 7 Dec, night; her pick C, making.ts
              logoSize). On the left, clear of the edge, which sits at 100% there. */}
          <span className="text-xs text-field-label">{recommended ? 'Recommended' : 'Size'} · {ratio}</span>
          <span className="text-sm text-foreground tabular-nums">{Math.round(stop * 100)}%</span>
        </span>
        {/* The part a screen reader and the keyboard land on: invisible, where the edge is. */}
        <SliderPrimitive.Thumb
          ref={thumb}
          aria-label={`Logo size, ${ratio}`}
          aria-valuetext={recommended ? `${Math.round(stop * 100)}%, recommended` : `${Math.round(stop * 100)}%`}
          className="block h-4 w-0.5 opacity-0 focus-visible:outline-hidden"
        />
      </SliderPrimitive.Root>
      </Tip>
      <div className="size-9 shrink-0">
        {changed && (
          <Tip label="Reset size">
            <button
              type="button"
              aria-label={`Reset size, ${ratio}`}
              onClick={() => {
                onReset()
                // Reset goes away: the field takes the focus.
                thumb.current?.focus()
              }}
              className="grid size-9 animate-[size-reset-in_160ms_cubic-bezier(0.2,0.8,0.2,1)] place-items-center rounded bg-field text-quiet transition-colors focus-visible:outline-hidden hover:bg-field-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:animate-[size-reset-fade_120ms_ease-out]"
            >
              <Reset />
            </button>
          </Tip>
        )}
      </div>
    </div>
  )
}

/** The Logo tile's size (288 × 112) and how big their logo sits in it. */
const TILE_W = 288
const TILE_H = 112

/**
 * The logo in the Logo tile, made black as the films draw it (T8, "Their logo (made black)"): a white logo shows too,
 * and a removed box is seen to be gone. Centred, sized by area with the films' own rule (fitLogo), so a wide wordmark
 * and a square mark carry the same weight. Measured on the Figma: Google sits 132 × 43.9 in the tile, which sets the
 * area. A square mark stops at 64% of the tile's height (72), a very wide one at 80% of its width,
 * so it never crowds the edges (her answer: how big is ours to measure).
 */
export const TILE_SCALE = Math.sqrt((132 * 43.9) / 0.9) / TILE_H
const TILE_MAX_W = 0.8
const TILE_MAX_H = 0.64

function LogoThumb({ logo }: { logo: PreparedLogo }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = TILE_W * dpr
    c.height = TILE_H * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, TILE_W, TILE_H)
    const { w: lw, h: lh } = fitLogo(logo, TILE_W, TILE_H, TILE_SCALE, TILE_MAX_W, TILE_MAX_H)
    ctx.drawImage(logoOne(logo, lw * dpr, lh * dpr, '#000000'), (TILE_W - lw) / 2, (TILE_H - lh) / 2 + opticalShift(logo, lh), lw, lh)
  }, [logo])
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />
}
