import { PILL_W } from '../tool/Player'

/**
 * The BTS stage line (V5b; the design session's handoff to this session, 307:2042): under a dropped film's text on
 * Behind the scenes, how far the film got before it was dropped, so an early one isn't judged as if it were finished.
 * It reads "got this far, then dropped", not "step 3, go to the next".
 *
 * Her two picks, both built so she can compare them on the page (her ask, 7 Dec: "I want to see how both of them
 * look"), switched by the G / L control beside the line (Stage.tsx):
 * - G, "a bracket over the way it went, with the tag" (307:2048): a 1 px hairline from Idea to the stop, a 1 × 6 tick
 *   up from it at each stage reached, the tag on the last tick, the names 8 under the hairline.
 * - L, "a tag at the stop" (307:2074): a 2 px ink line from Idea to the stop, a 2 px stop bar from the tag's bottom to 5
 *   under the line, then a 1 px grey dotted line (2 on, 4 off) from 7 past the stop to Polish, the way it didn't go;
 *   the names 11 under the line.
 *
 * Shared (307:2099): five stages, the same for every film; the line spans the pill's 530, the points at 0, 132.5, 265,
 * 397.5 and 530; names Regular 12 on 16 in the page's font, Idea left-aligned to its point, Polish right-aligned, the
 * rest centred; the stages reached and the line ink #0a0a0a, the rest grey #8c8c8c; tldraw's name tag in ink, white
 * Inter 12, padding 3 / 6, radius 6, "Dropped here", its left edge on the stop. All names Regular (a bold stop read as
 * "you are here"). Not interactive: no pointer, hover or focus; screen readers get one sentence in its place.
 *
 * Measured from the tag's top (the Figma's y 274), which sits 8 under the text's last line.
 */

export const STAGES = ['Idea', 'Direction', 'Building', 'Refining', 'Polish'] as const
export type StageName = (typeof STAGES)[number]
export type StageLineOption = 'G' | 'L'

const INK = '#0a0a0a'
const GREY = '#8c8c8c'
const TAG_H = 22
const point = (i: number) => (i * PILL_W) / (STAGES.length - 1)

export function StageLine({ title, stoppedAt, option }: { title: string; stoppedAt: StageName; option: StageLineOption }) {
  const stop = STAGES.indexOf(stoppedAt)
  const end = Math.round(point(stop))
  // A mark on the stop sits on the line's last pixels (the Figma's tick at 264 for a line ending at 265).
  const onStop = Math.max(0, end - 1)
  const namesTop = option === 'G' ? 37 : 42

  return (
    <div className="relative mt-2" style={{ width: PILL_W, height: namesTop + 16 }}>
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

        {option === 'G' ? (
          <>
            <span className="absolute h-px" style={{ left: 0, top: 28, width: Math.max(1, end), background: INK }} />
            {STAGES.slice(0, stop + 1).map((s, i) => (
              <span
                key={s}
                className="absolute w-px"
                style={{ left: i === stop ? onStop : Math.floor(point(i)), top: TAG_H, height: 6, background: INK }}
              />
            ))}
          </>
        ) : (
          <>
            <span className="absolute h-0.5" style={{ left: 0, top: 29, width: Math.max(2, end), background: INK }} />
            <span className="absolute w-0.5" style={{ left: onStop, top: TAG_H, height: 14, background: INK }} />
            {stop < STAGES.length - 1 && (
              <span
                className="absolute h-px"
                style={{
                  left: end + 7,
                  top: 30,
                  width: PILL_W - (end + 7),
                  backgroundImage: `repeating-linear-gradient(to right, ${GREY} 0 2px, transparent 2px 6px)`,
                }}
              />
            )}
          </>
        )}

        {STAGES.map((s, i) => (
          <span
            key={s}
            className="absolute text-[12px]/4 font-normal whitespace-nowrap"
            style={{
              top: namesTop,
              color: i <= stop ? INK : GREY,
              ...(i === 0
                ? { left: 0 }
                : i === STAGES.length - 1
                  ? { right: 0 }
                  : { left: point(i), transform: 'translateX(-50%)' }),
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  )
}
