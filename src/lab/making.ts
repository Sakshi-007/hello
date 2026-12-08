import { blend, clamp, cursor, keepTagsOn, lerp, mixed, STYLE_PANEL_H, STYLE_PANEL_W, TAG_MAX, toolCentre, TOOL, uiScale, type BetweenEnd, type Box, type Ctx, type Env, type SafeArea } from './kit'
import { aim, at, drift, minJerk, press, type AimOptions, type Move, type P } from './hand'
import { tldrawUse } from './brands'
import { opticalShift } from '../lib/logo'
import { ratioOf, SAFE_AREA, SAFE_AREA_ON } from '../lib/logo-size'
import { frameShape, hintOutline, selectionBox } from './tl-shapes'
import { isPhone, PHONE, phoneDockHeight, phoneDockMargin, phoneToolCentre } from './phone'
import { OUT } from './directions/notes'
import { becoming, HOLD, logoOne, SETTLE, ST, sticker, stickerSize, theirSelection } from './directions/split-pull'

/* ---------------------------------------------------------------- "Welcome to tldraw" */

/**
 * The welcome sticker a film puts on the making: its size upright at a canvas zoom of 1 (`w` x `h`; the
 * layout multiplies by its zoom z), its tilt, and how to draw it centred on (cx, cy) at scale `k` (z, times
 * a little more while it's held up), `lift` 1 held off the canvas, 0 stuck down. Snap open and Pull it in
 * keep their own (split-pull's blue badge, OLD_WELCOME); Option D has peel's arrow (task 5b).
 */
export type Welcome = { w: number; h: number; tilt: number; draw: (ctx: Ctx, cx: number, cy: number, k: number, lift: number) => void }
/** Makes a film's welcome for a layout: `z` its canvas zoom, `google` how wide Google's wordmark is there. */
export type WelcomeArt = (ctx: Ctx, o: { z: number; google: number; u: number; draft?: boolean; later?: boolean }) => Welcome
export const OLD_WELCOME: WelcomeArt = (ctx) => {
  const s = stickerSize(ctx)
  return { w: s.w, h: s.h, tilt: ST.tilt, draw: sticker }
}

/*
 * The making: the one scene every film in Final shares (Sakshi, 6 Dec: "one shared making scene,
 * four films"). Their logo on tldraw's canvas, a frame dragged round it and named for what they use
 * tldraw for, "Welcome to tldraw" stuck over the frame's corner, and the people who make it. The
 * films differ only in how they come in and how they go out.
 *
 * It moves here from Snap open in three steps, each one leaving Snap open pixel for pixel as it was:
 * 2b the layout (where everything sits), 2c the people and their beats (who does what, when, and where
 * their pointer is), 2d the drawing.
 */

/* ---------------------------------------------------------------- the logo's size */

/** Google's wordmark, its inked box (2031 x 670 when the file is drawn 2048 wide): the shape every logo's height is set by. */
export const GOOGLE = 3.03
/** Every sample logo used to come out this wide (of the half screen): the size she liked, Replit 532 px at 1920. */
const WIDTH0 = 0.555

/** Google's ink weight (lib/logo.ts inkOf: 0.29 of its box): logos are evened to it. */
export const GOOGLE_INK = 0.2925

/**
 * Her rule (6 Dec): "the height of every logo can stay fixed unless there is a very tiny logo, in which
 * case you can adjust", and Walter P Moore keeps the size she liked (at Google's height it would look tiny).
 *
 * Measured in the old fit: every sample hit the same width cap, so they were all as wide as each other and
 * a long logo (Playground, 5.2 to 1) came out barely half as tall as a short one (Walter P Moore, 2.9 to 1).
 * Now, by its shape r (width over height), with Google's (3.03) as the line:
 * - Longer than Google: width = base x (r / Google)^long. 1 keeps Google's height and grows wider (her rule, 6 Dec);
 *   0.5 is Nick Sherman's proportional sizing, "same area", where a long logo gets a bit shorter. Her pick C (7 Dec,
 *   night) is 0.75, in between: long, heavy logos (BlackRock, Runway, Endless) had come out the biggest.
 * - Shorter than Google (stacked, or an icon over words, like Walter P Moore): same area as Google, so it
 *   comes out a little taller rather than tiny, as before.
 * - `ink` given (her pick C): then evened by its ink weight, as Sanity's Logo Soup does (Dan Paquette's formula,
 *   sanity.io/engineering/the-logo-soup-problem): x (Google's ink / its ink)^0.25, so a thin, airy logo comes out a
 *   little bigger and a heavy one a little smaller. Of the 18 samples, Honeycomb grows most (15%), BlackRock shrinks
 *   most (13%). Kept within 80% to 125%: a logo on a solid box (all ink) would otherwise lose a quarter.
 * - Only when it would push the frame past the screen does it shrink (9:16 is the narrow one), and never taller
 *   than 40% of its half of the screen.
 */
export function logoSize(r: number, half: { w: number; h: number }, maxW: number, long: number, ink?: number): { w: number; h: number } {
  const w0 = WIDTH0 * half.w
  let w = r >= GOOGLE ? w0 * Math.pow(r / GOOGLE, long) : w0 * Math.sqrt(r / GOOGLE)
  if (ink && ink > 0) w *= clamp(Math.pow(GOOGLE_INK / ink, 0.25), 0.8, 1.25)
  const h = w / r
  const k = Math.min(1, maxW / w, (0.4 * half.h) / h)
  return { w: w * k, h: h * k }
}

/* ---------------------------------------------------------------- the layout */

export type LayoutOptions = {
  /** The toolbar's size, as a multiple of tldraw's (Snap open's "Frame 6 on" slider; 1 = tldraw's). */
  dock: number
  /** How tall the interface along the top is, in tldraw pixels (Snap open: the browser's bar and tldraw.com's, 35 + 46). */
  topBar: number
  /** Long logos: 1 keeps Google's height (her rule), 0.5 is the same area; the two films 0.75 (her pick C). */
  long: number
  /** Even every logo by its ink weight (her pick C, logoSize): the two films. */
  ink?: boolean
  /** tldraw's interface scale once its window is the screen (default: tldraw's own at this width). Pull it in
   * keeps the bigger one it has in the split, where its window is half the screen. */
  ui?: number
  /** The cursors' size (default: as her frame has them, 1.4 a 1080p pixel). Pull it in keeps its own. */
  cursor?: number
  /** "Welcome to tldraw" (default: the old blue badge, OLD_WELCOME). */
  welcome?: WelcomeArt
  /** The least room under the logo inside the frame (default: what the sticker on its corner needs). Option D
   * stands the sticker under the logo first, which can need more (9:16, where the sticker is big). */
  below?: number
  /** tldraw's style panel is on the screen, top right, where the film is full screen (Option D, Selection): the
   * frame keeps clear of it. */
  panel?: boolean
  /** On 9:16, tldraw.com as it is on a phone (phone.ts; her call, 7 Dec: the two films she kept, not the dropped
   * ones): its interface at the phone's scale, its top row and toolbar where the phone has them, no style panel. */
  phone?: boolean
  /** The making a little bigger on 2:3 (FILL): the two films she kept. */
  fill?: boolean
}

/**
 * How much bigger the films' things are drawn than the screen's short side gives (her note, 8 Dec: "21:9 & 2:3 can
 * be scaled up a little bit, as long as things don't get cropped"). Everything is sized by the short side, so 21:9
 * came out as 16:9 with empty sides, and 2:3 as 1:1 with empty top and bottom. tldraw's interface never grows: it's
 * the browser's, the size it is on that screen.
 *
 * STAGE, the opening on black (Recommended's tiles and the mark; Lite's mark, handles and plate): 1.2 on 21:9, 1.15
 * on 2:3, where Recommended's grid at its tallest then fills 79% of the height.
 * FILL, the making once tldraw fills the screen (the logo and its frame, the stickers, the cursors): 1.15 on 2:3. Not
 * 21:9: it's as tall as 16:9 and its logo already takes the extra width, so even 1.1 put the sticker's person's
 * name tag under the screen's bottom edge on five of the 18 samples (1.2: on most).
 */
export const STAGE: Partial<Record<string, number>> = { '21:9': 1.2, '2:3': 1.15 }
export const FILL: Partial<Record<string, number>> = { '2:3': 1.15 }

/**
 * The tool's sizes, narrowest to widest: a shape between two of them (the editor's size switch draws every shape on
 * the way, N24) takes a share of each one's boost by how far along it is, so the boost grows in as the shape nears
 * 21:9 or 2:3 and never jumps on the switch's last frame (her check, 8 Dec: 16:9 to 21:9 grew the tiles 21% in one
 * frame as it landed). Each size itself gets exactly its own: the films at rest, and every export, are as they were.
 */
const SIZES: readonly (readonly [string, number])[] = [
  ['9:16', 9 / 16], ['2:3', 2 / 3], ['4:5', 4 / 5], ['1:1', 1], ['4:3', 4 / 3], ['16:9', 16 / 9], ['21:9', 21 / 9],
]
function boostAt(table: Partial<Record<string, number>>, W: number, H: number) {
  const at = ratioOf(W, H)
  if (at) return table[at] ?? 1
  const r = W / H
  const of = (i: number) => table[SIZES[i][0]] ?? 1
  if (r <= SIZES[0][1]) return of(0)
  for (let i = 1; i < SIZES.length; i++) {
    if (r > SIZES[i][1]) continue
    const k = (r - SIZES[i - 1][1]) / (SIZES[i][1] - SIZES[i - 1][1])
    return of(i - 1) + (of(i) - of(i - 1)) * k
  }
  return of(SIZES.length - 1)
}
export const stageOf = (W: number, H: number) => boostAt(STAGE, W, H)
export const fillOf = (W: number, H: number) => boostAt(FILL, W, H)

export type Layout = {
  /** The screen. */
  W: number
  H: number
  /** A pixel at 1080p, and the screen's short side. */
  u: number
  m: number
  land: boolean
  /** tldraw.com's phone interface (9:16, where the film asks for it), and its scale: film pixels per pixel of her
   * phone's screenshot (phone.ts), once its window is the screen. */
  phone: boolean
  /** Mid-switch (Env.between), how far the layout is across (1) or upright (0), and the phone's (1) or the desktop's
   * (0): the drawing fades between what only one has by these. At rest 1 or 0, as `land` and `phone` are. */
  landMix: number
  phoneMix: number
  pk: number
  /** tldraw's interface once its window is the screen (on the phone, its CSS pixel), and its toolbar (`dock` times
   * that). */
  uf: number
  ud: number
  /** Each interface's own scale, the one it's drawn at (interface.ts): the desktop's (`uf`) and its toolbar's (`ud`), and
   * the phone's (`pk`). At rest those three; mid-switch to or from 9:16 (Env.between) each its own end's, so the two
   * interfaces cross-fade at their own sizes and neither grows or shrinks with the box. */
  ui: { desk: number; dock: number; phone: number }
  /** The toolbar's bottom edge once it has settled. */
  dockBottom: number
  /** The cursors' size, and the canvas zoom for the sticker and the frame's lines. */
  S: number
  z: number
  /** Their logo, on the canvas, and the frame round it with its name. */
  lw: number
  lh: number
  logo: Box
  /** The point the eye takes as the logo's middle (its box's middle, lower for a logo with a tail:
   * lib/logo.ts opticalOf). Wherever the films centre the logo, they centre this. */
  mid: P
  frame: Box
  /** The logo's safe area (N18): its ratio's max box (lib/logo-size.ts SAFE_AREA), centred across and on the logo's
   * slot, its min box as `least`. The logo is kept between them, and Size stops at either. The editor draws both as
   * soon as Logo opens. For a shape without
   * one (4:5, 1.91:1), where the frame may be (T8): between the top bar and the toolbar's tray, 86% of the width, the
   * style panel's corner cut out (right of `notch.x` and above `notch.y`). */
  safe: SafeArea
  name: string
  /** "Welcome to tldraw" once it's stuck: its centre (x, y), its size w x h upright at the canvas zoom,
   * how far it reaches from its centre once tilted (hx, hy), and its box with the tilt (bw x bh). */
  sticker: { x: number; y: number; w: number; h: number; hx: number; hy: number; bh: number }
  /** Where people rest, by what they did, whoever they are: whoever made the frame (under the left of the
   * logo), whoever stuck the sticker (just under it), and someone watching (by the logo's top right). And
   * the size of a cursor's name tag. */
  rests: { frame: P; sticker: P; watch: P }
  tag: { w: number; h: number }
  /** The welcome sticker this film uses, and how wide Google's wordmark is here (stickers are sized by it). */
  welcome: Welcome
  google: number
}

/**
 * Where everything sits on the screen W x H once tldraw fills it. The logo gets Google's height (her
 * rule, logoSize); the frame round it has her frame 6's padding (161 / 203 left and right, 198 / 187 top
 * and bottom at 1080), evened out so the logo sits in its middle. "Welcome to tldraw" sits OVER its
 * lower-right corner (her mock-ups, 6 Dec): its centre a quarter of its width in from the right edge
 * and 5% of its height above the bottom edge. Where that would run off the screen (9:16), it hangs over
 * less; the frame keeps its size. Its bottom padding grows if the sticker would reach the logo. The
 * whole frame is centred between the top bar (plus the frame's name above the frame) and the
 * toolbar's tray.
 */
export function layout(ctx: Ctx, W: number, H: number, env: Env, o: LayoutOptions): Layout {
  const b = env.between
  if (!b) return layoutAs(ctx, W, H, env, o, W >= H, !!o.phone && isPhone(W, H))
  // Mid-switch (her ask, 8 Dec: "scale everything, and just the thing that's changing, that's completely going away...
  // can just have a transition"): each end laid out as it is at rest, on its own frame, then placed in this one (placed),
  // and every place and size a share of each. Laid out on the shape between instead (8504805), the 9:16 end's sizes
  // grew with the box (the short side, the phone's pixel), so everything swelled mid-switch and shrank back (her note,
  // 8 Dec: "things are getting scaled up... it's jumping").
  const end = (e: BetweenEnd) => layoutAs(ctx, ...endSize(W, H, e), env, o, e.land, !!o.phone && e.phone)
  return betweenLayouts(end(b.from), end(b.to), W, H, b.k)
}

/**
 * One end's frame of a switch (Env.between), from this W x H one: its shares of it, to a millionth of a pixel, so an end
 * that's square is square. Unrounded, 1:1's came out a hair narrower than tall on some frames between (594.9999999999999
 * x 595), and laid out there as at rest it was upright: for that frame the logo's size was measured on that layout and
 * halved, and the stickers sized against it doubled.
 */
export const endSize = (W: number, H: number, e: BetweenEnd): [number, number] => [snap(W * e.w), snap(H * e.h)]
const snap = (x: number) => Math.round(x * 1e6) / 1e6

/**
 * Two layouts made at rest on each end's own frame of a switch (Env.between), placed in this W x H one (placed) and a
 * share `k` of the way from `a` to `b` (see layout): each interface at its own end's scale, and the welcome drawn as the
 * nearer end draws it, at the size a share of the way between.
 */
export function betweenLayouts(a: Layout, b: Layout, W: number, H: number, k: number): Layout {
  const from = placed(a, W, H)
  const to = placed(b, W, H)
  const L = blend(from, to, k)
  // Each interface at its own end's scale: the phone's at the 9:16 end's, the desktop's at the other's.
  const desk = from.phone ? to : to.phone ? from : null
  const phone = from.phone ? from : to.phone ? to : null
  L.ui = {
    desk: desk ? desk.ui.desk : lerp(from.ui.desk, to.ui.desk, k),
    dock: desk ? desk.ui.dock : lerp(from.ui.dock, to.ui.dock, k),
    phone: phone ? phone.ui.phone : lerp(from.ui.phone, to.ui.phone, k),
  }
  // A welcome draws at its own end's size: as it was, it jumped from one end's to the other's half-way.
  if (k > 0 && k < 1) {
    const near = k < 0.5 ? from.welcome : to.welcome
    const w = L.welcome.w
    L.welcome = { ...L.welcome, draw: (c, x, y, z, lift) => near.draw(c, x, y, (z * w) / near.w, lift) }
  }
  return L
}

/**
 * A layout made on another frame (L.W x L.H, one end of a switch), placed in this one: what's laid out round the
 * middle (the logo, its frame, the sticker, where people rest) moves with the middle, the toolbar with the bottom edge,
 * the style panel's corner with the right. Sizes stay that end's.
 */
function placed(L: Layout, W: number, H: number): Layout {
  const dx = (W - L.W) / 2
  const dy = (H - L.H) / 2
  const p = (q: P): P => [q[0] + dx, q[1] + dy]
  const bx = <B extends { x: number; y: number }>(b: B): B => ({ ...b, x: b.x + dx, y: b.y + dy })
  const { least, notch } = L.safe
  return {
    ...L,
    W,
    H,
    dockBottom: L.dockBottom + (H - L.H),
    logo: bx(L.logo),
    mid: p(L.mid),
    frame: bx(L.frame),
    safe: { ...bx(L.safe), least: least && bx(least), notch: notch && { x: notch.x + (W - L.W), y: notch.y } },
    sticker: bx(L.sticker),
    rests: { frame: p(L.rests.frame), sticker: p(L.rests.sticker), watch: p(L.rests.watch) },
  }
}

/**
 * A number a film takes from its frame's shape (a size: the 1080p pixel, the grid's, the mark's), `f` of a W x H frame
 * and how it lays out: at rest its own; mid-switch (Env.between) a share of the way between each end's, each worked out
 * on that end's own frame, so it never swells past both (see layout). `phone` only where the film asks for it.
 */
export function atEnds(W: number, H: number, env: Env, phone: boolean, f: (W: number, H: number, land: boolean, phone: boolean) => number): number {
  const b = env.between
  if (!b) return f(W, H, W >= H, phone && isPhone(W, H))
  const of = (e: BetweenEnd) => f(...endSize(W, H, e), e.land, phone && e.phone)
  return lerp(of(b.from), of(b.to), b.k)
}

/** How far a W x H frame is laid out across (1, W >= H) or upright (0), and with tldraw's phone interface (1, 9:16)
 * or the desktop's (0): mid-switch (Env.between) a share of each end; else 1 or 0. `phone` only where the film asks for
 * it (LayoutOptions.phone). */
export function mixOf(W: number, H: number, env: Env, phone: boolean) {
  const b = env.between
  const at = (land: boolean, onPhone: boolean) => ({ land: land ? 1 : 0, phone: phone && onPhone ? 1 : 0 })
  if (!b) return at(W >= H, isPhone(W, H))
  const a = at(b.from.land, b.from.phone)
  const z = at(b.to.land, b.to.phone)
  return { land: a.land + (z.land - a.land) * b.k, phone: a.phone + (z.phone - a.phone) * b.k }
}

/** The layout of a W x H frame laid out across or upright (`land`), with the phone's interface or the desktop's. */
function layoutAs(ctx: Ctx, W: number, H: number, env: Env, o: LayoutOptions, land: boolean, phone: boolean): Layout {
  // The film's 1080p pixel (bigger on 2:3: FILL); tldraw's interface keeps the screen's own (u0).
  const fill = o.fill ? fillOf(W, H) : 1
  const u0 = Math.min(W, H) / 1080
  const u = u0 * fill
  const pk = W / PHONE.w
  const uf = phone ? pk * PHONE.css : o.ui ?? uiScale(W, u0)
  const ud = uf * o.dock
  const m = Math.min(W, H) * fill
  const S = o.cursor ?? 1.4 * u * (phone ? 2 : 1) // the cursors, as her frame has them; on the phone 2× (her pick, 8 Dec), their tags kept on it (kit keepTagsOn)
  const z = (land ? 0.95 : 1.2) * u

  const half = land ? { w: (W / 2) * fill, h: H * fill } : { w: W * fill, h: (H / 2) * fill }
  const sidesMin = 0.06 * m // the frame's side padding never goes below this; past it the logo shrinks
  const maxW = W * 0.86 - 2 * sidesMin

  // The sticker, stuck: upright size at the canvas zoom, and its reach from its centre, tilted. It's sized by
  // Google's wordmark at the film's own size, so the logo's Size never changes it.
  const googleBox = logoSize(GOOGLE, half, maxW, o.long)
  const google = googleBox.w
  const st = (o.welcome ?? OLD_WELCOME)(ctx, { z, google, u, draft: env.draft || env.stickersDraft, later: env.stickersLater })
  const tilt = st.tilt
  const sw = st.w * z
  const sh = st.h * z
  const bh = st.h * z + sw * Math.abs(Math.sin(tilt))
  const hx = (sw / 2) * Math.cos(tilt) + (sh / 2) * Math.abs(Math.sin(tilt))
  const hy = (sw / 2) * Math.abs(Math.sin(tilt)) + (sh / 2) * Math.cos(tilt)
  const over = 0.5 * hx // the sticker's centre this far in from the frame's right edge (a quarter of its width)
  const up = 0.1 * hy // and this far above its bottom edge (5% of its height)
  const edge = 0.03 * m // its tilted corners stay this far inside the screen
  const gap = 0.025 * m // and clear the logo by this much

  // The frame's room: between the interface along the top (and the frame's name above the frame) and the toolbar.
  // On the phone, tldraw's top row (no address bar); its toolbar and tray (phone.ts).
  const topUI = (phone ? PHONE.top * pk : o.topBar * uf) + 28 * uf // the interface along the top, and the frame's name above the frame
  const trayTop = phone ? H - phoneDockMargin(pk) - phoneDockHeight(pk) : H - (8 + 48 + 42) * ud
  const floor = trayTop - 16 * ud // the frame's bottom edge clears the toolbar's tray
  const pbMin = Math.max(hy + up + gap, o.below ?? 0)
  const avail = floor - topUI - 30 * u
  const PT = 0.178 * m

  // The logo (her note, 6 Dec: "for Playground the logo is becoming smaller, we don't want that";
  // make the frame wider, not taller). Its size by its shape and ink (logoSize, her pick C on the two films).
  const base = env.logo ? logoSize(env.logo.width / env.logo.height, half, maxW, o.long, o.ink ? env.logo.ink : undefined) : { w: 0, h: 0 }
  const grow = env.logoSize ?? 1

  // tldraw's style panel, top right, on the films that show it (o.panel): the frame never goes under it. Its
  // top-right corner stays left of the panel (2% clear), or the whole frame sits below it (9:16). A phone has none.
  const hasPanel = !!o.panel && !phone
  const px = W - (8 + STYLE_PANEL_W) * uf - 0.02 * m
  const pBottom = (88 + STYLE_PANEL_H) * uf + 0.02 * m

  // The frame round a logo lw x lh: her padding; the top and bottom give where the screen is short, and it's
  // centred between the top bar and the toolbar. The sides narrow where the screen is tight (86% of its width),
  // or where the frame would reach under the style panel (T7: Size on 1:1, and BlackRock on 1:1 and 4:3 at the
  // film's own size, whose frame did), down to their least.
  const frameFor = (lw: number, lh: number) => {
    let pt = PT
    let pb = Math.max(pt, pbMin)
    if (pt + lh + pb > avail) {
      // Too tall: the top padding gives first (down to 30% of hers), then the bottom (down to clear the sticker).
      pt = Math.max(0.3 * pt, avail - lh - pb)
      pb = Math.max(pbMin, avail - lh - pt)
    }
    const fh = pt + lh + pb
    const fy = clamp((topUI + floor) / 2 - fh / 2, topUI + 30 * u, floor - fh)
    const widest = hasPanel && fy < pBottom ? Math.min(W * 0.86, 2 * (px - W / 2)) : W * 0.86
    let pl = 0.169 * m
    const room = widest - lw
    if (2 * pl > room) pl = Math.max(sidesMin, room / 2)
    return { pl, pt, pb, fh, fy }
  }

  // The logo's safe area (N18, lib/logo-size.ts SAFE_AREA): two boxes centred across the screen and on the logo's
  // slot (where a Google-shaped logo sits at 100%), each its ratio's share of the screen. The logo stays inside the
  // big one (tldraw's interface is outside it) and covers the small one, at least as wide and as tall (so it's never
  // too small to read). The editor shows both as soon as Logo opens. Other shapes (4:5, 1.91:1) have none: there the frame's room
  // is the only limit.
  const share = SAFE_AREA_ON && ratioOf(W, H) ? SAFE_AREA[ratioOf(W, H)!] : null // parked: SAFE_AREA_ON
  let area: Box | null = null
  let least: Box | null = null
  if (share) {
    const g = frameFor(googleBox.w, googleBox.h)
    const cy = g.fy + g.pt + googleBox.h / 2
    const box = (b: { w: number; h: number }): Box => ({ x: W / 2 - (b.w * W) / 2, y: cy - (b.h * H) / 2, w: b.w * W, h: b.h * H })
    area = box(share.max)
    least = box(share.min)
  }

  // Its size (T7, env.logoSize: a share of the film's own). Never bigger than the frame's room allows: as wide as its
  // narrowest sides allow, no taller than 40% of its half of the screen, and short enough that the frame (its top
  // padding at its least, its bottom what the sticker needs) still fits between the top bar and the toolbar; with the
  // style panel on the screen, its frame clear of it (even at its least side padding); and inside the safe area's big
  // box (as the eye centres it: a tail sits lower).
  const ok = (q: number) => {
    const lw = base.w * q
    const lh = base.h * q
    const f = frameFor(lw, lh)
    if (hasPanel && !(W / 2 + lw / 2 + f.pl <= px + 0.5 || f.fy >= pBottom)) return false
    if (!area) return true
    const y = f.fy + f.pt + opticalShift(env.logo, lh)
    return lw <= area.w + 0.5 && y >= area.y - 0.5 && y + lh <= area.y + area.h + 0.5
  }
  // The most it may be: where it meets one of those (by halves, from the frame's room down).
  const most = (from: number) => {
    if (ok(from)) return from
    let lo = 0
    let hi = from
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (ok(mid)) lo = mid
      else hi = mid
    }
    return lo
  }
  let k = grow
  if (base.h > 0) {
    const room = Math.min(maxW / base.w, (0.4 * half.h) / base.h, (avail - 0.3 * PT - pbMin) / base.h)
    if (area && least) {
      // With a safe area (N18, her pick C): the film's own size is kept between the two boxes, so a logo too big for
      // the big one comes out smaller (BlackRock on 1:1), and one too small for the small one bigger. Size moves it
      // from there, and stops at either box.
      const hi = most(Math.max(room, 1))
      const lo = Math.min(hi, Math.max(least.w / base.w, least.h / base.h))
      k = clamp(grow * clamp(1, lo, hi), lo, hi)
    } else if (grow > 1) {
      // Without one (4:5, 1.91:1), as before: smaller is always fine, bigger stops at the frame's room and the panel,
      // and never below the film's own.
      k = Math.max(1, most(Math.max(1, Math.min(grow, room))))
    }
  }
  const lw = base.w * k
  const lh = base.h * k

  // The frame.
  const { pl, pt, pb, fh, fy } = frameFor(lw, lh)
  // In the frame's middle as the eye sees it (her answer, 7 Dec: "optical, everywhere a logo is centred"):
  // a logo with a tail (Runway's y) sits that much lower than its box would.
  const logo: Box = { x: W / 2 - lw / 2, y: fy + pt + opticalShift(env.logo, lh), w: lw, h: lh }
  const mid: P = [W / 2, logo.y + lh * (env.logo?.optical ?? 0.5)]
  const frame: Box = { x: logo.x - pl, y: fy, w: lw + 2 * pl, h: fh }
  // The sticker's centre, over the frame's lower-right corner (and never off the screen).
  const sx = Math.min(frame.x + frame.w - over, W - edge - hx)
  const sy = frame.y + frame.h - up
  // The name: what this customer uses tldraw for (brands.ts, each with a source), or the lab's field.
  const name = env.frame ?? tldrawUse(env.name)

  // Where the people rest. Whoever stuck the sticker, just under it. Whoever made the frame, under the
  // left of the logo (her frame 6), clear of the sticker; where the sticker leaves no room beside it
  // (the square's frame is narrow, so the sticker spans most of it), just under the frame's bottom-left
  // corner instead. Someone watching, by the logo's top right (her frame 5: Noor, there as tldraw opens).
  const tag = { w: 64 * S, h: 41 * S }
  // On the phone the sticker is at the screen's right edge, and so was its person's name tag (her note, 7 Dec night):
  // they rest further in, so the longest tag tldraw shows (TAG_MAX, 13 right of the tip) fits inside the screen, a
  // long typed name too; never past the sticker's left end, so they're still under it.
  const longest = W - edge - (13 + TAG_MAX) * S
  const stuck: P = [phone ? Math.max(sx - hx, Math.min(sx - sw / 2 + sw * 0.68, longest)) : sx - sw / 2 + sw * 0.68, sy + bh / 2 + 2 * S]
  const stL = sx - hx
  const stT = sy - hy
  let made: P = [logo.x + lw * 0.18, logo.y + lh + pb * 0.3]
  if (made[0] + tag.w > stL - 0.01 * m && made[1] + tag.h > stT - 0.01 * m && made[1] < sy + hy) {
    const x = stL - 0.01 * m - tag.w
    made = x >= frame.x + 0.02 * m ? [Math.min(made[0], x), made[1]] : [made[0], frame.y + frame.h + 0.02 * m]
  }
  const watch: P = [W / 2 + lw * 0.28, logo.y - 42 * S]
  const dockBottom = H - (phone ? phoneDockMargin(pk) : 8 * ud)

  // The logo's safe area; for a shape without one, where the frame may be (what frameFor keeps it inside).
  const safe: SafeArea = area ? { ...area, least: least ?? undefined } : { x: W * 0.07, y: topUI + 30 * u, w: W * 0.86, h: floor - topUI - 30 * u, notch: hasPanel ? { x: px, y: pBottom } : undefined }

  return { W, H, u, m, land, phone, landMix: land ? 1 : 0, phoneMix: phone ? 1 : 0, pk, uf, ud, ui: { desk: uf, dock: ud, phone: pk }, dockBottom, S, z, lw, lh, logo, mid, frame, safe, name, sticker: { x: sx, y: sy, w: sw, h: sh, hx, hy, bh }, rests: { frame: made, sticker: stuck, watch }, tag, welcome: st, google }
}

/* ---------------------------------------------------------------- the people and their beats */

/*
 * The making is made by people, each a cursor (their names and colours: split.ts crew). What they do
 * comes in BEATS, and any beat can be done by anyone, at any time, or left out: a film picks who does
 * what and when (Snap open: Kofi makes the frame as the toolbar lands, Mei brings the sticker from it,
 * Noor watches). A person's PART is where they start and the beats they do, in order; between beats
 * they rest, and a resting hand drifts (hand.ts drift).
 */

/** One beat of one person: the moves they make (in order), their clicks, and when they rest again. */
export type Beat = {
  /** When they stop resting for it: their first press or move. */
  begins: number
  moves: Move[]
  presses: number[]
  /** When their hand starts to drift again, at rest after it (Infinity: it never rests, they've gone). */
  rests: number
  /** When they've left the screen, if this beat takes them off it. */
  gone?: number
  /** Waves hello (the wave beat): a shake of the cursor from `at`, `dur` ms. */
  waves?: Wave[]
}

/** A wave: the quick side-to-side shake people give a cursor to say hello, dying away. */
export type Wave = { at: number; dur: number }

/** A person's whole part: who (their place in the crew, which sets how their hand drifts), where and
 * when they first appear, their moves and clicks, and the stretches where their hand drifts at rest. */
export type Part = {
  i: number
  start: P
  from: number
  until: number
  moves: Move[]
  presses: number[]
  drift: { since: number; until: number }[]
  waves: Wave[]
}

/**
 * A person, crew member `i`, appearing at `start` at time `from` and doing `beats` in order. They rest
 * (drifting) from when they appear to their first beat, and between beats.
 */
export function person(i: number, start: P, from: number, ...beats: Beat[]): Part {
  const moves: Move[] = []
  const presses: number[] = []
  const waves: Wave[] = []
  const spells = [{ since: from, until: beats.length ? beats[0].begins : Infinity }]
  let until = Infinity
  beats.forEach((b, j) => {
    moves.push(...b.moves)
    presses.push(...b.presses)
    if (b.waves) waves.push(...b.waves)
    spells.push({ since: b.rests, until: j + 1 < beats.length ? beats[j + 1].begins : Infinity })
    if (b.gone !== undefined) until = b.gone
  })
  return { i, start, from, until, moves, presses, drift: spells, waves }
}

/** How long a resting hand takes to settle back onto its spot before its next beat (task 3c): the drift
 * dies away instead of stopping dead, so the beat starts from the spot without a jump (it was up to ~4 px). */
const SETTLE_OUT = 250

/** Where a person's pointer is at `ms` (null while they're not on the screen): on the move under way, or
 * the last one done, drifting when at rest, and settling before their next beat. `S` is the cursors' size. */
export function where(part: Part, ms: number, S: number): P | null {
  if (ms < part.from || ms >= part.until) return null
  let p: P = part.start
  for (let j = part.moves.length - 1; j >= 0; j--) {
    if (ms >= part.moves[j].t0) {
      p = at(part.moves[j], ms)
      break
    }
  }
  for (const w of part.waves) {
    const s = shake(ms, w, S)
    p = [p[0] + s[0], p[1] + s[1]]
  }
  for (const s of part.drift) {
    if (ms >= s.since && ms < s.until) {
      const d = drift(ms, s.since, part.i, S)
      const k = s.until === Infinity ? 1 : minJerk((s.until - ms) / SETTLE_OUT)
      return [p[0] + d[0] * k, p[1] + d[1] * k]
    }
  }
  return p
}

/** How far a wave has the cursor off its spot at `ms`: 2.5 quick shakes, mostly sideways, dying away.
 * It builds up over its first ~100 ms, as a hand starts a shake from rest (task 3c: it used to start at
 * full speed, and 2 px down in one frame). */
function shake(ms: number, w: Wave, S: number): P {
  const f = clamp((ms - w.at) / w.dur)
  if (f <= 0 || f >= 1) return [0, 0]
  const amp = minJerk(f / 0.15) * (1 - f) * (1 - f) * 12 * S
  return [Math.sin(f * Math.PI * 2 * 2.5) * amp, Math.sin(f * Math.PI * 2 * 2.5 + 0.6) * amp * 0.25]
}

/** The cursor's dip as they click, 0 at rest. */
export const dip = (part: Part, ms: number) => part.presses.reduce((a, t) => a + press(ms, t), 0)

/** A point just off the screen, on its `side`, `along` of the way down it (left, right) or across it (top, bottom). */
export function outside(L: Layout, side: 'left' | 'right' | 'top' | 'bottom', along: number): P {
  const off = 30 * L.S
  if (side === 'right') return [L.W + off, L.H * along]
  if (side === 'left') return [-off, L.H * along]
  if (side === 'top') return [L.W * along, -off]
  return [L.W * along, L.H + off]
}

/* ---------------------------------------------------------------- the beats */

export type FrameBeat = Beat & {
  /** The frame's first corner (its top left, where they press) and its far one. */
  corner: P
  far: P
  press: number
  drag: Move
  /** They let go (the frame is made, selected), and later deselect it (Escape: no click). */
  release: number
  esc: number
  /** Their step off to rest, clear of where the sticker will land. */
  off: Move
}

/**
 * Making the frame (her note, 6 Dec: a REAL tldraw frame, "people know the UX of making a frame"): with
 * the pointer on the frame's top-left corner, they press at `t`, then a quick, confident drag to the far
 * corner (a rough box, not a precise target), let go, step off to `rest` and deselect. `from` 'bottom-left'
 * drags it up from its bottom-left corner to its top right instead (Option D's three-people take: Mei is
 * below the logo, and her frame ends with her at its top-right corner).
 */
export function makeFrame(L: Layout, t: number, rest: P = L.rests.frame, from: 'top-left' | 'bottom-left' = 'top-left'): FrameBeat {
  const box = L.frame
  const up = from === 'bottom-left'
  const corner: P = up ? [box.x, box.y + box.h] : [box.x, box.y]
  const far: P = up ? [box.x + box.w, box.y] : [box.x + box.w, box.y + box.h]
  const drag = aim(corner, far, t + HOLD, { width: box.h / 3, drag: true, short: -0.025, side: 0.012, bow: 0.05 })
  const release = drag.t1 + 70
  const off = aim(far, rest, release + 150, { width: 40 * L.S, short: 0.05, bow: -0.06 })
  return { begins: t, moves: [drag, off], presses: [t], rests: off.t1 + 200, corner, far, press: t, drag, release, esc: release + 870, off }
}

/** The frame as it is at `ms`: growing under the pointer while they drag, whole once they let go (null
 * before they've dragged it open). */
export function frameAt(f: FrameBeat, ms: number): Box | null {
  if (ms < f.drag.t0) return null
  const h = at(f.drag, Math.min(ms, f.release))
  const b: Box = { x: Math.min(f.corner[0], h[0]), y: Math.min(f.corner[1], h[1]), w: Math.abs(h[0] - f.corner[0]), h: Math.abs(h[1] - f.corner[1]) }
  return b.w > 1 && b.h > 1 ? b : null
}

export type StickerBeat = Beat & {
  from: 'dock' | 'outside'
  /** To the toolbar's image button (null when they come in holding it). */
  reach: Move | null
  /** The press that picks it up, and when the hand starts to drag it. */
  press: number
  dropAt: number
  drop: Move
  /** Where their pointer holds it, from its centre (as stuck, at the canvas zoom), and where they let go. */
  held: P
  dropTo: P
  released: number
  /** Their step off to rest, and the click there that deselects it. */
  off: Move
  deselect: number
}

/**
 * Bringing "Welcome to tldraw" onto the frame's corner, starting at `t`. From the dock: in from `enter`
 * to the toolbar's image button, press, and drag it out (it grows from the button) onto the corner
 * (as in Pull it in). From outside: they come in at `enter` already holding it and drag it straight on
 * (Option D: one cursor brings it in from off the screen). Either way they let go with the pointer just
 * below the frame's bottom edge, where tldraw leaves it on the page over the corner instead of putting
 * it in the frame, step off to `rest` and click to deselect it.
 */
export function bringSticker(L: Layout, o: { from: 'dock' | 'outside'; enter: P; t: number; rest?: P; to?: P; held?: P }): StickerBeat {
  const { u, ud, S } = L
  const box = L.frame
  const { w: objW, bh: objH } = L.sticker
  // Where it goes (its centre): over the frame's corner, or `to` (Option D's three-people take: on the logo).
  const [objX, objMid] = o.to ?? [L.sticker.x, L.sticker.y]
  // Where she holds it: left of its middle, low, and always so her pointer lets go below the frame's
  // bottom edge, where tldraw leaves it on the page instead of putting it in the frame. Or `held`.
  const held: P = o.held ?? [-objW * 0.3, Math.max(L.sticker.h * 0.22, box.y + box.h + 8 * u - objMid)]
  const dropTo: P = [objX + held[0], objMid + held[1]]
  // The drag bows in, away from the screen's edge (the corner is near it in 9:16).
  const dropOpts: AimOptions = { width: objH, drag: true, short: -0.03, side: -0.015, bow: -0.06 }
  let reach: Move | null = null
  let pressAt = o.t
  let dropAt = o.t
  let grab = o.enter
  if (o.from === 'dock') {
    // The button on the toolbar as drawn (interface.ts): each at its own scale (L.ui).
    const desk = toolCentre(L.W / 2, L.dockBottom, L.ui.dock, TOOL.image)
    const ph = phoneToolCentre(L.W / 2, L.dockBottom, L.ui.phone, TOOL.image)
    const btn: P = [mixed(desk[0], ph[0], L.phoneMix), mixed(desk[1], ph[1], L.phoneMix)]
    grab = [btn[0] + 4 * ud, btn[1] + 5 * ud]
    reach = aim(o.enter, grab, o.t, { width: 40 * ud, short: 0.05, side: -0.02, bow: 0.08 })
    pressAt = reach.t1 + SETTLE
    dropAt = pressAt + HOLD
  }
  const drop = aim(grab, dropTo, dropAt, dropOpts)
  const released = drop.t1 + HOLD
  const off = aim(dropTo, o.rest ?? L.rests.sticker, released + 140, { width: 40 * S, short: 0.04 })
  const deselect = off.t1 + SETTLE
  return {
    begins: o.t,
    moves: reach ? [reach, drop, off] : [drop, off],
    presses: o.from === 'dock' ? [pressAt, deselect] : [deselect],
    rests: off.t1 + 300,
    from: o.from,
    reach,
    press: pressAt,
    dropAt,
    drop,
    held,
    dropTo,
    released,
    off,
    deselect,
  }
}

export type MoveBeat = Beat & {
  /** Its centre before and after, and where their pointer holds it, from its centre. */
  from: P
  to: P
  held: P
  /** The press that picks it up, the drag, the let-go, their step off and the click that deselects it. */
  press: number
  drag: Move
  released: number
  off: Move
  deselect: number
}

/**
 * Moving "Welcome to tldraw" once it's down (Option D's three-people take, her note: "someone else comes
 * and moves it"). Their pointer is already on it, `held` from its centre (an arrive beat brings it there):
 * they press at `t`, drag it from `from` to `to` (its centre), let go, step off to `rest` and click to
 * deselect. If it was in a frame, it stays clipped to it until their pointer has been outside the frame
 * for tldraw's drag-and-drop lag (drawCanvas).
 */
export function moveSticker(L: Layout, o: { from: P; to: P; held: P; t: number; rest: P }): MoveBeat {
  const grab: P = [o.from[0] + o.held[0], o.from[1] + o.held[1]]
  const dropTo: P = [o.to[0] + o.held[0], o.to[1] + o.held[1]]
  const drag = aim(grab, dropTo, o.t + HOLD, { width: L.sticker.bh, drag: true, short: -0.03, side: 0.015, bow: 0.05 })
  const released = drag.t1 + HOLD
  const off = aim(dropTo, o.rest, released + 140, { width: 40 * L.S, short: 0.04 })
  const deselect = off.t1 + SETTLE
  return { begins: o.t, moves: [drag, off], presses: [o.t, deselect], rests: off.t1 + 300, from: o.from, to: o.to, held: o.held, press: o.t, drag, released, off, deselect }
}

/** Coming in from `enter` (off the screen) to `to`, at `t`, and resting there. */
export function arrive(L: Layout, enter: P, to: P, t: number): Beat {
  const m = aim(enter, to, t, { width: 40 * L.S, short: 0.05 })
  return { begins: t, moves: [m], presses: [], rests: m.t1 + 300 }
}

/** Waving hello where they are, from `t` (Pull it in: the waver, as they arrive by the logo). Their hand drifts again once it's done. */
export function wave(t: number): Beat {
  return { begins: t, moves: [], presses: [], rests: t + 720, waves: [{ at: t, dur: 700 }] }
}

/** Leaving, at `t`, from where they rest (`from`) to `exit`, off the screen. */
export function leave(L: Layout, from: P, exit: P, t: number): Beat {
  const m = aim(from, exit, t, { width: 80 * L.S, short: 0 })
  return { begins: t, moves: [m], presses: [], rests: Infinity, gone: m.t1 }
}

/* ---------------------------------------------------------------- the drawing */

/*
 * A film puts the making on the screen in two layers, with its own interface (the browser, tldraw's
 * chrome, the toolbar) between them: the CANVAS (the shapes, and the cursors of everyone working among
 * them), and OVER the interface (whoever is using the toolbar, and the sticker in their hand as it
 * comes up out of it). Either can be seen through a window (clipped to it) and a pan of the canvas (a
 * hand-tool pan: everything on it moves, the cursors too). Snap open draws the canvas inside its own
 * window, so it passes none there.
 */

/** Who someone is on the screen: their name tag and their colour (split.ts crew). */
export type Who = { name: string; color: string }

/** Someone in the making: their part, who they are, and whether they work OVER the interface (they use
 * the toolbar, so they're drawn above it) rather than among the shapes under it. `become`, if given, is
 * how far their pointer has become a collaborator's at `ms` (Pull it in: your own black pointer, 0,
 * turns into theirs, coloured and named, 1); they're drawn as Pull it in draws its puller (becoming).
 * `away`, if given, says when they aren't in tldraw at all (Pull it in: your own pointer, out in their
 * world until it crosses back into tldraw's window): the making leaves them out then, and the film draws
 * them itself, above everything (drawPlayer). From `holdsView` on, they're moving the view (the hand
 * tool): their cursor stays with their hand as the canvas pans, instead of riding on the page. */
export type Player = { part: Part; who: Who; over?: boolean; become?: (ms: number) => number; away?: (ms: number) => boolean; holdsView?: number }

/** Someone's cursor at `ms`, if they're on the screen. Inside a pan, `pan` keeps a view-holder's cursor
 * with their hand. */
export function drawPlayer(ctx: Ctx, p: Player, ms: number, S: number, pan?: P) {
  let q = where(p.part, ms, S)
  if (!q) return
  if (pan && p.holdsView !== undefined && ms >= p.holdsView) q = [q[0] - pan[0], q[1] - pan[1]]
  if (p.become) becoming(ctx, q[0], q[1], S, p.who.color, p.who.name, p.become(ms), dip(p.part, ms))
  else cursor(ctx, q[0], q[1], S, p.who.color, p.who.name, dip(p.part, ms))
}

/** Whether the making draws someone at `ms` in the layer `over` (above the interface) or not (among the shapes). */
const inLayer = (p: Player, ms: number, over: boolean) => !!p.over === over && !(p.away && p.away(ms))

/** A whole making: where it sits, the frame and the sticker if someone brings them (and who brings the
 * sticker: their selection on it is in their colour), and everyone in it, in the order they're drawn.
 * `logo`, if given: where their logo is at `ms`, if it's on the move (Pull it in: dragged in from their
 * world, growing to its size here; otherwise it's always at L.logo), and someone's selection on it from
 * `from` until `until`, in their colour. */
export type Making = {
  L: Layout
  frame?: FrameBeat
  /** "Welcome to tldraw": who brings it, and who moves it later, if anyone (Option D's three-people take). */
  sticker?: { beat: StickerBeat; by: Who; moved?: { beat: MoveBeat; by: Who } }
  people: Player[]
  /** More of the film's own shapes, drawn after the sticker and before the selection and the cursors
   * (Option D: a third sticker in the frame). `frame` is the frame once it's made, else null. */
  shapes?: (ctx: Ctx, ms: number, frame: Box | null) => void
  logo?: { at?: (ms: number) => Box; selected?: { by: Who; from: number; until: number } }
  /** tldraw's blue "it will go in" outlines on what a frame being drawn has wholly inside (default: shown).
   * Off in Option D's three-people take (her note, 7 Dec: they read as someone selecting the logo and
   * the sticker, and the sticker's mover now grabs it at the moment its outline would have come). */
  hints?: boolean
}

/** Draw `f` with the people's name tags kept on the screen, on the phone (her pick, 8 Dec: 2× cursors, no tag cut by
 * its edge); elsewhere they sit where tldraw puts them. Before any pan, so it's the screen's own edges. Mid-switch to or
 * from 9:16, kept on by the phone's share: a tag the desktop's end has cut by the edge (Lite's Mei, 4.5 s) glides
 * there, where kept on all the way it dropped 17 px as the switch landed. */
function onScreen(ctx: Ctx, L: Layout, f: () => void) {
  if (L.phoneMix > 0) keepTagsOn(ctx, L.W, L.H, f, L.phoneMix)
  else f()
}

/** How it's seen: through a window, and the canvas panned by `pan`. */
export type View = { window?: Box; pan?: P }

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

/** Draw `f` through the view: clipped to its window, the canvas panned. */
function through(ctx: Ctx, view: View, f: () => void) {
  if (!view.window && !view.pan) return f()
  ctx.save()
  if (view.window) {
    const b = view.window
    ctx.beginPath()
    ctx.rect(b.x, b.y, b.w, b.h)
    ctx.clip()
  }
  if (view.pan) ctx.translate(view.pan[0], view.pan[1])
  f()
  ctx.restore()
}

/** Where "Welcome to tldraw" is once it's down (before anyone moves it): its centre. */
const stuckAt = (st: StickerBeat): P => {
  const h = at(st.drop, Infinity)
  return [h[0] - st.held[0], h[1] - st.held[1]]
}

/** Whether a w x h box centred on `c`, turned by `tilt`, is wholly inside `b` (tldraw takes a shape into
 * a frame drawn round it only if it's wholly inside; FrameShapeTool.onCreate). */
export function wholly(b: Box, c: P, w: number, h: number, tilt: number): boolean {
  const cs = Math.cos(tilt)
  const sn = Math.sin(tilt)
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].every(([i, j]) => {
    const x = c[0] + (i * w * cs) / 2 - (j * h * sn) / 2
    const y = c[1] + (i * w * sn) / 2 + (j * h * cs) / 2
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
  })
}

/**
 * The canvas at `ms`, under the interface. The frame is made the way the person making one sees it
 * (Sakshi, 6 Dec: "people know the UX of making a frame"; tldraw 5.7.0's FrameShapeUtil): while they
 * drag, only its outline in the selection blue, no fill, no name (isCreating), and their logo, once
 * it's wholly inside, outlined in blue as the shape it will take in. When they let go it's a frame
 * (white, its grey border, its name above), the logo is its child (clipped to it), and it stays
 * selected with handles until they deselect. Its name is there from the start (her call: no renaming
 * on camera). Every logo is black (her note, 6 Dec). The sticker, once it's down, sits on the page
 * over the frame's corner (their pointer let go outside the frame), in their colour's selection until
 * their click. Then the cursors of everyone not over the interface.
 */
export function drawCanvas(ctx: Ctx, M: Making, ms: number, env: Env, view: View = {}) {
  const { L } = M
  const { S, z, uf } = L
  onScreen(ctx, L, () => through(ctx, view, () => {
    const fb = M.frame ? frameAt(M.frame, ms) : null
    const made = fb !== null && ms >= M.frame!.release
    const inFrame = (c: Ctx, f: () => void, child = true) => {
      if (!made || !fb || !child) return f()
      c.save()
      c.beginPath()
      c.rect(fb.x, fb.y, fb.w, fb.h)
      c.clip()
      f()
      c.restore()
    }
    if (made && fb) frameShape(ctx, fb.x, fb.y, fb.w, fb.h, uf, L.name)
    // Their logo, wherever it is (it may be on its way in).
    const g = M.logo?.at ? M.logo.at(ms) : L.logo
    if (env.logo) inFrame(ctx, () => ctx.drawImage(logoOne(env.logo!, L.lw, L.lh, '#000000', env.draft), g.x, g.y, g.w, g.h))
    const sel = M.logo?.selected
    if (sel && ms >= sel.from && ms < sel.until) theirSelection(ctx, g, S, sel.by.color)
    const st = M.sticker?.beat
    const wl = L.welcome
    const mv = M.sticker?.moved
    if (fb && !made) {
      frameShape(ctx, fb.x, fb.y, fb.w, fb.h, uf, L.name, true)
    }
    if (fb && !made && M.hints !== false) {
      if (fb.x <= g.x && fb.y <= g.y && fb.x + fb.w >= g.x + g.w && fb.y + fb.h >= g.y + g.h) hintOutline(ctx, g.x, g.y, g.w, g.h, uf)
      // The sticker too, if it's down and wholly inside (Option D's three-people take: it's on the logo).
      if (st && ms >= st.released) {
        const c = stuckAt(st)
        if (wholly(fb, c, L.sticker.w, wl.h * z, wl.tilt)) {
          ctx.save()
          ctx.translate(c[0], c[1])
          ctx.rotate(wl.tilt)
          hintOutline(ctx, -L.sticker.w / 2, -(wl.h * z) / 2, L.sticker.w, wl.h * z, uf)
          ctx.restore()
        }
      }
    }

    if (st && ms >= st.released && mv && ms >= mv.beat.press) {
      // Being moved (and once moved): in their hand, held up, then down where they let go. It stays the
      // frame's child (clipped to it) until their pointer has been out of the frame for tldraw's
      // drag-and-drop lag (60 ms), then it's on the page, whole.
      const m = mv.beat
      const p = at(m.drag, ms)
      const c: P = [p[0] - m.held[0], p[1] - m.held[1]]
      const lift = ms < m.released ? OUT(win(ms, m.press, 160)) : 1 - OUT(win(ms, m.released, 320))
      const kept = !!fb && made && wholly(fb, stuckAt(st), L.sticker.w, wl.h * z, wl.tilt) && M.frame!.release > st.released
      const inside = (q: P) => !!fb && q[0] > fb.x && q[0] < fb.x + fb.w && q[1] > fb.y && q[1] < fb.y + fb.h
      const out = !inside(p) && !inside(at(m.drag, ms - 60))
      inFrame(ctx, () => wl.draw(ctx, c[0], c[1], z * lerp(1, 1.035, lift), lift), kept && !out)
      if (ms < m.deselect) {
        const sh = wl.h * z
        theirSelection(ctx, { x: c[0] - L.sticker.w / 2, y: c[1] - sh / 2, w: L.sticker.w, h: sh }, S, mv.by.color, wl.tilt)
      }
    } else if (st && ms >= st.released) {
      const h = at(st.drop, Infinity)
      const lift = 1 - OUT(win(ms, st.released, 320))
      const c: P = [h[0] - st.held[0], h[1] - st.held[1]]
      wl.draw(ctx, c[0], c[1], z * lerp(1, 1.035, lift), lift)
      if (ms < st.deselect) {
        const sh = wl.h * z
        theirSelection(ctx, { x: c[0] - L.sticker.w / 2, y: c[1] - sh / 2, w: L.sticker.w, h: sh }, S, M.sticker!.by.color, wl.tilt)
      }
    }

    if (M.shapes) M.shapes(ctx, ms, made && fb ? fb : null)

    // The frame, selected, from when they let go until they deselect: tldraw's selection, over the shapes.
    if (made && fb && ms < M.frame!.esc) selectionBox(ctx, fb.x, fb.y, fb.w, fb.h, uf)

    for (const p of M.people) if (inLayer(p, ms, false)) drawPlayer(ctx, p, ms, S, view.pan)
  }))
}

/**
 * Over the interface, at `ms` (draw it after the toolbar): the sticker in hand, then whoever works over
 * the interface. Brought from the dock, the sticker comes up out of the toolbar, growing from the image
 * button's size; brought from outside, it's whole in their hand already. Once their pointer has been
 * over the frame for tldraw's drag-and-drop lag (60 ms, DragAndDropManager), the frame takes it in and
 * clips it: it slides into the frame across its edge (and out again as they carry on to the corner).
 */
export function drawOver(ctx: Ctx, M: Making, ms: number, view: View = {}) {
  const { L } = M
  const st = M.sticker?.beat
  const holding = !!st && ms >= st.dropAt && ms < st.released
  const anyone = M.people.some((p) => inLayer(p, ms, true) && where(p.part, ms, L.S))
  if (!holding && !anyone) return
  // In tldraw's window, like everyone else (Snap open: she comes in from the right as it reaches her).
  onScreen(ctx, L, () => through(ctx, view, () => {
    if (st && holding) {
      const fb = M.frame ? frameAt(M.frame, ms) : null
      const made = fb !== null && ms >= M.frame!.release
      const grow = st.from === 'dock' ? OUT(win(ms, st.dropAt, 200)) : 1
      const h = at(st.drop, ms)
      const kk = lerp(0.12, 1, grow)
      const over = (q: P) => !!fb && q[0] > fb.x && q[0] < fb.x + fb.w && q[1] > fb.y && q[1] < fb.y + fb.h
      const taken = made && fb && over(h) && over(at(st.drop, ms - 60))
      ctx.save()
      if (taken && fb) {
        ctx.beginPath()
        ctx.rect(fb.x, fb.y, fb.w, fb.h)
        ctx.clip()
      }
      L.welcome.draw(ctx, h[0] - st.held[0] * kk, h[1] - st.held[1] * kk, L.z * 1.035 * kk, 1)
      ctx.restore()
    }
    for (const p of M.people) if (inLayer(p, ms, true)) drawPlayer(ctx, p, ms, L.S, view.pan)
  }))
}
