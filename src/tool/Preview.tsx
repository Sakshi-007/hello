import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { filmOf, filmSeconds } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { getFormat } from '../lib/types'
import { SegmentedControl } from './designme'
import { Pause, Play } from './icons'

/**
 * The editor's stage ("Final final handoff", 188:2117): the grey that fills the window left of the panel, with the
 * size switch, the film and the player stacked in its middle. It owns playback, so the panel doesn't re-render
 * every frame.
 *
 * Where things go, measured from the Figma at 1440 × 900 (a 1120 × 844 stage) and kept as rules:
 * - the film is 880 × 495 at 16:9, 120 in from each side, so it fills the stage less 120 at the sides and leaves
 *   106 above the switch and 107 below the player. On a smaller window both shrink with it.
 * - the switch, 24, the film, 24, the player: one group, centred top to bottom (106 above it, 107 below).
 * - every size keeps the film's box the same height, so the switch and the player never move when you change it.
 */

/** The size switch's four, in the Figma's order, and the export size each one previews. */
const SIZES = [
  { value: 'landscape', label: '16:9' },
  { value: 'square', label: '1:1' },
  { value: 'vertical', label: '9:16' },
  { value: 'classic', label: '4:3' },
]

const SWITCH_H = 32
const GAP = 24
const PLAYER_H = 56
const TRACK_W = 514

/** Dev only: `?t=2.2` opens the film paused at 2.2 s, to set beside the Figma's still (Option D at 2.2 s). */
const START_AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('t')) || null : null

export function Preview({
  scene,
  previewFormat,
  onPreviewFormat,
  frozen = false,
  onDropFile,
}: {
  scene: Scene
  /** A format id; one the switch doesn't offer (an older video's 4:5) shows as 16:9. */
  previewFormat: string
  onPreviewFormat: (id: string) => void
  /** Stop drawing (while exporting: the export draws the same film, and they'd share its scratch canvases). */
  frozen?: boolean
  onDropFile: (file: File) => void
}) {
  const sizeId = SIZES.some((s) => s.value === previewFormat) ? previewFormat : 'landscape'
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
  const live = useRef({ scene, format, seconds, time: START_AT ?? 0, playing: START_AT === null, frozen })
  live.current.scene = scene
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing
  live.current.frozen = frozen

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
  const availH = Math.max(0, box.h - insetY * 2 - SWITCH_H - PLAYER_H - GAP * 2)
  const fit = Math.min(availW / format.width, availH / format.height)
  const cssW = Math.round(format.width * fit)
  const cssH = Math.round(format.height * fit)
  const groupH = SWITCH_H + GAP + cssH + GAP + PLAYER_H
  const top = Math.max(0, Math.floor((box.h - groupH) / 2))

  const draw = () => {
    const canvas = canvasRef.current
    if (!canvas || !cssW || !cssH) return
    const { scene, format, time, seconds } = live.current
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
      if (live.current.playing) {
        live.current.time = (live.current.time + dt) % live.current.seconds
      }
      draw()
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
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.code !== 'Space' || /INPUT|TEXTAREA|SELECT|BUTTON/.test(target.tagName)) return
      e.preventDefault()
      setPlaying((p) => !p)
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
          className={`relative self-start shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_48px_-12px_rgba(0,0,0,0.28)] ${dragOver ? 'outline-2 outline-offset-4 outline-foreground' : ''}`}
          // Centred on a whole pixel, so the film is never drawn half a pixel off (blurred).
          style={{ width: cssW, height: cssH, marginLeft: Math.floor((box.w - cssW) / 2) }}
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

        {/* The player (T4 adds dragging the track to scrub, and the tooltip). */}
        <div className="rounded-full bg-background p-2 shadow-[0_1px_1.5px_rgba(0,0,0,0.06),0_8px_12px_rgba(0,0,0,0.1)]">
          <div className="relative flex h-10 items-center gap-3 overflow-hidden rounded-full bg-field px-4" style={{ width: TRACK_W }}>
            <div ref={playedRef} className="absolute inset-y-0 left-0 w-full origin-left bg-played" style={{ transform: 'scaleX(0)' }} />
            <button
              type="button"
              className="relative grid size-4 place-items-center rounded outline-none after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <p className="relative font-medium text-muted-foreground">
              <span className="text-foreground">{time.toFixed(1)}</span> / {seconds.toFixed(1)} s
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
