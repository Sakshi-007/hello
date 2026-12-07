import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { filmSeconds, type Film } from '../lib/films'
import { renderFrame, type Scene } from '../lib/render'
import { getFormat } from '../lib/types'
import { SegmentedControl } from '../tool/designme'
import { PILL_H, PILL_W, Player } from '../tool/Player'
import { StageLine, type StageLineOption } from './StageLine'
import type { FilmWords } from './words'

/**
 * The Videos page's stage with a film picked ("Videos · the logo switcher", 238:1167; 9:16 in 238:1271): the grey
 * left of the rail, holding one column. Top to bottom: the ratio switch (and, from V2, the logo switcher at the
 * other end of its row), the film, the editor's player pill, then the film's title over its text, on the pill's edges.
 *
 * Where things go, measured from the Figma at 1440 × 900 (a 1120 × 900 stage) and kept as rules:
 * - the film is 880 × 495 at 16:9, 120 in from each side (as in the editor), the same share of a smaller stage.
 * - the column (switch 32, 24, the film, 24, the pill 56, 32, the text 68) is centred top to bottom: 84 above it and
 *   85 below at 900 tall, so the switch is at y 84, the film at 140, the pill at 659 and the title at 747.
 * - the switch's row keeps to the 16:9 film's edges whatever the size, so nothing moves sideways when
 *   you change size; the film sits in the middle of them (9:16 is 278 wide, at x 421).
 * - the film's box is as tall as the tallest size gets, so the pill and the text never move up or down either.
 * - the text keeps to the pill's edges: as wide as the pill (530) and starting where it starts (x 295), her edit of
 *   238:1272, 7 Dec. A longer text runs on down, and the stage scrolls if it must.
 *
 * It owns the clock, as the editor's stage does (src/tool/Preview.tsx), so the rail doesn't re-render every frame.
 * Space plays and pauses from anywhere but a field or a focused button.
 */

/** The ratio switch's four, in the editor's order (src/tool/Preview.tsx). */
const SIZES = [
  { value: 'landscape', label: '16:9' },
  { value: 'square', label: '1:1' },
  { value: 'vertical', label: '9:16' },
  { value: 'classic', label: '4:3' },
]

/** Her two stage lines (307:2042), by the letters they had when drawn. */
const STAGE_LINE_OPTIONS = [
  { value: 'G', label: 'G' },
  { value: 'L', label: 'L' },
]

const SWITCH_H = 32
const GAP = 24
/** From the pill to the title. */
const TEXT_GAP = 32
/** The text's room: a title (24), 4, two lines of 20. Kept for it whatever the film's text, so the film never moves. */
const TEXT_H = 68
/** Everything in the column but the film. */
const FIXED_H = SWITCH_H + GAP + GAP + PILL_H + TEXT_GAP + TEXT_H

/** Dev only: `?t=2.2` opens the film paused at 2.2 s, to set beside the Figma's stills (2.2 s). */
const START_AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('t')) || null : null

export function Stage({
  film,
  scene,
  words,
  sizeId,
  onSize,
  logoSwitcher,
  stageLine,
  onStageLine,
}: {
  film: Film
  /** The logo, the customer's name and the settings the film reads (its own film is `film`). */
  scene: Scene
  words: FilmWords
  /** Which of her two stage lines a dropped film shows (V5b), and the switch between them, to compare. */
  stageLine: StageLineOption
  onStageLine: (option: StageLineOption) => void
  sizeId: string
  onSize: (id: string) => void
  /** The logo switcher, at the right end of the switch's row (V2). */
  logoSwitcher?: ReactNode
}) {
  const format = getFormat(sizeId)
  const seconds = filmSeconds(film)
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playedRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [playing, setPlaying] = useState(START_AT === null)
  const [time, setTime] = useState(START_AT ?? 0)

  // Latest values for the animation loop without restarting it.
  const live = useRef({ scene, film, format, seconds, time: START_AT ?? 0, playing: START_AT === null, scrubbing: false })
  live.current.scene = scene
  live.current.film = film
  live.current.format = format
  live.current.seconds = seconds
  live.current.playing = playing

  // A new film starts from its beginning (not the first one: it may open at ?t=).
  const firstFilm = useRef(film.id)
  useEffect(() => {
    if (film.id === firstFilm.current) return
    firstFilm.current = ''
    live.current.time = 0
    setTime(0)
  }, [film.id])

  useLayoutEffect(() => {
    const el = wrapRef.current!
    const ro = new ResizeObserver(([entry]) => {
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The film's room: 120 in at the sides and 84.5 above and below the column at 1120 × 900 (so 16:9 is exactly
  // 880 × 495 and every other size is 495 tall too), the same share of a smaller stage.
  const insetX = Math.min(120, Math.round(box.w * 0.107))
  const insetY = Math.min(84.5, box.h * 0.0939)
  const availW = Math.max(0, box.w - insetX * 2)
  const availH = Math.max(0, box.h - insetY * 2 - FIXED_H)
  const fitOf = (f: { width: number; height: number }) => Math.min(availW / f.width, availH / f.height)
  const sizeOf = (id: string) => {
    const f = getFormat(id)
    return { w: Math.round(f.width * fitOf(f)), h: Math.round(f.height * fitOf(f)) }
  }
  const { w: cssW, h: cssH } = sizeOf(sizeId)
  const wideW = sizeOf('landscape').w
  const boxH = Math.max(...SIZES.map(({ value }) => sizeOf(value).h))
  const groupH = FIXED_H + boxH
  const top = Math.max(0, Math.floor((box.h - groupH) / 2))
  // Whole pixels, measured from the stage's own left, so the film is never drawn half a pixel off (blurred).
  const colLeft = Math.floor((box.w - wideW) / 2)
  const filmLeft = Math.floor((box.w - cssW) / 2) - colLeft
  const filmTop = Math.floor((boxH - cssH) / 2)
  // The pill, and the text under it, on the pill's edges.
  const pillW = Math.min(PILL_W, wideW)

  const draw = () => {
    const canvas = canvasRef.current
    if (!canvas || !cssW || !cssH) return
    const { scene, film, format, time, seconds } = live.current
    // Drawn at display size, as the editor and the lab do (never bigger than the export): the films size everything
    // from the frame's short side, so this is the exported frame, smaller.
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pw = Math.min(format.width, Math.round(cssW * dpr))
    const ph = Math.round((pw * format.height) / format.width)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    renderFrame(ctx, pw, ph, time / seconds, scene, film)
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
      if (live.current.playing && !live.current.scrubbing) {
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
    // Space plays and pauses, except where Space means something already: typing in a field, or pressing a focused
    // button (the pause button presses itself; a tab or a card picks itself).
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(target.tagName) || target.isContentEditable) return
      e.preventDefault()
      if (!e.repeat) setPlaying((p) => !p)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div ref={wrapRef} className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-stage">
      <div className="flex flex-col" style={{ width: wideW, marginLeft: colLeft, paddingTop: top, paddingBottom: top }}>
        <div className="flex items-center justify-between gap-4">
          <SegmentedControl as="radio" label="Preview size" options={SIZES} value={sizeId} onValueChange={onSize} />
          {logoSwitcher}
        </div>

        <div
          className="relative shrink-0 shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_48px_-12px_rgba(0,0,0,0.28)]"
          style={{
            width: cssW,
            height: cssH,
            marginLeft: filmLeft,
            marginTop: GAP + filmTop,
            marginBottom: boxH - cssH - filmTop + GAP,
          }}
        >
          <canvas
            ref={canvasRef}
            className="block"
            style={{ width: cssW, height: cssH }}
            role="img"
            aria-label={`${words.title}, the film, with the logo of ${scene.name}`}
          />
        </div>

        {/* Positioned, and after the film, so it sits over the film's shadow (the Figma's pill is white to its top). */}
        <div className="relative self-center">
          <Player
            seconds={seconds}
            time={time}
            playing={playing}
            onPlayingChange={setPlaying}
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

        <div className="relative self-center" style={{ marginTop: TEXT_GAP, width: pillW, minHeight: TEXT_H }}>
          <h2 className="text-base leading-6 font-semibold">{words.title}</h2>
          <p className="mt-1 leading-5">{words.text}</p>
          {words.stoppedAt && (
            <div className="relative">
              <StageLine title={words.title} stoppedAt={words.stoppedAt} option={stageLine} />
              {/* Her switch between G and L, to compare them (7 Dec): on the line's row, at the film's right edge. */}
              <div className="absolute top-2" style={{ right: -(wideW - pillW) / 2 }}>
                <SegmentedControl
                  as="radio"
                  label="Stage line option"
                  options={STAGE_LINE_OPTIONS}
                  value={stageLine}
                  onValueChange={(v) => onStageLine(v as StageLineOption)}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
