import { useId, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from 'cn'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createProject } from '../lib/db'
import {
  ACCEPTED_TYPES,
  isAcceptedFile,
  LogoFileError,
  logoProblemText,
  prepareLogo,
  type PreparedLogo,
} from '../lib/logo'
import { logoStretch } from '../lib/render'
import { loadSampleLogo, SAMPLE_LOGOS, sampleCustomer, type SampleLogo } from '../lib/samples'
import { sizesOf } from '../lib/sizes'
import { DEFAULT_SETTINGS } from '../lib/types'
import { inkTile } from '../videos/logos'
import { Tip } from '../tool/designme'
import { MiddleCut } from '../tool/MiddleCut'
import { LOGO_NOTES, type LogoNote } from '../tool/Panel'
import { Alert as AlertIcon, Upload, UploadLarge } from '../tool/icons'
import { InkLogo, SampleInk, Sheet, SheetFooter, Spinner, type InkFit } from './home-parts'

/**
 * New video (N10, redone as option A of 397:1164, her pick): the sheet Home's New video card opens, made only of
 * parts the tool already has, at the panel's spacing. A name first (it becomes the card's title), then the logo,
 * exactly as the editor's Logo group shows it: the 112 tile (a drop zone while empty), the file's name and Replace
 * under it, the panel's red line for a file that can't be used and its amber note for what the video will do with
 * the one that's in. Then "Or start from a sample", 24 below. The foot is the panel's Export row: Create video, greyed
 * until there's a name and a logo (her call), stores the video with its logo and opens it in the editor. Greyed, it
 * says what's missing as its tooltip (Export's way), and a press turns each empty input red (her call, 8 Dec), each
 * with a red line saying what it needs: "Add a name" under Name, and the logo's file line (her notes on 418:1178).
 * Picking a sample fills an empty Name with the sample's name (her call, 8 Dec).
 *
 * A file that can't be used never takes the logo's place: the one already in (theirs or a sample) stays, as in the
 * editor, and the red line says why the new one wasn't taken.
 */

/** The samples it shows: twelve, four across, in the Figma's order (205:1254). The editor's menu has all of them. */
const SAMPLES = [
  'replit.svg',
  'google.svg',
  'canary.svg',
  'lovart.svg',
  'runway.svg',
  'luma-ai.svg',
  'honeycomb.svg',
  'blackrock.svg',
  'snaptrude.svg',
  'playground-ai.svg',
  'aries.svg',
  'tooning.svg',
]
  .map((f) => SAMPLE_LOGOS.find((s) => s.fileName === f))
  .filter((s): s is SampleLogo => !!s)
const COLUMNS = 4

/** Each sample's tile, drawn one at a time while Home is idle, so they're all there when New video opens. */
export function warmSamples(): () => void {
  let stopped = false
  const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 50))
  const queue = SAMPLES.map((s) => s.fileName)
  const next = () => {
    const fileName = queue.shift()
    if (stopped || !fileName) return
    inkTile(fileName)
      .catch(() => {})
      .finally(() => idle(next))
  }
  idle(next)
  return () => {
    stopped = true
  }
}

/** The longest a video's name can be (Rename's too, Dashboard.tsx). */
export const NAME_MAX = 80

/** The sheet's width (A, her "a little wider": 480), and the logo tile in it: the editor's, 112 tall, 448 across. */
const WIDTH = 480
const TILE_W = WIDTH - 32
const TILE_H = 112
/** The logo in the tile, sized as the editor's tile sizes it (Panel.tsx, LogoThumb: the same 112 height). */
const TILE_FIT: InkFit = { scale: Math.sqrt((132 * 43.9) / 0.9) / TILE_H, maxW: 0.6, maxH: 0.64 }
/** An empty input after Create video was pressed: a 1 px red edge inside it, the panel's red (no stroke otherwise). */
const RED = 'shadow-[inset_0_0_0_1px_var(--destructive)]'
/** Past this stretch on the largest export, a PNG may look blurry: the editor's own line (Editor.tsx, STRETCH_BLURRY). */
const STRETCH_BLURRY = 1.5

type Logo = { file: File; prepared: PreparedLogo; sample: SampleLogo | null }

/** The one amber note for a logo, the most telling first, as the editor picks it (Editor.tsx, logoNote), measured on
 * a new video's own settings. */
function noteFor(logo: Logo, name: string): LogoNote | null {
  const { prepared } = logo
  if (prepared.onBox) return 'box'
  const scene = { settings: DEFAULT_SETTINGS, logo: prepared, name: name.trim() || 'Untitled' }
  if (logoStretch(scene, sizesOf(scene.settings.sizes)) > STRETCH_BLURRY) return 'small'
  if (prepared.backgroundRemoved) return 'removed'
  if (prepared.liveText) return 'text'
  return null
}

export function NewVideoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New video"
      width={WIDTH}
      // The name first: the focus starts in its field.
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        document.getElementById('new-video-name')?.focus()
      }}
    >
      {/* The sheet's inside mounts with each opening (Radix), so each starts empty; it stays while the sheet fades. */}
      <Body />
    </Sheet>
  )
}

function Body() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<Logo | null>(null)
  // A sample on its way in: picked at once (white), its tile follows.
  const [coming, setComing] = useState<SampleLogo | null>(null)
  // The red line under the logo: why the last file wasn't taken.
  const [problem, setProblem] = useState<string | null>(null)
  // The red line over Create video: it couldn't be saved.
  const [saveFailed, setSaveFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Create video was pressed while something was missing: each empty input shows red until it's filled.
  const [tried, setTried] = useState(false)
  // The name a sample put in, so the next sample can replace it (a name they typed stays).
  const sampleName = useRef<string | null>(null)
  const reasonId = useId()
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  // Logos are read one at a time; a later one (file or sample) wins over one still being read.
  const latest = useRef(0)

  const noName = name.trim() === ''
  const noLogo = logo === null
  const ready = !noName && !noLogo && !busy
  const missing = noName && noLogo ? 'Add a name and a logo first.' : noName ? 'Add a name first.' : noLogo ? 'Add a logo first: drop one, or pick a sample.' : null

  /** Their own file, from the picker, a drop or a paste: read now, so the tile shows it or the red line says why not. */
  async function takeFile(file: File) {
    const n = ++latest.current
    setComing(null)
    if (!isAcceptedFile(file)) {
      setProblem(logoProblemText('type', file.name))
      return
    }
    try {
      const prepared = await prepareLogo(file)
      if (n !== latest.current) return
      setLogo({ file, prepared, sample: null })
      setProblem(null)
    } catch (e) {
      if (n !== latest.current) return
      setProblem(logoProblemText(e instanceof LogoFileError ? e.problem : 'broken', file.name))
    }
  }

  async function pickSample(sample: SampleLogo) {
    const n = ++latest.current
    // An empty Name (or one the last sample filled) takes the sample's name, as the films use it ("Luma AI" → "Luma").
    if (name.trim() === '' || name === sampleName.current) {
      const named = sampleCustomer(sample.fileName) ?? sample.name
      sampleName.current = named
      setName(named)
    }
    setComing(sample)
    setProblem(null)
    try {
      const file = await loadSampleLogo(sample)
      const prepared = await prepareLogo(file)
      if (n !== latest.current) return
      setLogo({ file, prepared, sample })
    } catch {
      if (n !== latest.current) return
      setProblem(logoProblemText('broken', sample.fileName))
    }
    setComing(null)
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!ready) {
      // Each empty input turns red and says what it needs; the focus goes to the first of them, which reads it out.
      setTried(true)
      document.getElementById(noName ? 'new-video-name' : 'new-video-logo-button')?.focus()
      return
    }
    setBusy(true)
    setSaveFailed(false)
    try {
      const project = await createProject(name, { blob: logo.file, name: logo.file.name })
      navigate(`/p/${project.id}`)
    } catch {
      setBusy(false)
      setSaveFailed(true)
    }
  }

  // A file dropped anywhere on the sheet, or pasted (an image, or an SVG's own text), is taken as the logo. Pasted
  // words that aren't an SVG go where words go (the name).
  const onPaste = (e: ClipboardEvent) => {
    const file = Array.from(e.clipboardData.files)[0]
    if (file) {
      e.preventDefault()
      void takeFile(file)
      return
    }
    const text = e.clipboardData.getData('text/plain')
    if (/^\s*(<\?xml[\s\S]*?\?>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(text)) {
      e.preventDefault()
      void takeFile(new File([text], 'pasted-logo.svg', { type: 'image/svg+xml' }))
    }
  }
  const carriesFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files')
  const onDragOver = (e: DragEvent) => {
    if (!carriesFiles(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDragging(true)
  }
  const onDragLeave = (e: DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
  }
  const onDrop = (e: DragEvent) => {
    if (!carriesFiles(e)) return
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) void takeFile(file)
  }

  const picked = coming ?? logo?.sample ?? null
  const nameMissing = tried && noName
  const logoMissing = tried && noLogo
  const fileName = !logo ? 'No logo yet' : logo.sample ? `${logo.sample.fileName} · a sample` : logo.file.name
  const note = logo && !problem ? noteFor(logo, name) : null

  return (
    <form
      onSubmit={create}
      onPaste={onPaste}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="flex min-h-0 flex-col"
    >
      {/* When the window is shorter than the sheet, this middle scrolls; the title and Create video stay put. */}
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-2 pb-6">
        <div className="flex flex-col gap-2">
          {/* Its counter, as the panel's text fields have theirs ("21 / 28"), on the label's line: a name stops at 80,
              and a pasted longer one was cut with no sign (C2 break-ui, finding 10; her pick C, 8 Dec). */}
          <div className="flex h-4 items-center justify-between text-xs text-muted-foreground">
            <label htmlFor="new-video-name">Name</label>
            <span aria-hidden="true" className="tabular-nums">
              {name.length} / {NAME_MAX}
            </span>
          </div>
          <Input
            id="new-video-name"
            placeholder="Acme"
            autoComplete="off"
            maxLength={NAME_MAX}
            aria-description={`${name.length} of ${NAME_MAX} characters`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={nameMissing || undefined}
            aria-describedby={nameMissing ? 'new-video-name-problem' : undefined}
            className={cn(nameMissing && RED)}
          />
          {/* Pressed too early (her notes on 418:1178): each empty input says what it needs, in red, as the panel's
              red line does. */}
          {nameMissing && (
            <p id="new-video-name-problem" className="text-xs text-destructive">
              Add a name
            </p>
          )}
        </div>

        <div role="group" aria-labelledby="new-video-logo" className="flex flex-col gap-2">
          <span id="new-video-logo" className="flex h-4 items-center text-xs text-muted-foreground">
            Logo
          </span>

          {/* The editor's file tile (Panel.tsx): tile, name and Replace are one button, one tab stop; a click anywhere
              on it chooses a file. Empty, the tile is the drop zone and says so. Hover: the tile and the action
              darken. A file held over the sheet: the tile takes a focused field's grey. */}
          <button
            id="new-video-logo-button"
            type="button"
            onClick={() => fileInput.current?.click()}
            // Its name holds the words it shows ("Choose a file", "Replace"), so speech control finds it by them (C4).
            aria-label={logo ? `Logo: ${logo.file.name}. Replace` : 'Choose a file: a logo, SVG or PNG'}
            aria-invalid={logoMissing || undefined}
            aria-describedby={problem ? 'new-video-problem' : logoMissing ? 'new-video-logo-problem' : undefined}
            className="group/file flex flex-col gap-2 rounded text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span
              className={cn(
                'relative flex w-full flex-col items-center justify-center overflow-hidden rounded transition-colors duration-150',
                dragging ? 'bg-field-focus' : 'bg-field group-hover/file:bg-field-hover',
                logoMissing && RED,
              )}
              style={{ height: TILE_H }}
            >
              {logo ? (
                <InkLogo logo={logo.prepared} width={TILE_W} height={TILE_H} fit={TILE_FIT} />
              ) : (
                <>
                  <UploadLarge className="text-quiet" />
                  <span className="mt-3 text-sm">Drop an SVG or PNG here</span>
                  <span className="mt-1 text-xs text-field-label">or paste one</span>
                </>
              )}
            </span>
            <span className="flex h-6 w-full items-center justify-between gap-3">
              {logoMissing ? (
                <span id="new-video-logo-problem" className="min-w-0 flex-1 truncate text-xs text-destructive">
                  Add a logo, or pick a sample below
                </span>
              ) : (
                <MiddleCut text={fileName} className="min-w-0 flex-1 text-xs text-muted-foreground" />
              )}
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-quiet transition-colors group-hover/file:text-foreground">
                <Upload />
                {logo ? 'Replace' : 'Choose a file'}
              </span>
            </span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED_TYPES}
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void takeFile(file)
            }}
          />

          {/* The panel's red line (N8), said as it comes; the logo already in stays. Its amber note is held back
              meanwhile: one thing at a time, as in the editor. */}
          {problem && (
            <p id="new-video-problem" role="alert" className="text-xs text-destructive">
              {problem}
            </p>
          )}
          {note && (
            <Alert>
              <AlertIcon />
              <AlertDescription>{LOGO_NOTES[note]}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-2 pt-4">
            <span id="new-video-samples" className="flex h-4 items-center text-xs text-muted-foreground">
              Or start from a sample
            </span>
            <Samples picked={picked?.fileName ?? null} onPick={(s) => void pickSample(s)} />
          </div>
        </div>
      </div>

      <SheetFooter line={saveFailed ? 'The video couldn’t be saved. Try again.' : null}>
        {/* Greyed (#e5e5e5, #a3a3a3) until there's a name and a logo, but still pressable (aria-disabled), so its tooltip
            can say what's missing, on hover and keyboard focus (Export's way), and a press can show it in red. While
            it's made it stays ink, with a spinner, and a second press does nothing. */}
        <Tip label={missing ?? ''} off={!missing || busy}>
          <Button
            type="submit"
            aria-disabled={!ready && !busy ? true : undefined}
            aria-describedby={missing && !busy ? reasonId : undefined}
            aria-busy={busy || undefined}
            className="w-full aria-disabled:cursor-default aria-disabled:bg-check-off aria-disabled:text-hint aria-disabled:hover:bg-check-off"
          >
            {busy ? (
              <>
                <Spinner />
                Creating video…
              </>
            ) : (
              'Create video'
            )}
          </Button>
        </Tip>
        {missing && (
          <span id={reasonId} className="sr-only">
            {missing}
          </span>
        )}
      </SheetFooter>
    </form>
  )
}

/**
 * The samples, on the editor's grey track (4 in, 4 apart), four across, each 64 tall: one list box, one tab stop (the
 * picked one, else the first), the arrows move through them (up and down by a row), Home and End go to the ends;
 * Return, Space or a click picks. The picked one is white.
 */
function Samples({ picked, onPick }: { picked: string | null; onPick: (s: SampleLogo) => void }) {
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const [active, setActive] = useState(() => Math.max(0, SAMPLES.findIndex((s) => s.fileName === picked)))

  const move = (e: KeyboardEvent, i: number) => {
    const last = SAMPLES.length - 1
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

  return (
    <div role="listbox" aria-labelledby="new-video-samples" className="grid grid-cols-4 gap-1 rounded bg-field p-1">
      {SAMPLES.map((s, i) => (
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
          className="grid h-16 place-items-center rounded-[3px] focus-visible:outline-hidden transition-colors duration-100 not-aria-selected:hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-selected:bg-background"
        >
          <SampleInk fileName={s.fileName} name={s.name} />
        </button>
      ))}
    </div>
  )
}
