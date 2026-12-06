import { clamp, uiScale, type Box, type Ctx, type Env } from './kit'
import { type P } from './hand'
import { tldrawUse } from './brands'
import { ST, stickerSize } from './directions/split-pull'

/*
 * The making: the one scene every film in Final shares (Sakshi, 6 Dec: "one shared making scene,
 * four films"). Their logo on tldraw's canvas, a frame dragged round it and named for what they use
 * tldraw for, "Welcome to tldraw" stuck over the frame's corner, and the people who make it. The
 * films differ only in how they come in and how they go out.
 *
 * It moves here from Snap open in three steps, each one leaving Snap open pixel for pixel as it was:
 * 2b the layout (this: where everything sits), 2c the people and their beats, 2d the drawing.
 */

/* ---------------------------------------------------------------- the logo's size */

/** Google's wordmark, its inked box (2031 x 670 when the file is drawn 2048 wide): the shape every logo's height is set by. */
const GOOGLE = 3.03
/** Every sample logo used to come out this wide (of the half screen): the size she liked, Replit 532 px at 1920. */
const WIDTH0 = 0.555

/**
 * Her rule (6 Dec): "the height of every logo can stay fixed unless there is a very tiny logo, in which
 * case you can adjust", and Walter P Moore keeps the size she liked (at Google's height it would look tiny).
 *
 * Measured in the old fit: every sample hit the same width cap, so they were all as wide as each other and
 * a long logo (Playground, 5.2 to 1) came out barely half as tall as a short one (Walter P Moore, 2.9 to 1).
 * Now, by its shape r (width over height), with Google's (3.03) as the line:
 * - Longer than Google: it keeps Google's height and grows wider (`long` = 1, her rule). Below 1 it's Nick
 *   Sherman's proportional sizing, width = base x r^s: 0.5 is "same area", where a long logo gets a bit shorter.
 * - Shorter than Google (stacked, or an icon over words, like Walter P Moore): same area as Google, so it
 *   comes out a little taller rather than tiny, as before.
 * - Only when it would push the frame past the screen does it shrink (9:16 is the narrow one), and never taller
 *   than 40% of its half of the screen.
 */
export function logoSize(r: number, half: { w: number; h: number }, maxW: number, long: number): { w: number; h: number } {
  const w0 = WIDTH0 * half.w
  const w = r >= GOOGLE ? w0 * Math.pow(r / GOOGLE, long) : w0 * Math.sqrt(r / GOOGLE)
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
  /** Long logos: 1 keeps Google's height (her rule), 0.5 is the same area. */
  long: number
}

export type Layout = {
  /** A pixel at 1080p, and the screen's short side. */
  u: number
  m: number
  land: boolean
  /** tldraw's interface once its window is the screen, and its toolbar (`dock` times that). */
  uf: number
  ud: number
  /** The cursors' size, and the canvas zoom for the sticker and the frame's lines. */
  S: number
  z: number
  /** Their logo, on the canvas, and the frame round it with its name. */
  lw: number
  lh: number
  logo: Box
  frame: Box
  name: string
  /** "Welcome to tldraw" once it's stuck: its centre (x, y), its size w x h upright at the canvas zoom,
   * how far it reaches from its centre once tilted (hx, hy), and its box with the tilt (bw x bh). */
  sticker: { x: number; y: number; w: number; h: number; hx: number; hy: number; bh: number }
  /** Where each person rests once their part is done (Noor never moves), and the size of a cursor's name tag. */
  rests: { kofi: P; mei: P; noor: P }
  tag: { w: number; h: number }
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
  const u = Math.min(W, H) / 1080
  const land = W >= H
  const uf = uiScale(W, u)
  const ud = uf * o.dock
  const m = Math.min(W, H)
  const S = 1.4 * u // the cursors, as her frame has them
  const z = (land ? 0.95 : 1.2) * u

  // The logo (her note, 6 Dec: "for Playground the logo is becoming smaller, we don't want that";
  // make the frame wider, not taller). Every logo gets Google's height; a longer one keeps it and
  // grows wider, and the frame widens with it.
  const half = land ? { w: W / 2, h: H } : { w: W, h: H / 2 }
  const sidesMin = 0.06 * m // the frame's side padding never goes below this; past it the logo shrinks
  const { w: lw, h: lh } = env.logo ? logoSize(env.logo.width / env.logo.height, half, W * 0.86 - 2 * sidesMin, o.long) : { w: 0, h: 0 }

  // The sticker, stuck: upright size at the canvas zoom, and its reach from its centre, tilted.
  const st = stickerSize(ctx)
  const sw = st.w * z
  const sh = st.h * z
  const bh = st.h * z + sw * Math.abs(Math.sin(ST.tilt))
  const hx = (sw / 2) * Math.cos(ST.tilt) + (sh / 2) * Math.abs(Math.sin(ST.tilt))
  const hy = (sw / 2) * Math.abs(Math.sin(ST.tilt)) + (sh / 2) * Math.cos(ST.tilt)
  const over = 0.5 * hx // the sticker's centre this far in from the frame's right edge (a quarter of its width)
  const up = 0.1 * hy // and this far above its bottom edge (5% of its height)
  const edge = 0.03 * m // its tilted corners stay this far inside the screen
  const gap = 0.025 * m // and clear the logo by this much

  // The frame.
  const topUI = o.topBar * uf + 28 * uf // the interface along the top, and the frame's name above the frame
  const trayTop = H - (8 + 48 + 42) * ud
  const floor = trayTop - 16 * ud // the frame's bottom edge clears the toolbar's tray
  let pl = 0.169 * m
  let pt = 0.178 * m
  const room = W * 0.86 - lw
  if (2 * pl > room) pl = Math.max(sidesMin, room / 2)
  const pbMin = hy + up + gap
  let pb = Math.max(pt, pbMin)
  const avail = floor - topUI - 30 * u
  if (pt + lh + pb > avail) {
    // Too tall: the top padding gives first (down to 30% of hers), then the bottom (down to clear the sticker).
    pt = Math.max(0.3 * pt, avail - lh - pb)
    pb = Math.max(pbMin, avail - lh - pt)
  }
  const fh = pt + lh + pb
  const fy = clamp((topUI + floor) / 2 - fh / 2, topUI + 30 * u, floor - fh)
  const logo: Box = { x: W / 2 - lw / 2, y: fy + pt, w: lw, h: lh }
  const frame: Box = { x: logo.x - pl, y: fy, w: lw + 2 * pl, h: fh }
  // The sticker's centre, over the frame's lower-right corner (and never off the screen).
  const sx = Math.min(frame.x + frame.w - over, W - edge - hx)
  const sy = frame.y + frame.h - up
  // The name: what this customer uses tldraw for (brands.ts, each with a source), or the lab's field.
  const name = env.frame ?? tldrawUse(env.name)

  // Where the people rest. Mei just under the sticker she stuck. Kofi under the left of the logo (her
  // frame 6), clear of the sticker; where the sticker leaves him no room beside it (the square's frame
  // is narrow, so the sticker spans most of it), just under the frame's bottom-left corner instead.
  // Noor by the logo's top right, where she is when tldraw first opens (her frame 5).
  const tag = { w: 64 * S, h: 41 * S }
  const mei: P = [sx - sw / 2 + sw * 0.68, sy + bh / 2 + 2 * S]
  const stL = sx - hx
  const stT = sy - hy
  let kofi: P = [logo.x + lw * 0.18, logo.y + lh + pb * 0.3]
  if (kofi[0] + tag.w > stL - 0.01 * m && kofi[1] + tag.h > stT - 0.01 * m && kofi[1] < sy + hy) {
    const x = stL - 0.01 * m - tag.w
    kofi = x >= frame.x + 0.02 * m ? [Math.min(kofi[0], x), kofi[1]] : [kofi[0], frame.y + frame.h + 0.02 * m]
  }
  const noor: P = [W / 2 + lw * 0.28, logo.y - 42 * S]

  return { u, m, land, uf, ud, S, z, lw, lh, logo, frame, name, sticker: { x: sx, y: sy, w: sw, h: sh, hx, hy, bh }, rests: { kofi, mei, noor }, tag }
}
