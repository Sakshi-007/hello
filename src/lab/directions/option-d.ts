import { clamp, hexToRgb, lerp, madeWith, roundRect, stylePanel, STYLE_PANEL_H, STYLE_PANEL_W, TL, toolbar, TOOL, type Box, type Ctx, type Direction, type Env } from '../kit'
import { aim, at, type Move, type P } from '../hand'
import { brandColour } from '../brands'
import { arrive, bringSticker, drawCanvas, drawOver, drawPlayer, frameAt, layout, makeFrame, moveSticker, outside, person, wave, type Beat, type FrameBeat, type Layout, type Making, type Player, type Who, type WelcomeArt, wholly } from '../making'
import { bakeFor, type Sticker } from '../../stickers/scene'
import { drawSticker, type Baked } from '../../stickers/bake'
import type { Look } from '../../stickers/designs'
import { OUT } from './notes'
import { crew } from './split'
import { HOLD, logoOne, SETTLE, theirSelection } from './split-pull'
import { BROWSER, browserBar, crossing, drawer, semicolonPath, spring, topBar, zoomTab } from './snap'

/*
 * Option D, "tidy grid that reflows": Sakshi's own option (her Figma, 6 Dec, Frame 7's bottom row;
 * peel drafted it as grid option C and she kept it). Task 5.
 *
 *   0.0 s  tldraw's mark, 106 px, on black (Snap open's first frame).
 *   0.4 s  the partner's square comes out from behind it, in their colour with their whole wordmark on
 *          it in white, the two touching corner to corner, the pair centred together.
 *   0.8 s  2 x 2: the two part by an even 24 px gutter, and two sticker tiles pop into the gaps: the
 *          Select tool on sticky yellow, "Build on top" on the canvas grey (peel's stickers).
 *   1.6 s  3 x 2 at 200 px: a photo joins (her land-06, a stand-in: see PHOTO), and the partner's tile
 *          stretches to 2 x 1.
 *   2.6 s  the partner's tile moves to the middle and becomes the canvas (16:9, 620 px, corners 20),
 *          two tiles each side, their wordmark sliding to where the canvas will show it. One cursor
 *          (Mei) carries "Welcome to tldraw" in across their colour; as she lets go it cuts (one frame,
 *          no transition) to tldraw's canvas with their logo black. No frame, no interface yet (her story).
 *   4.6 s  Mei's click as she steps off sets off the zoom: the canvas scales up to the full screen
 *          ("they were on a canvas all this time"), the tiles ride off past the edges, tldraw.com's
 *          interface comes in on the window's edges and the toolbar comes up. Then more people come in
 *          (her story; what they do is my liberty, three takes as the variants):
 *            0  a frame round it: Kofi drags a tldraw frame round the logo, under the sticker already on
 *               its corner; Noor arrives and waves as it's made.
 *            1  more stickers: Kofi and Noor bring in the grid's two stickers (the Select tool, "Build on
 *               top") and stick them just above the logo.
 *            2  everyone says hi: Kofi and Noor arrive and wave, and Mei waves back.
 *   Her times are when her frames show, so each reflow starts early enough to have landed by then.
 *   end    it snaps straight back to the mark, and loops.
 *
 * Motion (her rule, 6 Dec: always moving, smooth, "like butter", squares out of squares): every reflow
 * is one spring on every tile together, each tile a beat after the last (a cascade), so tiles hand over
 * rather than queue; new tiles pop in from 70% size with no overshoot, as in the Config film; the
 * partner's square comes OUT of the mark (it starts hidden behind it); the partner's tile morphs into
 * the canvas's place (size, corners) and cuts to it (colours). Under it all the grid drifts in by 5% over the first 4.6 s, so
 * the holds between beats never stand still. The zoom is Snap open's snap (spring, response 650 ms,
 * bounce 0.2), geometric so its speed reads even; the canvas inside zooms less than the window, so
 * more of it comes into view as it grows. The close is the same spring backwards (response 700),
 * the canvas whitening into the mark as it lands; its last ~2% of overshoot plays at the start of the
 * next loop, so the seam is a landing, not a stop.
 *
 * Sizes are her frames' (1920 x 1080) in 1080p pixels. In 9:16 the whole grid is turned a quarter
 * (rows for columns), and the canvas is the screen's shape in every format, so it zooms to fill it.
 */

const LOOP = 8000
/** The three-people take is longer (her note, 7 Dec: "it feels too rushed"): a 1 s stay once the last
 * sticker is down, before the close, everyone at rest on it (their hands drift). Her sum was 8 + 1 = 9 s,
 * but the same note took out tldraw's blue "it will go in" outlines and had Noor's part (Ines, in her
 * seed) move the sticker that much sooner, so everyone's last click (now Kofi's part) comes ~0.34 s
 * earlier: 8.7 s gives the stay she asked for, 1 s longer than before. She may try 10 s next. */
const LOOP_THREE = 8700
/** Variant 4 is the same take at her own 9 s (her ask, 7 Dec: "try 9 seconds as well"), a 1.3 s stay. */
const loopOf = (v: number) => (v === 3 ? LOOP_THREE : v === 4 ? 9000 : LOOP)
/** Her beats are the times her frames show (0.4, 0.8, 1.6, 2.6 s), so each reflow starts early enough
 * to have landed (90% there) by then. */
const LEGS = [190, 560, 1340, 2280]
/** Each reflow's spring: quick, a soft landing (bounce 0.12, ~0.5% overshoot). The last one moves most. */
const LEG_RESPONSE = [450, 500, 550, 650]
const LEG_BOUNCE = 0.12
/** The zoom to full screen (her 4.6 s), Snap open's snap open. It starts on Mei's click as she steps
 * off the sticker (so it lands at about her 4.6 s): she sets off as soon as the logo is on the canvas,
 * or later, so the click comes about here. */
const ZOOM_BY = 4350
const OPEN = 650
/** The close onto the mark: lands (first crossing) as the loop comes round. */
const RC = 700
const closeOf = (v: number) => loopOf(v) - crossing(RC)
/** The grid drifts in this much until the zoom. */
const PUSH = 0.05
/** Each tile moves this long after the one before it (the cascade), in this order. */
const LAG: Record<Id, number> = { partner: 0, mark: 0, select: 45, build: 90, photo: 135 }
const GUT = 24

const WHITE = '#ffffff'
const BLACK = '#000000'
const YELLOW = '#fce19c' // tldraw's sticky note, her Select tile
/** A black brand's tile (Runway): a black square on black would vanish. My call; open for her. */
const DARK = '#2e2e2e'

/* ---------------------------------------------------------------- the photo */

/**
 * Her photo tile: land-06, from her Figma layer (58:497), a Pinterest/Cosmos reference she keeps for this
 * trial film only ("it's not going to be launched"; she'll tell tldraw). It lives in the git-ignored
 * public/lab-local/ because the repo goes public; without it the tile is plain.
 */
const PHOTO_URL = '/lab-local/option-d-photo.jpg'
let photo: HTMLImageElement | null = null
let photoLoad: Promise<void> | null = null
export function photoReady(): Promise<void> {
  if (!photoLoad)
    photoLoad = new Promise((res) => {
      if (typeof Image === 'undefined') return res()
      const i = new Image()
      i.onload = () => {
        photo = i
        res()
      }
      i.onerror = () => res()
      i.src = PHOTO_URL
    })
  return photoLoad
}

/* ---------------------------------------------------------------- peel's stickers */

const LOOK: Look = { face: 'plex', material: 'digital' }
const SELECT: Sticker = { id: 'd-select', design: 'pointer', rot: 0, seed: 3 }
const BUILD: Sticker = { id: 'd-build', word: 0, design: 'note', rot: 0, seed: 5 }
const BUILD_TEXT = 'Build on top'
const LIGHT = { band: 0, dir: [0.6, 0.8] as [number, number] }

/**
 * "Welcome to tldraw" on the making: peel's arrow sticker in Shantell Sans (her pick, 6 Dec night: "a good
 * time to add these stickers"), for every variant. Her frames have it about half as wide as Google's
 * wordmark; it's sized by Google's, not by each logo, so a long logo doesn't get a bigger sticker.
 */
const WELCOME: Sticker = { id: 'd-welcome', word: 1, design: 'arrow', rot: 0, seed: 111 }
const WELCOME_LOOK: Look = { face: 'shantell', material: 'digital' }
const WELCOME_TEXT = 'Welcome to tldraw'
/** Both of peel's stickers on the making are this wide, of Google's wordmark (her frames: 0.52). */
const STICK_W = 0.52
/** Turned clockwise a little, as in her frames; the third sticker the other way, so the two balance. */
const TILT = 0.12

const peelWelcome: WelcomeArt = (_ctx, { z, google, u }) => {
  const x = { b: bakeFor(WELCOME, WELCOME_TEXT, WELCOME_LOOK, 2 * u), k: 2 * u }
  const w = (STICK_W * google) / z
  return {
    w,
    h: (w * cutH(x)) / cutW(x),
    tilt: TILT,
    draw: (ctx, cx, cy, k, lift) => {
      const scale = (k * w) / cutW(x)
      drawSticker(ctx, x.b, { x: cx, y: cy, rot: TILT, scale, lift, opacity: 1 }, LIGHT, u * Math.min(1, scale * 2))
    },
  }
}

/** The third sticker (her right frame): peel's "drawn and selected" scribble, from the sheet's extras. */
const SCRIBBLE: Sticker = { id: 's3-scribble', design: 'scribble', rot: 0, seed: 203 }

/** A sticker baked once per output size (sharp to ~2x its tile), drawn at any size by scaling. */
function baked(s: Sticker, u: number): { b: Baked; k: number } {
  const k = 2 * u
  return { b: bakeFor(s, s.word === undefined ? '' : BUILD_TEXT, LOOK, k), k }
}
/** Its die-cut's width at scale 1 (the bake pads 3 units round the cut). */
const cutW = (x: { b: Baked; k: number }) => x.b.w - 6 * x.k
const cutH = (x: { b: Baked; k: number }) => x.b.h - 6 * x.k

function placeSticker(ctx: Ctx, x: { b: Baked; k: number }, cx: number, cy: number, w: number, rot: number, lift: number, u: number, opacity = 1) {
  const scale = w / cutW(x)
  drawSticker(ctx, x.b, { x: cx, y: cy, rot, scale, lift, opacity }, LIGHT, u * Math.min(1, scale * 2))
}

/* ---------------------------------------------------------------- the grid */

type Id = 'mark' | 'partner' | 'select' | 'build' | 'photo'
/** A tile: its centre (from the screen's centre), size, corners and opacity, in 1080p pixels. */
type St = { x: number; y: number; w: number; h: number; r: number; a: number }
const sq = (x: number, y: number, s: number, a = 1): St => ({ x, y, w: s, h: s, r: (8 / 106) * s, a })

/**
 * Her five frames as states of each tile (16:9; in 9:16 the plan is turned a quarter). Tiles that
 * haven't come in yet wait, see-through and at 70%, where they'll appear; the partner's square waits
 * behind the mark, a little smaller so it never peeks out.
 */
function states(cl: number, ch: number): Record<Id, St[]> {
  const t4 = (ch - GUT) / 2
  const sx = cl / 2 + GUT + t4 / 2
  const sy = t4 / 2 + GUT / 2
  return {
    mark: [sq(0, 0, 106), sq(-53, -53, 106), sq(-65, -65, 106), sq(-224, -112, 200), sq(-sx, -sy, t4)],
    partner: [sq(0, 0, 96), sq(53, 53, 106), sq(65, 65, 106), { x: 112, y: 112, w: 424, h: 200, r: 15, a: 1 }, { x: 0, y: 0, w: cl, h: ch, r: 20, a: 1 }],
    select: [sq(65, -65, 74, 0), sq(65, -65, 74, 0), sq(65, -65, 106), sq(0, -112, 200), sq(sx, -sy, t4)],
    build: [sq(-65, 65, 74, 0), sq(-65, 65, 74, 0), sq(-65, 65, 106), sq(-224, 112, 200), sq(sx, sy, t4)],
    photo: [sq(224, -112, 140, 0), sq(224, -112, 140, 0), sq(224, -112, 140, 0), sq(224, -112, 200), sq(-sx, sy, t4)],
  }
}

const KEYS: (keyof St)[] = ['x', 'y', 'w', 'h', 'r', 'a']

/** A tile at `ms` (before the zoom): every reflow added up, each from rest, so a new one can start before the last has landed. */
function tileAt(S: St[], id: Id, ms: number): St {
  const out = { ...S[0] }
  let dip = 1
  for (let i = 0; i < LEGS.length; i++) {
    const e = spring(ms - LEGS[i] - (i > 0 ? LAG[id] : 0), LEG_RESPONSE[i], LEG_BOUNCE)
    if (e === 0) continue
    for (const k of KEYS) out[k] += (S[i + 1][k] - S[i][k]) * e
    // Round the canvas (the last reflow) the tiles that cross over pass BEHIND it, and shrink a little on
    // the way, as things going under something do: up to a quarter for the longest trip.
    if (i === 3 && id !== 'partner') {
      const d = Math.hypot(S[4].x - S[3].x, S[4].y - S[3].y)
      dip = 1 - 0.25 * clamp(d / 600) * Math.sin(Math.PI * clamp(e))
    }
  }
  out.a = clamp(out.a)
  out.w *= dip
  out.h *= dip
  out.r *= dip
  return out
}

/* ---------------------------------------------------------------- the plan */

type Carry = Beat & { what: Sticker; drop: Move; held: P; to: P; rot: number; w: number; released: number; off: Move; deselect: number; by: Who; framed?: boolean }

/**
 * Carrying one of peel's stickers in from off the screen (variant 2): they come in holding it, drag it to
 * `to` (its centre), let go, step off to `rest` and click to deselect it. As bringSticker from outside.
 */
function carry(L: Layout, what: Sticker, by: Who, enter: P, to: P, w: number, rot: number, t: number, rest: P, held: P = [-w * 0.18, w * 0.3]): Carry {
  const dropTo: P = [to[0] + held[0], to[1] + held[1]]
  const drop = aim(enter, dropTo, t, { width: w, drag: true, short: -0.03, side: -0.015, bow: -0.06 })
  const released = drop.t1 + HOLD
  const off = aim(dropTo, rest, released + 140, { width: 40 * L.S, short: 0.04 })
  const deselect = off.t1 + SETTLE
  return { begins: t, moves: [drop, off], presses: [deselect], rests: off.t1 + 300, what, drop, held, to, rot, w, released, off, deselect, by }
}

export function plan(ctx: Ctx, W: number, H: number, env: Env) {
  // The making, laid out as tldraw.com fills the screen (Snap open's interface: the browser, tldraw.com's bar).
  const L = layout(ctx, W, H, env, { dock: 1, topBar: BROWSER.h + 46, long: 1, welcome: peelWelcome })
  const { u, m, S } = L
  const C: P = [W / 2, H / 2]
  const wide = W >= H
  const ratio = Math.max(W, H) / Math.min(W, H)
  // The canvas tile is the screen's shape: 620 along the long side (her 16:9 frame), or 420 across a square.
  const ch = ratio > 1.2 ? 620 / ratio : 420
  const cl = ch * ratio
  const ST = states(cl, ch)
  // 9:16: the plan turned a quarter (rows for columns).
  for (const id of Object.keys(ST) as Id[]) if (!wide) ST[id] = ST[id].map((s) => ({ ...s, x: s.y, y: s.x, w: s.h, h: s.w }))
  const canvasW = (wide ? cl : ch) * u
  const canvasH = (wide ? ch : cl) * u

  // Where Mei sticks "Welcome to tldraw": over the frame's corner (where the frame will be), or, in the
  // three-people take, on their logo (her left frame), for someone else to move to the corner later. On
  // the logo: its right edge in line with the logo's, its top over the logo's bottom by 15% of its height,
  // and always wholly inside the frame that will be drawn round them both.
  const v = env.variant
  const three = v === 3 || v === 4 // 4: the same take, a longer loop
  const fr = L.frame
  const lg = L.logo
  const { hx, hy } = L.sticker
  const e = 0.02 * m
  const pre: P = three
    ? [Math.min(Math.max(lg.x + lg.w - hx, lg.x + lg.w / 2), fr.x + fr.w - hx - e), Math.min(lg.y + lg.h + 0.7 * hy, fr.y + fr.h - hy - e)]
    : [L.sticker.x, L.sticker.y]

  // What the canvas tile shows: their logo and the sticker by it (no frame yet), at 72% of the tile,
  // centred on them (her 2.6 s frame has the logo about this big).
  const left = Math.min(lg.x, pre[0] - hx)
  const top = lg.y
  const right = Math.max(lg.x + lg.w, pre[0] + hx)
  const bot = Math.max(lg.y + lg.h, pre[1] + hy)
  const F: P = [(left + right) / 2, (top + bot) / 2]
  const c0 = Math.min((0.72 * canvasW) / (right - left), (0.72 * canvasH) / (bot - top))

  // Mei brings "Welcome to tldraw" in from outside the tile, on its right, once it has become the canvas,
  // timed so her click as she steps off it lands just before the zoom's latest start: the click sets it off.
  const who = crew(env)
  const seen = canvasW / (2 * c0) // half the tile's width, on the canvas
  const meiIn: P = [F[0] + seen + 40 * S, pre[1] + 0.35 * (canvasH / (2 * c0))]
  // In the three-people take she holds it by its right end (where the arrow points, her left frame), and
  // steps off to the left, under the logo, level with the sticker, clear of it: that's where she'll start
  // the frame from, once it's full screen.
  const sw = L.sticker.w
  const meiRest: P = [Math.min(lg.x + 0.1 * lg.w, pre[0] - hx - L.tag.w - 0.01 * m), pre[1]]
  const bring = (t: number) =>
    three ? bringSticker(L, { from: 'outside', enter: meiIn, t, to: pre, held: [0.38 * sw, 0.25 * L.sticker.h], rest: meiRest }) : bringSticker(L, { from: 'outside', enter: meiIn, t })
  const dry = bring(0)
  const T_MEI = Math.max(LEGS[3] + 520, ZOOM_BY - 50 - dry.deselect)
  const st = bring(T_MEI)
  const ZOOM = st.deselect + 50

  // The people once it's full screen: the variant.
  const people: Player[] = []
  const carries: Carry[] = []
  let frame: FrameBeat | undefined
  let moved: { beat: ReturnType<typeof moveSticker>; by: Who } | undefined
  let mei = person(1, meiIn, T_MEI, st)
  const T0 = ZOOM + 150 // the first one sets off as the zoom starts
  if (v === 0) {
    // A frame round it: Kofi comes in from the left to the frame's corner and drags it round the logo,
    // under the sticker Mei already put on its corner; Noor comes in from the top and waves as it's made.
    const corner: P = [fr.x, fr.y]
    const kIn = outside(L, 'left', wide ? 0.32 : 0.28)
    const a = arrive(L, kIn, corner, T0)
    frame = makeFrame(L, a.moves[0].t1 + SETTLE + 40)
    const kofi = person(0, kIn, T0, a, frame)
    const nIn = outside(L, 'top', 0.72)
    const n = arrive(L, nIn, L.rests.watch, T0 + 350)
    const noor = person(2, nIn, T0 + 350, n, wave(frame.release + 140))
    people.push({ part: kofi, who: who[0], become: () => 1 }, { part: noor, who: who[2] })
  } else if (v === 1) {
    // More stickers: Kofi brings the Select tool in from the left, to the logo's top left; Noor brings
    // "Build on top" in from the top right, by the logo's top right. The same two as the grid's tiles.
    const lg = L.logo
    const sw = 0.12 * m
    const nw = 0.15 * m
    // Both sit just above the logo, clear of it (it's theirs: nothing covers it), and below tldraw.com's bars.
    const aTo: P = [Math.max(lg.x + 0.02 * m, sw / 2 + 0.04 * m), Math.max(lg.y - sw * 0.5, 130 * L.uf + sw / 2)]
    const bTo: P = [Math.min(lg.x + lg.w - 0.04 * m, W - nw / 2 - 0.04 * m), Math.max(lg.y - nw * 0.52, 130 * L.uf + nw / 2)]
    // Each rests beside their sticker, off the logo: Kofi to its left, Noor to its right (or left, at the screen's edge).
    const kRest: P = [Math.max(0.03 * m, aTo[0] - sw * 0.5 - L.tag.w - 0.01 * m), aTo[1] - sw * 0.1]
    const nRight = bTo[0] + nw * 0.55
    const nRest: P = [nRight + L.tag.w < W - 0.03 * m ? nRight : bTo[0] - nw * 0.55 - L.tag.w, bTo[1] - nw * 0.15]
    const kIn = outside(L, 'left', wide ? 0.22 : 0.2)
    const ka = carry(L, SELECT, who[0], kIn, aTo, sw, -0.13, T0 + 250, kRest)
    const nIn = outside(L, 'top', 0.85)
    const nb = carry(L, BUILD, who[2], nIn, bTo, nw, 0.09, T0 + 1150, nRest)
    carries.push(ka, nb)
    const holding = (c: Carry) => (ms: number) => ms >= c.begins && ms < c.released
    people.push({ part: person(0, kIn, T0 + 250, ka), who: who[0], away: holding(ka) }, { part: person(2, nIn, T0 + 1150, nb), who: who[2], away: holding(nb) })
  } else if (three) {
    // Three people, three things (her note, 6 Dec night: "simple"). Mei, who stuck the welcome on the logo,
    // draws the frame round them both, up from its bottom-left corner, and ends at its top right. Noor,
    // waiting on the sticker, moves it out to the frame's corner as soon as the frame is made (it's the
    // frame's child till her pointer leaves the frame). Kofi brings a third sticker, peel's scribble, into
    // the frame's top left as she does.
    const corner: P = [fr.x, fr.y + fr.h]
    const a = arrive(L, meiRest, corner, T0)
    // Mei rests just off the frame's top-right corner (her right frame), unless she and her name tag would
    // go under tldraw's style panel or off the screen (1:1 and 9:16): then just inside the corner.
    const panel: Box = { x: W - (8 + STYLE_PANEL_W) * L.uf, y: 88 * L.uf, w: (8 + STYLE_PANEL_W) * L.uf, h: STYLE_PANEL_H * L.uf }
    const out: P = [fr.x + fr.w + 6 * S, fr.y + 6 * S]
    const clear = 0.01 * m
    const hits = out[0] + L.tag.w + clear > panel.x && out[1] < panel.y + panel.h + clear
    const top: P = hits || out[0] + L.tag.w > W - 0.02 * m ? [fr.x + fr.w - 6 * S - L.tag.w, fr.y + 6 * S] : out
    frame = makeFrame(L, a.moves[0].t1 + SETTLE + 40, top, 'bottom-left')
    mei = person(1, meiIn, T_MEI, st, a, frame)

    // Noor: in from the right to her grip on the sticker (right of its middle, low), so her pointer lets
    // go outside the frame, below and right of its corner, where tldraw puts it back on the page. She
    // rests just off its lower-right corner, or just under it where that's off the screen.
    const to: P = [L.sticker.x, L.sticker.y]
    const held: P = [0.3 * sw, 0.33 * L.sticker.h]
    const grip: P = [pre[0] + held[0], pre[1] + held[1]]
    const nIn = outside(L, 'right', wide ? 0.72 : 0.62)
    const na = arrive(L, nIn, grip, T0 + 250)
    const nRest: P = to[0] + hx + L.tag.w < W - 0.02 * m ? [to[0] + hx, to[1] + hy] : L.rests.sticker
    // She grabs it as soon as the frame Mei is drawing has it wholly inside (her note, 7 Dec: her red
    // selection where tldraw's blue "it will go in" outline used to come, and the move straight after,
    // not once the frame is let go): her pointer is over the frame as she picks it up, so it's on the
    // page above the frame once she lets go outside it, at the corner.
    const sh = L.welcome.h * L.z
    let grab = frame.release
    for (let t = frame.drag.t0; t < frame.release; t += 10) {
      const fb = frameAt(frame, t)
      if (fb && wholly(fb, pre, sw, sh, L.welcome.tilt)) {
        grab = t
        break
      }
    }
    const mv = moveSticker(L, { from: pre, to, held, t: Math.max(grab, na.moves[0].t1 + SETTLE), rest: nRest })
    const noor = person(2, nIn, T0 + 250, na, mv)

    // Kofi: the scribble, as wide as the welcome and turned the other way, inside the frame's top left:
    // centred in the band between the frame's top and the logo's, and as far in from the frame's left as
    // from its top. Smaller only if that band is too tight for it. He holds it left of its middle, so he
    // lets go inside the frame (it becomes the frame's), and rests just off its lower-left corner.
    const sx = baked(SCRIBBLE, L.u)
    const ar = cutH(sx) / cutW(sx)
    const rot = -TILT
    const reach = (w: number) => ({ x: (w / 2) * Math.cos(rot) + ((w * ar) / 2) * Math.abs(Math.sin(rot)), y: (w / 2) * Math.abs(Math.sin(rot)) + ((w * ar) / 2) * Math.cos(rot) })
    const band = lg.y - fr.y
    const gapMin = 0.012 * m
    const w2 = Math.min(sw, (sw * (band - 2 * gapMin)) / (2 * reach(sw).y))
    const r2 = reach(w2)
    const gap = (band - 2 * r2.y) / 2
    const sc: P = [fr.x + gap + r2.x, fr.y + gap + r2.y]
    const kHeld: P = [-0.3 * w2, 0.06 * w2]
    const kRest: P = [sc[0] - r2.x, sc[1] + r2.y]
    const kIn = outside(L, 'left', (sc[1] + kHeld[1]) / H - 0.06)
    const kDry = carry(L, SCRIBBLE, who[0], kIn, sc, w2, rot, 0, kRest, kHeld)
    const kT = frame.release + 450 - kDry.released
    const kc = { ...carry(L, SCRIBBLE, who[0], kIn, sc, w2, rot, kT, kRest, kHeld), framed: true }
    carries.push(kc)
    people.push(
      { part: noor, who: who[2] },
      { part: person(0, kIn, kT, kc), who: who[0], away: (ms: number) => ms >= kc.begins && ms < kc.released },
    )
    moved = { beat: mv, by: who[2] }
  } else {
    // Everyone says hi: Kofi and Noor come in from the left and the top and wave at the logo; Mei waves back.
    const kIn = outside(L, 'left', wide ? 0.3 : 0.26)
    const a = arrive(L, kIn, L.rests.frame, T0)
    const nIn = outside(L, 'top', 0.7)
    const n = arrive(L, nIn, L.rests.watch, T0 + 300)
    const kw = a.rests + 60
    const nw = n.rests + 40
    people.push({ part: person(0, kIn, T0, a, wave(kw)), who: who[0] }, { part: person(2, nIn, T0 + 300, n, wave(nw)), who: who[2] })
    mei = person(1, meiIn, T_MEI, st, wave(Math.max(st.rests, nw + 260)))
  }
  people.unshift({ part: mei, who: who[1] })
  // The third sticker, once it's down: the frame's child (clipped to it), in Kofi's selection till his click.
  const shapes = (c: Ctx, ms: number, f: Box | null) => {
    for (const k of carries) {
      if (!k.framed || ms < k.released) continue
      const lift = 1 - OUT(clamp((ms - k.released) / 320))
      c.save()
      if (f) {
        c.beginPath()
        c.rect(f.x, f.y, f.w, f.h)
        c.clip()
      }
      placeSticker(c, baked(k.what, L.u), k.to[0], k.to[1], k.w * lerp(1, 1.035, lift), k.rot, lift, L.u)
      c.restore()
      if (ms < k.deselect) {
        const x = baked(k.what, L.u)
        const h = cutH(x) * (k.w / cutW(x))
        theirSelection(c, { x: k.to[0] - k.w / 2, y: k.to[1] - h / 2, w: k.w, h }, L.S, k.by.color, k.rot)
      }
    }
  }
  const M: Making = { L, frame, sticker: { beat: st, by: who[1], moved }, people, shapes, hints: !three }
  // The cut (her note, 6 Dec night): their wordmark, white on their colour, stays in their tile until
  // "Welcome to tldraw" is stuck on; then, in one frame, it's tldraw's canvas with their logo black. No
  // transition. Mei carries the sticker in across their colour and the cut is her letting go: the cut
  // has a cause on screen. (First try: the cut as she came in, at 2.8 s, while the tile was still
  // settling and only a sliver of the sticker showed, which didn't read.)
  const CUT = st.released
  return { L, u, m, S, C, wide, ST, canvasW, canvasH, F, c0, M, carries, who, ZOOM, CUT }
}

type Plan = ReturnType<typeof plan>

/** The grid's slow drift in, by `ms`. */
const pushAt = (ms: number, zoom: number) => 1 + PUSH * clamp(ms / zoom)

/* ---------------------------------------------------------------- drawing */

function tileBox(G: Plan, t: St, P: number, Z: number): Box & { r: number } {
  const { u, C } = G
  const w = t.w * u * P * Z
  const h = t.h * u * P * Z
  return { x: C[0] + t.x * u * P * Z - w / 2, y: C[1] + t.y * u * P * Z - h / 2, w, h, r: t.r * u * P * Z }
}

function rr(ctx: Ctx, b: Box, r: number) {
  ctx.beginPath()
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.max(0, r)) // a spring's overshoot can take it just below 0
}

/** One tile's face (all but the partner's). */
function face(ctx: Ctx, G: Plan, id: Id, b: Box & { r: number }, a: number) {
  if (a <= 0 || b.w < 1) return
  ctx.save()
  ctx.globalAlpha = a
  rr(ctx, b, b.r)
  const cx = b.x + b.w / 2
  const cy = b.y + b.h / 2
  if (id === 'mark') {
    ctx.fillStyle = WHITE
    ctx.fill()
    ctx.fillStyle = BLACK
    ctx.fill(semicolonPath(cx, cy, Math.min(b.w, b.h) * 0.61))
  } else if (id === 'select') {
    ctx.fillStyle = YELLOW
    ctx.fill()
    placeSticker(ctx, baked(SELECT, G.u), cx, cy, 0.52 * b.w, 0, 0, G.u)
  } else if (id === 'build') {
    ctx.fillStyle = TL.canvas
    ctx.fill()
    placeSticker(ctx, baked(BUILD, G.u), cx, cy, 0.62 * b.w, 0, 0, G.u)
  } else if (id === 'photo') {
    ctx.fillStyle = '#c9d2c4'
    ctx.fill()
    if (photo) {
      ctx.clip()
      const s = Math.max(b.w / photo.width, b.h / photo.height)
      ctx.drawImage(photo, cx - (photo.width * s) / 2, cy - (photo.height * s) / 2, photo.width * s, photo.height * s)
    }
  }
  ctx.restore()
}

/** Everything on the canvas, as tldraw draws it, seen through `win` with the canvas scaled by `c` about `F` (to the window's centre). */
function making(ctx: Ctx, G: Plan, ms: number, env: Env, win: Box, r: number, c: number, F: P, alpha: number) {
  if (alpha <= 0) return
  const { L } = G
  ctx.save()
  rr(ctx, win, r)
  ctx.clip()
  ctx.globalAlpha = alpha
  ctx.translate(win.x + win.w / 2, win.y + win.h / 2)
  ctx.scale(c, c)
  ctx.translate(-F[0], -F[1])
  // peel's stickers, once down (variant 2): on the canvas under the logo (they sit clear of it), each
  // in its bringer's selection until their click.
  for (const k of G.carries) {
    if (k.framed || ms < k.released) continue
    const lift = 1 - OUT(clamp((ms - k.released) / 320))
    placeSticker(ctx, baked(k.what, L.u), k.to[0], k.to[1], k.w * lerp(1, 1.035, lift), k.rot, lift, L.u)
    if (ms < k.deselect) {
      const x = baked(k.what, L.u)
      const s = k.w / cutW(x)
      const h = cutH(x) * s
      theirSelection(ctx, { x: k.to[0] - k.w / 2, y: k.to[1] - h / 2, w: k.w, h }, L.S, k.by.color, k.rot)
    }
  }
  drawCanvas(ctx, G.M, ms, env)
  drawOver(ctx, G.M, ms)
  // A sticker in someone's hand, and them over it.
  for (const k of G.carries) {
    if (ms < k.begins || ms >= k.released) continue
    const h = at(k.drop, ms)
    // Into a frame: once their pointer has been over it for tldraw's drag-and-drop lag (60 ms), the frame
    // takes it and clips it, so it slides in across the frame's edge.
    const f = G.M.frame
    const fb = k.framed && f && ms >= f.release ? L.frame : null
    const over = (q: P) => !!fb && q[0] > fb.x && q[0] < fb.x + fb.w && q[1] > fb.y && q[1] < fb.y + fb.h
    ctx.save()
    if (fb && over(h) && over(at(k.drop, ms - 60))) {
      ctx.beginPath()
      ctx.rect(fb.x, fb.y, fb.w, fb.h)
      ctx.clip()
    }
    placeSticker(ctx, baked(k.what, L.u), h[0] - k.held[0], h[1] - k.held[1], k.w * 1.035, k.rot, 1, L.u)
    ctx.restore()
    const p = G.M.people.find((q) => q.who === k.by)
    if (p) drawPlayer(ctx, { ...p, away: undefined }, ms, L.S)
  }
  ctx.restore()
}

/**
 * Their wordmark on their tile, before the cut: white (black on a light brand colour, where white
 * would vanish). In the squares it fits a box 72% of the tile wide and 36% tall, centred; over the
 * last reflow it slides to exactly where the canvas will show their logo (the making's spot at the
 * tile's zoom), so the cut changes only the colours, never the logo's place or size.
 */
function wordmark(ctx: Ctx, G: Plan, env: Env, b: Box & { r: number }, ms: number, cT: number, brand: string) {
  if (!env.logo) return
  const { L } = G
  const r = L.lw / L.lh
  const fw = Math.min(0.72 * b.w, 0.36 * b.h * r)
  const fit: Box = { x: b.x + b.w / 2 - fw / 2, y: b.y + b.h / 2 - fw / r / 2, w: fw, h: fw / r }
  const mw = L.lw * cT
  const mh = L.lh * cT
  const mx = b.x + b.w / 2 + (L.logo.x + L.lw / 2 - G.F[0]) * cT
  const my = b.y + b.h / 2 + (L.logo.y + L.lh / 2 - G.F[1]) * cT
  const at: Box = { x: mx - mw / 2, y: my - mh / 2, w: mw, h: mh }
  const e = spring(ms - LEGS[3], LEG_RESPONSE[3], LEG_BOUNCE)
  const g: Box = { x: lerp(fit.x, at.x, e), y: lerp(fit.y, at.y, e), w: lerp(fit.w, at.w, e), h: lerp(fit.h, at.h, e) }
  const [cr, cg, cb] = hexToRgb(brand)
  const light = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255 > 0.62
  ctx.save()
  rr(ctx, b, b.r)
  ctx.clip()
  ctx.drawImage(logoOne(env.logo, L.lw, L.lh, light ? BLACK : WHITE), g.x, g.y, g.w, g.h)
  ctx.restore()
}

/** Before the cut: Mei and the sticker in her hand, over their colour, seen as the canvas will be. */
function inHand(ctx: Ctx, G: Plan, ms: number, win: Box, r: number, c: number, F: P) {
  const mei = G.M.people.find((p) => p.who === G.who[1])
  if (!mei || ms < mei.part.from) return
  ctx.save()
  rr(ctx, win, r)
  ctx.clip()
  ctx.translate(win.x + win.w / 2, win.y + win.h / 2)
  ctx.scale(c, c)
  ctx.translate(-F[0], -F[1])
  drawOver(ctx, G.M, ms)
  drawPlayer(ctx, mei, ms, G.L.S)
  ctx.restore()
}

/** tldraw.com's interface on the window's edges, at scale `k`; the toolbar's bottom at `dockY`. */
function chrome(ctx: Ctx, G: Plan, wb: Box, k: number, dockY: number, alpha: number) {
  if (alpha <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(wb.x, wb.y, wb.w, wb.h)
  ctx.clip()
  ctx.globalAlpha = alpha
  browserBar(ctx, wb, k)
  topBar(ctx, wb, k)
  stylePanel(ctx, wb.x + wb.w - (8 + 148) * k, wb.y + 88 * k, k, { color: 0, fill: 3, dash: 0, size: 1 })
  zoomTab(ctx, wb, k)
  madeWith(ctx, wb.x + wb.w, wb.y + wb.h, k)
  ctx.globalAlpha = 1
  toolbar(ctx, wb.x + wb.w / 2, dockY, (G.L.ud * k) / G.L.uf, TOOL.select, alpha)
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  photoReady()
  const ms = p * loopOf(env.variant)
  const CLOSE = closeOf(env.variant)
  const G = plan(ctx, W, H, env)
  const { u, C, L } = G
  const brand = brandColour(env) ?? DARK
  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, W, H)

  // The close's last overshoot, carried into the start of the next loop: the mark lands.
  const T = 106 * u
  const sTail = spring(ms + crossing(RC), RC)
  const tail = Math.pow(T / W, sTail - 1)

  if (ms < CLOSE) {
    const ZOOM = G.ZOOM
    const s = spring(ms - ZOOM, OPEN) // the zoom, 0 until 4.6 s
    const P = pushAt(ms, ZOOM)
    const P4 = pushAt(ZOOM, ZOOM)
    // The camera on the grid: geometric, so the zoom's speed reads even; the canvas tile ends as the screen.
    const Zf = W / (P4 * G.canvasW)
    const Z = Math.pow(Zf, s)
    const t: Record<Id, St> = {} as Record<Id, St>
    for (const id of Object.keys(G.ST) as Id[]) t[id] = tileAt(G.ST[id], id, ms)
    t.mark = { ...t.mark, w: t.mark.w * tail, h: t.mark.h * tail, r: t.mark.r * tail }
    const box = (id: Id) => tileBox(G, t[id], P, Z)

    // The partner's tile becomes the canvas over the last reflow: it moves and grows in their colour,
    // their whole wordmark on it in white from the moment it comes out of the mark (her note, 6 Dec
    // night: "from the second frame itself, the logo should be there"; the whole wordmark, not a mark,
    // because not every brand has one). It cuts to the canvas when "Welcome to tldraw" pops up (CUT).
    const pb = box('partner')
    pb.r = lerp(t.partner.r * u * P, 0, s)
    const isCanvas = ms >= G.CUT

    // Tiles: the partner's under the mark until it has come out (it starts behind it), on top from the canvas on.
    const others: Id[] = ['photo', 'build', 'select', 'mark']
    const partner = () => {
      ctx.save()
      rr(ctx, pb, pb.r)
      ctx.fillStyle = isCanvas ? TL.canvas : brand
      ctx.fill()
      ctx.restore()
      // The canvas: c0 in the tile (drifting in with the grid), to 1 as it fills the screen; geometric, like the window.
      const cT = G.c0 * P
      if (!isCanvas) {
        wordmark(ctx, G, env, pb, ms, cT, brand)
        return inHand(ctx, G, ms, pb, pb.r, cT, G.F)
      }
      const c = cT * Math.pow(1 / cT, s)
      const Fs: P = [lerp(G.F[0], C[0], s), lerp(G.F[1], C[1], s)]
      making(ctx, G, ms, env, pb, pb.r, c, Fs, 1)
    }
    if (ms < LEGS[3]) {
      partner()
      for (const id of others) face(ctx, G, id, box(id), t[id].a)
    } else {
      for (const id of others) face(ctx, G, id, box(id), t[id].a)
      partner()
    }

    // The interface comes in on the window's edges over the zoom's second half; the toolbar comes up as it lands.
    if (s > 0) {
      const k = L.uf * Math.min(pb.w / W, pb.h / H)
      const dockUp = G.ZOOM + crossing(OPEN) - 20
      const below = pb.y + pb.h + (48 + 42 + 12) * L.ud
      const dockY = lerp(below, pb.y + pb.h - 8 * L.ud * (k / L.uf), drawer((ms - dockUp) / 450))
      chrome(ctx, G, pb, k, dockY, clamp((s - 0.45) / 0.4))
    }
    return
  }

  // The close: the window snaps down onto the mark, geometric, square at the end; the canvas shrinks
  // with it (covering it) and whitens into the mark as it lands. The interface goes as it starts.
  const s = spring(ms - CLOSE, RC)
  const w = W * Math.pow(T / W, s)
  const h = H * Math.pow(T / H, s)
  const wb: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
  const r = (8 / 106) * Math.min(w, h) * clamp(s)
  ctx.save()
  rr(ctx, wb, r)
  ctx.fillStyle = TL.canvas
  ctx.fill()
  ctx.restore()
  const c = Math.max(w / W, h / H)
  making(ctx, G, ms, env, wb, r, c, C, 1)
  const k = L.uf * c
  chrome(ctx, G, wb, k, wb.y + wb.h - 8 * L.ud * c, 1 - clamp((ms - CLOSE) / 120))
  const white = smoothA(clamp((s - 0.15) / 0.35))
  if (white > 0) {
    ctx.save()
    ctx.globalAlpha = white
    rr(ctx, wb, r)
    ctx.fillStyle = WHITE
    ctx.fill()
    ctx.fillStyle = BLACK
    ctx.globalAlpha = white
    ctx.fill(semicolonPath(C[0], C[1], Math.min(w, h) * 0.61))
    ctx.restore()
  }
}

/** Smoothstep. */
const smoothA = (x: number) => x * x * (3 - 2 * x)

export const optionD: Direction = {
  id: 'figma-d',
  title: 'Option D: tidy grid that reflows',
  note: 'her Figma option (6 Dec, Frame 7, bottom row): the mark, a grid that reflows, the partner’s tile becomes the canvas',
  idea: 'tldraw’s mark; the partner’s square comes out of it; the two part into a 2×2 with two sticker tiles, grow to 3×2 with a photo, and the partner’s tile moves to the middle and becomes the canvas, where Mei brings “Welcome to tldraw” to their logo. The canvas scales up to the screen, tldraw’s interface comes in, more people join (the variants), and it snaps back onto the mark.',
  variants: ['Then a frame round it', 'Then more stickers', 'Then everyone says hi', 'Three people, three things (8.7 s)', 'Three people, three things (9 s)'],
  frameName: true,
  seconds: (v) => loopOf(v) / 1000,
  draw,
}
