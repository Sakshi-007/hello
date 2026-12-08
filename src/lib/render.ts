import { hash, setCursorLift, type CursorLift, type Direction, type Env, type SafeArea } from '../lab/kit'
import { CURSOR_COLOURS } from '../lab/directions/notes'
import { selectionBox } from '../lab/tl-shapes'
import { filmOf, FILMS, type Film } from './films'
import { CELL_LEAST, EDGE_CLEAR, LOGO_SCALE, LOGO_SIZE_STEP, ratioOf, sizeForFrame, sizeRange, STROKE_LEAST, ZONE_FLOOR, type Ratio } from './logo-size'
import { sizesOf } from './sizes'
import type { PreparedLogo } from './logo'
import { stickerStyleOf } from './sticker-style'
import { FORMATS, getFormat, type Settings } from './types'

/** Everything a frame is made from. */
export interface Scene {
  settings: Settings
  logo: PreparedLogo | null
  /**
   * The customer's name. It seeds anything generative in the film, and for a sample logo it
   * finds that brand's colour and what they use tldraw for (lab/brands.ts).
   */
  name: string
  /** The Size slider is held: a quick frame (Env.draft). Only the editor's preview and Style cards set it. */
  draft?: boolean
  /**
   * The logo's size mid-glide (N2): the stage draws its own ratio's logo at this size while it glides to the stop
   * picked, with the Size field's fill. Only the stage sets it, and only for its own frame.
   */
  liveSize?: number
  /** Only the stickers drawn quick (Env.stickersDraft): the stage's Use case zoom, landed (N6). */
  stickersDraft?: boolean
  /** New sticker sizes baked in the background (Env.stickersLater). Only the stage sets it. */
  stickersLater?: boolean
  /** The Cursors look (kit.ts CursorLift): the cursors bigger, a dotted ring round each. Only the stage sets it. */
  cursorLift?: CursorLift
  /** Stickers arriving with Pop + Press, and the dim round an open sticker row (N9a, Env's). Only the stage sets them. */
  stickerSwaps?: Env['stickerSwaps']
  stickerDim?: Env['stickerDim']
  /** The viewer asked for reduced motion: a sticker arrives as a cross-fade. Only the stage sets it. */
  reduceMotion?: boolean
}

/** The tool's scene as the lab's films read it (the same shape the lab builds from its own controls). */
export function envFor(scene: Scene, variant: number): Env {
  const frame = scene.settings.frameName.trim()
  return {
    logo: scene.logo,
    name: scene.name,
    seed: hash(scene.name),
    variant,
    // Option D's photo was replaced by the hand sticker (7 Dec); no final film uses one.
    photo: null,
    // Empty = what the customer is known to use tldraw for (a sample), else tldraw's own "Frame".
    frame: frame || undefined,
    // Sticker style (T10): every sticker of peel's in both films; and the stickers picked for the slots (N9a).
    stickers: stickerStyleOf(scene.settings.stickerStyle).material,
    stickerPicks: scene.settings.stickerPicks,
    stickerSwaps: scene.stickerSwaps,
    stickerDim: scene.stickerDim,
    reduceMotion: scene.reduceMotion,
    // Cursors (N3): the names typed; an empty one, the film's own.
    names: scene.settings.cursorNames,
    // and the colours picked (N4), from their ids; an empty one, the film's own.
    colours: scene.settings.cursorColours.map((id) => CURSOR_COLOURS.find((c) => c.id === id)?.hex ?? ''),
    draft: scene.draft,
    stickersDraft: scene.stickersDraft,
    stickersLater: scene.stickersLater,
  }
}

/**
 * Draws one frame of the project's film, W × H pixels, with nothing scaled: the films size
 * everything from the frame's short side, so a frame looks the same at every output size.
 *
 * @param phase 0 – 1, position within the loop (whatever the film's length)
 * @param film which film to draw: the scene's own by default. The Videos page passes the films the tool doesn't
 *   offer (films.ts BEHIND_THE_SCENES), which `filmOf` would turn into Recommended.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  phase: number,
  scene: Scene,
  film: Film = filmOf(scene.settings.film),
) {
  const p = ((phase % 1) + 1) % 1
  ctx.save()
  setCursorLift(scene.cursorLift ?? null)
  try {
    film.direction.draw(ctx, W, H, p, envAt(scene, W, H, film))
  } finally {
    setCursorLift(null)
    ctx.restore()
  }
}

/** The scene as a frame W × H reads it: the logo at its Size for that ratio (T7), so the preview, the Style cards and
 * every export each draw their own ratio's. `film` as in renderFrame: the scene's own unless one is passed, so a film
 * the tool doesn't offer keeps its own variant. */
function envAt(scene: Scene, W: number, H: number, film: Film = filmOf(scene.settings.film)): Env {
  // The tool's two films draw its 100% bigger than their own in some ratios (LOGO_SCALE: 1:1 and 4:3, her calls,
  // 8 Dec), and a logo whose least is over 100% there bigger again (logoZone's shift).
  const ratio = ratioOf(W, H)
  const scale = FILMS.includes(film) && ratio ? (LOGO_SCALE[ratio] ?? 1) * logoShift(scene, ratio, film) : 1
  return { ...envFor(scene, film.variant), logoSize: scale * (scene.liveSize ?? sizeForFrame(scene.settings.logoSizes, W, H)) }
}

/** A logo's happy zone in one ratio (her rule, 8 Dec, late night; lib/logo-size.ts STROKE_LEAST): the Size stops it's
 * at its best between, and how much bigger than the ratio's own 100% the logo is drawn (1 for most). */
export interface LogoZone {
  /** Its least: the smallest stop that's big enough, its lines and its box (never under ZONE_FLOOR). Over the slider's top when
   * even that is too thin. */
  min: number
  /** Its most: the biggest stop whose frame keeps off the screen's edge. Under the slider's bottom when none does. */
  max: number
  /** Her rule: where its least was over 100%, that least became its 100%, if its frame still fits there. */
  shift: number
}

/**
 * Each logo's zones and shifts, by what its layout reads of it (its shape, ink, lines and optical middle: Home's
 * shrunk copy shares the full one's) and the film, look and ratio. A film lays a logo out the same every time.
 */
const ZONES = new Map<string, LogoZone>()
const SHIFTS = new Map<string, number>()
/** The least is looked for up to this far past 100% (the slider stops at 130%). */
const ZONE_SEARCH = 2

/** One logo, one film, one look, one ratio: the film's layout at any scale, and the two tests on it. */
function zoneProbe(scene: Scene, ratio: Ratio, film: Film) {
  const logo = scene.logo
  if (!logo || !FILMS.includes(film) || !film.direction.logoBox) return null
  const format = FORMATS.find((f) => f.ratio === ratio)
  if (!format) return null
  const key = [logo.width / logo.height, logo.ink, logo.stroke, logo.optical, film.id, film.variant, ratio, scene.settings.stickerStyle, JSON.stringify(scene.settings.stickerPicks ?? null)].join('|')
  const { width: W, height: H } = format
  scratch ??= document.createElement('canvas')
  const ctx = scratch.getContext('2d')!
  // Laid out quick (draft, the stickers too, new sticker sizes later): the same boxes, without baking the stickers'
  // art each time (Recommended's took 60 ms a layout; measured, 0 of 252 zones change).
  const env = envFor({ ...scene, draft: true, stickersDraft: true, stickersLater: true, liveSize: undefined, stickerSwaps: undefined, stickerDim: undefined }, film.variant)
  const seen = new Map<number, ReturnType<NonNullable<Direction['logoBox']>>>()
  const at = (scale: number) => {
    if (!seen.has(scale)) seen.set(scale, film.direction.logoBox!(ctx, W, H, { ...env, logoSize: scale }))
    return seen.get(scale)!
  }
  // Big enough: its lines at least STROKE_LEAST of the screen's size thick, and not inside the dashed grid's middle
  // cell (narrower than CELL_LEAST of its width and shorter than it).
  const thick = (scale: number) => {
    const a = at(scale)
    if (!a) return true
    const lines = !logo.stroke || (logo.stroke * a.box.h) / Math.sqrt(W * H) >= STROKE_LEAST - 1e-9
    const inside = !!a.safe && a.box.w < CELL_LEAST * (a.safe.w / 3) - 1e-6 && a.box.h < a.safe.h / 3
    return lines && !inside
  }
  // Its frame inside the line halfway between the dashed grid (the frame's room) and the screen's edge, every side,
  // by EDGE_CLEAR where the ratio has one.
  const clear = (EDGE_CLEAR[ratio] ?? 0) * Math.min(W, H) - 0.5
  const fits = (scale: number) => {
    const a = at(scale)
    if (!a?.frame || !a.safe) return true
    const { frame: f, safe: g } = a
    return (
      f.x >= g.x / 2 + clear &&
      f.x + f.w <= W - (W - g.x - g.w) / 2 - clear &&
      f.y >= g.y / 2 + clear &&
      f.y + f.h <= H - (H - g.y - g.h) / 2 - clear
    )
  }
  return { key, thick, fits, k0: LOGO_SCALE[ratio] ?? 1 }
}

/** The stops from `from` to `to`, in the Size field's steps. */
function stopsOf(from: number, to: number): number[] {
  const out: number[] = []
  for (let k = Math.round(from / LOGO_SIZE_STEP); k * LOGO_SIZE_STEP <= to + 1e-9; k++) out.push(Math.round(k * LOGO_SIZE_STEP * 100) / 100)
  return out
}

/** The first of `list` that passes, for a test that, once passed, passes for all after it (by halves); null if none. */
function firstPassing(list: number[], test: (v: number) => boolean): number | null {
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (test(list[mid])) hi = mid
    else lo = mid + 1
  }
  return lo < list.length ? list[lo] : null
}

/**
 * How much bigger than the ratio's own 100% the logo is drawn (her rule, 8 Dec, late night): 1, unless its lines are
 * too thin there (render.ts logoZone's least over 100%, Walter P Moore on 1:1), when its least becomes its 100%, only
 * that logo's; if its frame wouldn't fit there, the biggest stop under it that fits. One layout for most logos.
 */
export function logoShift(scene: Scene, ratio: Ratio, film: Film = filmOf(scene.settings.film)): number {
  const p = zoneProbe(scene, ratio, film)
  if (!p) return 1
  const known = SHIFTS.get(p.key)
  if (known !== undefined) return known
  let shift = 1
  if (!p.thick(p.k0)) {
    const least = firstPassing(stopsOf(1, ZONE_SEARCH), (s) => p.thick(p.k0 * s)) ?? ZONE_SEARCH
    const fit = stopsOf(1, least).filter((s) => p.fits(p.k0 * s)).pop()
    shift = fit ?? 1
  }
  SHIFTS.set(p.key, shift)
  return shift
}

/**
 * The logo's happy zone in a ratio, in the tool's two films (LOGO_SCALE's), at the ratio's own export size (16:9 at
 * 1920 × 1080), so it's the same at every preview size, as Size's stops (lib/logo-size.ts STROKE_LEAST):
 * - its least, the smallest stop whose lines are at least STROKE_LEAST of the screen's size thick and that isn't
 *   inside the dashed grid's middle cell (CELL_LEAST; never under ZONE_FLOOR);
 * - its most, the biggest whose frame stays inside the line halfway between the dashed grid and the screen's edge
 *   (by EDGE_CLEAR where given).
 * Read at the logo's own 100% (after logoShift). Null for no logo, a film the tool doesn't offer, or one that doesn't
 * say where its logo is.
 */
export function logoZone(scene: Scene, ratio: Ratio, film: Film = filmOf(scene.settings.film)): LogoZone | null {
  const p = zoneProbe(scene, ratio, film)
  if (!p) return null
  const known = ZONES.get(p.key)
  if (known) return known
  const shift = logoShift(scene, ratio, film)
  const k = p.k0 * shift
  const { min: lo, max: hi } = sizeRange(ratio)
  const floor = ZONE_FLOOR[ratio] ?? ZONE_FLOOR.default
  const min = firstPassing(stopsOf(floor, ZONE_SEARCH), (s) => p.thick(k * s)) ?? ZONE_SEARCH + LOGO_SIZE_STEP
  // The most: the stop before the first that doesn't fit (from the top down: fits, once failed, fails for all bigger).
  const down = stopsOf(lo, hi).reverse()
  const max = firstPassing(down, (s) => p.fits(k * s)) ?? lo - LOGO_SIZE_STEP
  const zone = { min, max, shift }
  ZONES.set(p.key, zone)
  return zone
}

/**
 * How many times bigger than its own pixels the films draw a PNG logo, at the largest of these export sizes and the
 * video's own (N8; N14: a size the "+" added counts too, 21:9 is 2520 wide):
 * each size at its own Size, where the film has the logo at its slot (the films' logoBox). Over 1 the PNG is
 * stretched; 0 when there's no logo or the film doesn't say where it is. An SVG is drawn at 2048 across, so it's
 * never stretched.
 */
export function logoStretch(scene: Scene, formatIds: readonly string[]): number {
  const logo = scene.logo
  const film = filmOf(scene.settings.film)
  if (!logo || logo.vector || !film.direction.logoBox) return 0
  scratch ??= document.createElement('canvas')
  const ctx = scratch.getContext('2d')!
  let most = 0
  for (const id of new Set([...formatIds, ...sizesOf(scene.settings.sizes)])) {
    const { width: W, height: H } = getFormat(id)
    const at = film.direction.logoBox(ctx, W, H, envAt({ ...scene, liveSize: undefined, draft: false }, W, H))
    if (at) most = Math.max(most, at.box.w / logo.width, at.box.h / logo.height)
  }
  return most
}
let scratch: HTMLCanvasElement | undefined

/**
 * How wide the film has the logo at its slot in a W × H frame, at the scene's Size (its liveSize, or the ratio's own),
 * in the frame's pixels; null when there's no logo or the film doesn't say. For the stage's size switch (N24), which
 * glides the logo's width from one size's to the other's.
 */
export function logoWidthAt(scene: Scene, W: number, H: number): number | null {
  const film = filmOf(scene.settings.film)
  if (!scene.logo || !film.direction.logoBox) return null
  scratch ??= document.createElement('canvas')
  const at = film.direction.logoBox(scratch.getContext('2d')!, W, H, envAt(scene, W, H))
  return at ? at.box.w : null
}

/**
 * What the preview draws over the frame while the logo is being edited (an export never does):
 * - `handles` (T7): tldraw's own selection (its blue box, white corner squares, at the film's interface scale) round
 *   their logo where the film has it at the logo's slot.
 * - `grid` (N18), 0 to 1 as it fades: the logo's safe area, as soon as Logo opens (it was only while Size was held,
 *   T8). It's the ratio's box the logo may be in (lib/logo-size.ts SAFE_AREA, making.ts layout), so a logo that
 *   stops growing stops against its line, and the grid shows why. Her ask (7 Dec, night): white inside, a very light
 *   red outside. Inside it's left as the film has it (the frame's white); outside, the whole screen takes tldraw's
 *   red at 6%. Its edge a solid line and thirds inside, ink at low opacity, in the film's interface scale (the round-6
 *   drawing). Her min and max (7 Dec, night): that box is the max; the min, the least the logo must
 *   cover, is dashed inside it.
 *   With the safe area parked (SAFE_AREA_ON), it's T8's grid again (her ask, 8 Dec, late night: "the very simple
 *   grids", the dashed ones): the frame's room, dashed, thirds inside, no red; shown while Size is held on the
 *   logo's slot, as T8 had it. Size no longer stops at the room, so a logo can outgrow it, and the grid shows where.
 */
export function drawLogoGuides(ctx: CanvasRenderingContext2D, W: number, H: number, scene: Scene, o: { handles: boolean; grid: number }) {
  const at = filmOf(scene.settings.film).direction.logoBox?.(ctx, W, H, envAt(scene, W, H))
  if (!at) return
  ctx.save()
  if (o.grid > 0 && at.safe) safeGrid(ctx, W, H, at.safe, at.ui, o.grid)
  if (o.handles) selectionBox(ctx, at.box.x, at.box.y, at.box.w, at.box.h, at.ui)
  ctx.restore()
}

/** Outside the safe area: tldraw's red (its style panel's, #e03131), very light. */
const SAFE_OUTSIDE = 'rgba(224, 49, 49, 0.06)'

function safeGrid(ctx: CanvasRenderingContext2D, W: number, H: number, a: SafeArea, ui: number, alpha: number) {
  const r = a.x + a.w
  const b = a.y + a.h
  const n = a.notch && a.notch.x < r && a.notch.y > a.y ? a.notch : null
  // The outline, its corner cut round the style panel. Lines on the pixel grid, never under a pixel wide.
  const lw = Math.max(1, Math.round(ui))
  const px = (v: number) => Math.round(v) + (lw % 2) / 2
  const outline = (fresh = true) => {
    if (fresh) ctx.beginPath()
    ctx.moveTo(px(a.x), px(a.y))
    if (n) {
      ctx.lineTo(px(n.x), px(a.y))
      ctx.lineTo(px(n.x), px(n.y))
      ctx.lineTo(px(r), px(n.y))
    } else ctx.lineTo(px(r), px(a.y))
    ctx.lineTo(px(r), px(b))
    ctx.lineTo(px(a.x), px(b))
    ctx.closePath()
  }
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineWidth = lw
  // Outside, the red: the whole screen but the safe area (N18's boxes only: the frame's room has no min box).
  if (a.least) {
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    outline(false)
    ctx.fillStyle = SAFE_OUTSIDE
    ctx.fill('evenodd')
  }
  // Thirds, inside the outline only.
  outline()
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)'
  ctx.beginPath()
  for (const k of [1, 2]) {
    ctx.moveTo(px(a.x + (a.w * k) / 3), a.y)
    ctx.lineTo(px(a.x + (a.w * k) / 3), b)
    ctx.moveTo(a.x, px(a.y + (a.h * k) / 3))
    ctx.lineTo(r, px(a.y + (a.h * k) / 3))
  }
  ctx.stroke()
  ctx.restore()
  // The edge (the most the logo may take), a solid line; the least it must cover, dashed inside it. The frame's room
  // alone (T8's grid, back while Size is held), its edge dashed.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)'
  if (!a.least) ctx.setLineDash([4 * lw, 4 * lw])
  outline()
  ctx.stroke()
  if (a.least) {
    const l = a.least
    ctx.setLineDash([4 * lw, 4 * lw])
    ctx.beginPath()
    ctx.rect(px(l.x), px(l.y), Math.round(l.w), Math.round(l.h))
    ctx.stroke()
  }
  ctx.restore()
}
