import { clamp, toolCentre, TOOL, uiScale, type Box, type Ctx, type Env } from './kit'
import { aim, at, drift, press, type AimOptions, type Move, type P } from './hand'
import { tldrawUse } from './brands'
import { HOLD, SETTLE, ST, stickerSize } from './directions/split-pull'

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
  /** The screen. */
  W: number
  H: number
  /** A pixel at 1080p, and the screen's short side. */
  u: number
  m: number
  land: boolean
  /** tldraw's interface once its window is the screen, and its toolbar (`dock` times that). */
  uf: number
  ud: number
  /** The toolbar's bottom edge once it has settled. */
  dockBottom: number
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
  /** Where people rest, by what they did, whoever they are: whoever made the frame (under the left of the
   * logo), whoever stuck the sticker (just under it), and someone watching (by the logo's top right). And
   * the size of a cursor's name tag. */
  rests: { frame: P; sticker: P; watch: P }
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

  // Where the people rest. Whoever stuck the sticker, just under it. Whoever made the frame, under the
  // left of the logo (her frame 6), clear of the sticker; where the sticker leaves no room beside it
  // (the square's frame is narrow, so the sticker spans most of it), just under the frame's bottom-left
  // corner instead. Someone watching, by the logo's top right (her frame 5: Noor, there as tldraw opens).
  const tag = { w: 64 * S, h: 41 * S }
  const stuck: P = [sx - sw / 2 + sw * 0.68, sy + bh / 2 + 2 * S]
  const stL = sx - hx
  const stT = sy - hy
  let made: P = [logo.x + lw * 0.18, logo.y + lh + pb * 0.3]
  if (made[0] + tag.w > stL - 0.01 * m && made[1] + tag.h > stT - 0.01 * m && made[1] < sy + hy) {
    const x = stL - 0.01 * m - tag.w
    made = x >= frame.x + 0.02 * m ? [Math.min(made[0], x), made[1]] : [made[0], frame.y + frame.h + 0.02 * m]
  }
  const watch: P = [W / 2 + lw * 0.28, logo.y - 42 * S]
  const dockBottom = H - 8 * ud

  return { W, H, u, m, land, uf, ud, dockBottom, S, z, lw, lh, logo, frame, name, sticker: { x: sx, y: sy, w: sw, h: sh, hx, hy, bh }, rests: { frame: made, sticker: stuck, watch }, tag }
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
}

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
}

/**
 * A person, crew member `i`, appearing at `start` at time `from` and doing `beats` in order. They rest
 * (drifting) from when they appear to their first beat, and between beats.
 */
export function person(i: number, start: P, from: number, ...beats: Beat[]): Part {
  const moves: Move[] = []
  const presses: number[] = []
  const spells = [{ since: from, until: beats.length ? beats[0].begins : Infinity }]
  let until = Infinity
  beats.forEach((b, j) => {
    moves.push(...b.moves)
    presses.push(...b.presses)
    spells.push({ since: b.rests, until: j + 1 < beats.length ? beats[j + 1].begins : Infinity })
    if (b.gone !== undefined) until = b.gone
  })
  return { i, start, from, until, moves, presses, drift: spells }
}

/** Where a person's pointer is at `ms` (null while they're not on the screen): on the move under way, or
 * the last one done, drifting when at rest. `S` is the cursors' size. */
export function where(part: Part, ms: number, S: number): P | null {
  if (ms < part.from || ms >= part.until) return null
  let p: P = part.start
  for (let j = part.moves.length - 1; j >= 0; j--) {
    if (ms >= part.moves[j].t0) {
      p = at(part.moves[j], ms)
      break
    }
  }
  for (const s of part.drift) {
    if (ms >= s.since && ms < s.until) {
      const d = drift(ms, s.since, part.i, S)
      return [p[0] + d[0], p[1] + d[1]]
    }
  }
  return p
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
 * corner (a rough box, not a precise target), let go, step off to `rest` and deselect.
 */
export function makeFrame(L: Layout, t: number, rest: P = L.rests.frame): FrameBeat {
  const box = L.frame
  const corner: P = [box.x, box.y]
  const far: P = [box.x + box.w, box.y + box.h]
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
export function bringSticker(L: Layout, o: { from: 'dock' | 'outside'; enter: P; t: number; rest?: P }): StickerBeat {
  const { u, ud, S } = L
  const box = L.frame
  const { x: objX, y: objMid, w: objW, bh: objH } = L.sticker
  // Where she holds it: left of its middle, low, and always so her pointer lets go below the frame's
  // bottom edge, where tldraw leaves it on the page instead of putting it in the frame.
  const held: P = [-objW * 0.3, Math.max(L.sticker.h * 0.22, box.y + box.h + 8 * u - objMid)]
  const dropTo: P = [objX + held[0], objMid + held[1]]
  // The drag bows in, away from the screen's edge (the corner is near it in 9:16).
  const dropOpts: AimOptions = { width: objH, drag: true, short: -0.03, side: -0.015, bow: -0.06 }
  let reach: Move | null = null
  let pressAt = o.t
  let dropAt = o.t
  let grab = o.enter
  if (o.from === 'dock') {
    const btn = toolCentre(L.W / 2, L.dockBottom, ud, TOOL.image)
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

/** Coming in from `enter` (off the screen) to `to`, at `t`, and resting there. */
export function arrive(L: Layout, enter: P, to: P, t: number): Beat {
  const m = aim(enter, to, t, { width: 40 * L.S, short: 0.05 })
  return { begins: t, moves: [m], presses: [], rests: m.t1 + 300 }
}

/** Leaving, at `t`, from where they rest (`from`) to `exit`, off the screen. */
export function leave(L: Layout, from: P, exit: P, t: number): Beat {
  const m = aim(from, exit, t, { width: 80 * L.S, short: 0 })
  return { begins: t, moves: [m], presses: [], rests: Infinity, gone: m.t1 }
}
