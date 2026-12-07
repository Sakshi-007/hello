import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Tip } from './designme'
import { cubicBezier, reducedMotion as reduced } from './glide'

/**
 * N12: the player's timeline marks ("Timeline marks on the editor's player · Sakshi's four picks", 307:1600). One
 * mark on the track per panel group, at that group's slot (src/lib/slots.ts): a little bigger under the pointer, and
 * a clear open state while its group is open. Four looks, not narrowed yet, switchable on the live tool for her to
 * pick by feel (`?marks=o`, `p`, `q` or `r`, and the dev switch under the stage):
 *
 * - O · Peak, then it stands: a 6 dot; under the pointer it pulls up into a peak 8 × 20; open, a 6 × 40 bar.
 * - P · Dot in a window: a 6 dot; under the pointer 8, its window (17 wide) fading in behind at 16%; open, the
 *   window at 24%, a 1 px line at the moment, the 8 dot at its foot.
 * - Q · Dot with a name tag: a 6 dot; under the pointer 8, and tldraw's name tag rises from it on a 2 px stem, "Edit
 *   logo"; open, the 6 × 40 bar, the tag above it saying "Logo".
 * - R · Name tag, open in a window: 2 × 10 ticks hanging from the track's top; under the pointer the tick runs 2 × 40
 *   with the name tag on it, "Edit logo"; open, a 17 window at 24% round the line, the tag saying "Logo".
 *
 * What all four share (the section's "Calls to check"): tldraw's selection blue; dots centred 34 down the 40 track,
 * under the time; peaks, bars and stems grow up from the base and only their top moves, 150 ms out and 120 ms back
 * (the tool's own ease-out), and with reduced motion they swap with no grow. Each mark answers over a 16 px column.
 * In O and P the words are the tool's own tooltip, 8 above the pill like "Pause · Space"; in Q and R, tldraw's
 * collaborator name tag, 8 above the pill too, its square corner on the stem.
 *
 * Coordinates below are the track's (514 × 40, y down from its top), x from the mark's own moment.
 */

export type MarksLook = 'o' | 'p' | 'q' | 'r'
export const MARKS_LOOKS: MarksLook[] = ['o', 'p', 'q', 'r']

export interface Mark {
  /** The panel group's id (Panel.tsx): logo, frame-name, stickers, cursors. */
  id: string
  /** Its slot, seconds. */
  at: number
  /** The group's name, "Logo"; the words under the pointer say what a click does, "Edit logo". */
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
/** The tag's bottom sits 8 above the pill, so 16 above the track; the stem runs from there. */
const TAG_GAP = PAD + 8
/** A press on a mark that moves further than this becomes the usual scrub. */
export const PRESS_SLOP = 3

const IN_MS = 150
const OUT_MS = 120
/** The tool's ease-out (tool.css), for CSS and for the shapes' own loop. */
const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const ease = cubicBezier(0.2, 0, 0, 1)

// ── The shapes (O's dot, peak and bar; P's and Q's dots) ──
// Every shape is one path of six curves in the same order (left cap, left side, left foot, right foot, right side,
// right cap), so any one morphs into any other point by point: the peak is her vector (307:1631), the bar her 6 × 40
// at radius 3. x is from the mark's moment, y is the track's.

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

function bar(w: number, top: number, bottom: number): number[] {
  const r = w / 2, k = K * r
  return [
    0, top,
    -k, top, -r, top + r - k, -r, top + r,
    -r, top + r, -r, bottom - r, -r, bottom - r,
    -r, bottom - r + k, -k, bottom, 0, bottom,
    k, bottom, r, bottom - r + k, r, bottom - r,
    r, bottom - r, r, top + r, r, top + r,
    r, top + r - k, k, top, 0, top,
  ]
}

/** Her peak, 8 × 20, pointed top, square base, standing on the dot's base line (37). */
const PEAK = [
  0, 17,
  -0.48, 24.78, -4, 26.33, -4, 32.56,
  -4, 32.56, -4, 32.56, -4, 32.56,
  -4, 35.01, -4.8, 37, 0, 37,
  4.8, 37, 4, 35.01, 4, 32.56,
  4, 32.56, 4, 32.56, 4, 32.56,
  4, 26.33, 0.48, 24.78, 0, 17,
]

const SHAPES = {
  dot: dot(3, 34),
  dotBig: dot(4, 34),
  peak: PEAK,
  bar: bar(6, 0, TRACK_H),
}
type ShapeName = keyof typeof SHAPES

const pathOf = (n: number[]) => {
  const f = (v: number) => Math.round(v * 1000) / 1000
  let d = `M${f(n[0])} ${f(n[1])}`
  for (let i = 2; i < n.length; i += 6) d += `C${n.slice(i, i + 6).map(f).join(' ')}`
  return d + 'Z'
}

/** A shape that morphs point by point to the next one asked for, from wherever it is (so it can turn mid-way). */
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

/** Transitions for a part: in over 150 ms, back to rest over 120 ms; reduced motion keeps only the fades. */
const move = (state: State, props: string) => ({
  transitionProperty: reduced() ? 'opacity' : props,
  transitionDuration: `${state === 'rest' ? OUT_MS : IN_MS}ms`,
  transitionTimingFunction: EASE,
})

/** A window round the moment: 0.3 s of film drawn 17 wide (her drawing), the track's height. */
function Window({ state, on }: { state: State; on: { hover: number; open: number } }) {
  const o = state === 'open' ? on.open : state === 'hover' ? on.hover : 0
  return (
    <div
      className="absolute top-0"
      style={{ left: -8.5, width: 17, height: TRACK_H, background: BLUE, opacity: o, ...move(state, 'opacity') }}
    />
  )
}

/**
 * tldraw's collaborator name tag on its 2 px stem (Q and R). Its bottom sits 16 above the track; the stem runs down
 * from it to `foot` (the mark's top, in the track). At rest both are folded into the foot: the stem grows up from
 * there and the tag rides on its top. Only the stem's free end moves, so opening Q (the dot standing up into the
 * bar) shortens the stem from below while the tag stays put.
 */
function NameTag({ state, words, foot, lift }: { state: State; words: string; foot: number; lift: number }) {
  // The stem's longest reach (Q's, down to the 8 dot); it's drawn that long and scaled.
  const reach = TAG_GAP + 30
  const len = TAG_GAP + foot
  const shown = state !== 'rest'
  // At rest the tag and the stem's top sit down at the foot.
  const down = shown ? 0 : TAG_GAP + lift
  const ms = move(state, 'transform, opacity')
  return (
    <>
      <div
        className="absolute"
        style={{
          left: -1,
          top: -TAG_GAP,
          width: 2,
          height: reach,
          background: BLUE,
          transformOrigin: 'top',
          transform: `translateY(${down}px) scaleY(${shown ? len / reach : 0})`,
          ...ms,
        }}
      />
      <div
        className="absolute rounded-[6px] rounded-bl-none px-[6px] py-[3px] font-['Inter'] text-[12px] leading-4 font-normal whitespace-nowrap text-white"
        style={{
          left: -1,
          bottom: TRACK_H + TAG_GAP,
          background: BLUE,
          opacity: shown ? 1 : 0,
          transform: `translateY(${down}px)`,
          ...ms,
        }}
      >
        {words}
      </div>
    </>
  )
}

/** One mark's drawing, in a box at its moment (0 wide, the track's height). */
function MarkShape({ look, state, mark }: { look: MarksLook; state: State; mark: Mark }) {
  const words = state === 'open' && (look === 'q' || look === 'r') ? mark.name : `Edit ${mark.name.toLowerCase()}`
  switch (look) {
    case 'o':
      return <Svg shape={state === 'open' ? 'bar' : state === 'hover' ? 'peak' : 'dot'} />
    case 'p':
      return (
        <>
          <Window state={state} on={{ hover: 0.16, open: 0.24 }} />
          {/* The moment: 1 px, the track's height, growing up from its foot. */}
          <div
            className="absolute top-0"
            style={{
              left: -0.5,
              width: 1,
              height: TRACK_H,
              background: BLUE,
              transformOrigin: 'bottom',
              transform: `scaleY(${state === 'open' ? 1 : 0})`,
              ...move(state, 'transform'),
            }}
          />
          <Svg shape={state === 'rest' ? 'dot' : 'dotBig'} />
        </>
      )
    case 'q':
      return (
        <>
          <Svg shape={state === 'open' ? 'bar' : state === 'hover' ? 'dotBig' : 'dot'} />
          {/* The stem meets the 8 dot's top (30), or the bar's (0). */}
          <NameTag state={state} words={words} foot={state === 'open' ? 0 : 30} lift={30} />
        </>
      )
    case 'r':
      return (
        <>
          <Window state={state} on={{ hover: 0, open: 0.24 }} />
          {/* The tick hangs from the track's top: 10 at rest, the track's height under the pointer and open. */}
          <div
            className="absolute top-0"
            style={{
              left: -1,
              width: 2,
              height: TRACK_H,
              background: BLUE,
              transformOrigin: 'top',
              transform: `scaleY(${state === 'rest' ? 10 / TRACK_H : 1})`,
              ...move(state, 'transform'),
            }}
          />
          <NameTag state={state} words={words} foot={0} lift={0} />
        </>
      )
  }
}

function Svg({ shape }: { shape: ShapeName }) {
  // 10 wide round the moment (the peak is 8.8 at its foot), the track's height; nothing outside it.
  return (
    <svg className="absolute top-0 overflow-visible" style={{ left: -5 }} width={10} height={TRACK_H} viewBox={`-5 0 10 ${TRACK_H}`} aria-hidden>
      <Shape shape={shape} />
    </svg>
  )
}

/**
 * The marks, laid over the track (the player's slider holds them; it owns the press, so a click on a mark opens
 * its group and a press that moves becomes the usual scrub). `trackW` places them: x = slot ÷ film length × width,
 * rounded to the half pixel so the 1 px line and the 2 px ticks are crisp.
 */
export function Marks({
  look,
  marks,
  seconds,
  trackW,
  open,
  hover,
  onHover,
  quiet,
}: {
  look: MarksLook
  marks: Mark[]
  seconds: number
  trackW: number
  /** The open group's id, or ''. */
  open: string
  /** The mark under the pointer, or null. */
  hover: string | null
  onHover: (id: string | null) => void
  /** Held back (a scrub is on): no tooltip. */
  quiet: boolean
}) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {marks.map((mark) => {
        const x = Math.round(((mark.at / seconds) * trackW) * 2) / 2
        const state: State = mark.id === open ? 'open' : mark.id === hover ? 'hover' : 'rest'
        // As tall as the pill, like the pause button: designme's tooltip goes 8 above its target, so 8 above the pill.
        const column = (
          <div
            data-mark={mark.id}
            className="pointer-events-auto absolute"
            style={{ left: x - COLUMN / 2, top: -PAD, width: COLUMN, height: TRACK_H + PAD * 2, zIndex: state === 'hover' ? 2 : state === 'open' ? 1 : 0 }}
            onPointerEnter={() => onHover(mark.id)}
            onPointerLeave={() => onHover(null)}
          >
            {/* Only the column answers the pointer: the shapes, the tag and its stem don't. */}
            <div className="pointer-events-none absolute" style={{ left: COLUMN / 2, top: PAD, width: 0, height: TRACK_H }}>
              <MarkShape look={look} state={state} mark={mark} />
            </div>
          </div>
        )
        return look === 'o' || look === 'p' ? (
          <Tip key={mark.id} label={`Edit ${mark.name.toLowerCase()}`} off={quiet}>
            {column}
          </Tip>
        ) : (
          <Fragment key={mark.id}>{column}</Fragment>
        )
      })}
    </div>
  )
}
