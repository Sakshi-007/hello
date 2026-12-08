import { blend, clamp, hexToRgb, lerp, mixed, roundRect, STYLE_PANEL_H, STYLE_PANEL_W, TL, tweak, type BetweenEnd, type Box, type Ctx, type Direction, type Env, type Tweak } from '../kit'
import { aim, at, type Move, type P } from '../hand'
import { brandColour } from '../brands'
import { opticalShift } from '../../lib/logo'
import { arrive, atEnds, betweenLayouts, bringSticker, drawCanvas, endSize, drawOver, drawPlayer, frameAt, GOOGLE, layout, makeFrame, mixOf, moveSticker, outside, person, stageOf, type Beat, type Layout, type Making, type Player, type StickerBeat, type Who, wholly } from '../making'
import { bakeFor, bakeLater, type Sticker } from '../../stickers/scene'
import { drawSticker, type Baked } from '../../stickers/bake'
import type { Material } from '../../stickers/designs'
import { cutH, cutW, LIGHT, peelWelcome, TILT } from './peel'
import { OUT } from './notes'
import { crew } from './split'
import { HOLD, logoOne, SETTLE, theirSelection } from './split-pull'
import { pickOf, slotById, type ShelfItem } from '../../lib/sticker-slots'
import { BROWSER, crossing, drawer, semicolonPath, spring } from './snap'
import { dockHidden, dockMargin, tlChrome, tlToolbar } from '../interface'
import { isPhone } from '../phone'
import { closeSwap, SWAP } from './selection'

/*
 * Option D, "tidy grid that reflows": Sakshi's own option (her Figma, 6 Dec, Frame 7's bottom row;
 * peel drafted it as grid option C and she kept it). Task 5.
 *
 *   0.0 s  tldraw's mark, 106 px, on black (Snap open's first frame).
 *   0.4 s  the partner's square comes out from behind it, in their colour with their whole wordmark on
 *          it in white, the two touching corner to corner, the pair centred together.
 *   0.8 s  2 x 2: the two part by an even 24 px gutter, and two sticker tiles slide out of the mark into the gaps: the
 *          Select tool on sticky yellow, "Build on top" on the canvas grey (peel's stickers).
 *   1.6 s  3 x 2 at 200 px: the hand joins, peel's sticker of tldraw's hand tool (you grab the canvas and
 *          move it) on blue (see HAND_BLUES), sliding out from behind the Select tile, and the partner's tile stretches to 2 x 1.
 *   2.6 s  the partner's tile moves to the middle and becomes the canvas (16:9, 620 px, corners 20),
 *          two tiles each side, their wordmark sliding to where the canvas will show it. One cursor
 *          (Mei) carries "Welcome to tldraw" in across their colour; as she lets go it cuts (one frame,
 *          no transition) to tldraw's canvas with their logo black. No frame, no interface yet (her story).
 *   4.6 s  Mei's click as she steps off sets off the zoom: the canvas scales up to the full screen
 *          ("they were on a canvas all this time"), the tiles ride off past the edges, tldraw.com's
 *          interface comes in on the window's edges and the toolbar comes up. Then three people, three
 *          things (her pick, 7 Dec, of four takes; the other three, a frame round it, more stickers and
 *          everyone says hi, are in git before 7 Dec): Mei draws a frame round the logo and the sticker,
 *          Noor moves the sticker out to the frame's corner, Kofi adds peel's scribble in its top left.
 *   ~7 s   everyone at rest for a moment (the stay).
 *   Her times are when her frames show, so each reflow starts early enough to have landed by then.
 *   end    it snaps straight back to the mark, and loops.
 *
 * Motion (her rule, 6 Dec: always moving, smooth, "like butter", squares out of squares): every reflow
 * is one spring on every tile together, each tile a beat after the last (a cascade), so tiles hand over
 * rather than queue; new tiles slide out from behind tiles already there (her polish note; they used to pop in
 * from 70% size): the partner's square, the Select and the "Build on top" tiles come OUT of the mark, the hand out of the
 * Select tile; the partner's tile morphs into
 * the canvas's place (size, corners) and cuts to it (colours). Under it all the grid drifts in by 5% over the first 4.6 s, so
 * the holds between beats never stand still; the shorter pauses before it creep in more (creepAt), so each one grows
 * as much as the last does. The zoom is Snap open's snap (spring, response 650 ms,
 * bounce 0.2), geometric so its speed reads even; the canvas inside zooms less than the window, so
 * more of it comes into view as it grows. The close is the same spring backwards (response 700),
 * the canvas whitening into the mark as it lands; its last ~2% of overshoot plays at the start of the
 * next loop, so the seam is a landing, not a stop.
 *
 * Sizes are her frames' (1920 x 1080) in 1080p pixels. In 9:16 the whole grid is turned a quarter
 * (rows for columns), and the canvas is the screen's shape in every format, so it zooms to fill it.
 * On the phone (9:16) the whole grid is bigger (her pick, 7 Dec night, from the lab's 1× / 1.5× / 2×): 2×
 * from the mark to the 3 x 2, then, over the reflow into the five, 1.5×, where 2× would run off the screen's
 * top and bottom. Every tile, the canvas tile and what's on it (their wordmark, Mei and her sticker) grow
 * together, so the zoom has less far to go (PHONE_GRID).
 */

/** The loop, by variant. The film was 8 s; her note (7 Dec: "it feels too rushed") asked for a 1 s stay
 * once the last sticker is down, before the close, everyone at rest on it (their hands drift). Her sum
 * was 8 + 1 = 9 s, but the same note took out tldraw's blue "it will go in" outlines and had Noor's part
 * (Ines, in her seed) move the sticker that much sooner, so everyone's last click (now Kofi's part) comes
 * ~0.34 s earlier: 8.7 s gives exactly the stay she asked for. She also asked to "try 9 seconds as
 * well" (a 1.3 s stay), and picked it (7 Dec: "We'll go with the 9-second option"): 9 s is variant 0,
 * the take; 8.7 s stays as variant 1, for reference. */
const LOOPS = [9000, 8700]
export const loopOf = (v: number) => LOOPS[v] ?? LOOPS[0]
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
export const OPEN = 650
/** The close onto the mark: lands (first crossing) as the loop comes round. */
export const RC = 700
export const closeOf = (v: number) => loopOf(v) - crossing(RC)
/** The grid drifts in this much until the zoom. */
const PUSH = 0.05
/** Each tile moves this long after the one before it (the cascade), in this order. */
const LAG: Record<Id, number> = { partner: 0, mark: 0, select: 45, build: 90, hand: 135 }
export const GUT = 24
/** The grid on the phone (9:16), times its size: from the mark to the 3 x 2, and the five (her pick, 7 Dec night). */
const PHONE_GRID = { start: 2, five: 1.5 }

export const WHITE = '#ffffff'
export const BLACK = '#000000'
const YELLOW = '#fce19c' // tldraw's sticky note, her Select tile
/** A black brand's tile (Runway): a black square on black would vanish. My call; open for her. */
export const DARK = '#2e2e2e'

/* ---------------------------------------------------------------- the hand */

/**
 * The third sticker tile (her note, 7 Dec): it was her photo (land-06, a Pinterest reference kept in the
 * git-ignored public/lab-local/, so the public tool would only have shown a plain tile). Now peel's hand,
 * tldraw's hand tool: you grab the canvas and move it, as the grid is about to. On blue, beside the white
 * and the yellow. Which blue is open, one per take:
 *   - tldraw's blue sticky note (#8aa3ff, peel's noteBlue): the yellow tile is tldraw's yellow sticky, so
 *     the two read as one family, and it's lighter than the blue brands (Google, Baidu, Honeycomb, Snaptrude).
 *   - tldraw's blue (#4465e9, the selection handles' blue): strongest; close to those brands' own blue.
 *   - tldraw's pale blue (#dce1f8, the blue "semi" fill): quietest, nearly white beside the grey tile.
 */
const HAND_BLUES = ['#8aa3ff', '#8aa3ff', TL.blue, '#dce1f8']
// Her pick (7 Dec): the sticky-note blue (v0). v2 and v3 stay for reference until she says.
export const handBlueOf = (v: number) => HAND_BLUES[v] ?? HAND_BLUES[0]

/* ---------------------------------------------------------------- peel's stickers */

/*
 * The grid's three stickers (the Select tool on yellow, the hand on blue, "Build on top" on grey) are slots (N9a,
 * lib/sticker-slots.ts): each shows its pick from its shelf, its start until something's picked.
 */

/** What the grid's and the making's stickers are made of (the tool's Sticker style, T10), and the grid's picks (N9a),
 * the stickers arriving and the dim round the open one (the stage's, N9a). The welcome (peel.ts) is baked in the same
 * material. */
type Peel = { material: Material; draft?: boolean; later?: boolean; picks?: Env['stickerPicks']; swaps?: Env['stickerSwaps']; dim?: Env['stickerDim']; reduce?: boolean }
const peelOf = (env: Env): Peel => ({
  material: env.stickers ?? 'digital',
  draft: env.draft || env.stickersDraft,
  later: env.stickersLater,
  picks: env.stickerPicks,
  swaps: env.stickerSwaps,
  dim: env.stickerDim,
  reduce: env.reduceMotion,
})

/*
 * The drop (her note, 7 Dec): the logo sat too high while Mei stuck "Welcome to tldraw" on it (the tile
 * was centred on the logo and the sticker together, and the sticker hangs below). Now the logo is nearly
 * in the middle, a little above, and the sticker is centred under it, overlapping its bottom edge: a
 * clear place, not "nearly centred", and in the way, so Noor clearing it off to the frame's corner reads.
 */
const TWEAKS: Tweak[] = [
  { group: 'The drop (on their logo)', id: 'logoUp', label: 'Logo above the middle', min: 0, max: 20, step: 1, value: 6, unit: '%' },
  { group: 'The drop (on their logo)', id: 'overlap', label: 'Sticker over the logo', min: 0, max: 50, step: 1, value: 20, unit: '%' },
  { group: 'Motion', id: 'bend', label: 'Bend', min: 0, max: 100, step: 1, value: 0, unit: '' },
]
/** The bend (her polish note: frames bow slightly while moving and straighten on settle; one amount to tune by eye).
 * Her pick (8 Dec), after tuning it in the lab: 0, no bend; the code stays, for bare frames' tw=bend:N. Above 0,
 * each edge of a moving tile bows against its own motion, as far as it moves in `bend` / 100 of BEND_LAG ms, and never
 * more than BEND_MOST of its length. So a tile sliding over bows back at its leading and trailing edges, a growing one
 * bows in, a shrinking one out, and a spring's overshoot flicks it the other way as it settles. On the grid's tiles
 * as they reflow; the zoom and the close stay straight (tldraw's interface sits on the window's edges). */
const BEND_LAG = 40
const BEND_MOST = 0.08
/** How far back the motion is read, ms. */
const BEND_DT = 8
/** The logo and the sticker keep at least this much of the tile clear round them (each side: half of 1 - FIT). */
const FIT = 0.8

/** The third sticker (her right frame): peel's "drawn and selected" scribble, from the sheet's extras. */
const SCRIBBLE: Sticker = { id: 's3-scribble', design: 'scribble', rot: 0, seed: 203 }

/**
 * A sticker baked once per output size (sharp to ~2x its tile) and material, drawn at any size by scaling. Drawn quick
 * (`draft`: the stage's Use case zoom while it moves, N6), the nearest bake made so far is used instead, as the welcome
 * does (peel.ts welcomeBake): a new size each frame would bake each frame, longer than a frame.
 */
const bakedKs = new Map<string, number[]>()
/** The nearest bake made: the smallest at least as sharp as `k`, else the sharpest. */
const nearestK = (ks: number[], k: number) => ks.filter((m) => m >= k).sort((a, b) => a - b)[0] ?? Math.max(...ks)
function baked(s: Sticker, u: number, p: Peel, words = ''): { b: Baked; k: number } {
  const text = s.word === undefined ? '' : words
  const of = `${s.id}|${text}|${p.material}`
  const ks = bakedKs.get(of) ?? []
  const look = { face: 'plex', material: p.material } as const
  let k = 2 * u
  if (p.draft && ks.length) k = nearestK(ks, k)
  else if (p.later && ks.length && !ks.includes(k)) {
    // The stage, still (C3 finding 4): a new size bakes in the background; till then, the nearest it has.
    const b = bakeLater(s, text, look, k)
    if (b) {
      ks.push(k)
      if (ks.length > 24) ks.shift()
      return { b, k }
    }
    k = nearestK(ks, k)
  }
  if (!ks.includes(k)) {
    ks.push(k)
    if (ks.length > 24) ks.shift()
    bakedKs.set(of, ks)
  }
  return { b: bakeFor(s, text, look, k), k }
}

function placeSticker(ctx: Ctx, x: { b: Baked; k: number }, cx: number, cy: number, w: number, rot: number, lift: number, u: number, opacity = 1) {
  const scale = w / cutW(x)
  drawSticker(ctx, x.b, { x: cx, y: cy, rot, scale, lift, opacity }, LIGHT, u * Math.min(1, scale * 2))
}

/* ---------------------------------------------------------------- the grid's slots (N9a) */

/** Each slot's start, as wide as this share of its tile (as the grid always had them). */
const SLOT_W: Record<string, number> = { select: 0.52, hand: 0.52, build: 0.62 }
/** No sticker on a shelf goes past this share of its tile, either way (the handoff's live page: 164 of 204). */
const SLOT_MOST = 164 / 204

/** The cubic-bezier easings of Pop + Press (the handoff, §5). */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2
      if (at(x1, x2, m) < x) lo = m
      else hi = m
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}
const OUT_GO = bezier(0.4, 0, 1, 1)
const PRESS = bezier(0.5, 0, 0.9, 0.5)
const SETTLE_IN = bezier(0.2, 0.8, 0.3, 1)

/**
 * Pop + Press, how a new sticker arrives (the handoff §5, the mix of M2 and M3; Figma 353:1182), at `ms` since the
 * pick, scaled about its middle: 0–120 the old one to 0.8× and out; at 120 the new one appears lifted, 1.2×, 6 px up on
 * a 960 film, a soft shadow under it (POP_SHADOW); 120–160 it fades in; 160–310 it presses to 0.95×, flat; 310–460
 * it settles to 1×. None picked: the old one only shrinks away, 140 ms. Reduced motion: a 120 ms cross-fade.
 */
export const POP_MS = 460
function popPress(ms: number, hasOld: boolean, hasNew: boolean, reduce: boolean) {
  if (reduce) {
    const t = clamp(ms / 120)
    return { old: { s: 1, a: hasOld ? 1 - t : 0 }, now: { s: 1, a: t, up: 0, shadow: 0 } }
  }
  if (!hasNew) {
    const t = OUT_GO(clamp(ms / 140))
    return { old: { s: lerp(1, 0.8, t), a: 1 - t }, now: { s: 1, a: 0, up: 0, shadow: 0 } }
  }
  const t0 = hasOld ? 120 : 0
  const g = OUT_GO(clamp(ms / 120))
  const old = { s: lerp(1, 0.8, g), a: hasOld ? 1 - g : 0 }
  const m = ms - t0
  if (m < 0) return { old, now: { s: 1.2, a: 0, up: 1, shadow: 1 } }
  const a = clamp(m / 40)
  if (m < 40) return { old, now: { s: 1.2, a, up: 1, shadow: 1 } }
  if (m < 190) {
    const p = PRESS((m - 40) / 150)
    return { old, now: { s: lerp(1.2, 0.95, p), a: 1, up: 1 - p, shadow: 1 - p } }
  }
  const p = SETTLE_IN(clamp((m - 190) / 150))
  return { old, now: { s: lerp(0.95, 1, p), a: 1, up: 0, shadow: 0 } }
}

/** A shelf item's sticker baked, and how wide it's drawn in a tile `w` wide: the same area as the slot's start (so a
 * wide one is as heavy as a square one, not as wide), held inside SLOT_MOST of the tile. */
function slotSized(G: Plan, slot: string, it: ShelfItem, tileW: number) {
  const s = slotById(slot)!
  const start = s.shelf.find((x) => x.id === s.start) ?? s.shelf[0]
  const x0 = baked(start.sticker, G.ug0, G.peel, start.text)
  const w0 = SLOT_W[slot] * tileW
  const area = w0 * w0 * (cutH(x0) / cutW(x0))
  const x = baked(it.sticker, G.ug0, G.peel, it.text)
  const ar = cutW(x) / cutH(x)
  const w = Math.sqrt(area * ar)
  const most = SLOT_MOST * tileW
  return { x, w: w * Math.min(1, most / w, most / (w / ar)) }
}

/** The lifted shadow, on a 960 film, and its caster's size against the sticker's cut. Her numbers, set by eye on the
 * stage (7 Dec, late night: the handoff's 0 10 9 at 28%, cast by the Figma's 58 / 40.5 box, was too harsh on the
 * yellow tile): 0 10 29, black 8%, cast by 1.23× the cut. Dev: the shadow tuner (`?shadow`, src/tool/ShadowTuner.tsx)
 * still changes these live. */
export const POP_SHADOW = { alpha: 0.08, y: 10, blur: 29, box: 1.23 }
/** How far off the canvas the caster is drawn, in the canvas's pixels. */
const FAR = 100000

/** A slot's sticker in its tile: its pick, or the pick arriving (Pop + Press) over the one it replaces. */
function slotSticker(ctx: Ctx, G: Plan, slot: string, cx: number, cy: number, tileW: number) {
  const s = slotById(slot)
  if (!s) return
  const pick = pickOf(s, G.peel.picks)
  const swap = G.peel.swaps?.[slot]
  const draw = (it: ShelfItem, k: number, a: number, up = 0, shadow = 0) => {
    if (a <= 0) return
    const { x, w } = slotSized(G, slot, it, tileW)
    if (shadow > 0) {
      // The lifted shadow (POP_SHADOW, on a 960 film), in the canvas's own pixels. Cast, as in the Figma, by
      // the sticker's whole box (POP_SHADOW.box × its cut), not the cut alone: the sticker is drawn that big far off the
      // canvas, and only its shadow lands here.
      const m = ctx.getTransform()
      const px = 2 * G.u * Math.hypot(m.a, m.b)
      const far = m.inverse()
      const o = far.transformPoint({ x: 0, y: 0 })
      const f = far.transformPoint({ x: FAR, y: 0 })
      ctx.save()
      ctx.shadowColor = `rgba(0,0,0,${POP_SHADOW.alpha * shadow})`
      ctx.shadowOffsetX = FAR
      ctx.shadowOffsetY = POP_SHADOW.y * px * shadow
      ctx.shadowBlur = POP_SHADOW.blur * px
      placeSticker(ctx, x, cx - (f.x - o.x), cy - up - (f.y - o.y), w * k * POP_SHADOW.box, 0, 0, G.ug, a)
      ctx.restore()
    }
    placeSticker(ctx, x, cx, cy - up, w * k, 0, 0, G.ug, a)
  }
  if (!swap || swap.ms >= POP_MS) {
    if (pick) draw(pick, 1, 1)
    return
  }
  const old = s.shelf.find((x) => x.id === swap.from) ?? null
  const f = popPress(swap.ms, !!old, !!pick, !!G.peel.reduce)
  if (old) draw(old, f.old.s, f.old.a)
  if (pick) draw(pick, f.now.s, f.now.a, 6 * 2 * G.u * f.now.up, f.now.shadow)
}

/** The tiles round an open slot, dimmed (N9a: black at 60%, the tile's own corners; 200 ms, the stage's). Moving to
 * another slot, the one left dims as the new one lights. */
function dimOthers(ctx: Ctx, G: Plan, boxes: Record<Id, Box & { r: number }>) {
  const d = G.peel.dim
  if (!d || d.v <= 0) return
  const p = d.prev ? (d.p ?? 1) : 1
  ctx.save()
  for (const id of Object.keys(boxes) as Id[]) {
    const lit = id === d.slot ? p : id === d.prev ? 1 - p : 0
    const a = 0.6 * d.v * (1 - lit)
    if (a <= 0) continue
    ctx.fillStyle = `rgba(0,0,0,${a})`
    rr(ctx, boxes[id], boxes[id].r)
    ctx.fill()
  }
  ctx.restore()
}

/** Where a slot's sticker sits (N9c): its cut's box, centre and size, in the canvas's own pixels. */
export interface SlotDrawn {
  x: number
  y: number
  w: number
  h: number
}
const slotsDrawn = new Map<string, SlotDrawn>()

/** The slots drawn since the last call, by slot id: the stage asks once a frame, and puts each sticker's badge and
 * the spot that answers a click where the film drew it. One entry a slot, so a film no one asks (an export) keeps
 * no more than three. */
export function takeSlotsDrawn(): Map<string, SlotDrawn> {
  const out = new Map(slotsDrawn)
  slotsDrawn.clear()
  return out
}

/** Notes where each slot's sticker is, as it sits once it has arrived (its pick, in the middle of its tile). */
function noteSlots(ctx: Ctx, G: Plan, boxes: Partial<Record<Id, Box>>) {
  const m = ctx.getTransform()
  const k = Math.hypot(m.a, m.b)
  for (const [id, b] of Object.entries(boxes) as [Id, Box][]) {
    const s = slotById(id)
    const pick = s ? pickOf(s, G.peel.picks) : null
    if (!pick) continue
    const { x, w } = slotSized(G, id, pick, b.w)
    const c = m.transformPoint({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
    slotsDrawn.set(id, { x: c.x, y: c.y, w: w * k, h: ((w * cutH(x)) / cutW(x)) * k })
  }
}

/* ---------------------------------------------------------------- the grid */

export type Id = 'mark' | 'partner' | 'select' | 'build' | 'hand'
/** A tile: its centre (from the screen's centre), size, corners and opacity, in 1080p pixels. */
export type St = { x: number; y: number; w: number; h: number; r: number; a: number }
const sq = (x: number, y: number, s: number, a = 1): St => ({ x, y, w: s, h: s, r: (8 / 106) * s, a })

/**
 * Her five frames as states of each tile (16:9; in 9:16 the plan is turned a quarter). Tiles that haven't come in
 * yet wait hidden behind one that has, a little smaller so they never peek out, and move with it (HIDDEN) until they
 * slide out to their place (her polish note: new tiles slide out from behind existing tiles, never pop in or scale
 * from nothing). The partner's square waits behind the mark; so do the Select and "Build on top" tiles, which come
 * out of it to the right and below as the two part; the hand waits behind the Select tile and comes out of it to
 * the right as the grid grows to 3 x 2.
 */
function states(cl: number, ch: number): Record<Id, St[]> {
  const t4 = (ch - GUT) / 2
  const sx = cl / 2 + GUT + t4 / 2
  const sy = t4 / 2 + GUT / 2
  // Behind the mark (106) once it has moved off the middle; the hand a size smaller still, so it hides behind the
  // Select tile too while that one comes out (from 96).
  const back = (s: number) => [sq(0, 0, s), sq(-53, -53, s)]
  return {
    mark: [sq(0, 0, 106), sq(-53, -53, 106), sq(-65, -65, 106), sq(-224, -112, 200), sq(-sx, -sy, t4)],
    partner: [sq(0, 0, 96), sq(53, 53, 106), sq(65, 65, 106), { x: 112, y: 112, w: 424, h: 200, r: 15, a: 1 }, { x: 0, y: 0, w: cl, h: ch, r: 20, a: 1 }],
    select: [...back(96), sq(65, -65, 106), sq(0, -112, 200), sq(sx, -sy, t4)],
    build: [...back(96), sq(-65, 65, 106), sq(-224, 112, 200), sq(sx, sy, t4)],
    hand: [...back(86), sq(65, -65, 86), sq(224, -112, 200), sq(-sx, sy, t4)],
  }
}

/** A tile still waiting moves with the one it's behind (its lag too, so it never peeks out), until the reflow it comes
 * out on. */
const HIDDEN: Partial<Record<Id, { behind: Id; out: number }>> = {
  select: { behind: 'mark', out: 2 },
  build: { behind: 'mark', out: 2 },
  hand: { behind: 'select', out: 3 },
}
/** How long after the first tile `id` moves on reflow `i` (the cascade). */
const lagOf = (id: Id, i: number): number => {
  const h = HIDDEN[id]
  if (i === 0) return 0
  return h && i < h.out ? lagOf(h.behind, i) : LAG[id]
}

const KEYS: (keyof St)[] = ['x', 'y', 'w', 'h', 'r', 'a']

/** A tile at `ms` (before the zoom): every reflow added up, each from rest, so a new one can start before the last has landed. */
function tileAt(S: St[], id: Id, ms: number): St {
  const out = { ...S[0] }
  let dip = 1
  for (let i = 0; i < LEGS.length; i++) {
    const e = spring(ms - LEGS[i] - lagOf(id, i), LEG_RESPONSE[i], LEG_BOUNCE)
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

type Carry = Beat & { what: Sticker; drop: Move; held: P; to: P; rot: number; w: number; released: number; off: Move; deselect: number; by: Who }

/**
 * Carrying one of peel's stickers in from off the screen (Kofi's scribble): they come in holding it, drag it to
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

/**
 * The drop: where Mei sticks "Welcome to tldraw" on their logo, and how much of the canvas the tile shows.
 *
 * Where (her note, 7 Dec: "not centred and not off-centre" read as no place at all): centred under the
 * logo, its top over the logo's bottom by `over` of its height. The sticker is `k` times its usual size
 * (L's). At its usual size it's also kept wholly inside the frame that will be drawn round them both
 * (`inFrame`). Bigger, in the drop, it isn't: that frame is sized for the usual sticker, and squeezing a
 * bigger one into it pushed it up over long logos (her note, 7 Dec: right on top of BlackRock, 47% of
 * its height over the logo, not 20%; the "Sticker over the logo" slider then only changed the zoom). It
 * eases back to its usual size, and its spot inside the frame, as the zoom opens (makingAt).
 * How far over: `over` of its height, as on Google's logo (`gh`: its height, at L's scale), where she
 * liked it. A logo shorter than Google's on screen (BlackRock, long, fitted to the tile's width) would
 * lose far more of its letters to that, so there it covers the share of the logo Google's loses.
 * The tile: the logo's centre sits `lift` of the tile's height above the middle, across from its middle,
 * and the scale is the largest that keeps both inside FIT of the tile (each extent, from that point,
 * within FIT / 2 of it). V: how much of the canvas (its height) the tile shows.
 */
/** How far the sticker, `k` times its usual size, comes up over the logo. The sticker is the same size on
 * screen on every logo, so against it the logo is lg.h / (gh * k) of Google's height. */
const coverOf = (L: Layout, k: number, gh: number, over: number) => 2 * over * L.sticker.hy * Math.min(k, L.logo.h / gh)
/** The sticker, at its usual size under the logo, keeps this much (of the screen's short side) inside the frame's bottom. */
const CLEAR = 0.02
/** The room it needs under the logo, inside the frame. */
const roomUnder = (L: Layout, gh: number, over: number) => 2 * L.sticker.hy - coverOf(L, 1, gh, over) + CLEAR * L.m

function dropOf(L: Layout, k: number, inFrame: boolean, gh: number, canvasW: number, canvasH: number, over: number, lift: number): { pre: P; lc: P; V: number } {
  const fr = L.frame
  const lg = L.logo
  const hx = k * L.sticker.hx
  const hy = k * L.sticker.hy
  const e = CLEAR * L.m
  const under: P = [lg.x + lg.w / 2, lg.y + lg.h + hy - coverOf(L, k, gh, over)]
  const pre: P = inFrame ? [clamp(under[0], fr.x + hx + e, fr.x + fr.w - hx - e), Math.min(under[1], fr.y + fr.h - hy - e)] : under
  const lc: P = L.mid
  const left = Math.min(lg.x, pre[0] - hx)
  const top = Math.min(lg.y, pre[1] - hy)
  const right = Math.max(lg.x + lg.w, pre[0] + hx)
  const bot = Math.max(lg.y + lg.h, pre[1] + hy)
  const half = FIT / 2
  const V = Math.max((lc[1] - top) / (half - lift), (bot - lc[1]) / (half + lift), ((canvasH / canvasW) * Math.max(lc[0] - left, right - lc[0])) / half)
  return { pre, lc, V }
}

/** A stand-in logo of Google's shape: the drop's sticker is the size it is on Google's. */
const GOOGLE_SHAPE = { width: GOOGLE, height: 1 } as Env['logo']

/** The grid's 1080p pixel on a W x H frame: the short side's, or more on 21:9 and 2:3 (making.ts STAGE) where asked. */
const unitOf = (W: number, H: number, phone: boolean) => (Math.min(W, H) / 1080) * (phone ? stageOf(W, H) : 1)

/** The canvas tile's short side (1080p pixels) on a frame `ratio` long (its long side over its short): the tile is the
 * screen's shape, 620 along the long side (her 16:9 frame), or 420 across a square. A shape between a square and 6:5
 * (none of the tool's sizes; a size switch draws them on the way) takes a share of each, so the tile doesn't jump a
 * fifth bigger as the switch passes 6:5. */
const tileShort = (ratio: number) => (ratio > 1.2 ? 620 / ratio : lerp(420, 620 / 1.2, (ratio - 1) / 0.2))

/** Her plan for a frame `ratio` long: across, or on an upright frame (9:16) turned a quarter (rows for columns). */
function statesFor(ratio: number, land: boolean): Record<Id, St[]> {
  const ch = tileShort(ratio)
  const ST = states(ch * ratio, ch)
  if (!land) for (const id of Object.keys(ST) as Id[]) ST[id] = ST[id].map((s) => ({ ...s, x: s.y, y: s.x, w: s.h, h: s.w }))
  return ST
}

/** One end of a switch (Env.between): its frame, from this W x H one. */
function endFrame(W: number, H: number, e: BetweenEnd) {
  const [w, h] = endSize(W, H, e)
  return { w, h, r: Math.max(w, h) / Math.min(w, h) }
}

/** The plan at one end of a switch, as it is there at rest. */
const endStates = (W: number, H: number, e: BetweenEnd) => statesFor(endFrame(W, H, e).r, e.land)

/** Where Mei rests once the frame's made (on L, at rest): just off its top-right corner (her right frame), unless she
 * and her name tag would go under tldraw's style panel (a phone has none) or off the screen (1:1 and 9:16): then just
 * inside the corner. */
function meiTop(L: Layout): P {
  const { W, m, S } = L
  const fr = L.frame
  const panel: Box = { x: W - (8 + STYLE_PANEL_W) * L.ui.desk, y: 88 * L.ui.desk, w: (8 + STYLE_PANEL_W) * L.ui.desk, h: STYLE_PANEL_H * L.ui.desk }
  const out: P = [fr.x + fr.w + 6 * S, fr.y + 6 * S]
  const inside: P = [fr.x + fr.w - 6 * S - L.tag.w, fr.y + 6 * S]
  const clear = 0.01 * m
  const hits = out[0] + L.tag.w + clear > panel.x && out[1] < panel.y + panel.h + clear
  const off = out[0] + L.tag.w > W - 0.02 * m
  const atDesk: P = hits || off ? inside : out
  const atPhone: P = off ? inside : out
  return [mixed(atDesk[0], atPhone[0], L.phoneMix), mixed(atDesk[1], atPhone[1], L.phoneMix)]
}

/** Where Noor rests once she's moved the sticker to the frame's corner (on L, at rest): just off its lower-right
 * corner, or just under it where that's off the screen. */
function noorRest(L: Layout): P {
  const { x, y, hx, hy } = L.sticker
  return x + hx + L.tag.w < L.W - 0.02 * L.m ? [x + hx, y + hy] : L.rests.sticker
}

/**
 * Kofi's scribble (on L): as wide as the welcome and turned the other way, inside the frame's top left: centred in
 * the band between the frame's top and the logo's, and as far in from the frame's left as from its top. Smaller only
 * if that band is too tight for it. And his rest, just off its lower-left corner, unless his name tag would sit on
 * their logo (the 9:16 check, 8 Dec: at the phone's 2x cursors it covered the logo's first letter on every sample):
 * then he stops higher up the scribble's left end, as low as the tag still clears the logo's top, never above the
 * scribble's top.
 */
function kofiAt(L: Layout, peel: Peel) {
  const fr = L.frame
  const lg = L.logo
  const sw = L.sticker.w
  const sx = baked(SCRIBBLE, L.u, peel)
  const ar = cutH(sx) / cutW(sx)
  const rot = -TILT
  const reach = (w: number) => ({ x: (w / 2) * Math.cos(rot) + ((w * ar) / 2) * Math.abs(Math.sin(rot)), y: (w / 2) * Math.abs(Math.sin(rot)) + ((w * ar) / 2) * Math.cos(rot) })
  const band = lg.y - fr.y
  const gapMin = 0.012 * L.m
  const w2 = Math.min(sw, (sw * (band - 2 * gapMin)) / (2 * reach(sw).y))
  const r2 = reach(w2)
  const gap = (band - 2 * r2.y) / 2
  const sc: P = [fr.x + gap + r2.x, fr.y + gap + r2.y]
  const kLow = sc[1] + r2.y
  const onLogo = sc[0] - r2.x + L.tag.w > lg.x && kLow + L.tag.h > lg.y - gapMin
  const rest: P = [sc[0] - r2.x, onLogo ? Math.max(sc[1] - r2.y, lg.y - gapMin - L.tag.h) : kLow]
  return { rot, w2, sc, rest }
}

/**
 * The making's places and sizes, as laid out on a frame: the canvas tile (the screen's shape; it becomes the window),
 * the making full screen (L; Ld, with the drop's sticker), the drop (pre: the sticker under the logo in it, pre1 at its
 * usual size; F: the canvas's point at the tile's middle; c0: the tile's zoom on the canvas, cG on Google's; s: the
 * sticker's size there against its usual), and where Mei, Noor and Kofi rest once they're done.
 */
interface Rest {
  canvasW: number
  canvasH: number
  L: Layout
  Ld: Layout
  s: number
  pre: P
  pre1: P
  F: P
  c0: number
  cG: number
  meiTop: P
  nRest: P
  kRest: P
}

/** The making's places and sizes on a W x H frame, at rest (Rest). */
function restOf(ctx: Ctx, W: number, H: number, env: Env, phone: boolean): Rest {
  const wide = W >= H
  const ratio = Math.max(W, H) / Math.min(W, H)
  // The canvas tile, the screen's shape, on the five's grid (plan: ug).
  const ug = unitOf(W, H, phone) * (phone && isPhone(W, H) ? PHONE_GRID.five : 1)
  const ch = tileShort(ratio)
  const cl = ch * ratio
  const canvasW = (wide ? cl : ch) * ug
  const canvasH = (wide ? ch : cl) * ug

  // The making, laid out as tldraw.com fills the screen (Snap open's interface: the browser, tldraw.com's bar),
  // with the welcome `s` times its usual size.
  const t = (id: string) => tweak(env, TWEAKS, id)
  const peel = peelOf(env)
  const over = t('overlap') / 100
  const lift = t('logoUp') / 100
  const lay = (e: Env, s: number, below?: number) => layout(ctx, W, H, e, { dock: 1, topBar: BROWSER.h + 46, long: 0.75, ink: true, welcome: peelWelcome(s, peel.material), below, panel: true, phone, fill: phone })
  // Full screen, the frame holds the sticker under the logo, as far over it as in the drop (9:16: the sticker
  // is taller than the frame's usual bottom padding, which pushed it up over long logos, 40% of BlackRock's).
  const fits = (e: Env, gh?: number): Layout => {
    const L0 = lay(e, 1)
    const need = roomUnder(L0, gh ?? L0.logo.h, over)
    return need > L0.frame.y + L0.frame.h - L0.logo.y - L0.logo.h ? lay(e, 1, need) : L0
  }

  // The sticker is one size on screen for every logo, in the drop and full screen (her notes, 7 Dec:
  // Canary's and BlackRock's differed; "the sticker size on all logos should be same no matter what").
  // Full screen it always was (it's sized by Google's wordmark, L). The drop's tile fits the logo, so a
  // long logo zoomed it out and the sticker shrank with it. So in the drop it's the size it is on Google's
  // logo there: s times bigger on the canvas where the tile is zoomed out s times as far (V / Google's V,
  // solved by passes: the sticker's size moves V, less than in step, so they settle), on the same logo and
  // frame (Ld). The zoom to full screen eases it back to its usual size (makingAt).
  // Google's at the film's own size, whatever the logo's Size (T7): a bigger logo then zooms the drop's tile out, as
  // a longer one does, and the sticker stays the size it is on Google's there.
  const Lg = fits({ ...env, logo: GOOGLE_SHAPE, logoSize: 1 })
  const gh = Lg.logo.h
  const L = fits(env, gh)
  const Vg = dropOf(Lg, 1, true, gh, canvasW, canvasH, over, lift).V
  // Where it sits at its usual size: where the zoom takes it, and where Noor finds it.
  const usual = dropOf(L, 1, true, gh, canvasW, canvasH, over, lift)
  let s = 1
  let drop = usual
  if (env.logo && Math.abs(usual.V / Vg - 1) > 1e-3) {
    s = usual.V / Vg
    for (let i = 0; i < 60; i++) {
      drop = dropOf(L, s, false, gh, canvasW, canvasH, over, lift)
      const next = drop.V / Vg
      if (Math.abs(next - s) < 1e-6) break
      s = next
    }
  }
  const Lk = s === 1 ? L : lay(env, s)
  const Ld: Layout = { ...L, sticker: Lk.sticker, welcome: Lk.welcome }
  const { pre, lc, V } = drop
  return { canvasW, canvasH, L, Ld, s, pre, pre1: usual.pre, F: [lc[0], lc[1] + lift * V], c0: canvasH / V, cG: canvasH / Vg, meiTop: meiTop(L), nRest: noorRest(L), kRest: kofiAt(L, peel).rest }
}

/**
 * The making's places and sizes mid-switch (Env.between): each end's (Rest) as laid out there at rest, on its own
 * frame, placed in this W x H one (each round its middle) and a share `k` of the way from `a` to `b`. Worked out on
 * the shape between, whatever that frame picked flipped half-way: where Mei, Noor and Kofi rest (by the screen's edge,
 * the style panel, their logo), and the drop's zoom, which fit their logo to the tile's width while the tile widened
 * with the box, so the logo swelled by a quarter before shrinking back (9:16 to 4:3, 3.9 s).
 */
function restBetween(a: Rest, b: Rest, W: number, H: number, k: number): Rest {
  const at = (p: P, q: P): P => [lerp(p[0] + (W - a.L.W) / 2, q[0] + (W - b.L.W) / 2, k), lerp(p[1] + (H - a.L.H) / 2, q[1] + (H - b.L.H) / 2, k)]
  const L = betweenLayouts(a.L, b.L, W, H, k)
  // The tile the shape the box has now, as big as a share of the way between its two ends' (by area), so it never
  // shrinks to a square's on the way.
  const area = lerp(a.canvasW * a.canvasH, b.canvasW * b.canvasH, k)
  return {
    canvasW: Math.sqrt((area * W) / H),
    canvasH: Math.sqrt((area * H) / W),
    L,
    Ld: betweenLayouts(a.Ld, b.Ld, W, H, k),
    s: lerp(a.s, b.s, k),
    pre: at(a.pre, b.pre),
    pre1: at(a.pre1, b.pre1),
    F: at(a.F, b.F),
    // Their logo in the tile a share of the way between its width there at each end.
    c0: lerp(a.L.lw * a.c0, b.L.lw * b.c0, k) / L.lw,
    cG: lerp(a.cG, b.cG, k),
    meiTop: at(a.meiTop, b.meiTop),
    nRest: at(a.nRest, b.nRest),
    kRest: at(a.kRest, b.kRest),
  }
}

/**
 * Mei brings "Welcome to tldraw" in from outside the tile once it has become the canvas, on a making laid out as `R`
 * (`land`: across, 1, or upright, 0, or a share of each mid-switch), timed so her click as she steps off it lands just
 * before the zoom's latest start: the click sets it off (ZOOM). She holds it by its right end (where the arrow points,
 * her left frame).
 */
function meiBring(R: Rest, land: number) {
  const { canvasW, canvasH, c0, L, Ld, pre, F } = R
  const { m, S } = L
  const lg = L.logo
  const seen = canvasW / (2 * c0) // half the tile's width, on the canvas
  const seenH = canvasH / (2 * c0) // and half its height
  const meiHeld: P = [0.38 * Ld.sticker.w, 0.25 * Ld.sticker.h]
  // Where she comes in (her polish note: the sticker enters from fully outside the tile, never half-cropped; from
  // its bottom right where space is tight): on the way from her drop out past the tile's edge, low on its right
  // (or, on a tile taller than wide, 9:16, out past its bottom-right corner), the first point where the whole
  // sticker in her hand, tilted and lifted, is outside the tile. It slides in across the edge.
  const meiIn = ((held: P): P => {
    const dropAt: P = [pre[0] + held[0], pre[1] + held[1]]
    // Mid-switch to or from 9:16, a share of the way between the two (it flipped where the tile passed square).
    const toward: P = [F[0] + seen, mixed(F[1] + seenH, pre[1] + 0.35 * seenH, land)]
    const d: P = [toward[0] - dropAt[0], toward[1] - dropAt[1]]
    // The pointer this far past an edge puts the sticker's near side (its centre is the pointer less `held`) a gap past it.
    const reach: P = [held[0] + Ld.sticker.hx * 1.04 + 6 * S, held[1] + Ld.sticker.hy * 1.04 + 6 * S]
    const past = (axis: 0 | 1, edge: number) => (d[axis] > 0 ? (edge + reach[axis] - dropAt[axis]) / d[axis] : Infinity)
    const k = Math.min(past(0, F[0] + seen), past(1, F[1] + seenH))
    return [dropAt[0] + k * d[0], dropAt[1] + k * d[1]]
  })(meiHeld)
  // She steps off to the left, under the logo, level with the sticker, clear of it: that's where she'll start
  // the frame from, once it's full screen.
  const meiRest: P = [Math.min(lg.x + 0.1 * lg.w, pre[0] - Ld.sticker.hx - L.tag.w - 0.01 * m), pre[1]]
  const bring = (t: number) => bringSticker(Ld, { from: 'outside', enter: meiIn, t, to: pre, held: meiHeld, rest: meiRest })
  const dry = bring(0)
  const T_MEI = Math.max(LEGS[3] + 520, ZOOM_BY - 50 - dry.deselect)
  const st = bring(T_MEI)
  return { meiIn, meiRest, T_MEI, st, ZOOM: st.deselect + 50 }
}

/** `phone`: on 9:16, tldraw.com as on a phone (phone.ts), and on 21:9 and 2:3 the grid a little bigger (making.ts
 * STAGE; the making on 2:3, FILL). Recommended asks for both; Canvas in canvas, dropped, keeps the desktop's and the
 * short side's size. */
export function plan(ctx: Ctx, W: number, H: number, env: Env, phone = false) {
  const C: P = [W / 2, H / 2]
  const wide = W >= H
  const ratio = Math.max(W, H) / Math.min(W, H)
  const mix = mixOf(W, H, env, phone)
  const turn = 1 - mix.land
  // The grid's 1080p pixel (unitOf), or bigger on the phone (PHONE_GRID): `ug` the five's (the canvas tile, the zoom),
  // `ug0` the start's, to the 3 x 2 (gridAt eases from one to the other). Mid-switch to or from 9:16 (Env.between), each
  // a share of the way between its two ends', each on its own frame (making.ts atEnds): worked out on the shape between,
  // the phone's 2x grew with the box and the grid swelled to near twice its size before shrinking back (her note, 8 Dec).
  const u = atEnds(W, H, env, phone, (w, h) => unitOf(w, h, phone))
  const ug = atEnds(W, H, env, phone, (w, h, _, onPhone) => unitOf(w, h, phone) * (onPhone ? PHONE_GRID.five : 1))
  const ug0 = atEnds(W, H, env, phone, (w, h, _, onPhone) => unitOf(w, h, phone) * (onPhone ? PHONE_GRID.start : 1))
  const b = env.between
  // Her plan for this shape; mid-switch, each tile a share of the way between its place in each end's plan (9:16's
  // turned a quarter), so the columns glide into rows.
  const ST = b ? blend(endStates(W, H, b.from), endStates(W, H, b.to), b.k) : statesFor(ratio, wide)
  // The making's places and sizes (restOf): mid-switch to or from 9:16 each end's, as laid out there at rest on its
  // own frame, and a share of the way between (restBetween), so nothing either end picks flips half-way.
  const restAt = (e: BetweenEnd) => restOf(ctx, ...endSize(W, H, e), { ...env, between: undefined }, phone)
  const RA = b ? restAt(b.from) : null
  const RB = b ? restAt(b.to) : null
  const R = b && RA && RB ? restBetween(RA, RB, W, H, b.k) : restOf(ctx, W, H, env, phone)
  const { canvasW, canvasH, L, Ld, s, pre, pre1, F, c0 } = R
  // Mid-switch the canvas tile's last place in the plan is the tile there (restBetween).
  if (b) {
    const last = ST.partner.length - 1
    ST.partner[last] = { ...ST.partner[last], w: canvasW / ug, h: canvasH / ug }
  }
  const peel = peelOf(env)
  const { m, S } = L
  const fr = L.frame

  // Mei brings "Welcome to tldraw" in (meiBring). Mid-switch to or from 9:16 the zoom starts a share of the way between
  // when it starts at each end, as there at rest (about 100 ms apart on 16:9 and 9:16): worked out on the layout
  // between, it started up to 27 ms early, and mid-switch the zoom had gone further than at either end (4.6 s).
  const who = crew(env)
  const { meiIn, meiRest, T_MEI, st, ZOOM: zoom } = meiBring(R, mix.land)
  // Mid-switch, each end's plan, grid, canvas tile and zoom as there at rest (wordmark fits their logo to each end's
  // tile; draw places the other tiles a share of the way between where they are at each end).
  const endOf = (e: BetweenEnd, Re: Rest) => {
    const f = endFrame(W, H, e)
    const unit = unitOf(f.w, f.h, phone)
    const five = phone && e.phone
    return {
      ST: statesFor(f.r, e.land),
      ug: unit * (five ? PHONE_GRID.five : 1),
      ug0: unit * (five ? PHONE_GRID.start : 1),
      W: f.w,
      canvasW: Re.canvasW,
      ZOOM: meiBring(Re, e.land ? 1 : 0).ZOOM,
    }
  }
  const ends = b && RA && RB ? { from: endOf(b.from, RA), to: endOf(b.to, RB), k: b.k } : undefined
  const ZOOM = ends ? lerp(ends.from.ZOOM, ends.to.ZOOM, ends.k) : zoom
  const sw = L.sticker.w

  // The people once it's full screen.
  const T0 = ZOOM + 150 // the first one sets off as the zoom starts
  // Three people, three things (her note, 6 Dec night: "simple"; the take she kept, 7 Dec). Mei, who stuck
  // the welcome on the logo, draws the frame round them both, up from its bottom-left corner, and ends at
  // its top right. Noor, waiting on the sticker, moves it out to the frame's corner as soon as the frame
  // being drawn has it inside. Kofi brings a third sticker, peel's scribble, into the frame's top left
  // once it's made.
  const corner: P = [fr.x, fr.y + fr.h]
  const a = arrive(L, meiRest, corner, T0)
  // Mei rests just off the frame's top-right corner, or just inside it (meiTop).
  const frame = makeFrame(L, a.moves[0].t1 + SETTLE + 40, R.meiTop, 'bottom-left')
  const mei = person(1, meiIn, T_MEI, st, a, frame)

  // Noor: in from the right to her grip on the sticker (right of its middle, low), so her pointer lets
  // go outside the frame, below and right of its corner, where tldraw puts it back on the page. She
  // rests just off its lower-right corner, or just under it where that's off the screen.
  const to: P = [L.sticker.x, L.sticker.y]
  const held: P = [0.3 * sw, 0.33 * L.sticker.h]
  const grip: P = [pre1[0] + held[0], pre1[1] + held[1]]
  const nIn = outside(L, 'right', mixed(0.62, 0.72, mix.land))
  const na = arrive(L, nIn, grip, T0 + 250)
  const nRest = R.nRest
  // She grabs it as soon as the frame Mei is drawing has it wholly inside (her note, 7 Dec: her red
  // selection where tldraw's blue "it will go in" outline used to come, and the move straight after,
  // not once the frame is let go): her pointer is over the frame as she picks it up, so it's on the
  // page above the frame once she lets go outside it, at the corner.
  const sh = L.welcome.h * L.z
  let grab = frame.release
  for (let t = frame.drag.t0; t < frame.release; t += 10) {
    const fb = frameAt(frame, t)
    if (fb && wholly(fb, pre1, sw, sh, L.welcome.tilt)) {
      grab = t
      break
    }
  }
  const mv = moveSticker(L, { from: pre1, to, held, t: Math.max(grab, na.moves[0].t1 + SETTLE), rest: nRest })
  const noor = person(2, nIn, T0 + 250, na, mv)

  // Kofi: the scribble in the frame's top left (kofiAt). He holds it left of its middle, so he lets go inside the
  // frame (it becomes the frame's), and rests just off its lower-left corner, or higher where his tag would sit on
  // their logo.
  const { rot, w2, sc } = kofiAt(L, peel)
  const kHeld: P = [-0.3 * w2, 0.06 * w2]
  const kRest = R.kRest
  const kIn = outside(L, 'left', (sc[1] + kHeld[1]) / H - 0.06)
  const kDry = carry(L, SCRIBBLE, who[0], kIn, sc, w2, rot, 0, kRest, kHeld)
  const kT = frame.release + 450 - kDry.released
  const kc = carry(L, SCRIBBLE, who[0], kIn, sc, w2, rot, kT, kRest, kHeld)
  const carries: Carry[] = [kc]
  const people: Player[] = [
    { part: mei, who: who[1] },
    { part: noor, who: who[2] },
    { part: person(0, kIn, kT, kc), who: who[0], away: (ms: number) => ms >= kc.begins && ms < kc.released },
  ]
  const moved = { beat: mv, by: who[2] }
  // The third sticker, once it's down: the frame's child (clipped to it), in Kofi's selection till his click.
  const shapes = (c: Ctx, ms: number, f: Box | null) => {
    for (const k of carries) {
      if (ms < k.released) continue
      const lift = 1 - OUT(clamp((ms - k.released) / 320))
      c.save()
      if (f) {
        c.beginPath()
        c.rect(f.x, f.y, f.w, f.h)
        c.clip()
      }
      placeSticker(c, baked(k.what, L.u, peel), k.to[0], k.to[1], k.w * lerp(1, 1.035, lift), k.rot, lift, L.u)
      c.restore()
      if (ms < k.deselect) {
        const x = baked(k.what, L.u, peel)
        const h = cutH(x) * (k.w / cutW(x))
        theirSelection(c, { x: k.to[0] - k.w / 2, y: k.to[1] - h / 2, w: k.w, h }, L.S, k.by.color, k.rot)
      }
    }
  }
  const M: Making = { L, frame, sticker: { beat: st, by: who[1], moved }, people, shapes, hints: false }
  // The making at `ms`: in the drop, with the drop's sticker (Ld); through the zoom, the sticker eases back to
  // its usual size, so its size on screen follows Google's all the way (s^(1 - e) against the camera's
  // c0^(1 - e)), and from its spot in the drop to its spot at that size; then the making as laid out (L).
  const end = at(st.drop, Infinity)
  const stuck = (q: P): StickerBeat => ({ ...st, held: [end[0] - q[0], end[1] - q[1]] })
  const Mdrop: Making = { ...M, L: Ld }
  const Mfull: Making = { ...M, sticker: { beat: stuck(pre1), by: who[1], moved } }
  const makingAt = (ms: number): Making => {
    if (s === 1) return M
    if (ms < ZOOM) return Mdrop
    const e = clamp(spring(ms - ZOOM, OPEN))
    if (e >= 1) return Mfull
    const k = Math.pow(s, 1 - e)
    const q = (k - 1) / (s - 1)
    const pos: P = [lerp(pre1[0], pre[0], q), lerp(pre1[1], pre[1], q)]
    const wl = Ld.welcome
    const welcome = { ...wl, draw: (c: Ctx, x: number, y: number, z: number, lift: number) => wl.draw(c, x, y, (z * k) / s, lift) }
    return { ...M, L: { ...L, welcome }, sticker: { beat: stuck(pos), by: who[1], moved } }
  }
  // The cut (her note, 6 Dec night): their wordmark, white on their colour, stays in their tile until
  // "Welcome to tldraw" is stuck on; then, in one frame, it's tldraw's canvas with their logo black. No
  // transition. Mei carries the sticker in across their colour and the cut is her letting go: the cut
  // has a cause on screen. (First try: the cut as she came in, at 2.8 s, while the tile was still
  // settling and only a sliver of the sticker showed, which didn't read.)
  const CUT = st.released
  // cG: the tile's zoom on the canvas for Google's shape (c0 there), so a film built on this one
  // (Recommended B) can size its cursors the same on every logo.
  return { L, u, ug, ug0, m, S, C, wide, turn, ST, ends, canvasW, canvasH, F, c0, cG: R.cG, M, makingAt, carries, who, ZOOM, CUT, peel }
}

export type Plan = ReturnType<typeof plan>

/** The grid's slow drift in, by `ms`. */
export const pushAt = (ms: number, zoom: number) => 1 + PUSH * clamp(ms / zoom)

/**
 * The creep in the pauses (her note, 8 Dec: she loves the very slow, very subtle scaling from 3 s until the zoom snaps,
 * and wants it every time the grid scales: round 1.2 s, to the five, and 1.8 to 2.3 s, rearranging). The drift alone
 * grows each earlier pause by too little to see (it's a third or less as long as the last one), so on top of it each of
 * these reflows (to the 2 x 2, to the 3 x 2) carries on growing the grid in a straight line from its start, through its
 * landing, until the next reflow's spring takes the extra back as it moves: every pause grows by the share the last
 * one does (the drift's from the last reflow to the zoom), over its own, shorter time. The last pause, the one she
 * loves, is as it was; so are every reflow's places and sizes once it has landed.
 */
const CREEP_REFLOWS = [1, 2]
export function creepAt(G: Pick<Plan, 'ZOOM'>, ms: number): number {
  if (ms >= G.ZOOM) return 1
  const share = (PUSH * (G.ZOOM - LEGS[3])) / G.ZOOM
  let k = 1
  for (const i of CREEP_REFLOWS) {
    if (ms <= LEGS[i]) continue
    const span = LEGS[i + 1] - LEGS[i]
    const extra = share - (PUSH * span) / G.ZOOM
    const taken = spring(ms - LEGS[i + 1], LEG_RESPONSE[i + 1], LEG_BOUNCE)
    k *= 1 + (extra / span) * (ms - LEGS[i]) * (1 - taken)
  }
  return k
}

/* ---------------------------------------------------------------- drawing */

/** The grid's size at `ms`, against the five's (`ug`): the start's until the last reflow, then the five's, on that
 * reflow's spring (the partner's, which leads it). 1 off the phone. */
export function gridAt(G: Pick<Plan, 'ug' | 'ug0'>, ms: number): number {
  return lerp(G.ug0 / G.ug, 1, spring(ms - LEGS[3], LEG_RESPONSE[3], LEG_BOUNCE))
}

export function tileBox(G: Pick<Plan, 'ug' | 'C'>, t: St, P: number, Z: number): Box & { r: number } {
  const { ug, C } = G
  const w = t.w * ug * P * Z
  const h = t.h * ug * P * Z
  return { x: C[0] + t.x * ug * P * Z - w / 2, y: C[1] + t.y * ug * P * Z - h / 2, w, h, r: t.r * ug * P * Z }
}

/** How far each edge's middle is pushed out (in, if negative): top, right, bottom, left (the bend, BEND_LAG). */
export type Bow = [number, number, number, number]

export function rr(ctx: Ctx, b: Box & { bow?: Bow }, r: number) {
  if (b.bow) return bent(ctx, b, Math.max(0, r), b.bow)
  ctx.beginPath()
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.max(0, r)) // a spring's overshoot can take it just below 0
}

/** A rounded box whose edges bow by `bow`, each edge's middle pushed out that far: its outline, walked round, each point
 * moved by a smooth bend (a parabola across the box, nothing at the corners), so the edges curve as one piece and the
 * corners stay round. */
function bent(ctx: Ctx, b: Box, r: number, [t, rt, bt, l]: Bow) {
  const { x, y, w, h } = b
  r = Math.min(r, w / 2, h / 2)
  const cx = x + w / 2
  const cy = y + h / 2
  ctx.beginPath()
  const to = (px: number, py: number) => {
    const u = (px - cx) / (w / 2)
    const v = (py - cy) / (h / 2)
    const fu = 1 - u * u
    const fv = 1 - v * v
    ctx.lineTo(px + fv * (rt * Math.max(0, u) + l * Math.min(0, u)), py + fu * (bt * Math.max(0, v) + t * Math.min(0, v)))
  }
  const EDGE = 12
  const ARC = 8
  // Corner centres, clockwise from the top right, each arc from its start angle a quarter turn on; the edge before it.
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ]
  let [px, py] = [x + r, y]
  for (const [ccx, ccy, a0] of corners) {
    const ex = ccx + r * Math.cos(a0)
    const ey = ccy + r * Math.sin(a0)
    for (let i = 0; i <= EDGE; i++) to(px + ((ex - px) * i) / EDGE, py + ((ey - py) * i) / EDGE)
    for (let i = 1; i <= ARC; i++) {
      const a = a0 + ((Math.PI / 2) * i) / ARC
      to(ccx + r * Math.cos(a), ccy + r * Math.sin(a))
    }
    px = ccx + r * Math.cos(a0 + Math.PI / 2)
    py = ccy + r * Math.sin(a0 + Math.PI / 2)
  }
  ctx.closePath()
}

/** How a box's edges bow (Bow) as it went from `was`, BEND_DT ms ago, to `b`: each against its own motion, `lag` ms of
 * it, at most BEND_MOST of its length. None while it's still. */
function bowOf(was: Box, b: Box, lag: number): Bow | undefined {
  if (lag <= 0) return undefined
  const moved = [was.y - b.y, b.x + b.w - (was.x + was.w), b.y + b.h - (was.y + was.h), was.x - b.x] // each edge, outward
  const len = [b.w, b.h, b.w, b.h]
  const bow = moved.map((d, i) => clamp((-d / BEND_DT) * lag, -BEND_MOST * len[i], BEND_MOST * len[i])) as Bow
  return bow.some((v) => Math.abs(v) > 0.05) ? bow : undefined
}

/** One tile's face (all but the partner's). */
export function face(ctx: Ctx, G: Plan, id: Id, b: Box & { r: number }, a: number, handBlue: string) {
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
    slotSticker(ctx, G, id, cx, cy, b.w)
  } else if (id === 'build') {
    ctx.fillStyle = TL.canvas
    ctx.fill()
    slotSticker(ctx, G, id, cx, cy, b.w)
  } else if (id === 'hand') {
    ctx.fillStyle = handBlue
    ctx.fill()
    slotSticker(ctx, G, id, cx, cy, b.w)
  }
  ctx.restore()
}

/** Everything on the canvas, as tldraw draws it, seen through `win` with the canvas scaled by `c` about `F` (to the window's centre). */
export function making(ctx: Ctx, G: Plan, ms: number, env: Env, win: Box, r: number, c: number, F: P, alpha: number) {
  if (alpha <= 0) return
  const { L } = G
  ctx.save()
  rr(ctx, win, r)
  ctx.clip()
  ctx.globalAlpha = alpha
  ctx.translate(win.x + win.w / 2, win.y + win.h / 2)
  ctx.scale(c, c)
  ctx.translate(-F[0], -F[1])
  const M = G.makingAt(ms)
  drawCanvas(ctx, M, ms, env)
  drawOver(ctx, M, ms)
  // A sticker in someone's hand, and them over it.
  for (const k of G.carries) {
    if (ms < k.begins || ms >= k.released) continue
    const h = at(k.drop, ms)
    // Into a frame: once their pointer has been over it for tldraw's drag-and-drop lag (60 ms), the frame
    // takes it and clips it, so it slides in across the frame's edge.
    const f = G.M.frame
    const fb = f && ms >= f.release ? L.frame : null
    const over = (q: P) => !!fb && q[0] > fb.x && q[0] < fb.x + fb.w && q[1] > fb.y && q[1] < fb.y + fb.h
    ctx.save()
    if (fb && over(h) && over(at(k.drop, ms - 60))) {
      ctx.beginPath()
      ctx.rect(fb.x, fb.y, fb.w, fb.h)
      ctx.clip()
    }
    placeSticker(ctx, baked(k.what, L.u, G.peel), h[0] - k.held[0], h[1] - k.held[1], k.w * 1.035, k.rot, 1, L.u)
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
  const fitIn = (w: number, h: number) => Math.min(0.72 * w, 0.36 * h * r)
  // Mid-switch to or from 9:16, a share of the way between its width in each end's tile as there at rest (the drift and
  // the creep alike in both): fit to the tile between, it swelled by up to a quarter as that tile went through square.
  const sides = G.ends
  const fw = sides ? lerp(endFit(sides.from, ms, fitIn), endFit(sides.to, ms, fitIn), sides.k) : fitIn(b.w, b.h)
  const fit: Box = { x: b.x + b.w / 2 - fw / 2, y: b.y + b.h / 2 - fw / r / 2 + opticalShift(env.logo, fw / r), w: fw, h: fw / r }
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
  ctx.drawImage(logoOne(env.logo, L.lw, L.lh, light ? BLACK : WHITE, env.draft), g.x, g.y, g.w, g.h)
  ctx.restore()
}

/** Their wordmark's width at one end of a switch (Plan.ends), in its tile there at `ms`, as `fitIn` fits it. */
function endFit(e: NonNullable<Plan['ends']>['from'], ms: number, fitIn: (w: number, h: number) => number): number {
  const t = tileAt(e.ST.partner, 'partner', ms)
  const grid = lerp(e.ug0 / e.ug, 1, spring(ms - LEGS[3], LEG_RESPONSE[3], LEG_BOUNCE))
  return fitIn(t.w, t.h) * e.ug * grid * pushAt(ms, e.ZOOM) * creepAt(e, ms)
}

/** Before the cut: Mei and the sticker in her hand, over their colour, seen as the canvas will be. */
export function inHand(ctx: Ctx, G: Plan, ms: number, win: Box, r: number, c: number, F: P) {
  const mei = G.M.people.find((p) => p.who === G.who[1])
  const M = G.makingAt(ms)
  if (!mei || ms < mei.part.from) return
  ctx.save()
  rr(ctx, win, r)
  ctx.clip()
  ctx.translate(win.x + win.w / 2, win.y + win.h / 2)
  ctx.scale(c, c)
  ctx.translate(-F[0], -F[1])
  drawOver(ctx, M, ms)
  drawPlayer(ctx, mei, ms, G.L.S)
  ctx.restore()
}

/** tldraw.com's interface on the window's edges (interface.ts: the desktop's, or the phone's on 9:16), at scale `k`
 * (`L.uf` once the window is the screen); the toolbar's bottom at `dockY`. */
export function chrome(ctx: Ctx, G: Plan, wb: Box, k: number, dockY: number, alpha: number) {
  if (alpha <= 0) return
  const c = k / G.L.uf
  tlChrome(ctx, G.L, wb, c, alpha)
  ctx.save()
  ctx.beginPath()
  ctx.rect(wb.x, wb.y, wb.w, wb.h)
  ctx.clip()
  tlToolbar(ctx, G.L, wb.x + wb.w / 2, dockY, c, alpha)
  ctx.restore()
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * loopOf(env.variant)
  const CLOSE = closeOf(env.variant)
  const G = plan(ctx, W, H, env, true)
  const { ug, ug0, C, L } = G
  const brand = brandColour(env) ?? DARK
  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, W, H)

  // The mark's size; the close's last overshoot is carried into the start of the next loop (tilesAt): the mark lands.
  const T = 106 * ug0

  if (ms < CLOSE) {
    const ZOOM = G.ZOOM
    const s = spring(ms - ZOOM, OPEN) // the zoom, 0 until 4.6 s
    // The drift, with the creep in the pauses (creepAt) and the grid's size on the phone (gridAt) folded in: everything
    // that scales with the grid takes all three.
    const P = pushAt(ms, ZOOM) * gridAt(G, ms) * creepAt(G, ms)
    const P4 = pushAt(ZOOM, ZOOM)
    // The camera on the grid: geometric, so the zoom's speed reads even; the canvas tile ends as the screen.
    const Zf = W / (P4 * G.canvasW)
    const Z = Math.pow(Zf, s)
    // Every tile at `at` in the plan `ST` on a frame `w` wide (the mark with the close's last overshoot onto one `T`
    // wide), before the zoom: now, and a moment ago for the bend.
    const tilesAt = (at: number, ST = G.ST, mark = T, w = W) => {
      const t: Record<Id, St> = {} as Record<Id, St>
      for (const id of Object.keys(ST) as Id[]) t[id] = tileAt(ST[id], id, at)
      const k = Math.pow(mark / w, spring(at + crossing(RC), RC) - 1)
      t.mark = { ...t.mark, w: t.mark.w * k, h: t.mark.h * k, r: t.mark.r * k }
      return t
    }
    const t = tilesAt(ms)
    const lag = s === 0 ? (tweak(env, TWEAKS, 'bend') / 100) * BEND_LAG : 0
    const t0 = lag > 0 ? tilesAt(ms - BEND_DT) : null
    const P0 = pushAt(ms - BEND_DT, ZOOM) * gridAt(G, ms - BEND_DT) * creepAt(G, ms - BEND_DT)
    // Mid-switch to or from 9:16 (Plan.ends), every tile but the canvas a share of the way between its box at each end,
    // each end as there at rest: its plan, its grid, its zoom. Laid out on the shape between instead, places, grid and
    // zoom each a share of the way, they multiplied up past both: from 16:9 to 9:16 during the zoom (4.6 s), the tiles
    // up to a seventh bigger mid-way than at either end. The canvas tile stays the shape between's: it ends as the screen.
    const sides = G.ends
    const endBoxes = (e: NonNullable<Plan['ends']>['from']) => {
      const at = (when: number, Z: number) => {
        const te = tilesAt(when, e.ST, 106 * e.ug0, e.W)
        const P = pushAt(when, e.ZOOM) * gridAt(e, when) * creepAt(e, when)
        return (id: Id) => tileBox({ ug: e.ug, C }, te[id], P, Z)
      }
      const Ze = Math.pow(e.W / (pushAt(e.ZOOM, e.ZOOM) * e.canvasW), spring(ms - e.ZOOM, OPEN))
      return { now: at(ms, Ze), before: lag > 0 ? at(ms - BEND_DT, 1) : null }
    }
    const between = sides ? { a: endBoxes(sides.from), b: endBoxes(sides.to), k: sides.k } : null
    const box = (id: Id): Box & { r: number; bow?: Bow } => {
      if (between && id !== 'partner') {
        const { a, b, k } = between
        const now = blend(a.now(id), b.now(id), k)
        return a.before && b.before ? { ...now, bow: bowOf(blend(a.before(id), b.before(id), k), now, lag) } : now
      }
      const b = tileBox(G, t[id], P, Z)
      return t0 ? { ...b, bow: bowOf(tileBox(G, t0[id], P0, 1), b, lag) } : b
    }

    // The partner's tile becomes the canvas over the last reflow: it moves and grows in their colour,
    // their whole wordmark on it in white from the moment it comes out of the mark (her note, 6 Dec
    // night: "from the second frame itself, the logo should be there"; the whole wordmark, not a mark,
    // because not every brand has one). It cuts to the canvas when "Welcome to tldraw" pops up (CUT).
    const pb = box('partner')
    pb.r = lerp(t.partner.r * ug * P, 0, s)
    const isCanvas = ms >= G.CUT

    // Tiles: the partner's under the mark until it has come out (it starts behind it), on top from the canvas on.
    const others: Id[] = ['hand', 'build', 'select', 'mark']
    const handBlue = handBlueOf(env.variant)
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
      for (const id of others) face(ctx, G, id, box(id), t[id].a, handBlue)
    } else {
      for (const id of others) face(ctx, G, id, box(id), t[id].a, handBlue)
      partner()
    }
    // A slot open in the tool (N9a): the other tiles dim, the partner's and the mark's too.
    if (G.peel.dim && s === 0) dimOthers(ctx, G, { mark: box('mark'), partner: pb, select: box('select'), build: box('build'), hand: box('hand') })
    // Where the stickers that can change are, for the stage's badges (N9c): before the zoom, while the grid is a grid.
    if (s === 0) noteSlots(ctx, G, { select: box('select'), build: box('build'), hand: box('hand') })

    // The interface comes in on the window's edges over the zoom's second half; the toolbar comes up as it lands.
    if (s > 0) {
      const k = L.uf * Math.min(pb.w / W, pb.h / H)
      const dockUp = G.ZOOM + crossing(OPEN) - 20
      const below = pb.y + pb.h + dockHidden(L)
      const dockY = lerp(below, pb.y + pb.h - dockMargin(L, k / L.uf), drawer((ms - dockUp) / 450))
      chrome(ctx, G, pb, k, dockY, clamp((s - 0.45) / 0.4))
    }
    return
  }

  // The close: the window snaps down onto the mark, geometric, square at the end; the canvas shrinks with it, and
  // inside it the canvas swaps for the mark as Lite's does (her polish note: copy Calm's tuned blur values exactly;
  // selection.ts closeSwap, SWAP): theirs blurs out as the mark blurs in, in focus as it lands with the loop. The
  // interface goes as it starts.
  const s = spring(ms - CLOSE, RC)
  const w = W * Math.pow(T / W, s)
  const h = H * Math.pow(T / H, s)
  const wb: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
  const r = (8 / 106) * Math.min(w, h) * clamp(s)
  const c = Math.max(w / W, h / H)
  const k = L.uf * c
  const land = loopOf(env.variant)
  const theirs = (x: Ctx) => {
    making(x, G, ms, env, wb, r, c, C, 1)
    chrome(x, G, wb, k, wb.y + wb.h - dockMargin(L, c), 1 - clamp((ms - CLOSE) / 120))
  }
  closeSwap(ctx, { W, H, wb, r, C, ms, land, markIn: land - SWAP.markInBefore, blur: SWAP.blur, layer: 'option-d-close', theirs })
}

/** Smoothstep. */
export const smoothA = (x: number) => x * x * (3 - 2 * x)

export const optionD: Direction = {
  id: 'figma-d',
  title: 'Option D: tidy grid that reflows',
  note: 'her Figma option (6 Dec, Frame 7, bottom row): the mark, a grid that reflows, the partner’s tile becomes the canvas',
  idea: 'tldraw’s mark; the partner’s square comes out of it; the two part into a 2×2 with two sticker tiles, grow to 3×2 with tldraw’s hand on blue, and the partner’s tile moves to the middle and becomes the canvas, where Mei brings “Welcome to tldraw” to their logo. The canvas scales up to the screen, tldraw’s interface comes in, and three people do three things: Mei frames it, Noor moves the sticker to the frame’s corner, Kofi adds a scribble. A moment at rest, and it snaps back onto the mark.',
  variants: ['Three people, three things (9 s)', 'Before: three people at 8.7 s', 'Hand on tldraw’s blue', 'Hand on pale blue'],
  frameName: true,
  tweaks: TWEAKS,
  seconds: (v) => loopOf(v) / 1000,
  draw,
  // At its slot, the stay (7.75 s), the canvas fills the screen as laid out: the logo is where the layout puts it.
  logoBox: (ctx, W, H, env) => {
    if (!env.logo) return null
    const { L } = plan(ctx, W, H, env, true)
    return { box: L.logo, ui: L.uf, safe: L.safe }
  },
}
