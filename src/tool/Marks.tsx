import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cubicBezier, reducedMotion as reduced } from './glide'

/**
 * N12: the player's timeline marks ("Timeline marks on the editor's player · Sakshi's four picks", 307:1600). One
 * mark on the track per panel group, at that group's slot (src/lib/slots.ts).
 *
 * Her pick (Mon 7 Dec, late night, after trying all four on the live tool): the whole of P, with R's flag in place
 * of P's tooltip (only the tooltip: P's window stays).
 *
 * - At rest, P's 6 dot.
 * - Under the pointer, P's: the dot grows to 8. And R's flag instead of the tooltip: a 1 px line from the track's
 *   foot up to tldraw's collaborator name tag, 16 above the track, its square corner on the line, saying what a click
 *   does ("Edit logo"). It comes "line first" (her pick of four, Mon 7 Dec, night): the line draws up from the
 *   track's foot in 70 ms and the tag is there the moment it reaches the top. No fade, no rise; it goes at once when
 *   the pointer leaves.
 * - Open, P's open: the 8 dot and a 1 px line through the track's height, growing up from its foot. The flag doesn't
 *   stay once the pointer leaves (her call: three marks side by side, their flags clashed); while the pointer is
 *   still on the open mark, it shows as on any hover.
 * - P's window (17 wide, the track's height) is one for the whole track (her ask): it sits on the mark under the
 *   pointer (16%), or else on the open one (24%), and slides from mark to mark, 200 ms on the tool's ease-out. It
 *   fades in where it's first needed and fades out where it was last.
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

/** The flag's line draws up in this long, and the tag waits for it (tool.css keyframes, played when it mounts). */
const LINE_MS = 70
/** The window's slide between marks. */
const SLIDE_MS = 200

/** One mark's drawing, in a box at its moment (0 wide, the track's height). */
function MarkShape({ mark, open, hover }: { mark: Mark; open: boolean; hover: boolean }) {
  const still = reduced()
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
      <Svg shape={open || hover ? 'dotBig' : 'dot'} />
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
 * P's window, one for the track: on the hovered mark, or else the open one, sliding between them. When it comes
 * back from nowhere it starts where it's wanted (no slide from where it last was), and fades in.
 */
function Window({ x, strength }: { x: number | null; strength: number }) {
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
        opacity: x === null ? 0 : strength,
        transform: `translateX(${seen.at - 8.5}px)`,
        transitionProperty: slide ? 'transform, opacity' : 'opacity',
        transitionDuration: slide ? `${SLIDE_MS}ms, ${fade}` : fade,
        transitionTimingFunction: EASE,
      }}
    />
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
  const xOf = (mark: Mark) => Math.round(((mark.at / seconds) * trackW) * 2) / 2
  // The window goes to the mark under the pointer, or else the open one.
  const target = marks.find((m) => m.id === hover) ?? marks.find((m) => m.id === open)
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <Window x={target ? xOf(target) : null} strength={target?.id === open ? 0.24 : 0.16} />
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
              <MarkShape mark={mark} open={isOpen} hover={isHover} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
