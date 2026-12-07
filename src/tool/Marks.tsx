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
 * - Under the pointer, P's: the dot grows to 8, its window (17 wide) fading in behind at 16%. And R's flag instead of
 *   the tooltip: a 1 px line from the track's foot up to tldraw's collaborator name tag, 16 above the track, its
 *   square corner on the line, saying what a click does ("Edit logo").
 * - Open, P's open: the window at 24%, the 8 dot. The flag stays up while the group is open (her call, Mon 7 Dec,
 *   night: "it should stay"), same 1 px line, same words.
 *
 * How the flag arrives is open: four ways, all short, none with a fade or a rise (her ask: "quick, short"), switchable
 * on the live tool (`?flag=a|b|c|d`, kept in this browser, and the dev switch in the stage's corner):
 *   A, at once: line and tag are there the frame the pointer arrives.
 *   B, line first: the line draws up from the track's foot in 70 ms; the tag is there the moment it reaches the top.
 *   C, unfurl: the line at once; the tag opens sideways out of the line, left to right, in 100 ms.
 *   D, pop: the line at once; the tag grows from its square corner on the line, 60% to full, in 120 ms.
 * In all four the flag goes at once when the pointer leaves, and nothing moves between hover and open. P's window
 * fade and P's dot growth stay as they were.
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

type State = 'rest' | 'hover' | 'open'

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

/** Centred 34 down the track, under the time. */
const SHAPES = {
  dot: dot(3, 34),
  dotBig: dot(4, 34),
}
type ShapeName = keyof typeof SHAPES

const pathOf = (n: number[]) => {
  const f = (v: number) => Math.round(v * 1000) / 1000
  let d = `M${f(n[0])} ${f(n[1])}`
  for (let i = 2; i < n.length; i += 6) d += `C${n.slice(i, i + 6).map(f).join(' ')}`
  return d + 'Z'
}

/** A shape that morphs point by point to the next one asked for, from wherever it is. */
function Shape({ shape }: { shape: ShapeName }) {
  const ref = useRef<SVGPathElement>(null)
  const now = useRef(SHAPES[shape])
  const raf = useRef(0)
  useLayoutEffect(() => {
    const el = ref.current!
    const to = SHAPES[shape]
    const from = now.current
    cancelAnimationFrame(raf.current)
    if (reduced() || from === to) {
      now.current = to
      el.setAttribute('d', pathOf(to))
      return
    }
    const ms = shape === 'dot' ? OUT_MS : IN_MS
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
  }, [shape])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  // React draws only the first shape: after that the loop above owns the path, so a new shape never shows for a
  // frame before the morph to it starts.
  const [first] = useState(() => pathOf(SHAPES[shape]))
  return <path ref={ref} d={first} fill={BLUE} />
}

/** The window's fade: in over 150 ms, back to rest over 120 ms. */
const move = (state: State, props: string) => ({
  transitionProperty: reduced() ? 'opacity' : props,
  transitionDuration: `${state === 'rest' ? OUT_MS : IN_MS}ms`,
  transitionTimingFunction: EASE,
})

/** P's window: 16% under the pointer, 24% open. */
const WINDOW: Record<State, number> = { rest: 0, hover: 0.16, open: 0.24 }

/** How the flag arrives (open: her pick by feel). */
export type FlagIn = 'a' | 'b' | 'c' | 'd'
export const FLAG_INS: [FlagIn, string][] = [
  ['a', 'At once'],
  ['b', 'Line first'],
  ['c', 'Unfurl'],
  ['d', 'Pop'],
]
const FLAG_KEY = 'hello:flag'
let flagIn: FlagIn = (() => {
  const ok = (v: string | null): v is FlagIn => FLAG_INS.some(([f]) => f === v)
  const asked = new URLSearchParams(location.search).get('flag')
  if (ok(asked)) localStorage.setItem(FLAG_KEY, asked)
  const kept = localStorage.getItem(FLAG_KEY)
  return ok(asked) ? asked : ok(kept) ? kept : 'a'
})()
const flagListeners = new Set<() => void>()
export function setFlagIn(f: FlagIn) {
  flagIn = f
  localStorage.setItem(FLAG_KEY, f)
  flagListeners.forEach((l) => l())
}
export function useFlagIn(): FlagIn {
  return useSyncExternalStore(
    (l) => (flagListeners.add(l), () => flagListeners.delete(l)),
    () => flagIn,
  )
}

/** B's line, and how long the tag waits for it. */
const LINE_MS = 70
/** Each way's entrance, for the line and for the tag (tool.css keyframes); played once, when the flag mounts. */
const FLAG_ANIM: Record<FlagIn, { line?: string; tag?: string }> = {
  a: {},
  b: { line: `mark-line-up ${LINE_MS}ms ${EASE}`, tag: `mark-tag-wait ${LINE_MS}ms` },
  c: { tag: `mark-tag-unfurl 100ms ${EASE}` },
  d: { tag: `mark-tag-pop 120ms ${EASE}` },
}

/** One mark's drawing, in a box at its moment (0 wide, the track's height). */
function MarkShape({ state, mark, way }: { state: State; mark: Mark; way: FlagIn }) {
  const flag = state !== 'rest'
  const anim = reduced() ? {} : FLAG_ANIM[way]
  return (
    <>
      {/* The window round the moment: 0.3 s of film drawn 17 wide (her drawing), the track's height. */}
      <div
        className="absolute top-0"
        style={{ left: -8.5, width: 17, height: TRACK_H, background: BLUE, opacity: WINDOW[state], ...move(state, 'opacity') }}
      />
      {/* The flag's line: 1 px, from the track's foot up to the tag. */}
      {flag && (
        <div
          className="absolute"
          style={{ left: -0.5, top: -TAG_GAP, width: 1, height: POLE, background: BLUE, transformOrigin: 'bottom', animation: anim.line }}
        />
      )}
      <Svg shape={state === 'rest' ? 'dot' : 'dotBig'} />
      {/* The tag: its square corner on the line's top. */}
      {flag && (
        <div
          className="absolute rounded-[6px] rounded-bl-none px-[6px] py-[3px] font-['Inter'] text-[12px] leading-4 font-normal whitespace-nowrap text-white"
          style={{ left: -0.5, bottom: TRACK_H + TAG_GAP, background: BLUE, transformOrigin: 'left bottom', animation: anim.tag }}
        >
          Edit {mark.name.toLowerCase()}
        </div>
      )}
    </>
  )
}

/** Dev only, until she picks: the four ways the flag arrives. Not part of the design. */
export function FlagSwitch() {
  const way = useFlagIn()
  return (
    <div className="absolute bottom-3 left-3 flex items-center gap-1 text-xs text-muted-foreground" aria-label="Flag (dev)">
      <span className="mr-1">Flag</span>
      {FLAG_INS.map(([f, name]) => (
        <button
          key={f}
          type="button"
          aria-pressed={f === way}
          className={`h-6 rounded px-2 font-medium ${f === way ? 'bg-foreground text-background' : 'hover:bg-field'}`}
          onClick={() => setFlagIn(f)}
        >
          {f.toUpperCase()} · {name}
        </button>
      ))}
    </div>
  )
}

function Svg({ shape }: { shape: ShapeName }) {
  // 10 wide round the moment, the track's height.
  return (
    <svg className="absolute top-0 overflow-visible" style={{ left: -5 }} width={10} height={TRACK_H} viewBox={`-5 0 10 ${TRACK_H}`} aria-hidden>
      <Shape shape={shape} />
    </svg>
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
  const way = useFlagIn()
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {marks.map((mark) => {
        const x = Math.round(((mark.at / seconds) * trackW) * 2) / 2
        const state: State = mark.id === open ? 'open' : mark.id === hover ? 'hover' : 'rest'
        return (
          // As tall as the pill, like the pause button. The flag under the pointer goes over its neighbours'.
          <div
            key={mark.id}
            data-mark={mark.id}
            className="pointer-events-auto absolute"
            style={{ left: x - COLUMN / 2, top: -PAD, width: COLUMN, height: TRACK_H + PAD * 2, zIndex: state === 'hover' ? 2 : state === 'open' ? 1 : 0 }}
            onPointerEnter={() => onHover(mark.id)}
            onPointerLeave={() => onHover(null)}
          >
            {/* Only the column answers the pointer: the shapes and the flag don't. */}
            <div className="pointer-events-none absolute" style={{ left: COLUMN / 2, top: PAD, width: 0, height: TRACK_H }}>
              <MarkShape state={state} mark={mark} way={way} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
