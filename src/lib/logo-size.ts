/**
 * The logo's Size (T7), one number per ratio (her interaction notes, 7 Dec: "Editor interaction prompt (latest)").
 * A 9:16 story and a 16:9 page have different room round the logo, so each ratio keeps its own size: the Size row
 * says which ratio it's changing ("Size · 16:9"), Reset sets back only that one, and an export draws each ratio at
 * its own.
 *
 * A size is a share of the film's own size for that logo (1 = 100%, what the films did before Size existed). The
 * films still keep everything in the safe area: past what fits, the logo stops growing (making.ts layout), and T8's
 * grid shows where that edge is while the slider is dragged.
 */

/** The four ratios the editor previews and exports (the size switch, and T13's export sizes). */
export const RATIOS = ['16:9', '1:1', '9:16', '4:3'] as const
export type Ratio = (typeof RATIOS)[number]

/** Each ratio's range and the size it starts at. Her answer (7 Dec): 50% to 130% for now, maybe 70% to 130%; she'll
 * try it in the editor and fix it here. */
export const LOGO_SIZE: Record<Ratio, { min: number; max: number; start: number }> = {
  '16:9': { min: 0.5, max: 1.3, start: 1 },
  '1:1': { min: 0.5, max: 1.3, start: 1 },
  '9:16': { min: 0.5, max: 1.3, start: 1 },
  '4:3': { min: 0.5, max: 1.3, start: 1 },
}

/**
 * Each ratio's safe area for the logo (N18), as shares of the frame's width and height: a box centred across the
 * screen and on the logo's slot (where a Google-shaped logo sits at 100%). The editor shows it as soon as Logo opens,
 * white inside and a very light red outside, and a bigger Size stops where the logo would leave it. Her ask (7 Dec,
 * night): Claude recommends each from all the sample logos, she changes what she doesn't like. Measured with all 18
 * samples in both films (they place the logo alike):
 * - Wide: on 16:9 and 4:3, 66%: the longest logo at 100% fits (BlackRock, 65%) and the next (Snaptrude) still reaches
 *   130%. On 16:9 that stops BlackRock at 100% (it grew to 115%, its frame almost at the screen's edges). On 9:16,
 *   74%: every long logo already meets the screen's sides at 100%. On 1:1, 55%: past that the frame runs under
 *   tldraw's style panel, so BlackRock, at 100%, is the one sample past the line there.
 * - Tall: every sample reaches 130%, tails too (Tooning's and Google's sit lower, centred as the eye sees them).
 */
export const SAFE_AREA: Record<Ratio, { w: number; h: number }> = {
  '16:9': { w: 0.66, h: 0.28 },
  '1:1': { w: 0.55, h: 0.16 },
  '9:16': { w: 0.74, h: 0.16 },
  '4:3': { w: 0.66, h: 0.21 },
}

/** The Size field's step: 10% (the design polish, N2), so 50% to 130% is nine stops, 100% one of them. */
export const LOGO_SIZE_STEP = 0.1

/**
 * Dev only: `?size=70-130` tries another range in the editor (every ratio), without changing the config. Each
 * size is still kept inside it, so a saved 50% shows at 70% while trying 70-130.
 */
const TRY = (() => {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null
  const m = /^(\d+)-(\d+)$/.exec(new URLSearchParams(location.search).get('size') ?? '')
  if (!m) return null
  const [min, max] = [Number(m[1]) / 100, Number(m[2]) / 100]
  return min > 0 && max > min ? { min, max } : null
})()

/** The range for a ratio: the config's, or the one being tried. */
export function sizeRange(ratio: Ratio): { min: number; max: number } {
  return TRY ?? LOGO_SIZE[ratio]
}

/** The ratio a frame W × H is drawn at, if it's one of the four (within half a percent: 1280 × 720 is 16:9 too). */
export function ratioOf(W: number, H: number): Ratio | null {
  const r = W / H
  const near = (a: number, b: number) => Math.abs(r / (a / b) - 1) < 0.005
  if (near(16, 9)) return '16:9'
  if (near(1, 1)) return '1:1'
  if (near(9, 16)) return '9:16'
  if (near(4, 3)) return '4:3'
  return null
}

/** Sizes as a video keeps them: only the ratios that were changed; a missing one is at its start. */
export type LogoSizes = Partial<Record<Ratio, number>>

/** A ratio's size, inside its range and on one of its stops: a size saved in 1% steps (before N2) lands on the
 * nearest stop, in the editor and in every export alike. */
export function sizeOf(sizes: LogoSizes | undefined, ratio: Ratio): number {
  const { min, max } = sizeRange(ratio)
  const v = sizes?.[ratio] ?? LOGO_SIZE[ratio].start
  const stop = min + Math.round((v - min) / LOGO_SIZE_STEP) * LOGO_SIZE_STEP
  return Math.round(Math.min(max, Math.max(min, stop)) * 100) / 100
}

/** The size a frame W × H draws the logo at: its ratio's, or the film's own (1) for any other shape (4:5, 1.91:1). */
export function sizeForFrame(sizes: LogoSizes | undefined, W: number, H: number): number {
  const ratio = ratioOf(W, H)
  return ratio ? sizeOf(sizes, ratio) : 1
}

/** Whether a ratio's size differs from where it starts (Reset shows). */
export function sizeChanged(sizes: LogoSizes | undefined, ratio: Ratio): boolean {
  return Math.abs(sizeOf(sizes, ratio) - LOGO_SIZE[ratio].start) > 1e-6
}

/** The sizes with one ratio set; back at its start it's dropped, so a video only keeps what was changed. */
export function withSize(sizes: LogoSizes | undefined, ratio: Ratio, v: number): LogoSizes {
  const next = { ...sizes }
  if (Math.abs(v - LOGO_SIZE[ratio].start) < 1e-6) delete next[ratio]
  else next[ratio] = Math.round(v * 100) / 100
  return next
}
