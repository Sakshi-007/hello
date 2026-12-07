import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { logoOne } from '../lab/directions/split-pull'
import { FILMS } from '../lib/films'
import { ACCEPTED_TYPES, opticalShift, type PreparedLogo } from '../lib/logo'
import { LOGO_SIZE_STEP, sizeRange, type Ratio } from '../lib/logo-size'
import type { Scene } from '../lib/render'
import { FilmLoop } from './FilmLoop'
import { Alert as AlertIcon, ChevronUp, Download, Reset, Star, Upload } from './icons'

/**
 * The editor's panel ("Final final handoff", 188:2143): 320 wide, docked to the right, full height. Style, then the
 * groups that open one at a time (Logo, Frame name, Stickers, Cursors), scrolling; Export pinned under them.
 *
 * T3 builds its frame, T5 its groups (Group, below), T6 Style's looping cards. What's inside each group comes in its
 * own task (plan, docs/tool-build-plan.md): Logo T7–T8, Frame name T9, Stickers T10–T11, Cursors T12, the Export sheet
 * T13. Until then Logo and Frame name keep what the old sidebar did (replace the logo, type the name).
 */

/** What the films' stickers are made of. A setting from T10 (Digital, Paper, Aluminium, Foil); Option D's today. */
const STICKER_STYLE = 'Digital'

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
  /** What the film shows as the frame's name. */
  frameNameShown: string
  onFrameName: (name: string) => void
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
            name="Frame name"
            value={frameNameShown}
            changed={frameName !== ''}
            onReset={() => onFrameName('')}
          >
            <Input
              value={frameName}
              placeholder={frameNameShown}
              maxLength={40}
              onChange={(e) => onFrameName(e.target.value)}
              aria-label="Frame name"
            />
          </Group>
          <Group onEdit={onEdit} id="stickers" name="Stickers" value={STICKER_STYLE}>
            <NotYet>Its choices come in T10 and T11.</NotYet>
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
