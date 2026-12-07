import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleCardBadge, ToggleCardName } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Slider as SliderPrimitive } from 'radix-ui'
import { LIGHT } from '../lab/directions/peel'
import { fitLogo } from '../lab/kit'
import { CURSOR_COLOURS } from '../lab/directions/notes'
import { logoOne } from '../lab/directions/split-pull'
import type { Who } from '../lab/making'
import { FILMS, filmOf } from '../lib/films'
import { ACCEPTED_TYPES, opticalShift, type PreparedLogo } from '../lib/logo'
import { LOGO_SIZE, LOGO_SIZE_STEP, sizeRange, type Ratio } from '../lib/logo-size'
import type { Scene } from '../lib/render'
import { CURSOR_NAME_MAX } from '../lib/types'
import { FRAME_NAME_MAX, STICKER_STYLES, STICKER_TEXT, STICKER_TEXT_MAX, stickerStyleOf, type StickerStyle } from '../lib/sticker-style'
import { drawSticker } from '../stickers/bake'
import type { Material } from '../stickers/designs'
import { bakeFor, type Sticker } from '../stickers/scene'
import { Tip } from './designme'
import { FilmLoop } from './FilmLoop'
import { GLIDE_EASE, GLIDE_HELD_MS, GLIDE_MS } from './glide'
import { MiddleCut } from './MiddleCut'
import { Alert as AlertIcon, ChevronUp, Download, Reset, Star, Upload } from './icons'

/**
 * The editor's panel ("Final final handoff", 188:2143): 320 wide, docked to the right, full height. Style, then the
 * groups that open one at a time (Logo, Use case, Stickers, Cursors), scrolling; Export pinned under them.
 *
 * T3 builds its frame, T5 its groups (Group, below), T6 Style's looping cards. What's inside each group comes in its
 * own task (plan, docs/tool-build-plan.md): Logo T7–T8, Frame name T9, Stickers T10 (T11 adds the extra sticker),
 * Cursors N3 (their names) and N4 (their colours), the Export sheet N5.
 */

/**
 * The two Style cards, in the Figma's order: Recommended (Option D) and Calm (Selection, renamed later). Each rests
 * on the moment her still in the Figma shows: Option D's grid with the welcome on their logo (3.8 s of 9), Selection's
 * frame as the welcome lands (5.8 s of 8).
 */
const STYLES = [
  { film: FILMS[0].id, name: 'Recommended', from: 0.42, badge: true },
  { film: FILMS[1].id, name: 'Calm', from: 0.73, badge: false },
]

/**
 * Style: always open, so a plain header (no chevron) over the two cards, 8 apart, no track (the design polish,
 * 280:1374). Each card shows its film with the video's own logo and names, closer in (FilmLoop), and plays it only
 * while a pointer is on it (her note, 7 Dec: playing all the time was worse); under it, its name bar, ink on the
 * picked one. Picking one switches the film.
 */
export function StyleGroup({ scene, onFilm }: { scene: Scene; onFilm: (id: string) => void }) {
  const [hovered, setHovered] = useState<string | null>(null)
  return (
    <div className="border-b px-4 pb-6">
      <div className="flex h-12 items-center text-sm font-semibold">Style</div>
      <div className="pt-2">
        <ToggleGroup
          type="single"
          size="card"
          value={scene.settings.film}
          onValueChange={(v) => v && onFilm(v)}
          aria-label="Style"
        >
          {STYLES.map((s) => (
            <ToggleGroupItem
              key={s.film}
              value={s.film}
              aria-label={s.name}
              // A hover: a touch has none, so a tap only picks.
              onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(s.film)}
              onPointerLeave={() => setHovered((h) => (h === s.film ? null : h))}
            >
              <FilmLoop
                scene={{ ...scene, settings: { ...scene.settings, film: s.film } }}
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
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}

/** The pinned Export row: 60 tall, the ink button across it, its chevron saying it opens upward (the sheet, T13). */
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
 * A label row over its control (188:1177): Regular 12 grey, an optional note on the right, 8 above the control.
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
 * ("21 / 28") that stops input at its limit (188:1143, 188:1559). Empty, it's the film's own (useOwnOrTyped).
 */
function TextField({
  label,
  name,
  max,
  value,
  fallback,
  onChange,
}: {
  label: string
  /** The group's name, which the field is also called by a screen reader (with the label). */
  name: string
  max: number
  value: string
  fallback: string
  onChange: (value: string) => void
}) {
  const id = useId()
  const { shown, input } = useOwnOrTyped(value, fallback, onChange)
  return (
    <Field label={label} htmlFor={id} note={`${shown.length} / ${max}`}>
      <Input
        id={id}
        {...input}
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
 * Cursors' names (N3; 188:1303, as the final final handoff draws them): "Names" with its hint, then a field for each of
 * the three people, in the crew's order (split.ts crew), each with their colour as a 16 chip in it. The films' tags
 * take what's typed; empty, the film's own name (useOwnOrTyped). No counter: a tag shows what fits in tldraw's 120
 * and ends in "…" (kit.ts tagText), which the hint heads off. The chip picks a colour in N4; until then it only shows.
 */
function CursorNames({ typed, own, onChange }: { typed: string[]; own: Who[]; onChange: (names: string[]) => void }) {
  const hint = useId()
  return (
    <Field label="Names" note="First names read best." noteId={hint}>
      {own.map((who, i) => (
        <NameField
          key={i}
          who={who}
          value={typed[i] ?? ''}
          hint={hint}
          onChange={(v) => onChange(own.map((_, j) => (j === i ? v : (typed[j] ?? ''))))}
        />
      ))}
    </Field>
  )
}

/** One person's name (188:1356): the field, 12 in, their chip, 8, then the name, so the text starts 36 in. */
function NameField({ who, value, hint, onChange }: { who: Who; value: string; hint: string; onChange: (v: string) => void }) {
  const { input } = useOwnOrTyped(value, who.name, onChange)
  const colour = CURSOR_COLOURS.find((c) => c.hex === who.color)?.label
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-2.5 left-3 size-4 rounded"
        style={{ backgroundColor: who.color }}
      />
      <Input
        {...input}
        maxLength={CURSOR_NAME_MAX}
        spellCheck={false}
        autoComplete="off"
        className="pl-9"
        aria-label={colour ? `${colour} cursor’s name` : 'Cursor’s name'}
        aria-describedby={hint}
      />
    </div>
  )
}

/**
 * A Sticker style tile's picture (188:1258): the films' own Select sticker (Option D's grid, the same seed), baked by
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

/** Sticker style (188:1256): the four tiles on their grey track; the picked one white, its name in ink. */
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

/**
 * One of the groups that open one at a time (188:999 all shut, 188:2047 long values). Shut, its row shows what it's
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
  changed = false,
  onReset,
  onEdit,
  children,
}: {
  id: string
  name: string
  value?: string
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

export function Panel({
  scene,
  onFilm,
  logo,
  logoName,
  logoError,
  onLogoFile,
  sizeRatio,
  logoSize,
  onLogoSize,
  onLogoSizeHeld,
  logoSizeHeld,
  logoSizeGlide,
  logoChanged,
  onLogoReset,
  frameName,
  frameNameShown,
  onFrameName,
  stickerStyle,
  onStickerStyle,
  stickerText,
  onStickerText,
  cursorNames,
  cursorCrew,
  onCursorNames,
  onEdit,
}: {
  /** What the films draw (its film is the one picked): Style's cards play it in each film. */
  scene: Scene
  onFilm: (id: string) => void
  logo: PreparedLogo | null
  logoName: string | null
  logoError: string | null
  onLogoFile: (file: File) => void
  /** The ratio the stage shows: the Size row changes that ratio's size, and says which (T7). */
  sizeRatio: Ratio
  /** That ratio's size, a share of the film's own (1 = 100%). */
  logoSize: number
  /** A new size, and how long it glides there (ms): quick while held, longer for a key pressed once (N2). */
  onLogoSize: (size: number, glideMs: number) => void
  /** The Size slider is held (dragged, or an arrow key held down) or let go: the films draw quick frames meanwhile. */
  onLogoSizeHeld: (held: boolean) => void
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
  /** Recommended's "Build on top" sticker's words, as typed; empty = its own. */
  stickerText: string
  onStickerText: (text: string) => void
  /** The three cursors' names as typed (N3), in the crew's order; an empty one is the film's own. */
  cursorNames: string[]
  /** The three people the film shows when nothing is typed: their own names and their colours (split.ts crew). */
  cursorCrew: Who[]
  onCursorNames: (names: string[]) => void
  /** A group is being edited (opened, or a control in it focused or reset): the film jumps to its slot. Null when
   * the open group shuts. */
  onEdit: (group: string | null) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <aside className="flex w-80 shrink-0 flex-col bg-background" aria-label="Video settings">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <StyleGroup scene={scene} onFilm={onFilm} />
        <Accordion type="single" collapsible onValueChange={(v) => onEdit(v || null)}>
          {/* No Reset on the header (N2): Size has its own, beside it. The logo itself has nothing to set back. */}
          <Group onEdit={onEdit} id="logo" name="Logo" value={logoName ?? undefined}>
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
              {/* The file as a preview tile (the design polish, 280:1174, 280:1508): tile, name and Replace are one
                  button, one tab stop; a click anywhere on it opens the file picker. Replace stays in view, for touch
                  and the keyboard. Hover anywhere: the tile and Replace darken; the logo doesn't change. */}
              <button
                type="button"
                aria-label="Replace logo"
                onClick={() => fileInput.current?.click()}
                className="group/file flex flex-col gap-2 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <span className="relative block h-28 w-full overflow-hidden rounded bg-field transition-colors group-hover/file:bg-field-hover">
                  {logo && <LogoThumb logo={logo} />}
                </span>
                <span className="flex h-6 w-full items-center justify-between gap-3">
                  <MiddleCut text={logoName ?? 'No logo yet'} className="w-40 text-xs text-muted-foreground" />
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-quiet transition-colors group-hover/file:text-foreground">
                    <Upload />
                    Replace
                  </span>
                </span>
              </button>
              {/* A PNG on a white box had its box taken away (T8): the Figma's amber note (188:1509). */}
              {logo?.backgroundRemoved && !logoError && (
                <Alert>
                  <AlertIcon />
                  <AlertDescription>We removed the background. Check the edges look clean.</AlertDescription>
                </Alert>
              )}
              {logoError && <p className="text-xs text-destructive">{logoError}</p>}
            </div>
            <SizeRow
              ratio={sizeRatio}
              size={logoSize}
              onSize={onLogoSize}
              onHeld={onLogoSizeHeld}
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
            />
          </Group>
          <Group
            onEdit={onEdit}
            id="stickers"
            name="Stickers"
            value={stickerStyleOf(stickerStyle).label}
            changed={stickerStyle !== STICKER_STYLES[0].id || stickerText !== ''}
            onReset={() => {
              onStickerStyle(STICKER_STYLES[0].id)
              onStickerText('')
            }}
          >
            <Field label="Sticker style">
              <StickerStyles value={stickerStyle} onChange={onStickerStyle} />
            </Field>
            {/* Only Recommended has the "Build on top" sticker; Calm has no words to change (Claude's call). */}
            {filmOf(scene.settings.film).stickerText && (
              <TextField
                label="Sticker text"
                name="Stickers"
                max={STICKER_TEXT_MAX}
                value={stickerText}
                fallback={STICKER_TEXT}
                onChange={onStickerText}
              />
            )}
          </Group>
          <Group
            onEdit={onEdit}
            id="cursors"
            name="Cursors"
            value={cursorCrew.map((who, i) => cursorNames[i]?.trim() || who.name).join(', ')}
            changed={cursorNames.some((n) => n !== '')}
            onReset={() => onCursorNames(cursorCrew.map(() => ''))}
          >
            <CursorNames typed={cursorNames} own={cursorCrew} onChange={onCursorNames} />
          </Group>
        </Accordion>
      </div>
      <ExportRow />
    </aside>
  )
}

/**
 * Size as a field (N2, the design polish's handoff 3; every state in 280:1742): one grey field 244 × 36, "Size · 16:9"
 * on the left, the % on the right, and the size as a fill from the left with an ink edge at its end. Stops 50% to 130%
 * in 10s, a dot at each inner one (100%'s darker). A press or a drag anywhere on it lands on the nearest stop; arrows
 * move one (its tooltip says ↑ ↓), Page Up/Down (and Shift with an arrow) three, Home/End the ends. Reset sits beside
 * it in a 36 square slot that stays while it's hidden, so the field never moves under the pointer.
 *
 * Radix's slider does the work (the pointer, the keys, the stops, what a screen reader hears, on its thumb); the thumb
 * is the edge's invisible twin, so the fill and the edge can glide (GLIDE_EASE) with the stage's logo: 90 ms while
 * held, 220 ms for a key pressed once or Reset. The ring of the keyboard's focus goes round the whole field.
 *
 * `onHeld` says when it's held: from the press to the release (Radix holds the pointer, so the release always comes
 * here), or while a key that moves it is down. The editor draws quick frames meanwhile (Env.draft).
 */
const MOVE_KEYS = /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/
/** Page Up/Down, and Shift with an arrow, move this many stops (Radix's own jump, 10, would cross the whole field). */
const BIG_MOVE = 3

function SizeRow({
  ratio,
  size,
  onSize,
  onHeld,
  held,
  glideMs,
  changed,
  onReset,
  disabled,
}: {
  ratio: Ratio
  size: number
  onSize: (size: number, glideMs: number) => void
  onHeld: (held: boolean) => void
  held: boolean
  glideMs: number
  changed: boolean
  onReset: () => void
  disabled: boolean
}) {
  const { min, max } = sizeRange(ratio)
  const stops = Math.round((max - min) / LOGO_SIZE_STEP)
  const start = Math.round((LOGO_SIZE[ratio].start - min) / LOGO_SIZE_STEP)
  const f = (size - min) / (max - min)
  const thumb = useRef<HTMLSpanElement>(null)
  // How the next change was made: a pointer and a held key glide quick, a key pressed once takes its time.
  const quick = useRef(true)
  const put = (v: number) => {
    const next = Math.round(Math.min(max, Math.max(min, v)) * 100) / 100
    if (next !== size) onSize(next, quick.current ? GLIDE_HELD_MS : GLIDE_MS)
  }
  const glide = `transform ${glideMs}ms ${GLIDE_EASE}`
  return (
    <div className="flex h-9 items-center gap-2">
      {/* The keys, shown where they're used (her call, 7 Dec): pointed at, or reached by the keyboard, the field says
          ↑ ↓ change the size, as Pause says Space. Gone while it's held. Page Up/Down and Shift work too, unsaid. */}
      <Tip label="Change size" kbd="↑ ↓" off={held}>
      <SliderPrimitive.Root
        min={min}
        max={max}
        step={LOGO_SIZE_STEP}
        value={[size]}
        onValueChange={([v]) => put(v)}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          quick.current = true
          onHeld(true)
        }}
        onPointerUp={() => onHeld(false)}
        onLostPointerCapture={() => onHeld(false)}
        onKeyDown={(e) => {
          if (!MOVE_KEYS.test(e.key)) return
          quick.current = e.repeat
          onHeld(true)
          const big = /^Page/.test(e.key) || (e.shiftKey && /^Arrow/.test(e.key))
          if (big) {
            e.preventDefault()
            put(size + (/Up|Right/.test(e.key) ? 1 : -1) * BIG_MOVE * LOGO_SIZE_STEP)
          }
        }}
        onKeyUp={() => onHeld(false)}
        onBlur={() => onHeld(false)}
        disabled={disabled}
        data-held={held ? '' : undefined}
        className="group/size relative h-9 w-61 shrink-0 cursor-ew-resize touch-none overflow-hidden rounded bg-field select-none has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 data-disabled:cursor-default data-disabled:opacity-50"
      >
        {/* The fill, as far as the size goes. Its colour changes at once: rest, hover, held. */}
        <span
          aria-hidden
          className="absolute inset-0 origin-left bg-size-fill group-hover/size:bg-size-fill-hover group-data-held/size:bg-size-fill-held group-data-disabled/size:bg-size-fill"
          style={{ transform: `scaleX(${f})`, transition: glide }}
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
          <span
            className="absolute top-2.5 -left-px h-4 w-0.5 rounded-[1px] bg-foreground"
            style={{ transform: `translateX(${f <= 0 ? 1 : f >= 1 ? -1 : 0}px)`, transition: glide }}
          />
        </span>
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-between px-3">
          <span className="text-xs text-field-label">Size · {ratio}</span>
          <span className="text-sm text-foreground tabular-nums">{Math.round(size * 100)}%</span>
        </span>
        {/* The part a screen reader and the keyboard land on: invisible, where the edge is. */}
        <SliderPrimitive.Thumb
          ref={thumb}
          aria-label={`Logo size, ${ratio}`}
          aria-valuetext={`${Math.round(size * 100)}%`}
          className="block h-4 w-0.5 opacity-0 outline-none"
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
              className="grid size-9 animate-[size-reset-in_160ms_cubic-bezier(0.2,0.8,0.2,1)] place-items-center rounded bg-field text-quiet transition-colors outline-none hover:bg-field-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:animate-[size-reset-fade_120ms_ease-out]"
            >
              <Reset />
            </button>
          </Tip>
        )}
      </div>
    </div>
  )
}

/** The Logo tile's size (288 × 112, 280:1174) and how big their logo sits in it. */
const TILE_W = 288
const TILE_H = 112

/**
 * The logo in the Logo tile, made black as the films draw it (T8, "Their logo (made black)"): a white logo shows too,
 * and a removed box is seen to be gone. Centred, sized by area with the films' own rule (fitLogo), so a wide wordmark
 * and a square mark carry the same weight. Measured on the Figma: Google sits 132 × 43.9 in the tile, which sets the
 * area. A square mark stops at 64% of the tile's height (72), a very wide one at 80% of its width,
 * so it never crowds the edges (her answer: how big is ours to measure).
 */
const TILE_SCALE = Math.sqrt((132 * 43.9) / 0.9) / TILE_H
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
