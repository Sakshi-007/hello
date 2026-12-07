import { clamp, lerp, madeWith, pageMenu, roundRect, TL, toolbar, toolCentre, TOOL, type Box, type Ctx, type Direction, type Env } from '../kit'
import { opticalShift } from '../../lib/logo'
import { aim, at, minJerk, press, type Move, type P } from '../hand'
import { arrive, bringSticker, drawCanvas, drawOver, drawPlayer, layout, makeFrame, outside, person, wave, where, type Beat, type Making, type StickerBeat } from '../making'
import { OUT } from './notes'
import { crew, layout as splitLayout } from './split'
import { becoming, END_REST, ENTER, HOLD, logoWhite, MAC, screenOf, SETTLE, SLIDE_LEAD, THROW_PACE, throwFor, trafficLights } from './split-pull'

/**
 * Pull it in, its own film in the lab's Final group, now on the shared making (task 3b, 6 Dec).
 *
 * Until 3b it was the split screen's variant 4 (task 1b); the split keeps that variant, as it was,
 * under Explorations. Here the intro and outro are Pull it in's own, as she picked them; the middle is
 * the making every film in Final shares (../making.ts), as Snap open has it:
 *
 *   Intro   your pointer rests on the Mac split view's divider handle, reaches into their (dark)
 *           window, grabs their white logo and drags it into tldraw's window, which grows with the
 *           drag until it has the screen. The part of the logo inside tldraw's window is black.
 *           Their window gives every logo Google's height too (her rule, 6 Dec): it's the making's
 *           size there, so most logos are the same on both sides. A long one that can't fit their
 *           window (Playground) is smaller there and grows to the making's size as it's pulled in,
 *           on the drag's main stroke, the same curve the window's edge runs on (her answer (b):
 *           "creative liberty"). Crossing into tldraw, your pointer becomes a collaborator.
 *   Middle  the making: the puller goes to the frame's top-left corner and drags a real tldraw
 *           frame round the logo (named for what they use tldraw for); the welcomer takes
 *           "Welcome to tldraw" from the toolbar's image button and sticks it over the frame's
 *           corner, about a second after the frame is made; the waver comes in as the window fills,
 *           watches by the logo's top right, and waves as the sticker lands. Everyone rests where the
 *           making rests them, and the finished making is held still for one READ (~0.55 s).
 *
 * The smoothness pass (task 3c, her rule: always moving, no dead holds): in 3b the waver waved as they
 * arrived and the sticker landed half a second after the frame, so all three finished at ~4.4 s and only
 * resting hands drifted for 1.3 to 1.6 s before the throw. Now the wave greets the sticker, and the
 * sticker takes the time to spare, so the only still moment is the read. Variant 2 keeps 3b's timing.
 *   Outro   the puller throws the canvas off to the right with the hand tool (tldraw's own slide),
 *           and your pointer comes in at the left edge and drags the divider back to the middle,
 *           uncovering their white logo: the first frame.
 *
 * Kept from the split on purpose: its interface scale (1.37x Snap open's at 1920, as the half-screen
 * window had it) and its cursors' size.
 */

const LOOP = 8000
const THEIRS = '#000000' // their world: black, their logo in white
/** The one still moment (task 3c, her motion rule): the making done and everyone settled, held for this
 * long before the throw, to be read. The Config film's one near-still moment is 0.55 s. */
const READ = 550
/** The waver waves this long after the sticker lands: a "welcome!" to it. */
const CHEER = 180
const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

/** The split's own fit kept as the most their window takes: a logo this wide or tall of it at most. */
const THEIRS_MAX_W = 0.66
const THEIRS_MAX_H = 0.4

function clip(ctx: Ctx, b: Box) {
  ctx.beginPath()
  ctx.rect(b.x, b.y, b.w, b.h)
  ctx.clip()
}

/* ---------------------------------------------------------------- the plan */

export function plan(ctx: Ctx, W: number, H: number, env: Env) {
  // Variant 2 keeps 3b's timing, to compare with the smoothness pass (task 3c): the wave as the waver
  // arrives, and the throw as late as the divider allows (about 1.5 s where only resting hands drift).
  const smooth = env.variant !== 1
  // The Mac split view, as the split has it: the windows, the gap and its handle, tldraw's interface scale
  // and the cursors' size.
  const { L: SL, M: mac } = screenOf(splitLayout(W, H, env), true, env)
  const { S, u, land } = SL
  const ui = mac.ui
  // Where everything sits once tldraw has the screen: the making's layout, at Pull it in's own scale,
  // under the Mac's title bar.
  const L = layout(ctx, W, H, env, { dock: 1, topBar: MAC.bar, long: 1, ui, cursor: S })
  const { lw, lh } = L

  // Their logo: the making's size in their window too, or smaller if that window can't take it.
  const th = SL.theirs
  const k0 = Math.min(1, (THEIRS_MAX_W * th.w) / lw, (THEIRS_MAX_H * th.h) / lh)
  // (its box's centre, set so it looks centred in their window: lib/logo.ts opticalShift)
  const P0: P = [th.x + th.w / 2, th.y + th.h / 2 + opticalShift(env.logo, lh * k0)]
  const P1: P = [L.logo.x + lw / 2, L.logo.y + lh / 2]
  // Where the hand holds it, from its centre (at the making's size): past the middle, towards its lower
  // edge, so the name tag the pointer gains on the way in hangs under the logo, not over its letters.
  const grab: P = land ? [lw * 0.12, lh * 0.4] : [lw * 0.06, lh * 0.4]
  const hand0: P = [P0[0] + grab[0] * k0, P0[1] + grab[1] * k0]
  const hand1: P = [P1[0] + grab[0], P1[1] + grab[1]]

  // The pull. Your pointer starts on the split-view divider's handle, where it came to rest at the end of
  // the last loop (a little off its middle, as a hand leaves it), reaches for the logo, settles, presses,
  // and drags it in: placed in the middle by eye, a touch past, then nudged back.
  const onHandle: P = land ? [W / 2, H / 2 + 9 * ui] : [W / 2 + 9 * ui, H / 2]
  const reach = aim(onHandle, hand0, ENTER, { width: Math.min(lw, lh) * k0, short: 0.07, side: 0.02, bow: 0.07 })
  const GRAB = reach.t1 + SETTLE
  const DRAG = GRAB + HOLD
  const drag = aim(hand0, hand1, DRAG, { width: lh, drag: true, short: -0.035, side: -0.012, bow: -0.05 })
  const RELEASE = drag.t1 + HOLD

  // The window grows with the pull, carried by the same hand: its edge runs on the drag's main stroke
  // (same start, same minimum-jerk curve), and so does the logo's growth, if it has any.
  const main = drag.strokes[0]
  const FULL = main.at + main.dur
  const stroke = (t: number) => minJerk((t - main.at) / main.dur)
  // The logo as it is at `t`: in their window, in the hand (growing about the hand, so the hand stays
  // on the same spot of it), then at the making's place.
  const logoAt = (t: number): Box => {
    if (t >= RELEASE) return L.logo
    const k = t < DRAG ? k0 : lerp(k0, 1, stroke(t))
    const h = t < DRAG ? hand0 : at(drag, t)
    const w = lw * k
    const hh = lh * k
    return { x: h[0] - grab[0] * k - w / 2, y: h[1] - grab[1] * k - hh / 2, w, h: hh }
  }
  const span = mac.e0 - mac.eEnd
  // (From the moment your pointer starts dragging the divider back, the edge is wherever it is.)
  let divFrom = Infinity
  let divEdge = (t: number) => t
  const edgeAt = (t: number) => (t >= divFrom ? divEdge(t) : mac.eEnd + span * (1 - stroke(t)))
  // The pointer is in tldraw again once it's past the moving edge.
  let cross = RELEASE
  for (let t = DRAG; t <= RELEASE; t += 5) {
    const h = at(drag, t)
    if ((land ? h[0] : h[1]) >= edgeAt(t)) {
      cross = t
      break
    }
  }

  // The middle: the making's beats. The puller goes from where they let go to the frame's top-left
  // corner and makes the frame (makeFrame: press, drag, let go, step off, Escape).
  const toCorner = aim(hand1, [L.frame.x, L.frame.y], RELEASE + 160, { width: 24 * S, short: 0.06, side: 0.02, bow: 0.08 })
  const frame = makeFrame(L, toCorner.t1 + SETTLE)
  // (No rest between the pull and the frame: the hand goes straight on.)
  const pull: Beat = { begins: 0, moves: [reach, drag, toCorner], presses: [GRAB], rests: frame.begins }

  // The outro, worked out backwards from the loop's end. Your pointer has the divider's handle back in
  // the middle END_REST before the loop ends: that's when its drag lands. It comes in at the left (top,
  // in 9:16) edge, a little off the handle's line, and presses right at the edge, where the divider is
  // (tldraw has the whole screen, so the handle is just off it); then back to the middle, a loose
  // target (nothing marks the middle): a drag, a little short, nudged onto it.
  const g = mac.g
  const pressAt: P = land ? [2 * S, onHandle[1] + 5 * S] : [onHandle[0] + 5 * S, 2 * S]
  const youFrom: P = land ? [-30 * S, H * 0.64] : [W * 0.64, -30 * S]
  const dv = (t0: number) => aim(pressAt, onHandle, t0, { width: 160 * u, drag: true, short: 0.05, side: 0, bow: -0.015 })
  const div = dv(LOOP - END_REST - dv(0).t1)
  const youPress = div.t0 - HOLD
  const yd = aim(youFrom, pressAt, 0, { width: 60 * S, short: 0.04, bow: 0.05 })
  const you = aim(youFrom, pressAt, youPress - SETTLE - yd.t1, { width: 60 * S, short: 0.04, bow: 0.05 })
  // The divider follows the hand 1:1, grabbed a few pixels off the handle's middle; the handle catches
  // up under the hand in its first ~50 pt.
  const ax = land ? 0 : 1
  const h0 = mac.eEnd - g / 2
  const p0 = pressAt[ax]
  const p1 = onHandle[ax]
  const hm = land ? W / 2 : H / 2
  divFrom = div.t0
  divEdge = (t: number) => {
    const p = at(div, t)[ax]
    return p + (h0 - p0) * (1 - clamp((p - p0) / (50 * ui))) + (hm - p1) * clamp((p - p0) / (p1 - p0)) + g / 2
  }

  // The puller's throw: they let go SLIDE_LEAD before the divider starts, so the canvas is still
  // coasting as your pointer takes the divider. It carries everything but their own cursor off the right
  // edge: the frame (its name sits on its left edge), the sticker, the others' cursors.
  const sk = L.sticker
  const far = Math.min(L.logo.x, L.frame.x - 2 * L.z, sk.x - sk.hx - 6 * L.z, L.rests.sticker[0] - 4 * S, L.rests.watch[0] - 4 * S)
  const need = W - far + 40 * S
  const peak = need / THROW_PACE
  const exitX = W + 40 * S
  const out = div.t0 - SLIDE_LEAD - throwFor(L.rests.frame, 0, need, peak, ui, exitX).let0 - HOLD

  // The welcomer brings the sticker from the toolbar's image button, in from an edge that's already
  // canvas (never from under the dock). It lands about half a second after the frame is made (later if
  // there's time to spare, below), and never starts before the window is full.
  const enter1 = land ? outside(L, 'right', 0.7) : outside(L, 'left', 0.8)
  const probe = bringSticker(L, { from: 'dock', enter: enter1, t: 0 })
  const stickerAt = (after: number) => bringSticker(L, { from: 'dock', enter: enter1, t: Math.max(FULL, frame.release + after - probe.released) })

  // The waver comes in as the window fills, to the logo's top right, watches, and waves as the sticker
  // lands: a welcome. (In 3b their wave came as they arrived, while everyone else was busy, so all three
  // finished together, and nothing but resting hands moved for 1.3 to 1.6 s before the throw.)
  const waverFrom = outside(L, 'right', land ? 0.14 : 0.68)
  const comes = arrive(L, waverFrom, L.rests.watch, FULL)
  const cheerFor = (s: StickerBeat) => wave(smooth ? Math.max(comes.rests, s.released + CHEER) : comes.moves[0].t1 + 80)
  // Everyone has settled once the welcomer has deselected, the wave is over and the puller has pressed Escape.
  const settledFor = (s: StickerBeat) => Math.max(s.deselect + 110, cheerFor(s).begins + 700, frame.esc, frame.off.t1)

  // The smoothness pass (task 3c, her rule: no dead holds): any time to spare before the throw goes to
  // the sticker landing a little later (at most 0.9 s more), so all that's left is one READ: the making,
  // done, held still for a moment. (Throwing sooner instead left the canvas empty after the throw, since
  // the throw is tied to the divider.)
  let st = stickerAt(480)
  if (smooth) st = stickerAt(480 + clamp(out - READ - settledFor(st), 0, 900))
  const welcomer = person(1, enter1, st.begins, st)
  const cheer = cheerFor(st)
  const waver = person(2, waverFrom, FULL, comes, cheer)

  // From where they rest: their drifting hand settles back onto it, holds still for the press, then throws.
  const d = frame.off.to
  const fling = throwFor(d, out + HOLD, need, peak, ui, exitX)
  const still: Move = { from: d, to: d, t0: out, t1: out, strokes: [] }
  const toss: Beat = { begins: out, moves: [still, fling.hand], presses: [out], rests: Infinity }
  const puller = person(0, onHandle, 0, pull, frame, toss)

  // Who's who: the puller, the welcomer (over the interface: they work the toolbar) and the waver.
  const who = crew(env)
  const M: Making = {
    L,
    frame,
    sticker: { beat: st, by: who[1] },
    people: [
      { part: waver, who: who[2] },
      { part: puller, who: who[0], become: (ms) => OUT(win(ms, cross, 240)), away: (ms) => ms <= cross, holdsView: out },
      { part: welcomer, who: who[1], over: true },
    ],
    // The logo's on the move until it's let go; the puller's selection is on it from when they're a
    // collaborator until they start the frame.
    logo: { at: logoAt, selected: { by: who[0], from: cross, until: frame.press } },
  }

  return { L, mac, ui, S, land, k0, P0, M, st, welcomer, edgeAt, logoAt, DRAG, out, fling, you, div, who }
}

/* ---------------------------------------------------------------- drawing */

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * LOOP
  if (!env.logo) {
    // No logo yet: tldraw's empty window.
    const ui = screenOf(splitLayout(W, H, env), true, env).M.ui
    ctx.fillStyle = TL.canvas
    ctx.fillRect(0, 0, W, H)
    pageMenu(ctx, 12 * ui, 12 * ui, ui)
    toolbar(ctx, W / 2, H - 8 * ui, ui, TOOL.select)
    madeWith(ctx, W, H, ui)
    return
  }
  const G = plan(ctx, W, H, env)
  const { L, mac, ui, S, land } = G

  // The two worlds: theirs, and tldraw's window wherever its edge is.
  const e = G.edgeAt(ms)
  const view: Box = land ? { x: e, y: 0, w: W - e, h: H } : { x: 0, y: e, w: W, h: H - e }
  const theirs: Box = land ? { x: 0, y: 0, w: e, h: H } : { x: 0, y: 0, w: W, h: e }
  ctx.fillStyle = THEIRS
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = MAC.dark
  // (never a negative size: canvas would paint it the other way)
  if (land) ctx.fillRect(0, 0, Math.max(0, e - mac.g), H)
  else ctx.fillRect(0, 0, W, Math.max(0, e - mac.g))
  // The divider handle, in the middle of the gap, at the screen's middle.
  const pw = Math.max(2, Math.round((MAC.pillW * ui) / 2) * 2)
  const ph = MAC.pillH * ui
  ctx.fillStyle = MAC.pill
  if (land) roundRect(ctx, e - mac.g / 2 - pw / 2, H / 2 - ph / 2, pw, ph, pw / 2)
  else roundRect(ctx, W / 2 - ph / 2, e - mac.g / 2 - pw / 2, ph, pw, pw / 2)
  ctx.fill()
  ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
  ctx.fillRect(view.x, view.y, view.w, view.h)

  // The canvas, through tldraw's window, panned by the throw: the making (../making.ts) draws the frame,
  // the logo in black wherever it is, the sticker, the selections, and the cursors among the shapes.
  const look = { window: view, pan: G.fling.shift(ms) }
  drawCanvas(ctx, G.M, ms, env, look)

  // Their logo in white, outside tldraw's window: the part of it not yet pulled in, then (as your
  // pointer drags the divider back) at home in their window again, wherever the window has uncovered it.
  const white = (b: Box, img: HTMLCanvasElement, area: Box) => {
    if (area.w <= 0 || area.h <= 0) return
    ctx.save()
    clip(ctx, area)
    ctx.drawImage(img, b.x, b.y, b.w, b.h)
    ctx.restore()
  }
  const home = logoWhite(env.logo, L.lw * G.k0, L.lh * G.k0)
  const homeBox: Box = { x: G.P0[0] - home.width / 2, y: G.P0[1] - home.height / 2, w: home.width, h: home.height }
  if (ms < G.DRAG) white(homeBox, home, theirs)
  else if (ms < G.out) white(G.logoAt(ms), logoWhite(env.logo, L.lw, L.lh), theirs)
  else {
    const gw = Math.max(0, e - mac.g)
    white(homeBox, home, land ? { x: 0, y: 0, w: gw, h: H } : { x: 0, y: 0, w: W, h: gw })
  }

  // tldraw's interface rides with its window. The welcomer's button shows tldraw's hover, then press.
  let hover = -1
  let pressed = false
  const wq = where(G.welcomer, ms, S)
  if (wq) {
    const q: P = [wq[0] + look.pan[0], wq[1] + look.pan[1]]
    const tb = toolCentre(view.x + view.w / 2, H - 8 * ui, ui, TOOL.image)
    if (Math.abs(q[0] - tb[0]) < 24 * ui && Math.abs(q[1] - tb[1]) < 24 * ui) {
      hover = TOOL.image
      pressed = ms >= G.st.press && ms < G.st.released
    }
  }
  trafficLights(ctx, view.x, view.y, ui)
  pageMenu(ctx, view.x + 12 * ui, view.y + mac.bar + 12 * ui, ui)
  toolbar(ctx, view.x + view.w / 2, H - 8 * ui, ui, TOOL.select, 1, false, { hover, pressed })
  madeWith(ctx, W, H, ui)

  // Over the toolbar: the sticker in the welcomer's hand, coming up out of it, and the welcomer.
  drawOver(ctx, G.M, ms, look)

  // Your own pointer is the system's: above everything until it joins tldraw, and again at the end,
  // when it comes back in at the edge, takes the divider and rests on its handle.
  const puller = G.M.people[1]
  if (puller.away!(ms)) drawPlayer(ctx, puller, ms, S)
  if (ms >= G.you.t0) {
    const q = ms < G.div.t0 ? at(G.you, ms) : at(G.div, ms)
    becoming(ctx, q[0], q[1], S, G.who[0].color, G.who[0].name, 0, press(ms, G.div.t0 - HOLD))
  }
}

export const pull: Direction = {
  id: 'pull',
  title: 'Pull it in: their logo comes into tldraw',
  note: 'her split-screen idea (5 Dec, night), with the outro she picked from the motion review (6 Dec), on the shared making (6 Dec)',
  idea: 'Your pointer reaches out of tldraw’s window, grabs their logo and pulls it in; the window grows with the pull until it fills the screen and people join. The puller makes a frame round the logo, named for what they use tldraw for, and the welcomer sticks “Welcome to tldraw” over its corner. Then the puller throws the canvas off with the hand tool, and your pointer drags the split-view divider back to the middle, where the loop starts.',
  variants: ['Pull it in', 'Before the smoothness pass (3b’s timing)'],
  frameName: true,
  draw,
}
