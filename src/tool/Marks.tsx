import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { cubicBezier, reducedMotion as reduced } from './glide'

/**
 * N12: the player's timeline marks ("Timeline marks on the editor's player · Sakshi's four picks", 307:1600). One
 * mark on the track per panel group, at that group's slot (src/lib/slots.ts).
 *
 * Her pick (Mon 7 Dec, late night, after trying all four on the live tool): the whole of P, with R's flag in place
 * of P's tooltip (only the tooltip: P's window stays).
 *
 * - At rest, P's 6 dot.
 * - Under the pointer, the dot grows: her ask, at least double P's 8 (Mon 7 Dec, night). How big, and whether it
 *   grows up from where the dot sits or all round its centre, are open: a dev panel in the stage's corner has both
 *   ways and a size slider (kept in this browser); while the pointer is on that panel, the first mark shows its hover
 *   dot so the size can be judged in place. And R's flag instead of the tooltip: a 1 px line from the track's
 *   foot up to tldraw's collaborator name tag, 16 above the track, its square corner on the line, saying what a click
 *   does ("Edit logo"). It comes "line first" (her pick of four, Mon 7 Dec, night): the line draws up from the
 *   track's foot in 70 ms and the tag is there the moment it reaches the top. No fade, no rise; it goes at once when
 *   the pointer leaves.
 * - Open, P's open: the 8 dot and a 1 px line through the track's height, growing up from its foot. The flag doesn't
 *   stay once the pointer leaves (her call: three marks side by side, their flags clashed); while the pointer is
 *   still on the open mark, it shows as on any hover.
 * - P's window (17 wide, the track's height, 24%) is the open state's only (her call: hover is just the line and the
 *   flag). It's one for the whole track and moves only when she commits: opening another group slides it from the
 *   last open mark to the new one, 200 ms on the tool's ease-out. With nothing open before, it fades in where it's
 *   wanted; closing fades it out where it was.
 * Each mark answers over a 16 px column.
 *
 * The other three looks (O, Q, R) and the switch between them came out with her pick; they're in the history
 * (`fcc3499`).
 *
 * Coordinates below are the track's (514 × 40, y down from its top), x from the mark's own moment.
 */

export interface Mark {
  /** The panel group's id (Panel.tsx): logo, frame-name, stickers, cursors. */
  id: string
  /** Its slot, seconds. */
  at: number
  /** The group's name, "Logo"; the flag says what a click does, "Edit logo". */
  name: string
}

/** tldraw's selection blue, the films' own. */
const BLUE = '#3182ed'
/** The track's height, and how far the pill reaches past it (its padding). */
const TRACK_H = 40
const PAD = 8
/** Each mark answers over this column, whatever it's drawn as. */
const COLUMN = 16
/** The tag's bottom sits 8 above the pill, so 16 above the track; the line runs up to there. */
const TAG_GAP = PAD + 8
/** The flag's line: the track and the gap above it. */
const POLE = TRACK_H + TAG_GAP
/** A press on a mark that moves further than this becomes the usual scrub. */
export const PRESS_SLOP = 3

const IN_MS = 150
const OUT_MS = 120
/** The tool's ease-out (tool.css), for the window's fade and the dot's own loop. */
const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const ease = cubicBezier(0.2, 0, 0, 1)

// ── The dot ──
// One path of six curves, so the 6 dot morphs point by point into the 8 one from wherever it is (it can turn
// mid-way). x is from the mark's moment, y is the track's.

const K = 0.5523 // a quarter circle's handle

function dot(r: number, cy: number): number[] {
  const t = cy - r, b = cy + r, k = K * r
  return [
    0, t,
    -k, t, -r, cy - k, -r, cy,
    -r, cy, -r, cy, -r, cy,
    -r, cy + k, -k, b, 0, b,
    k, b, r, cy + k, r, cy,
    r, cy, r, cy, r, cy,
    r, cy - k, k, t, 0, t,
  ]
}

/** At rest, a 6 dot centred 34 down the track, under the time; open (pointer away), P's 8 dot there. */
const REST = { r: 3, cy: 34 }
const OPEN = { r: 4, cy: 34 }

// ── The hover dot, open while she picks ──
/** Up: its foot stays where the rest dot's is (37) and it grows up. Round: its centre stays (34) and it grows all round. */
export type DotGrow = 'up' | 'round'
export const DOT_MIN = 8
export const DOT_MAX = 28
interface DotTune {
  grow: DotGrow
  /** Its diameter, px. */
  size: number
  /** The dev panel is under the pointer: the first mark shows its hover dot. */
  preview: boolean
}
const DOT_KEY = 'hello:hover-dot'
let tune: DotTune = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(DOT_KEY) ?? '{}')
    return {
      grow: kept.grow === 'round' ? 'round' : 'up',
      size: Math.min(DOT_MAX, Math.max(DOT_MIN, Number(kept.size) || 16)),
      preview: false,
    }
  } catch {
    return { grow: 'up', size: 16, preview: false }
  }
})()
const tuneListeners = new Set<() => void>()
export function setDotTune(change: Partial<DotTune>) {
  tune = { ...tune, ...change }
  localStorage.setItem(DOT_KEY, JSON.stringify({ grow: tune.grow, size: tune.size }))
  tuneListeners.forEach((l) => l())
}
export function useDotTune(): DotTune {
  return useSyncExternalStore(
    (l) => (tuneListeners.add(l), () => tuneListeners.delete(l)),
    () => tune,
  )
}
const hoverDot = ({ grow, size }: DotTune) => {
  const r = size / 2
  return { r, cy: grow === 'up' ? REST.cy + REST.r - r : REST.cy }
}

const pathOf = (n: number[]) => {
  const f = (v: number) => Math.round(v * 1000) / 1000
  let d = `M${f(n[0])} ${f(n[1])}`
  for (let i = 2; i < n.length; i += 6) d += `C${n.slice(i, i + 6).map(f).join(' ')}`
  return d + 'Z'
}

/** The dot, morphing point by point to the next size and place asked for, from wherever it is. */
function Dot({ r, cy }: { r: number; cy: number }) {
  const ref = useRef<SVGPathElement>(null)
  const now = useRef(dot(r, cy))
  const lastR = useRef(r)
  const raf = useRef(0)
  useLayoutEffect(() => {
    const el = ref.current!
    const to = dot(r, cy)
    const from = now.current
    // Growing on the way in, shrinking on the way back.
    const ms = r < lastR.current ? OUT_MS : IN_MS
    lastR.current = r
    cancelAnimationFrame(raf.current)
    if (reduced()) {
      now.current = to
      el.setAttribute('d', pathOf(to))
      return
    }
    const t0 = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms)
      const e = ease(t)
      now.current = from.map((v, i) => v + (to[i] - v) * e)
      el.setAttribute('d', pathOf(now.current))
      if (t < 1) raf.current = requestAnimationFrame(step)
      else now.current = to
    }
    raf.current = requestAnimationFrame(step)
  }, [r, cy])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  // React draws only the first dot: after that the loop above owns the path, so a new one never shows for a frame
  // before the morph to it starts.
  const [first] = useState(() => pathOf(dot(r, cy)))
  return <path ref={ref} d={first} fill={BLUE} />
}

/** The flag's line draws up in this long, and the tag waits for it (tool.css keyframes, played when it mounts). */
const LINE_MS = 70
/** The window's slide between marks. */
const SLIDE_MS = 200

/** One mark's drawing, in a box at its moment (0 wide, the track's height). */
function MarkShape({ mark, open, hover, dotHover }: { mark: Mark; open: boolean; hover: boolean; dotHover: boolean }) {
  const still = reduced()
  const tuned = useDotTune()
  const d = dotHover ? hoverDot(tuned) : open ? OPEN : REST
  return (
    <>
      {/* P's open line: 1 px through the track, growing up from its foot (150 ms in, 120 back). */}
      <div
        className="absolute top-0"
        style={{
          left: -0.5,
          width: 1,
          height: TRACK_H,
          background: BLUE,
          transformOrigin: 'bottom',
          transform: `scaleY(${open ? 1 : 0})`,
          transitionProperty: still ? 'none' : 'transform',
          transitionDuration: `${open ? IN_MS : OUT_MS}ms`,
          transitionTimingFunction: EASE,
        }}
      />
      {/* The flag's line: 1 px, from the track's foot up to the tag, drawn up as it comes. */}
      {hover && (
        <div
          className="absolute"
          style={{
            left: -0.5,
            top: -TAG_GAP,
            width: 1,
            height: POLE,
            background: BLUE,
            transformOrigin: 'bottom',
            animation: still ? undefined : `mark-line-up ${LINE_MS}ms ${EASE}`,
          }}
        />
      )}
      <Svg r={d.r} cy={d.cy} />
      {/* The tag: its square corner on the line's top, there once the line is. */}
      {hover && (
        <div
          className="absolute rounded-[6px] rounded-bl-none px-[6px] py-[3px] font-['Inter'] text-[12px] leading-4 font-normal whitespace-nowrap text-white"
          style={{ left: -0.5, bottom: TRACK_H + TAG_GAP, background: BLUE, animation: still ? undefined : `mark-tag-wait ${LINE_MS}ms` }}
        >
          Edit {mark.name.toLowerCase()}
        </div>
      )}
    </>
  )
}

/**
 * P's window, one for the track, on the open mark: sliding from the last open one to the next. When it comes back
 * from nowhere it starts where it's wanted (no slide from where it last was), and fades in.
 */
function Window({ x }: { x: number | null }) {
  // Where it is (the last place it was wanted) and whether this move slides: only from one mark to another.
  const [seen, setSeen] = useState({ x, at: x ?? 0, slide: false })
  if (x !== seen.x) setSeen({ x, at: x ?? seen.at, slide: seen.x !== null && x !== null })
  const fade = `${x === null ? OUT_MS : IN_MS}ms`
  const slide = seen.slide && !reduced()
  return (
    <div
      className="absolute top-0 left-0"
      style={{
        width: 17,
        height: TRACK_H,
        background: BLUE,
        opacity: x === null ? 0 : 0.24,
        transform: `translateX(${seen.at - 8.5}px)`,
        transitionProperty: slide ? 'transform, opacity' : 'opacity',
        transitionDuration: slide ? `${SLIDE_MS}ms, ${fade}` : fade,
        transitionTimingFunction: EASE,
      }}
    />
  )
}

function Svg({ r, cy }: { r: number; cy: number }) {
  // 10 wide round the moment, the track's height; the bigger dots reach past it.
  return (
    <svg className="absolute top-0 overflow-visible" style={{ left: -5 }} width={10} height={TRACK_H} viewBox={`-5 0 10 ${TRACK_H}`} aria-hidden>
      <Dot r={r} cy={cy} />
    </svg>
  )
}

/** Dev only, while she picks: how the hover dot grows, and how big. Not part of the design. */
export function DotPanel() {
  const t = useDotTune()
  return (
    <div
      className="absolute bottom-3 left-3 flex items-center gap-1 text-xs text-muted-foreground"
      aria-label="Hover dot (dev)"
      onPointerEnter={() => setDotTune({ preview: true })}
      onPointerLeave={() => setDotTune({ preview: false })}
    >
      <span className="mr-1">Hover dot</span>
      {(
        [
          ['up', '1 · Grows up'],
          ['round', '2 · From its centre'],
        ] as const
      ).map(([g, name]) => (
        <button
          key={g}
          type="button"
          aria-pressed={g === t.grow}
          className={`h-6 rounded px-2 font-medium ${g === t.grow ? 'bg-foreground text-background' : 'hover:bg-field'}`}
          onClick={() => setDotTune({ grow: g })}
        >
          {name}
        </button>
      ))}
      <input
        type="range"
        min={DOT_MIN}
        max={DOT_MAX}
        step={1}
        value={t.size}
        aria-label="Hover dot size"
        className="ml-2 w-32"
        onChange={(e) => setDotTune({ size: Number(e.target.value) })}
      />
      <span className="w-10 tabular-nums">{t.size} px</span>
    </div>
  )
}

/**
 * The marks, laid over the track (the player's slider holds them; it owns the press, so a click on a mark opens
 * its group and a press that moves becomes the usual scrub). `trackW` places them: x = slot ÷ film length × width,
 * rounded to the half pixel so the 1 px line stays crisp.
 */
export function Marks({
  marks,
  seconds,
  trackW,
  open,
  hover,
  onHover,
}: {
  marks: Mark[]
  seconds: number
  trackW: number
  /** The open group's id, or ''. */
  open: string
  /** The mark under the pointer, or null. */
  hover: string | null
  onHover: (id: string | null) => void
}) {
  const xOf = (mark: Mark) => Math.round(((mark.at / seconds) * trackW) * 2) / 2
  const { preview } = useDotTune()
  // The window is the open mark's only.
  const opened = marks.find((m) => m.id === open)
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <Window x={opened ? xOf(opened) : null} />
      {marks.map((mark) => {
        const isOpen = mark.id === open
        const isHover = mark.id === hover
        return (
          // As tall as the pill, like the pause button. The flag under the pointer goes over its neighbours'.
          <div
            key={mark.id}
            data-mark={mark.id}
            className="pointer-events-auto absolute"
            style={{ left: xOf(mark) - COLUMN / 2, top: -PAD, width: COLUMN, height: TRACK_H + PAD * 2, zIndex: isHover ? 2 : isOpen ? 1 : 0 }}
            onPointerEnter={() => onHover(mark.id)}
            onPointerLeave={() => onHover(null)}
          >
            {/* Only the column answers the pointer: the shapes and the flag don't. */}
            <div className="pointer-events-none absolute" style={{ left: COLUMN / 2, top: PAD, width: 0, height: TRACK_H }}>
              <MarkShape mark={mark} open={isOpen} hover={isHover} dotHover={isHover || (preview && mark === marks[0])} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
