import { useRef, useState, type Ref } from 'react'
import { Tip } from './designme'
import { Marks, PRESS_SLOP, type Mark } from './Marks'
import { Pause, Play } from './icons'

/**
 * The player under the film ("Final final handoff"): a white pill holding a grey track that fills as the
 * film plays, the pause button and the time. T4 of the plan.
 *
 * - Press anywhere on the track and drag to scrub: the film follows the pointer and holds there until you let go,
 *   then carries on if it was playing (the button keeps its icon all along).
 * - The pause button's tooltip, "Pause · Space", sits 8 above the pill, centred on the button: the
 *   button's box is as tall as the pill, so designme's Tip, which goes 8 above its target, lands there.
 * - The track is a slider for the keyboard too: arrows step a tenth of a second (Shift: a second), Home and End go
 *   to the ends. Space plays and pauses from anywhere but a field (the editor's stage listens for it).
 * - The time uses tabular digits: in Google Sans Flex they come out the Figma's width (SF Pro Rounded's own digits)
 *   within a pixel, and "/ 9.0 s" stays still while the time runs. The font's own digits are 17% narrower and
 *   shift it by up to 7 px.
 *
 * The played fill is drawn by whoever owns the clock (`playedRef`, written every frame), so it moves smoothly while
 * the time on show changes ten times a second.
 *
 * N12: the marks (Marks.tsx) sit on the track, one per panel group at its slot. A click on one opens its group (the
 * film jumps there and pauses); a press on one that moves more than 3 px becomes the usual scrub, so the whole
 * track still scrubs (her answer, 7 Dec, late night).
 */

/** The Figma's pill: 530 wide, the track 514 inside it. */
/** A film's last tenth: 8.95 shows as "9.0" otherwise, and a film never reaches its own end (it loops to 0). The
 * editor's player and the export dialog's both stop here. */
export const lastTenth = (seconds: number) => Math.floor(seconds * 10 - 1e-6) / 10

/** Where a time slider's key moves it, to the tenth, before clamping: the arrows by a tenth (Shift: a second), Page
 * Up and Down by a second, Home and End to the ends. undefined = not a key the slider uses. Both players use it. */
export function sliderKeyTime(key: string, shift: boolean, time: number, last: number): number | undefined {
  const step = shift ? 1 : 0.1
  const to = {
    ArrowLeft: time - step,
    ArrowDown: time - step,
    ArrowRight: time + step,
    ArrowUp: time + step,
    PageDown: time - 1,
    PageUp: time + 1,
    Home: 0,
    End: last,
  }[key]
  return to === undefined ? undefined : Math.round(to * 10) / 10
}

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
  marks = [],
  openGroup = '',
  onMark,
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
  /** The groups' marks (N12). */
  marks?: Mark[]
  /** The panel's open group, or '': its mark shows open while it is. */
  openGroup?: string
  /** A mark was clicked: open its group (the film jumps to its slot and pauses). */
  onMark?: (id: string) => void
}) {
  const held = useRef(false)
  // A press that began on a mark: a click, until it moves past PRESS_SLOP.
  const pressed = useRef<{ id: string; x: number } | null>(null)
  // The mark under the pointer: none while scrubbing (a scrub clears it, and nothing sets it while held).
  const [hover, setHover] = useState<string | null>(null)
  const last = lastTenth(seconds)
  const clamp = (t: number) => Math.min(last, Math.max(0, t))

  const seekTo = (el: HTMLElement, clientX: number) => {
    const r = el.getBoundingClientRect()
    onSeek(clamp(((clientX - r.left) / r.width) * seconds))
  }
  const scrub = (el: HTMLElement, clientX: number) => {
    held.current = true
    setHover(null)
    onScrubbing(true)
    seekTo(el, clientX)
  }
  const release = () => {
    pressed.current = null
    if (!held.current) return
    held.current = false
    onScrubbing(false)
  }

  return (
    <div className="relative rounded-full bg-background p-2 shadow-[0_1px_1.5px_rgba(0,0,0,0.06),0_8px_12px_rgba(0,0,0,0.1)]" style={{ width }}>
        <Tip label={playing ? 'Pause' : 'Play'} kbd="Space">
          {/* As tall as the pill and 32 wide round the 16 icon: the tooltip's place, and an easy target. Before Time in
              the page, so Tab meets it first, as the eye does (C2 finding 7), and outside it, as a slider's insides
              don't count as controls; placed at the track's round end and painted over the track. */}
          <button
            type="button"
            className="group absolute inset-y-0 left-3 z-10 grid w-8 place-items-center focus-visible:outline-hidden"
            onClick={() => onPlayingChange(!playing)}
            aria-label={playing ? 'Pause' : 'Play'}
            // The key its tooltip shows, for a screen reader too (C4).
            aria-keyshortcuts="Space"
          >
            {/* Under the pointer, a soft circle behind the icon, a quick fade in and out (her ask, 8 Dec). The button sits
                12 in, so the icon and its circle share the track's round end's centre, the circle as tall as the track, filling the end. */}
            <span
              aria-hidden
              className="absolute top-1/2 left-1/2 size-10 -translate-1/2 rounded-full bg-black/6 opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100"
            />
            <span className="relative grid size-6 place-items-center rounded group-focus-visible:ring-2 group-focus-visible:ring-ring">
              {playing ? <Pause /> : <Play />}
            </span>
          </button>
        </Tip>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Time"
        aria-valuemin={0}
        aria-valuemax={seconds}
        aria-valuenow={Math.round(time * 10) / 10}
        aria-valuetext={`${time.toFixed(1)} of ${seconds.toFixed(1)} seconds`}
        className="relative h-10 touch-none rounded-full bg-field focus-visible:outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const mark = (e.target as Element).closest<HTMLElement>('[data-mark]')?.dataset.mark
          if (mark && onMark) pressed.current = { id: mark, x: e.clientX }
          else scrub(e.currentTarget, e.clientX)
        }}
        onPointerMove={(e) => {
          if (pressed.current && Math.abs(e.clientX - pressed.current.x) > PRESS_SLOP) {
            pressed.current = null
            scrub(e.currentTarget, e.clientX)
          } else if (held.current) seekTo(e.currentTarget, e.clientX)
        }}
        onPointerUp={() => {
          const mark = pressed.current?.id
          release()
          // Letting the pointer go enters whatever is under it again, which sets this back if it's a mark.
          setHover(null)
          if (mark) onMark?.(mark)
        }}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={(e) => {
          const to = sliderKeyTime(e.key, e.shiftKey, time, last)
          if (to === undefined) return
          e.preventDefault()
          onSeek(clamp(to))
        }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <div ref={playedRef} className="size-full origin-left bg-played" style={{ transform: 'scaleX(0)' }} />
        </div>

        {marks.length > 0 && (
          <Marks
            marks={marks}
            seconds={seconds}
            trackW={width - 16}
            open={openGroup}
            hover={hover}
            onHover={(id) => {
              // Taking the pointer (on the press) reads as leaving the mark: it stays as it was until the press ends.
              if (!held.current && !pressed.current) setHover(id)
            }}
          />
        )}

        <p className="pointer-events-none absolute top-[11px] left-11 font-medium whitespace-nowrap text-field-label tabular-nums">
          <span className="text-foreground">{time.toFixed(1)}</span> / {seconds.toFixed(1)} s
        </p>
      </div>
    </div>
  )
}
