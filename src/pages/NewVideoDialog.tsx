import { useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createProject } from '../lib/db'
import { ACCEPTED_TYPES, isAcceptedFile, LogoFileError, prepareLogo, type LogoProblem, type PreparedLogo } from '../lib/logo'
import { loadSampleLogo, SAMPLE_LOGOS, type SampleLogo } from '../lib/samples'
import { inkTile } from '../videos/logos'
import { AlertLarge, Upload, UploadLarge } from '../tool/icons'
import { InkLogo, SampleInk, Sheet, shortName, type InkFit } from './home-parts'

/**
 * New video (N10; Figma 205:1164, 206:1164, 206:1282, 206:1414): the sheet Home's New video card opens. A name first
 * (it becomes the card's title), then the logo: their own file, dropped, chosen or pasted, or one of the samples.
 * Create video is on once both are in; it stores the video with its logo and opens it in the editor.
 *
 * The calls in the Figma's notes ("Calls to check", 208:1343): × closes it, so there's no Cancel; Create video runs
 * the full width, like Export, and is #e5e5e5 with #a3a3a3 while off; the samples sit on the editor's grey track,
 * the picked one white (the Style cards' rule), with no "Samples" label; their own logo shows in the drop zone, with
 * the editor's Replace in the Logo row; a file that can't be used turns the drop zone amber, says why, naming the
 * file, and offers another.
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

/**
 * Their logo in the 512 × 120 drop zone, in black (as the editor's Logo tile shows it). Set from the Figma's Colab,
 * 171 × 40 (206:1400): its area at the films' own rule; a square mark stops at 60 tall, a very wide one at 70% across.
 */
const ZONE_W = 512
const ZONE_H = 120
const ZONE_FIT: InkFit = { scale: Math.sqrt((171 * 40) / 0.9) / ZONE_H, maxW: 0.7, maxH: 0.5 }

/** What the drop zone says when a file can't be the logo: shorter than the editor's line, as the Figma words it. */
function problemText(problem: LogoProblem, fileName: string): string {
  const name = `“${shortName(fileName)}”`
  switch (problem) {
    case 'type':
      return `${name} isn’t an SVG or PNG`
    case 'empty':
      return `${name} has nothing in it`
    case 'save':
      return `${name} couldn’t be saved`
    default:
      return `${name} couldn’t be read`
  }
}

type Logo = { kind: 'sample'; sample: SampleLogo } | { kind: 'file'; file: File; prepared: PreparedLogo }

export function NewVideoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New video"
      width={560}
      // The name first: the focus starts in its field.
      onOpenAutoFocus={(e) => {
        e.preventDefault()
        document.getElementById('new-video-name')?.focus()
      }}
    >
      {/* Mounted with each opening, so each starts empty. */}
      {open && <Body />}
    </Sheet>
  )
}

function Body() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<Logo | null>(null)
  const [problem, setProblem] = useState<{ problem: LogoProblem; fileName: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  // Files are read one at a time; a later one wins over one still being read.
  const latest = useRef(0)

  const ready = name.trim() !== '' && logo !== null && !busy

  /** Their own file, from the picker, a drop or a paste: read now, so the zone shows it or says why it can't. */
  async function takeFile(file: File) {
    const n = ++latest.current
    if (!isAcceptedFile(file)) {
      setProblem({ problem: 'type', fileName: file.name })
      return
    }
    try {
      const prepared = await prepareLogo(file)
      if (n !== latest.current) return
      setLogo({ kind: 'file', file, prepared })
      setProblem(null)
    } catch (e) {
      if (n !== latest.current) return
      setProblem({ problem: e instanceof LogoFileError ? e.problem : 'broken', fileName: file.name })
    }
  }

  function pickSample(sample: SampleLogo) {
    latest.current++
    setLogo({ kind: 'sample', sample })
    setProblem(null)
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    let file: File
    try {
      file = logo.kind === 'sample' ? await loadSampleLogo(logo.sample) : logo.file
    } catch {
      setBusy(false)
      setProblem({ problem: 'broken', fileName: logo.kind === 'sample' ? logo.sample.fileName : logo.file.name })
      return
    }
    try {
      const project = await createProject(name, { blob: file, name: file.name })
      navigate(`/p/${project.id}`)
    } catch {
      setBusy(false)
      setProblem({ problem: 'save', fileName: file.name })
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

  const own = logo?.kind === 'file' && !problem ? logo : null
  const choose = () => fileInput.current?.click()

  return (
    <form
      onSubmit={create}
      onPaste={onPaste}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="new-video-name" className="text-xs text-muted-foreground">
          Name
        </label>
        <Input
          id="new-video-name"
          placeholder="Google"
          autoComplete="off"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex h-4 items-center justify-between">
          <span id="new-video-logo" className="text-xs text-muted-foreground">
            Logo
          </span>
          {own && (
            <Button type="button" variant="quiet" className="h-4" onClick={choose}>
              <Upload />
              Replace
            </Button>
          )}
        </div>

        {/* The drop zone: a click anywhere in it chooses a file. */}
        <button
          type="button"
          onClick={choose}
          // Their logo in: Replace says it, so the zone isn't a second stop on the way.
          tabIndex={own ? -1 : undefined}
          aria-label={own ? `Logo: ${own.file.name}` : undefined}
          aria-describedby={problem ? 'new-video-problem' : undefined}
          style={{ height: ZONE_H }}
          className={cn(
            'relative flex w-full flex-col items-center justify-center gap-2 rounded outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            problem ? 'bg-warning' : dragging ? 'bg-field-focus' : 'bg-field hover:bg-field-hover',
          )}
        >
          {problem ? (
            <>
              <AlertLarge className="text-warning-icon" />
              <span id="new-video-problem" role="alert" className="text-sm text-warning-foreground">
                {problemText(problem.problem, problem.fileName)}
              </span>
              <span className="flex items-center gap-1 text-xs font-medium text-warning-foreground">
                <Upload />
                Choose another file
              </span>
            </>
          ) : own ? (
            <InkLogo logo={own.prepared} width={ZONE_W} height={ZONE_H} fit={ZONE_FIT} />
          ) : (
            <>
              <UploadLarge className="text-quiet" />
              <span className="text-sm">Drop an SVG or PNG</span>
            </>
          )}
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

        <Samples picked={logo?.kind === 'sample' ? logo.sample.fileName : null} onPick={pickSample} />
      </div>

      <button
        type="submit"
        disabled={!ready}
        className="h-9 w-full rounded bg-primary text-sm font-semibold text-primary-foreground outline-none transition-colors enabled:hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:bg-check-off disabled:text-hint"
      >
        Create video
      </button>
    </form>
  )
}

/**
 * The samples, on the editor's grey track (4 in, 4 apart), four across, each 56 tall: one list box, one tab stop (the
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
    <div role="listbox" aria-label="Sample logos" className="grid grid-cols-4 gap-1 rounded bg-field p-1">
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
          className="grid h-14 place-items-center rounded-[3px] outline-none transition-colors duration-100 not-aria-selected:hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-selected:bg-background"
        >
          <SampleInk fileName={s.fileName} name={s.name} />
        </button>
      ))}
    </div>
  )
}
