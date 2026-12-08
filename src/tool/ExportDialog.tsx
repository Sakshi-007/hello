import { useEffect, useId, useReducer, useRef, useState, type KeyboardEvent } from 'react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import { downloadBlob, exportVideo, fileNameFor } from '../lib/export'
import { filmOf, filmSeconds } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { shownSize, sizeDef, sizesOf } from '../lib/sizes'
import { FPS, getFormat } from '../lib/types'
import { Tip } from './designme'
import { getFontsVersion } from './middle-cut'
import { Close, Download, Pause, Play, Reset, Tick } from './icons'

/**
 * Export (N21): the export dialog's final handoff, Figma 382:1164, and its notes in sakshi-assets
 * (hello/tool-polish-options/final-handoff-export-dialog.md). Her picks: P3 (the player pill) and R2 (an icon Download
 * per row). It replaces N5's sheet of ticks and its stand-in progress dialog.
 *
 * The panel's Export opens one dialog at once. The video plays live in it, at the size the editor shows; under it the
 * video's sizes (N23: the size switch's, in its order), a radio group ("Size on screen"), each with its own Download. Nothing is made until a Download is
 * pressed, and only that size, one at a time (a second press waits). Made, it downloads at once and its row keeps a
 * tick and the file size; "Download again" saves the same file. ×, Esc or a click outside closes it (her call, 7 Dec,
 * late night: a click outside a sheet closes it; the handoff had it do nothing);
 * closed while a size is being made, that size stops.
 *
 * It opens in the middle, as the handoff has it (docked by the panel was tried and dropped, her call, 7 Dec, late
 * night). The whole page behind it blurs.
 */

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
 * follows from the preview: the dialog is 16 wider on each side, its header 48 above, a 40 row per size 8 below it and
 * 8 under them. The type and the rows' height stay the tool's own. Never bigger than the window, less 24 all round:
 * a smaller window shrinks it, keeping its shape. So does a video with more sizes than fit (N23: seven at 1440 × 900
 * make the preview 677 × 508; up to five keep her 766 × 575).
 *
 * Her pick, tuned live in a lab (8 Dec): 1.45× and 4:3, "bigger, most height/width optimised": the dialog 798 × 799,
 * the preview 766 × 575, so 9:16 is 323 × 575 and 16:9 766 × 431.
 */
export type ExportLayout = { scale: number; height: number }
export const LAYOUT: ExportLayout = { scale: 1.45, height: 3 / 4 }
const BASE_W = 528
const EDGE = 24
/**
 * The narrowest the preview gets for the window's height: the player pill (319 across) with 16 to spare on each
 * side. Narrower, its "30 fps" was cut at the dialog's edge (C2 break-ui, finding 1). Only the window's width can
 * make it narrower than this.
 */
const MIN_BOX_W = 352

/**
 * The dialog and its preview, for a video with this many sizes (a 40 row each). When even the smallest preview and
 * every row don't fit the window's height (seven sizes at 200 % zoom), the dialog stops at the window less 24 all
 * round, and under its header the preview and the rows scroll (C2 break-ui, finding 1; before, its top and its last
 * row were off the screen).
 */
function dialogSize(layout: ExportLayout, rows: number) {
  const chromeH = 48 + 8 + rows * 40 + 8
  const maxW = window.innerWidth - 2 * EDGE
  const maxH = window.innerHeight - 2 * EDGE
  // Shrunk to fit the window, keeping its shape; past the smallest, the height scrolls instead.
  const fitsW = (maxW - 32) / BASE_W
  const fitsH = (maxH - chromeH) / (BASE_W * layout.height)
  const scale = Math.max(0.5, Math.min(fitsW, layout.scale, Math.max(MIN_BOX_W / BASE_W, fitsH)))
  const boxW = Math.round(BASE_W * scale)
  const boxH = Math.round(boxW * layout.height)
  return { scale, boxW, boxH, w: boxW + 32, h: Math.min(boxH + chromeH, maxH) }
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
  // Sized again when the window is.
  const [, resized] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!open) return
    window.addEventListener('resize', resized)
    return () => window.removeEventListener('resize', resized)
  }, [open])
  const size = dialogSize(LAYOUT, sizesOf(scene.settings.sizes).length)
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
          // Centred by its margins (fixed, inset 0, margin auto), at its size from LAYOUT.
          className="export-dialog fixed inset-0 z-50 m-auto flex flex-col rounded-[9px] bg-background shadow-dialog focus-visible:outline-hidden"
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
  const [onScreen, setOnScreen] = useState(() => shownSize(previewFormat, scene.settings.sizes))
  const [jobs, setJobs] = useState<Record<string, Job>>({})
  // What a screen reader hears as each size starts, is made, or fails (the percent is each Download's description).
  const [said, setSaid] = useState('')
  // What's made is what was set when the dialog opened: the editor can't change behind it, and this keeps it so.
  const [made] = useState<Scene>(() => ({ ...scene, draft: false, settings: structuredClone(scene.settings) }))
  // Its rows (N23): the video's sizes, as the stage's size switch has them, so a size added with its "+" is here too.
  const sizes = sizesOf(made.settings.sizes)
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
      setSaid(`Couldn’t make ${format.ratio}. Try again.`)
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
    const to = step ? (i + step + sizes.length) % sizes.length : e.key === 'Home' ? 0 : e.key === 'End' ? sizes.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setOnScreen(sizes[to])
    const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')
    radios?.[to]?.focus()
  }

  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between pr-[10px] pl-4">
        <Dialog.Title className="text-sm font-semibold">Export</Dialog.Title>
        <Dialog.Close
          aria-label="Close"
          className="grid size-7 place-items-center rounded text-quiet focus-visible:outline-hidden hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Close />
        </Dialog.Close>
      </div>

      {/* Under the header, all of it: it scrolls only when the window is too short for it (dialogSize). */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">
        <LivePreview scene={made} formatId={onScreen} making={making} boxW={boxW} boxH={boxH} />

        <div className="relative mx-2 mt-2">
          <div role="radiogroup" aria-label="Size on screen" className="flex flex-col">
            {sizes.map((id, i) => {
              const f = getFormat(id)
              const on = id === onScreen
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setOnScreen(id)}
                  onKeyDown={(e) => onRowKey(e, i)}
                  className={cn(
                    'flex h-10 items-center rounded px-2 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                    on && 'bg-field',
                  )}
                >
                  <span className="w-12 shrink-0 text-sm">{f.ratio}</span>
                  {/* On the grey row, the grey words are --field-label (N22): #737373 is 4.24:1 on #f2f2f2. */}
                  <span className={cn('text-xs', on ? 'text-field-label' : 'text-muted-foreground')}>
                    {f.width} × {f.height} · {sizeDef(id)?.use}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Each Download beside its row, not inside it (a radio can't hold a button): over the row's end. */}
          <div className="pointer-events-none absolute inset-0 flex flex-col">
            {sizes.map((id) => (
              <SizeDownload
                key={id}
                ratio={getFormat(id).ratio}
                job={jobs[id]}
                grey={id === onScreen}
                onPress={() => press(id)}
              />
            ))}
          </div>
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
 * words in red, "Couldn’t make it. Try again." (D40: errors say what to do), and the reset glyph ("Try again").
 * The ring arriving and the tick taking its place aren't drawn: a first take (tool.css, .export-pop).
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
            ? 'Couldn’t make it. Try again.'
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
            'group pointer-events-auto grid size-7 place-items-center rounded text-quiet focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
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
  /** The preview (382:1357; 528 × 297 in the handoff, LAYOUT's now): the stage's grey, each size inside it at its true
   * shape. */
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

      <div className="absolute bottom-3 left-1/2 flex h-8 -translate-x-1/2 items-center rounded-full bg-background pr-3 pl-1 shadow-popover">
        <button
          type="button"
          aria-label={moving ? 'Pause' : 'Play'}
          onClick={onPlay}
          className="grid size-6 place-items-center rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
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
          className="group relative ml-3 flex h-8 touch-none items-center focus-visible:outline-hidden select-none"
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

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
