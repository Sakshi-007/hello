import { useRef, type Ref } from 'react'
import { Tip } from './designme'
import { Pause, Play } from './icons'

/**
 * The player under the film ("Final final handoff", 188:2128): a white pill holding a grey track that fills as the
 * film plays, the pause button and the time. T4 of the plan.
 *
 * - Press anywhere on the track and drag to scrub: the film follows the pointer and holds there until you let go,
 *   then carries on if it was playing (the button keeps its icon all along).
 * - The pause button's tooltip, "Pause · Space", sits 8 above the pill, centred on the button (189:998): the
 *   button's box is as tall as the pill, so designme's Tip, which goes 8 above its target, lands there.
 * - The track is a slider for the keyboard too: arrows step a tenth of a second (Shift: a second), Home and End go
 *   to the ends. Space plays and pauses from anywhere but a field (the editor's stage listens for it).
 * - The time uses tabular digits: in Google Sans Flex they come out the Figma's width (SF Pro Rounded's own digits)
 *   within a pixel, and "/ 9.0 s" stays still while the time runs. The font's own digits are 17% narrower and
 *   shift it by up to 7 px.
 *
 * The played fill is drawn by whoever owns the clock (`playedRef`, written every frame), so it moves smoothly while
 * the time on show changes ten times a second.
 */

/** The Figma's pill: 530 wide, the track 514 inside it. */
export const PILL_W = 530
export const PILL_H = 56

export function Player({
  seconds,
  time,
  playing,
  onPlayingChange,
  onSeek,
  onScrubbing,
  playedRef,
  width = PILL_W,
}: {
  seconds: number
  /** The time on show, in seconds. */
  time: number
  playing: boolean
  onPlayingChange: (playing: boolean) => void
  /** Go to this time (seconds, always inside the film). */
  onSeek: (time: number) => void
  /** True while the track is held: the clock stops moving on its own. */
  onScrubbing: (scrubbing: boolean) => void
  /** The played fill, for the clock to scale (scaleX 0 to 1) every frame. */
  playedRef: Ref<HTMLDivElement>
  width?: number
}) {
  const held = useRef(false)
  // The last tenth: 8.95 shows as "9.0" otherwise, and a film never reaches its own end (it loops to 0).
  const last = Math.floor(seconds * 10 - 1e-6) / 10
  const clamp = (t: number) => Math.min(last, Math.max(0, t))

  const seekTo = (el: HTMLElement, clientX: number) => {
    const r = el.getBoundingClientRect()
    onSeek(clamp(((clientX - r.left) / r.width) * seconds))
  }
  const release = () => {
    if (!held.current) return
    held.current = false
    onScrubbing(false)
  }

  return (
    <div className="rounded-full bg-background p-2 shadow-[0_1px_1.5px_rgba(0,0,0,0.06),0_8px_12px_rgba(0,0,0,0.1)]" style={{ width }}>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Time"
        aria-valuemin={0}
        aria-valuemax={seconds}
        aria-valuenow={Math.round(time * 10) / 10}
        aria-valuetext={`${time.toFixed(1)} of ${seconds.toFixed(1)} seconds`}
        className="relative h-10 touch-none rounded-full bg-field outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          held.current = true
          onScrubbing(true)
          seekTo(e.currentTarget, e.clientX)
        }}
        onPointerMove={(e) => {
          if (held.current) seekTo(e.currentTarget, e.clientX)
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={(e) => {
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
          onSeek(clamp(Math.round(to * 10) / 10))
        }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <div ref={playedRef} className="size-full origin-left bg-played" style={{ transform: 'scaleX(0)' }} />
        </div>

        <Tip label={playing ? 'Pause' : 'Play'} kbd="Space">
          {/* As tall as the pill and 32 wide round the 16 icon: the tooltip's place, and an easy target. */}
          <button
            type="button"
            className="group absolute -inset-y-2 left-2 grid w-8 place-items-center outline-none"
            onClick={() => onPlayingChange(!playing)}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            <span className="grid size-6 place-items-center rounded group-focus-visible:ring-2 group-focus-visible:ring-ring">
              {playing ? <Pause /> : <Play />}
            </span>
          </button>
        </Tip>

        <p className="pointer-events-none absolute top-[11px] left-11 font-medium whitespace-nowrap text-muted-foreground tabular-nums">
          <span className="text-foreground">{time.toFixed(1)}</span> / {seconds.toFixed(1)} s
        </p>
      </div>
    </div>
  )
}
