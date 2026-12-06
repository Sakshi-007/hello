import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { filmOf, filmSeconds } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import type { Format } from '../lib/types'

const PADDING = 48

/**
 * Live preview of the film at the chosen format. Owns playback state so the
 * sidebar doesn't re-render every frame.
 */
export function Stage({
  scene,
  format,
  frozen = false,
  onDropFile,
}: {
  scene: Scene
  format: Format
  /** Stop drawing (while exporting: the export draws the same film, and they'd share its scratch canvases). */
  frozen?: boolean
  onDropFile: (file: File) => void
}) {
  const logo = scene.logo
  const seconds = filmSeconds(filmOf(scene.settings.film))
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(0)
  const [dragOver, setDragOver] = useState(false)

  // Latest values for the animation loop without restarting it.
  const live = useRef({ scene, format, seconds, time: 0, playing: true, frozen })
  live.current.scene = scene
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing
  live.current.frozen = frozen

  // A new film starts from its beginning.
  const filmId = scene.settings.film
  useEffect(() => {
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

  // Fit the frame into the available space.
  const availW = Math.max(0, box.w - PADDING * 2)
  const availH = Math.max(0, box.h - PADDING * 2)
  const fit = Math.min(availW / format.width, availH / format.height)
  const cssW = Math.floor(format.width * fit)
  const cssH = Math.floor(format.height * fit)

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
      const rounded = Math.round(live.current.time * 20) / 20
      if (rounded !== lastReported) {
        lastReported = rounded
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
    <div className="stage">
      <div
        ref={wrapRef}
        className={`stage-canvas-wrap ${dragOver ? 'drag-over' : ''}`}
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
        <div className="stage-frame" style={{ width: cssW, height: cssH }}>
          <canvas ref={canvasRef} style={{ width: cssW, height: cssH }} />
          {!logo && (
            <div className="stage-placeholder">
              <strong>Drop a logo here</strong>
              <span>SVG or PNG with a transparent background works best</span>
            </div>
          )}
        </div>
        <div className="stage-caption">
          {format.label} · {format.ratio} · {format.width}×{format.height}
        </div>
      </div>

      <div className="transport">
        <button className="button transport-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          className="transport-scrub"
          type="range"
          min={0}
          max={seconds}
          step={1 / 30}
          value={time}
          onChange={(e) => {
            setPlaying(false)
            live.current.time = Number(e.target.value)
            setTime(live.current.time)
          }}
          aria-label="Timeline"
        />
        <span className="transport-time mono">
          {time.toFixed(1)}s / {seconds.toFixed(1)}s
        </span>
      </div>
    </div>
  )
}
