import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { LIGHT } from '../lab/directions/peel'
import { logoOne } from '../lab/directions/split-pull'
import { FILMS, filmOf } from '../lib/films'
import { ACCEPTED_TYPES, opticalShift, type PreparedLogo } from '../lib/logo'
import { LOGO_SIZE_STEP, sizeRange, type Ratio } from '../lib/logo-size'
import type { Scene } from '../lib/render'
import { FRAME_NAME_MAX, STICKER_STYLES, STICKER_TEXT, STICKER_TEXT_MAX, stickerStyleOf, type StickerStyle } from '../lib/sticker-style'
import { drawSticker } from '../stickers/bake'
import type { Material } from '../stickers/designs'
import { bakeFor, type Sticker } from '../stickers/scene'
import { FilmLoop } from './FilmLoop'
import { Alert as AlertIcon, ChevronUp, Download, Reset, Star, Upload } from './icons'

/**
 * The editor's panel ("Final final handoff", 188:2143): 320 wide, docked to the right, full height. Style, then the
 * groups that open one at a time (Logo, Frame name, Stickers, Cursors), scrolling; Export pinned under them.
 *
 * T3 builds its frame, T5 its groups (Group, below), T6 Style's looping cards. What's inside each group comes in its
 * own task (plan, docs/tool-build-plan.md): Logo T7–T8, Frame name T9, Stickers T10 (T11 adds the extra sticker),
 * Cursors T12, the Export sheet T13.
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
 * Style: always open, so a plain header (no chevron) over the two cards on their grey track. Each card shows its film
 * with the video's own logo and names, closer in (FilmLoop), and plays it only while a pointer is on it (her note,
 * 7 Dec: playing all the time was worse). Picking one switches the film.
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
              <span className="flex h-8 items-center gap-2">
                {s.name}
                {s.badge && (
                  <span className="grid size-4 place-items-center rounded bg-primary text-primary-foreground">
                    <Star />
                  </span>
                )}
              </span>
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

function NotYet({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>
}

/**
 * A label row over its control (188:1177): Regular 12 grey, an optional counter on the right, 8 above the control.
 * The label names the control (`htmlFor`); the counter is for the eye, and the field says it in words (TextField).
 */
function Field({ label, htmlFor, note, children }: { label: string; htmlFor?: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-4 items-center justify-between text-xs text-muted-foreground">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {note && <span aria-hidden>{note}</span>}
      </div>
      {children}
    </div>
  )
}

/**
 * A short text the film shows (T9 and T10: the frame's name, the sticker's words), with the Figma's live counter
 * ("21 / 28") that stops input at its limit (188:1143, 188:1559).
 *
 * `value` is as typed; empty means the film shows its own (`fallback`), and the field shows that too, in ink, so it can
 * be edited from there ("imagining experiences" → "imagining better tools", the Figma's typing state). Emptied while
 * typing, the film goes back to its own and the field shows it greyed as a hint; leaving the field fills it in again.
 * Typing the film's own back counts as unchanged, so Reset goes.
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
  // While focused, the field holds exactly what's typed (it may be empty); otherwise it shows what the film shows.
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value || fallback)
  return (
    <Field label={label} htmlFor={id} note={`${shown.length} / ${max}`}>
      <Input
        id={id}
        value={shown}
        placeholder={fallback}
        maxLength={max}
        spellCheck={false}
        autoComplete="off"
        onFocus={() => setDraft(value || fallback)}
        onChange={(e) => {
          const v = e.target.value
          setDraft(v)
          // Only spaces, or the film's own typed back, is the film's own.
          onChange(v.trim() === '' || v.trim() === fallback ? '' : v)
        }}
        onBlur={() => setDraft(null)}
        aria-label={`${name}: ${label}`}
        aria-description={`${shown.length} of ${max} characters`}
      />
    </Field>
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
  onLogoSize: (size: number) => void
  /** The Size slider is held (dragged, or an arrow key held down) or let go: the films draw quick frames meanwhile. */
  onLogoSizeHeld: (held: boolean) => void
  /** It's held now: its knob wears the halo. False as soon as it's let go, or when play is pressed mid-drag. */
  logoSizeHeld: boolean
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
  /** The three people whose cursors the film shows (typed in T12; the film's own for now). */
  cursorNames: string[]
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
          <Group onEdit={onEdit} id="logo" name="Logo" value={logoName ?? undefined} changed={logoChanged} onReset={onLogoReset}>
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
              <div className="flex h-9 items-center justify-between">
                <div className="flex h-9 w-52 items-center gap-2 rounded bg-field pr-3 pl-1">
                  <span className="grid h-7 w-10 shrink-0 place-items-center rounded-[2px] bg-background">
                    {logo && <LogoThumb logo={logo} />}
                  </span>
                  <span className="truncate">{logoName ?? 'No logo yet'}</span>
                </div>
                <Button variant="quiet" onClick={() => fileInput.current?.click()}>
                  <Upload />
                  Replace
                </Button>
              </div>
              {/* A PNG on a white box had its box taken away (T8): the Figma's amber note (188:1509). */}
              {logo?.backgroundRemoved && !logoError && (
                <Alert>
                  <AlertIcon />
                  <AlertDescription>We removed the background. Check the edges look clean.</AlertDescription>
                </Alert>
              )}
              {logoError && <p className="text-xs text-destructive">{logoError}</p>}
            </div>
            <SizeRow ratio={sizeRatio} size={logoSize} onSize={onLogoSize} onHeld={onLogoSizeHeld} held={logoSizeHeld} disabled={!logo} />
          </Group>
          <Group
            onEdit={onEdit}
            id="frame-name"
            name="What they’re building"
            value={frameName.trim() || frameNameShown}
            changed={frameName !== ''}
            onReset={() => onFrameName('')}
          >
            {/* Her swap (7 Dec): the group says what it's about, the field says what it is in the film. */}
            <TextField
              label="Frame name"
              name="What they’re building"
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
          <Group onEdit={onEdit} id="cursors" name="Cursors" value={cursorNames.join(', ')}>
            <NotYet>Its names and colours come in T12.</NotYet>
          </Group>
        </Accordion>
      </div>
      <ExportRow />
    </aside>
  )
}

/**
 * Size (188:1100): the label, 12 apart from the slider, which fills the rest of the row. The label says which ratio
 * it changes ("Size · 16:9", her interaction notes), since each ratio keeps its own; the Figma's says "Size", so the
 * slider is a little shorter than its 236. No number, as the Figma has none: a screen reader hears the percentage.
 *
 * `onHeld` says when it's held: from the press to the release (Radix holds the pointer, so the release always comes
 * here), or while a key that moves it is down. The editor draws quick frames meanwhile (Env.draft).
 */
const MOVE_KEYS = /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/

function SizeRow({
  ratio,
  size,
  onSize,
  onHeld,
  held,
  disabled,
}: {
  ratio: Ratio
  size: number
  onSize: (size: number) => void
  onHeld: (held: boolean) => void
  held: boolean
  disabled: boolean
}) {
  const { min, max } = sizeRange(ratio)
  return (
    <div className="flex h-9 items-center gap-3">
      <span className="shrink-0 text-xs text-muted-foreground">Size · {ratio}</span>
      <Slider
        min={min}
        max={max}
        step={LOGO_SIZE_STEP}
        value={[size]}
        onValueChange={([v]) => onSize(v)}
        onPointerDown={(e) => e.button === 0 && onHeld(true)}
        onPointerUp={() => onHeld(false)}
        onLostPointerCapture={() => onHeld(false)}
        onKeyDown={(e) => MOVE_KEYS.test(e.key) && onHeld(true)}
        onKeyUp={() => onHeld(false)}
        onBlur={() => onHeld(false)}
        held={held}
        disabled={disabled}
        aria-label={`Logo size, ${ratio}`}
        aria-valuetext={`${Math.round(size * 100)}%`}
        className="min-w-0 flex-1"
      />
    </div>
  )
}

/** The logo, small, in the file chip's white box (40 × 28, the Figma's panel 7), made black as the films draw it
 * (T8, the Figma's "Their logo (made black)"): a white logo shows too, and a removed box is seen to be gone. */
function LogoThumb({ logo }: { logo: PreparedLogo }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = 34
    const h = 20
    c.width = w * dpr
    c.height = h * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const k = Math.min(w / logo.width, h / logo.height)
    const lw = logo.width * k
    const lh = logo.height * k
    ctx.drawImage(logoOne(logo, lw * dpr, lh * dpr, '#000000'), (w - lw) / 2, (h - lh) / 2 + opticalShift(logo, lh), lw, lh)
  }, [logo])
  return <canvas ref={ref} className="h-5 w-[34px]" />
}
