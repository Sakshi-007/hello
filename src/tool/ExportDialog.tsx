import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { cn } from 'cn'
import { downloadBlob, exportVideo, fileNameFor } from '../lib/export'
import { filmOf, filmSeconds } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { FPS, getFormat } from '../lib/types'
import { Tip } from './designme'
import { getFontsVersion } from './middle-cut'
import { previewSize } from './Preview'
import { Close, Download, Pause, Play, Reset, Tick } from './icons'

/**
 * Export (N21): the export dialog's final handoff, Figma 382:1164, and its notes in sakshi-assets
 * (hello/tool-polish-options/final-handoff-export-dialog.md). Her picks: P3 (the player pill) and R2 (an icon Download
 * per row). It replaces N5's sheet of ticks and its stand-in progress dialog.
 *
 * The panel's Export opens one dialog at once. The video plays live in it, at the size the editor shows; under it all
 * four sizes, a radio group ("Size on screen"), each with its own Download. Nothing is made until a Download is
 * pressed, and only that size, one at a time (a second press waits). Made, it downloads at once and its row keeps a
 * tick and the file size; "Download again" saves the same file. ×, Esc or a click outside closes it (her call, 7 Dec,
 * late night: a click outside a sheet closes it; the handoff had it do nothing);
 * closed while a size is being made, that size stops.
 *
 * It opens in the middle, as the handoff has it (docked by the panel was tried and dropped, her call, 7 Dec, late
 * night). The whole page behind it blurs.
 */

/** The four sizes, in the dialog's order, and what each is for (188:1437). Ids are FORMATS' (types.ts). */
export const EXPORT_SIZES = [
  { id: 'landscape', use: 'Website' },
  { id: 'square', use: 'Feed' },
  { id: 'vertical', use: 'Stories' },
  { id: 'classic', use: 'Slides' },
] as const

/** What stops an export (N8): no logo yet, or a browser that can't make videos. */
export type ExportBlocked = 'logo' | 'browser'

const BLOCKED: Record<ExportBlocked, string> = {
  logo: 'Add a logo first: drop one on the video.',
  browser: 'This browser can’t make videos. Use Chrome.',
}

/**
 * The panel's Export, pinned at its foot (383:1329): the ink button across a 60 row, with no chevron now. It opens the
 * dialog.
 *
 * Dimmed, it says why (not drawn: a first take, to show her). The sheet said it under its ticks; with no sheet, the
 * reason is the button's tooltip, on hover and on keyboard focus, and its description for a screen reader. It stays
 * focusable (aria-disabled), so the reason can be reached.
 */
export function ExportButton({ onExport, blocked }: { onExport: () => void; blocked: ExportBlocked | null }) {
  const reasonId = useId()
  return (
    <div className="shrink-0 border-t">
      <div className="flex h-[60px] items-center px-4">
        <Tip label={blocked ? BLOCKED[blocked] : ''} off={!blocked}>
          <Button
            aria-disabled={blocked ? true : undefined}
            aria-describedby={blocked ? reasonId : undefined}
            onClick={() => !blocked && onExport()}
            className="w-full aria-disabled:cursor-default aria-disabled:opacity-50"
          >
            <Download />
            Export
          </Button>
        </Tip>
        {blocked && (
          <span id={reasonId} className="sr-only">
            {BLOCKED[blocked]}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * The dialog's size, as one system (her ask, 7 Dec, late night: "the whole thing just a bit bigger", one scale, not a
 * height and width for every size). The handoff's preview is 528 × 297 (16:9); `scale` multiplies its width, and
 * `height` is the preview's height over its width (16:9 is 0.5625; more makes the tall sizes taller). Everything else
 * follows from the preview: the dialog is 16 wider on each side, its header 48 above, the four 40 rows 8 below it and
 * 8 under them. The type and the rows' height stay the tool's own. Never bigger than the window, less 24 all round.
 *
 * Tuned live in the lab (ExportLab, dev only); her pick becomes LAYOUT_DEFAULT.
 */
export type ExportLayout = { scale: number; height: number }
export const LAYOUT_DEFAULT: ExportLayout = { scale: 1.2, height: 9 / 16 }
const BASE_W = 528
const CHROME_H = 48 + 8 + EXPORT_SIZES.length * 40 + 8
const EDGE = 24
const LAYOUT_KEY = 'hello.exportLayout'

function sizesOf(layout: ExportLayout) {
  // Shrunk to fit the window, keeping its shape.
  const fits = Math.min(
    (window.innerWidth - 2 * EDGE - 32) / BASE_W,
    (window.innerHeight - 2 * EDGE - CHROME_H) / (BASE_W * layout.height),
  )
  const scale = Math.max(0.5, Math.min(layout.scale, fits))
  const boxW = Math.round(BASE_W * scale)
  const boxH = Math.round(boxW * layout.height)
  return { scale, boxW, boxH, w: boxW + 32, h: boxH + CHROME_H }
}

function storedLayout(): ExportLayout {
  if (!import.meta.env.DEV) return LAYOUT_DEFAULT
  try {
    const l = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null')
    return typeof l?.scale === 'number' && typeof l?.height === 'number' ? l : LAYOUT_DEFAULT
  } catch {
    return LAYOUT_DEFAULT
  }
}

type Job =
  | { status: 'waiting' }
  | { status: 'making'; progress: number }
  | { status: 'done'; blob: Blob }
  | { status: 'error' }

export function ExportDialog({
  open,
  onClose,
  projectName,
  scene,
  previewFormat,
}: {
  open: boolean
  onClose: () => void
  projectName: string
  /** The video as it is: each ratio at its own Size, never the quick frames of a held slider. */
  scene: Scene
  /** The size the editor's stage shows: the dialog opens on it. */
  previewFormat: string
}) {
  const content = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState(storedLayout)
  const size = sizesOf(layout)
  // What had the focus when it opened (the panel's Export): it gets it back when the dialog closes. Radix gives it
  // back only to a Dialog.Trigger, and the button isn't one (it lives in the panel, the dialog in the editor).
  const back = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        {/* The whole page blurs, the panel too, under ink at 32% (her ask: every sheet's backdrop blurs, darker). */}
        <Dialog.Overlay className="export-scrim fixed inset-0 z-50 bg-foreground/32" />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          // The focus starts on the size on screen, where the arrows choose another.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            content.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus()
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            back.current?.focus()
          }}
          // Centred by its margins, not a transform: the lab inside it is fixed to the window, not to the dialog, so its
          // sliders stay put while the dialog grows under them.
          className="export-dialog fixed inset-0 z-50 m-auto flex flex-col rounded-[9px] bg-background shadow-[0_8px_32px_rgba(0,0,0,0.16)] outline-none"
          style={{ width: size.w, height: size.h }}
        >
          <Body
            open={open}
            projectName={projectName}
            scene={scene}
            previewFormat={previewFormat}
            boxW={size.boxW}
            boxH={size.boxH}
          />
          {import.meta.env.DEV && (
            <ExportLab
              layout={layout}
              shown={size}
              onLayout={(l) => {
                setLayout(l)
                localStorage.setItem(LAYOUT_KEY, JSON.stringify(l))
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** The dialog's inside: mounted with each opening, so each starts with nothing made. */
function Body({
  open,
  projectName,
  scene,
  previewFormat,
  boxW,
  boxH,
}: {
  open: boolean
  projectName: string
  scene: Scene
  previewFormat: string
  /** The preview's size (ExportLayout). */
  boxW: number
  boxH: number
}) {
  const [onScreen, setOnScreen] = useState(() => previewSize(previewFormat))
  const [jobs, setJobs] = useState<Record<string, Job>>({})
  // What a screen reader hears as each size starts, is made, or fails (the percent is each Download's description).
  const [said, setSaid] = useState('')
  // What's made is what was set when the dialog opened: the editor can't change behind it, and this keeps it so.
  const [made] = useState<Scene>(() => ({ ...scene, draft: false, settings: structuredClone(scene.settings) }))
  const queue = useRef<string[]>([])
  const busy = useRef(false)
  const abort = useRef<AbortController | null>(null)
  const closed = useRef(false)
  const set = (id: string, job: Job) => setJobs((j) => ({ ...j, [id]: job }))

  // One size at a time (exportVideo makes one per call); the next waiting one starts when it's done.
  const next = async () => {
    if (busy.current || closed.current) return
    const id = queue.current.shift()
    if (!id) return
    busy.current = true
    const format = getFormat(id)
    const controller = new AbortController()
    abort.current = controller
    set(id, { status: 'making', progress: 0 })
    setSaid(`Making ${format.ratio}`)
    try {
      const blob = await exportVideo(made, format, (progress) => set(id, { status: 'making', progress }), controller.signal)
      if (controller.signal.aborted) return
      set(id, { status: 'done', blob })
      downloadBlob(blob, fileNameFor(projectName, format))
      setSaid(`${format.ratio} downloaded, ${formatBytes(blob.size)}`)
    } catch (e) {
      if (controller.signal.aborted) return
      // In plain words (N8): the encoder's own message means nothing to the person exporting. Kept for us.
      console.error(e)
      set(id, { status: 'error' })
      setSaid(`Couldn’t make ${format.ratio}`)
    } finally {
      busy.current = false
    }
    void next()
  }

  const press = (id: string) => {
    setOnScreen(id)
    const job = jobs[id]
    if (job?.status === 'waiting' || job?.status === 'making') return
    if (job?.status === 'done') return downloadBlob(job.blob, fileNameFor(projectName, getFormat(id)))
    queue.current.push(id)
    set(id, { status: 'waiting' })
    void next()
  }

  // Closed (×, Esc or a click outside) while a size is being made: it stops, and nothing waiting starts. The made ones are downloaded.
  useEffect(() => {
    if (open) return
    closed.current = true
    queue.current = []
    abort.current?.abort()
  }, [open])
  useEffect(() => {
    closed.current = false
    return () => {
      closed.current = true
      abort.current?.abort()
    }
  }, [])

  const making = Object.values(jobs).some((j) => j.status === 'making')

  // The rows are one radio group: the arrows move the size on screen, as the stage's size switch does.
  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    const to = step ? (i + step + EXPORT_SIZES.length) % EXPORT_SIZES.length : e.key === 'Home' ? 0 : e.key === 'End' ? EXPORT_SIZES.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setOnScreen(EXPORT_SIZES[to].id)
    const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')
    radios?.[to]?.focus()
  }

  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between pr-[10px] pl-4">
        <Dialog.Title className="text-sm font-semibold">Export</Dialog.Title>
        <Dialog.Close
          aria-label="Close"
          className="grid size-7 place-items-center rounded text-quiet outline-none hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Close />
        </Dialog.Close>
      </div>

      <LivePreview scene={made} formatId={onScreen} making={making} boxW={boxW} boxH={boxH} />

      <div className="relative mx-2 mt-2">
        <div role="radiogroup" aria-label="Size on screen" className="flex flex-col">
          {EXPORT_SIZES.map((s, i) => {
            const f = getFormat(s.id)
            const on = s.id === onScreen
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => setOnScreen(s.id)}
                onKeyDown={(e) => onRowKey(e, i)}
                className={cn(
                  'flex h-10 items-center rounded px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  on && 'bg-field',
                )}
              >
                <span className="w-12 shrink-0 text-sm">{f.ratio}</span>
                {/* On the grey row, the grey words are --field-label (N22): #737373 is 4.24:1 on #f2f2f2. */}
                <span className={cn('text-xs', on ? 'text-field-label' : 'text-muted-foreground')}>
                  {f.width} × {f.height} · {s.use}
                </span>
              </button>
            )
          })}
        </div>

        {/* Each Download beside its row, not inside it (a radio can't hold a button): over the row's end. */}
        <div className="pointer-events-none absolute inset-0 flex flex-col">
          {EXPORT_SIZES.map((s) => (
            <SizeDownload
              key={s.id}
              ratio={getFormat(s.id).ratio}
              job={jobs[s.id]}
              grey={s.id === onScreen}
              onPress={() => press(s.id)}
            />
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  )
}

/**
 * A size's Download (R2, 383:1228): a 28 square at the row's end, 4 in, and its words 4 before it. At rest the
 * download glyph; waiting, an empty ring and "Waiting"; making, the ring fills in ink from the top, clockwise, and the
 * percent; made, a tick and the file size (under the pointer the glyph comes back: "Download again"); couldn't, the
 * words in red and the reset glyph ("Try again"). The ring arriving and the tick taking its place aren't drawn: a
 * first take (tool.css, .export-pop).
 */
function SizeDownload({
  ratio,
  job,
  grey,
  onPress,
}: {
  ratio: string
  job: Job | undefined
  /** Its row is the size on screen (#f2f2f2): its grey words are --field-label (N22). */
  grey: boolean
  onPress: () => void
}) {
  const wordsId = useId()
  const status = job?.status ?? 'rest'
  const busy = status === 'waiting' || status === 'making'
  const tip = status === 'done' ? 'Download again' : status === 'error' ? 'Try again' : 'Download'
  const name = status === 'done' ? `Download ${ratio} again` : status === 'error' ? `Try ${ratio} again` : `Download ${ratio}`
  const words =
    job?.status === 'waiting'
      ? 'Waiting'
      : job?.status === 'making'
        ? `${Math.round(job.progress * 100)}%`
        : job?.status === 'done'
          ? formatBytes(job.blob.size)
          : job?.status === 'error'
            ? 'Couldn’t make it'
            : ''

  return (
    <div className="flex h-10 items-center justify-end gap-1 pr-1">
      {words && (
        <span
          id={wordsId}
          className={cn(
            'text-xs tabular-nums',
            status === 'error' ? 'text-destructive' : grey ? 'text-field-label' : 'text-muted-foreground',
          )}
        >
          {words}
        </span>
      )}
      <Tip label={tip} off={busy}>
        <button
          type="button"
          aria-label={name}
          aria-describedby={words ? wordsId : undefined}
          aria-disabled={busy || undefined}
          onClick={() => !busy && onPress()}
          className={cn(
            'group pointer-events-auto grid size-7 place-items-center rounded text-quiet outline-none focus-visible:ring-2 focus-visible:ring-ring',
            busy ? 'cursor-default' : 'hover:bg-field-hover hover:text-foreground',
          )}
        >
          {busy && job ? (
            <Ring progress={job.status === 'making' ? job.progress : 0} />
          ) : status === 'done' ? (
            <>
              <Tick className="export-pop text-foreground group-hover:hidden group-focus-visible:hidden" />
              <Download className="hidden group-hover:block group-focus-visible:block" />
            </>
          ) : status === 'error' ? (
            <Reset />
          ) : (
            <Download />
          )}
        </button>
      </Tip>
    </div>
  )
}

/** The ring (383:1228): 14 across, 2 thick, #e5e5e5; making, it fills in ink from the top, clockwise. */
const RING_R = 6
const RING_C = 2 * Math.PI * RING_R

function Ring({ progress }: { progress: number }) {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden="true" focusable="false" className="export-pop">
      <circle cx={7} cy={7} r={RING_R} fill="none" stroke="#e5e5e5" strokeWidth={2} />
      {progress > 0 && (
        <circle
          cx={7}
          cy={7}
          r={RING_R}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth={2}
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - progress)}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  )
}

/** The pill's slider (P3, 383:1165): 160 × 4. */
const SLIDER_W = 160
/**
 * While a size is being made the live video shares the page with it. Three frames in a row slower than this and it
 * pauses until that size is done (the handoff: "if it stutters"); pressing play carries on anyway.
 */
const STUTTER_S = 1 / 20
const STUTTER_FRAMES = 3

/**
 * The video playing live, drawn as the editor's stage draws it (renderFrame at the preview's size), never from a made
 * file; and the player on it (P3, 383:1165): a white pill, 32 tall, centred 12 above the preview's bottom edge, with
 * the pause, the time, a 160 slider and "30 fps". The slider takes the editor player's drag and keys: press anywhere
 * on it and drag to scrub; arrows step a tenth of a second (Shift: a second); Home and End.
 *
 * While a size is made it draws quick frames (Scene.draft: the bakes it has, drawn to size), so it never bakes at
 * its own size between the export's frames.
 */
function LivePreview({
  scene,
  formatId,
  making,
  boxW,
  boxH,
}: {
  scene: Scene
  formatId: string
  making: boolean
  /** The preview (382:1357; 528 × 297 in the handoff, ExportLayout's now): the stage's grey, each size inside it at its
   * true shape. */
  boxW: number
  boxH: number
}) {
  const seconds = filmSeconds(filmOf(scene.settings.film))
  // The last tenth: a film never reaches its own end (it loops to 0).
  const last = Math.floor(seconds * 10 - 1e-6) / 10
  const canvas = useRef<HTMLCanvasElement>(null)
  const played = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(true)
  const [stalled, setStalled] = useState(false)
  const [held, setHeld] = useState(false)
  const [shown, setShown] = useState(0)
  const clock = useRef({ time: 0, stalled: false, anyway: false })
  const now = useRef({ playing, held, making, formatId, boxW, boxH })
  now.current = { playing, held, making, formatId, boxW, boxH }

  const f = getFormat(formatId)
  const fit = Math.min(boxW / f.width, boxH / f.height)
  const cssW = Math.round(f.width * fit)
  const cssH = Math.round(f.height * fit)

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d', { alpha: false })!
    let raf = 0
    let prev = performance.now()
    let slow = 0
    let drawnOf: unknown[] = []
    let tenth = -1
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      const gap = (t - prev) / 1000
      prev = t
      const p = now.current
      const c = clock.current
      if (p.making && p.playing && !p.held && !c.stalled && !c.anyway) {
        slow = gap > STUTTER_S ? slow + 1 : 0
        if (slow >= STUTTER_FRAMES) {
          c.stalled = true
          setStalled(true)
        }
      } else slow = 0
      if (!p.making && (c.stalled || c.anyway)) {
        c.stalled = c.anyway = false
        setStalled(false)
      }
      if (p.playing && !p.held && !c.stalled) c.time = (c.time + Math.min(gap, 0.1)) % seconds

      const format = getFormat(p.formatId)
      const k = Math.min(p.boxW / format.width, p.boxH / format.height)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const pw = Math.min(format.width, Math.round(format.width * k * dpr))
      const ph = Math.round((pw * format.height) / format.width)
      const of = [c.time, p.formatId, pw, ph, getFontsVersion(), p.making]
      if (of.some((v, i) => v !== drawnOf[i])) {
        if (el.width !== pw || el.height !== ph) {
          el.width = pw
          el.height = ph
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        renderFrame(ctx, pw, ph, c.time / seconds, p.making ? { ...scene, draft: true } : scene)
        drawnOf = of
      }
      const frac = c.time / seconds
      if (played.current) played.current.style.transform = `scaleX(${frac})`
      if (knob.current) knob.current.style.transform = `translateX(${frac * SLIDER_W}px)`
      const now10 = Math.floor(c.time * 10 + 1e-6) / 10
      if (now10 !== tenth) setShown((tenth = now10))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [scene, seconds])

  const seek = (t: number) => {
    clock.current.time = Math.min(last, Math.max(0, t))
  }
  const seekAt = (el: HTMLElement, clientX: number) => {
    const r = el.getBoundingClientRect()
    seek(((clientX - r.left) / r.width) * seconds)
  }
  const onPlay = () => {
    const c = clock.current
    if (stalled) {
      // Paused for a size being made: play carries on anyway, until that size is done.
      c.stalled = false
      c.anyway = true
      setStalled(false)
      setPlaying(true)
    } else setPlaying(!playing)
  }
  const moving = playing && !stalled

  return (
    <div className="relative mx-4 grid shrink-0 place-items-center overflow-hidden rounded bg-[#d9d9d9]" style={{ height: boxH }}>
      <canvas ref={canvas} className="block" style={{ width: cssW, height: cssH }} />

      <div className="absolute bottom-3 left-1/2 flex h-8 -translate-x-1/2 items-center rounded-full bg-background pr-3 pl-1 shadow-[0_8px_24px_rgba(0,0,0,0.1),0_1px_3px_rgba(0,0,0,0.06)]">
        <button
          type="button"
          aria-label={moving ? 'Pause' : 'Play'}
          onClick={onPlay}
          className="grid size-6 place-items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {moving ? <Pause /> : <Play />}
        </button>
        <p className="ml-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground tabular-nums">
          <span className="text-foreground">{shown.toFixed(1)}</span> / {seconds.toFixed(1)} s
        </p>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Time"
          aria-valuemin={0}
          aria-valuemax={seconds}
          aria-valuenow={shown}
          aria-valuetext={`${shown.toFixed(1)} of ${seconds.toFixed(1)} seconds`}
          className="group relative ml-3 flex h-8 touch-none items-center outline-none select-none"
          style={{ width: SLIDER_W }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setHeld(true)
            seekAt(e.currentTarget, e.clientX)
          }}
          onPointerMove={(e) => held && seekAt(e.currentTarget, e.clientX)}
          onPointerUp={() => setHeld(false)}
          onPointerCancel={() => setHeld(false)}
          onLostPointerCapture={() => setHeld(false)}
          onKeyDown={(e) => {
            const time = clock.current.time
            const step = e.shiftKey ? 1 : 0.1
            const to = {
              ArrowLeft: time - step,
              ArrowDown: time - step,
              ArrowRight: time + step,
              ArrowUp: time + step,
              PageDown: time - 1,
              PageUp: time + 1,
              Home: 0,
              End: last,
            }[e.key]
            if (to === undefined) return
            e.preventDefault()
            seek(Math.round(to * 10) / 10)
          }}
        >
          <div className="h-1 w-full overflow-hidden rounded-sm bg-[#e5e5e5]">
            <div ref={played} className="size-full origin-left bg-foreground" style={{ transform: 'scaleX(0)' }} />
          </div>
          {/* The knob: 10, white, a 1 px #d4d4d4 ring inside; 12 while held. Centred on the time. */}
          <div ref={knob} className="absolute top-1/2 -left-[5px] -mt-[5px]">
            <div
              className={cn(
                'size-2.5 rounded-full bg-background shadow-[inset_0_0_0_1px_#d4d4d4,0_1px_2px_rgba(0,0,0,0.16)] transition-transform duration-150 group-focus-visible:ring-2 group-focus-visible:ring-ring',
                held && 'scale-[1.2]',
              )}
            />
          </div>
        </div>
        <span className="ml-3 text-xs font-medium whitespace-nowrap text-muted-foreground">{FPS} fps</span>
      </div>
    </div>
  )
}

/**
 * Dev only: the dialog's size, tuned live (her ask, 7 Dec, late night). A small panel at the window's top left, over
 * the blur, while the dialog is open: Scale (the whole dialog) and Height (the preview's, for the tall sizes). The
 * rows in the dialog still switch the size on screen, so each can be seen at the size being tried. Kept between
 * reloads; "Copy numbers" gives what becomes LAYOUT_DEFAULT. It sits inside the dialog's content, so using it neither
 * closes the dialog nor loses the focus trap.
 */
function ExportLab({
  layout,
  shown,
  onLayout,
}: {
  layout: ExportLayout
  shown: ReturnType<typeof sizesOf>
  onLayout: (l: ExportLayout) => void
}) {
  const [copied, setCopied] = useState(false)
  const change = (l: ExportLayout) => {
    onLayout(l)
    setCopied(false)
  }
  const ratioOf = (h: number) => (Math.abs(h - 9 / 16) < 0.002 ? '16:9' : Math.abs(h - 3 / 4) < 0.002 ? '4:3' : `${(h * 100).toFixed(0)}%`)
  const clamped = shown.scale < layout.scale - 0.001
  const fits = EXPORT_SIZES.map((s) => {
    const f = getFormat(s.id)
    const k = Math.min(shown.boxW / f.width, shown.boxH / f.height)
    return `${f.ratio} ${Math.round(f.width * k)} × ${Math.round(f.height * k)}`
  })
  const numbers = `scale ${layout.scale.toFixed(2)}×, height ${ratioOf(layout.height)} (${layout.height.toFixed(4)}): dialog ${shown.w} × ${shown.h}, preview ${shown.boxW} × ${shown.boxH}`
  return (
    <div className="fixed top-4 left-4 flex w-72 flex-col gap-3 rounded bg-background p-4 text-sm shadow-[0_4px_24px_rgba(0,0,0,0.12)]">
      <p className="font-medium">Export dialog · lab</p>
      <LabRow label="Scale" value={`${layout.scale.toFixed(2)}×${clamped ? ` (fits: ${shown.scale.toFixed(2)}×)` : ''}`}>
        <Slider
          aria-label="Scale"
          min={1}
          max={1.6}
          step={0.01}
          value={[layout.scale]}
          onValueChange={([v]) => change({ ...layout, scale: v })}
        />
      </LabRow>
      <LabRow label="Height" value={`${ratioOf(layout.height)} · ${shown.boxH} px`}>
        <Slider
          aria-label="Height"
          min={9 / 16}
          max={3 / 4}
          step={0.0125}
          value={[layout.height]}
          onValueChange={([v]) => change({ ...layout, height: Math.abs(v - 9 / 16) < 0.006 ? 9 / 16 : v })}
        />
      </LabRow>
      <div className="flex gap-2">
        <Button variant="quiet" onClick={() => change(LAYOUT_DEFAULT)}>
          Reset
        </Button>
        <Button
          variant="quiet"
          onClick={() => void navigator.clipboard.writeText(numbers).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy numbers'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        Dialog {shown.w} × {shown.h} · preview {shown.boxW} × {shown.boxH}
        <br />
        {fits.join(' · ')}
      </p>
    </div>
  )
}

function LabRow({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  )
}

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
