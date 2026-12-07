import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { filmOf, filmSeconds } from '../lib/films'
import { sizeForFrame, type Ratio } from '../lib/logo-size'
import { drawLogoGuides, renderFrame, type Scene } from '../lib/render'
import { slotOf } from '../lib/slots'
import { getFormat } from '../lib/types'
import { SegmentedControl } from './designme'
import { glideEase, reducedMotion } from './glide'
import { PILL_H, PILL_W, Player } from './Player'

/**
 * The editor's stage ("Final final handoff", 188:2117): the grey that fills the window left of the panel, with the
 * size switch, the film and the player stacked in its middle. It owns playback, so the panel doesn't re-render
 * every frame.
 *
 * Where things go, measured from the Figma at 1440 × 900 (a 1120 × 844 stage) and kept as rules:
 * - the film is 880 × 495 at 16:9, 120 in from each side, so it fills the stage less 120 at the sides and leaves
 *   106 above the switch and 107 below the player. On a smaller window both shrink with it.
 * - the switch, 24, the film, 24, the player: one group, centred top to bottom (106 above it, 107 below).
 * - the film's box is as tall as the tallest size gets, so the switch and the player never move when you change
 *   size. At 1440 × 900 every size is 495 tall; on a narrower window 16:9 is held by the width, so it sits in the
 *   middle of that box with more room above and below.
 * - the player is 530 wide whatever the size (so it doesn't jump either), and narrows only when the stage is
 *   narrower than that and the film's margins.
 */

/** The size switch's four, in the Figma's order, and the export size each one previews. */
const SIZES = [
  { value: 'landscape', label: '16:9' },
  { value: 'square', label: '1:1' },
  { value: 'vertical', label: '9:16' },
  { value: 'classic', label: '4:3' },
]

/** The size switch's value for a video's preview size: one it doesn't offer (an older video's 4:5) shows as 16:9. */
export function previewSize(previewFormat: string): string {
  return SIZES.some((s) => s.value === previewFormat) ? previewFormat : 'landscape'
}

/** The ratio the stage shows, which the Size row edits (T7). */
export function previewRatio(previewFormat: string): Ratio {
  return getFormat(previewSize(previewFormat)).ratio as Ratio
}

const SWITCH_H = 32
const GAP = 24

/** What the editor can ask of the stage. */
export interface PreviewHandle {
  /** Pause on this moment (seconds): a group's slot (src/lib/slots.ts), so an edit is seen as it's made. */
  jump: (seconds: number) => void
}

/** Dev only: `?t=2.2` opens the film paused at 2.2 s, to set beside the Figma's still (Option D at 2.2 s). */
const START_AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('t')) || null : null

/** The safe-area grid's fade, in seconds: as long as the knob's halo takes to grow or shrink (Tailwind's 150 ms). */
const GRID_FADE = 0.15
/** Eased out, as the halo's transition is (ease, close enough at this length). */
const easeGrid = (g: number) => 1 - (1 - g) * (1 - g)
/** Paused on the logo's slot while the logo is being edited: where its handles (and the grid) belong. */
const onSlot = (l: { handlesAt: number | null; playing: boolean; time: number }) =>
  l.handlesAt !== null && !l.playing && Math.abs(l.time - l.handlesAt) < 1e-3

export function Preview({
  scene,
  previewFormat,
  onPreviewFormat,
  frozen = false,
  onDropFile,
  handle,
  editing = null,
  sizing = false,
  glideMs = 0,
  onPlay,
}: {
  scene: Scene
  /** A format id; one the switch doesn't offer (an older video's 4:5) shows as 16:9. */
  previewFormat: string
  onPreviewFormat: (id: string) => void
  /** Stop drawing (while exporting: the export draws the same film, and they'd share its scratch canvases). */
  frozen?: boolean
  onDropFile: (file: File) => void
  /** Lets the editor jump the film to a group's slot. */
  handle?: Ref<PreviewHandle>
  /**
   * The group being edited, or null; it's on the film's box as `data-editing`. While it's the logo (T7), the logo's
   * handles show on the film as long as it's paused on the logo's slot: scrubbing away or playing hides them.
   */
  editing?: string | null
  /** The logo's Size slider is held (T8): the safe-area grid shows with the handles. It fades in and out over GRID_FADE;
   * play hides it (the editor lets go of it), and it fades out over the film as it plays on. */
  sizing?: boolean
  /** How long the logo takes to glide to a new Size (N2): the length the Size field's fill glides in, so they land
   * together. 0 lands at once. */
  glideMs?: number
  /** Play was pressed (the button or Space): the editor hides every handle, and the film plays on from where it is. */
  onPlay?: () => void
}) {
  const sizeId = previewSize(previewFormat)
  const format = getFormat(sizeId)
  const logo = scene.logo
  const seconds = filmSeconds(filmOf(scene.settings.film))
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playedRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [playing, setPlaying] = useState(START_AT === null)
  const [time, setTime] = useState(START_AT ?? 0)
  const [dragOver, setDragOver] = useState(false)

  // Latest values for the animation loop without restarting it.
  const live = useRef({ scene, format, seconds, time: START_AT ?? 0, playing: START_AT === null, frozen, scrubbing: false, handlesAt: null as number | null, sizing, grid: 0, glideMs })
  live.current.scene = scene
  live.current.glideMs = glideMs
  live.current.handlesAt = editing === 'logo' ? (slotOf(scene.settings.film, 'logo')?.at ?? null) : null
  live.current.sizing = sizing
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing
  live.current.frozen = frozen
  const onPlayRef = useRef(onPlay)
  onPlayRef.current = onPlay

  const changePlaying = (on: boolean) => {
    setPlaying(on)
    if (on) onPlayRef.current?.()
  }

  // The last tenth the time can show (the film loops to 0 before its own end), as the player clamps it.
  useImperativeHandle(handle, () => ({
    jump: (seconds) => {
      const t = Math.min(Math.max(0, seconds), Math.floor(live.current.seconds * 10 - 1e-6) / 10)
      live.current.time = t
      live.current.playing = false
      setTime(t)
      setPlaying(false)
    },
  }))

  // A new film starts from its beginning (not the first one: it may open at ?t=).
  const filmId = scene.settings.film
  const firstFilm = useRef(filmId)
  useEffect(() => {
    if (filmId === firstFilm.current) return
    firstFilm.current = ''
    live.current.time = 0
    setTime(0)
  }, [filmId])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) => {
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's box: 120 in at the sides and 213 split above and below at 1120 × 844 (so 16:9 is exactly 880 × 495
  // and every other size is 495 tall too), the same share of a smaller stage.
  const insetX = Math.min(120, Math.round(box.w * 0.107))
  const insetY = Math.min(106.5, box.h * 0.126)
  const availW = Math.max(0, box.w - insetX * 2)
  const availH = Math.max(0, box.h - insetY * 2 - SWITCH_H - PILL_H - GAP * 2)
  const fitOf = (f: { width: number; height: number }) => Math.min(availW / f.width, availH / f.height)
  const cssW = Math.round(format.width * fitOf(format))
  const cssH = Math.round(format.height * fitOf(format))
  const boxH = Math.max(...SIZES.map(({ value }) => Math.round(getFormat(value).height * fitOf(getFormat(value)))))
  const filmTop = Math.floor((boxH - cssH) / 2)
  const groupH = SWITCH_H + GAP + boxH + GAP + PILL_H
  const pillW = Math.min(PILL_W, Math.floor(box.w - insetX * 2))
  const top = Math.max(0, Math.floor((box.h - groupH) / 2))

  // The logo's Size glides to the stop picked (N2), as the Size field's fill does: from wherever it is now, so a new
  // stop mid-glide carries on from there, as a CSS transition would. Another ratio or film lands at once.
  const glide = useRef<{ key: string; from: number; to: number; t0: number; ms: number } | null>(null)
  const sizeNow = (now: number): number | undefined => {
    const { scene, format } = live.current
    const to = sizeForFrame(scene.settings.logoSizes, format.width, format.height)
    const key = `${scene.settings.film} ${format.width}x${format.height}`
    let g = glide.current
    if (!g || g.key !== key) g = glide.current = { key, from: to, to, t0: now, ms: 0 }
    else if (g.to !== to) {
      const ms = reducedMotion() ? 0 : live.current.glideMs
      g = glide.current = { key, from: at(g, now), to, t0: now, ms }
    }
    return now - g.t0 < g.ms ? at(g, now) : undefined
  }
  const at = (g: { from: number; to: number; t0: number; ms: number }, now: number) =>
    g.ms > 0 ? g.from + (g.to - g.from) * glideEase(Math.min(1, (now - g.t0) / g.ms)) : g.to

  const draw = (now = performance.now()) => {
    const canvas = canvasRef.current
    if (!canvas || !cssW || !cssH) return
    const { format, time, seconds, grid } = live.current
    // Mid-glide, the logo between two stops: drawn quick (Env.draft), as while the field is held, so no frame waits on
    // a bake; it bakes exactly once it lands.
    const liveSize = sizeNow(now)
    const scene = liveSize === undefined ? live.current.scene : { ...live.current.scene, liveSize, draft: true }
    // Drawn at display size, as the lab does (never bigger than the export): the films size
    // everything from the frame's short side, so this is the exported frame, smaller.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.min(format.width, Math.round(cssW * dpr))
    const ph = Math.round((pw * format.height) / format.width)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    renderFrame(ctx, pw, ph, time / seconds, scene)
    const handles = onSlot(live.current)
    if (handles || grid > 0) drawLogoGuides(ctx, pw, ph, scene, { handles, grid: easeGrid(grid) })
    // The track fills every frame, not only when the time's tenth changes, so it moves smoothly.
    if (playedRef.current) playedRef.current.style.transform = `scaleX(${time / seconds})`
  }

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastReported = -1
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      if (live.current.frozen) {
        raf = requestAnimationFrame(tick)
        return
      }
      if (live.current.playing && !live.current.scrubbing) {
        live.current.time = (live.current.time + dt) % live.current.seconds
      }
      // The grid: in while Size is held on the logo's slot, out otherwise (and once out, it stays out until held again).
      const gridTo = live.current.sizing && onSlot(live.current) ? 1 : 0
      const g = live.current.grid
      live.current.grid = gridTo > g ? Math.min(1, g + dt / GRID_FADE) : Math.max(0, g - dt / GRID_FADE)
      draw(now)
      const tenth = Math.floor(live.current.time * 10)
      if (tenth !== lastReported) {
        lastReported = tenth
        setTime(live.current.time)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cssW, cssH])

  useEffect(() => {
    // Space plays and pauses, except where Space means something already: typing in a field, or pressing a
    // focused button (the pause button presses itself; a group's header opens).
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(target.tagName) || target.isContentEditable) return
      e.preventDefault()
      if (!e.repeat) changePlaying(!live.current.playing)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      ref={wrapRef}
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-stage"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const file = e.dataTransfer.files[0]
        if (file) onDropFile(file)
      }}
    >
      <div className="flex flex-col items-center gap-6" style={{ paddingTop: top }}>
        <SegmentedControl as="radio" label="Preview size" options={SIZES} value={sizeId} onValueChange={onPreviewFormat} />

        <div
          data-editing={editing ?? undefined}
          className={`relative self-start shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_48px_-12px_rgba(0,0,0,0.28)] ${dragOver ? 'outline-2 outline-offset-4 outline-foreground' : ''}`}
          // Centred on a whole pixel, so the film is never drawn half a pixel off (blurred).
          style={{
            width: cssW,
            height: cssH,
            marginLeft: Math.floor((box.w - cssW) / 2),
            marginTop: filmTop,
            marginBottom: boxH - cssH - filmTop,
          }}
        >
          <canvas ref={canvasRef} className="block" style={{ width: cssW, height: cssH }} />
          {!logo && (
            <div className="absolute inset-0 grid place-items-center">
              <p className="rounded bg-background px-3 py-2 text-center">
                Drop a logo here
                <span className="block text-xs text-muted-foreground">SVG, or a PNG with a see-through background</span>
              </p>
            </div>
          )}
        </div>

        <Player
          seconds={seconds}
          time={time}
          playing={playing}
          onPlayingChange={changePlaying}
          onSeek={(t) => {
            live.current.time = t
            setTime(t)
          }}
          onScrubbing={(on) => {
            live.current.scrubbing = on
          }}
          playedRef={playedRef}
          width={pillW}
        />
      </div>
    </div>
  )
}
