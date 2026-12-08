import { memo } from 'react'

/**
 * The BTS stage line (V5b; the design session's handoff to this session, 307:2042): under a dropped film's text on
 * Behind the scenes, how far the film got before it was dropped, so an early one isn't judged as if it were finished.
 * It reads "got this far, then dropped", not "step 3, go to the next".
 *
 * Her pick, G, "a bracket over the way it went, with the tag" (307:2048; 7 Dec, after seeing G and L side by side on
 * the page, L at 8dedf25): a 1 px hairline from Idea to the stop, a 1 × 6 tick up from it at each stage reached,
 * tldraw's name tag on the last tick, the names 8 under the hairline. With "a ton of space" above it (her words, 7
 * Dec: it stuck to the text at the handoff's 8): 40, then halved to 20 the same night ("this is a bit too much right
 * now… half-ish"): still clear of the text, and closer than the pill is to the title (32), so it reads as the text's.
 *
 * Shared with the handoff's other option (307:2099): five stages, the same for every film; the line spans the pill's
 * 530, the points at 0, 132.5, 265, 397.5 and 530; names Regular 12 on 16 in the page's font, Idea left-aligned to
 * its point, Polish right-aligned, the rest centred; the stages reached and the line ink #0a0a0a, the rest grey; the
 * tag in ink, white Inter 12, padding 3 / 6, radius 6, "Dropped here", its left edge on the stop. All
 * names Regular (a bold stop read as "you are here"). Not interactive: no pointer, hover or focus; screen readers get
 * one sentence in its place.
 *
 * Measured from the tag's top (the Figma's y 274). Its width is the pill's: 530, or less on a short window, where the
 * pill and the text narrow with the film (Stage.tsx pillW), so the line always spans the pill.
 */

/** Her stage names (7 Dec, Notion "Art Direction Polish"), replacing the handoff's Direction, Building and Refining. */
const STAGES = ['Idea', 'Sketch', 'Blocking', 'Timing', 'Polish'] as const
export type StageName = (typeof STAGES)[number]

const INK = '#0a0a0a'
/**
 * The stages not reached: the lightest grey that still reads, 4.52:1 on the stage's #d9d9d9 (her ask, 8 Dec: "still a
 * little light but matches accessibility"). The handoff's #8c8c8c was 2.38:1, under the 4.5:1 that 12 px type needs.
 */
const GREY = '#5f5f5f'
const TAG_H = 22
/** The hairline's top, under the tag and its 6 px tick. */
const LINE_Y = TAG_H + 6
/** The names' top: 8 under the hairline. */
const NAMES_Y = LINE_Y + 1 + 8
const point = (i: number, width: number) => (i * width) / (STAGES.length - 1)

/** Memo: the stage re-renders ten times a second while a film plays (its clock); the line only when its props change. */
export const StageLine = memo(function StageLine({
  title,
  stoppedAt,
  width,
}: {
  title: string
  stoppedAt: StageName
  /** The pill's width, which the line spans. */
  width: number
}) {
  const stop = STAGES.indexOf(stoppedAt)
  const end = Math.round(point(stop, width))
  // The tick on the stop sits on the hairline's last pixel (the Figma's tick at 264 for a line ending at 265).
  const onStop = Math.max(0, end - 1)

  return (
    <div className="relative mt-5" style={{ width, height: NAMES_Y + 16 }}>
      <p className="sr-only">
        {title} got as far as {stoppedAt}.
      </p>
      <div aria-hidden className="pointer-events-none absolute inset-0 select-none">
        <span
          className="absolute rounded-[6px] px-1.5 py-[3px] text-[12px]/4 whitespace-nowrap text-white"
          style={{ left: onStop, top: 0, background: INK, fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 400 }}
        >
          Dropped here
        </span>

        <span className="absolute h-px" style={{ left: 0, top: LINE_Y, width: Math.max(1, end), background: INK }} />
        {STAGES.slice(0, stop + 1).map((s, i) => (
          <span
            key={s}
            className="absolute w-px"
            style={{ left: i === stop ? onStop : Math.floor(point(i, width)), top: TAG_H, height: 6, background: INK }}
          />
        ))}

        {STAGES.map((s, i) => (
          <span
            key={s}
            className="absolute text-[12px]/4 font-normal whitespace-nowrap"
            style={{
              top: NAMES_Y,
              color: i <= stop ? INK : GREY,
              ...(i === 0
                ? { left: 0 }
                : i === STAGES.length - 1
                  ? { right: 0 }
                  : { left: point(i, width), transform: 'translateX(-50%)' }),
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  )
})
