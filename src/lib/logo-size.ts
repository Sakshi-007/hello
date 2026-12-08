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

/** The ratios the editor previews and exports: the four a video starts with, then the three N14's "+" adds
 * (lib/sizes.ts). Each keeps its own Size. */
export const RATIOS = ['16:9', '1:1', '9:16', '4:3', '4:5', '2:3', '21:9'] as const
export type Ratio = (typeof RATIOS)[number]

/** Each ratio's range and the size it starts at. Her answer (7 Dec): 50% to 130% for now, maybe 70% to 130%; she'll
 * try it in the editor and fix it here. */
export const LOGO_SIZE: Record<Ratio, { min: number; max: number; start: number }> = {
  '16:9': { min: 0.5, max: 1.3, start: 1 },
  '1:1': { min: 0.5, max: 1.3, start: 1 },
  '9:16': { min: 0.5, max: 1.3, start: 1 },
  '4:3': { min: 0.5, max: 1.3, start: 1 },
  // N14's three take the same range as the others (both films checked at each, 8 Dec: they lay out as at the four).
  '4:5': { min: 0.5, max: 1.3, start: 1 },
  '2:3': { min: 0.5, max: 1.3, start: 1 },
  '21:9': { min: 0.5, max: 1.3, start: 1 },
}

/**
 * How big the tool's 100% is in a ratio, as a share of the film's own size (making.ts logoSize, her pick C); 1 where
 * not given. Her call (8 Dec, late night), for Recommended and Lite in 1:1 (and 4:3, below): 100% was too small; the logo should be as
 * big at 100% as her screenshot of 130%, and Size still goes to 130% from there ("so that I have the option to make it
 * bigger"). Her screenshot: Google 47% of the film's width (590 of 1256 px). 1.3 (eb39cbe) made 100% 36%, her 130%
 * still 47%; 1.69 (1.3 twice) makes 100% 47%, 130% 61%, at every zoom.
 * Only the tool's two films (lib/films.ts FILMS) take it; the lab and the behind-the-scenes films keep their own.
 */
export const LOGO_SCALE: Partial<Record<Ratio, number>> = { '1:1': 1.69, '4:3': 1.2 }
// 4:3 (her call, 8 Dec, late night): the films draw every logo about a quarter smaller there than in 16:9 on the
// same height of screen, so the thin ones (Honeycomb, Canary, Roam, Walter P Moore) were under their least at 100%.
// Its 100% is now what 120% was.

/**
 * Her happy zone (8 Dec, late night): each logo's, in each ratio, worked out from the logo (render.ts logoZone). Out
 * of it the Size field's fill turns a subtle red, so people know she doesn't recommend it but can still do it.
 * - Its least: the smallest stop that's big enough both ways, and never under `ZONE_FLOOR`:
 *   - its lines at least `STROKE_LEAST` of the screen's size (the square root of its area) thick: what made Walter P
 *     Moore, Honeycomb and Canary look small (their lines are the thinnest of the 18 samples);
 *   - not inside the middle cell of T8's dashed grid (her rule, 8 Dec, late night: a logo smaller than the middle
 *     cell is "a huge no-no", above all on 21:9): narrower than `CELL_LEAST` of its width and shorter than it. Not
 *     the whole width: Walter P Moore at 90% on 21:9 (93% of it, and dense) looks fine to her, and so does Google at
 *     90% on 16:9 (87% of it; her look, 8 Dec, late night: "keep it").
 *   Fitted on her eye: Canary, Honeycomb 90% on 16:9 (80% too small), Walter P Moore 100% (90% too small), Canary 90%
 *   on 2:3, Walter P Moore 90% on 21:9. Lines: every size she found fine 0.77% or more, every one too small 0.73% or
 *   less.
 * - Its most: the biggest stop whose frame stays inside the line halfway between T8's dashed grid (the frame's room)
 *   and the screen's edge, on every side, by `EDGE_CLEAR` where given (her rule: BlackRock on 1:1 at 100% runs a little
 *   past the grid, fine; at 110% its frame almost touches the edge).
 */
export const STROKE_LEAST = 0.0075
export const CELL_LEAST = 0.85
/** The least never goes under this: 80% (70% is too small on 16:9 and 9:16, her eye); 90% on 1:1, 2:3 and 21:9 (her
 * eye, 8 Dec, late night: Colab's 80% too small on all three; on 21:9 she'd said "should stop at 90%" for BlackRock
 * the same night; on 1:1 it was 70% for Google earlier). */
export const ZONE_FLOOR: Partial<Record<Ratio, number>> & { default: number } = { default: 0.8, '1:1': 0.9, '2:3': 0.9, '21:9': 0.9 }
/** How far inside the halfway line the frame must stay, a share of the screen's short side: 4:5, 1% (Colab at 110%
 * is too big there, 0.5% inside; the same 110% is fine on 9:16, as far inside). */
export const EDGE_CLEAR: Partial<Record<Ratio, number>> = { '4:5': 0.01 }

/**
 * The safe area (N18, below) is PARKED (her call, 7 Dec, night: "park it for now"): the min and max boxes confused
 * more than they helped, as Size kept moving where the logo had stopped. Her fallback: 100% is the recommended size
 * (her pick C, making.ts logoSize), and Size makes it bigger or smaller from there; only the frame's room stops it, as
 * before N18. `true` brings the boxes, the stops and the editor's grid back as they were (Hello 304784f).
 */
export const SAFE_AREA_ON = false

/**
 * Each ratio's safe area for the logo (N18), as shares of the frame's width and height: two boxes centred across the
 * screen and on the logo's slot (where a Google-shaped logo sits at 100%). The editor shows both as soon as Logo
 * opens: a very light red outside `max`, `min` dashed inside it. Her ask (7 Dec, night): a min and a max, the logo
 * sized by her pick C (making.ts logoSize) and kept between them; Claude recommends, she changes what she doesn't like.
 * - `max`, the most the logo may take, from tldraw's interface, not from any logo (measured in both films, which
 *   agree). Wide: where the frame, at its least side padding (6% of the short side), meets tldraw's style panel
 *   (16:9 74%, 1:1 55%, 4:3 66%) or the screen's sides (9:16, 74%; there the frame sits under the panel). Tall: the
 *   films' own cap, 40% of the logo's half of the screen (9:16: 20%), which comes before the top bar, the frame's name,
 *   the sticker and the toolbar on every ratio (they leave 53 to 67%).
 * - `min`, the least it must cover (at least as wide and as tall), so it stays readable where most people see it: a
 *   phone's feed, which shows a video as wide as its column, about 400 px, whatever the ratio. Tall: 20 px there, the
 *   height of a post's headline (5% of the width: 16:9 8.9% of the height, 1:1 5%, 9:16 2.8%, 4:3 6.7%). Wide: 60 px
 *   there, for a stacked or square logo (15% of the width).
 * A logo too big for `max` at 100% comes out smaller (none of the 18 samples now), one too small for `min` bigger; Size
 * moves it from there and stops at either line.
 */
// Only the first four were measured (N14's three came after it was parked): a ratio not here has no boxes.
export const SAFE_AREA: Partial<Record<Ratio, { min: { w: number; h: number }; max: { w: number; h: number } }>> = {
  '16:9': { min: { w: 0.15, h: 0.089 }, max: { w: 0.74, h: 0.4 } },
  '1:1': { min: { w: 0.15, h: 0.05 }, max: { w: 0.55, h: 0.4 } },
  '9:16': { min: { w: 0.15, h: 0.028 }, max: { w: 0.74, h: 0.2 } },
  '4:3': { min: { w: 0.15, h: 0.067 }, max: { w: 0.66, h: 0.4 } },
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

/** The ratio a frame W × H is drawn at, if it's one of the seven (within half a percent: 1280 × 720 is 16:9 too). */
export function ratioOf(W: number, H: number): Ratio | null {
  const r = W / H
  const near = (a: number, b: number) => Math.abs(r / (a / b) - 1) < 0.005
  if (near(16, 9)) return '16:9'
  if (near(1, 1)) return '1:1'
  if (near(9, 16)) return '9:16'
  if (near(4, 3)) return '4:3'
  if (near(4, 5)) return '4:5'
  if (near(2, 3)) return '2:3'
  if (near(21, 9)) return '21:9'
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

/** The size a frame W × H draws the logo at: its ratio's, or the film's own (1) for any other shape (1.91:1). */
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
