import { clamp, ctx2d, cursor, fitLogo, hexToRgb, idOf, lerp, logoTinted, madeWith, makeCanvas, memo, memoGet, mixHex, pageMenu, roundRect, TAG_PAD, tagText, TL, tldrawMark, toolbar, toolCentre, TOOL, uiScale, type Box, type Ctx, type Env } from '../kit'
import { aim, at, drift, minJerk, press, type Move, type P } from '../hand'
import { brandColour } from '../brands'
import { ONE_ALL_WHITE, oneWhite } from '../../lib/logo'
import { geoShape, nearestTl } from '../tl-shapes'
import { MOVE, OUT } from './notes'
import { crew, type Layout } from './split'

/*
 * "Pull it in", Sakshi's idea from her feedback on the split screen (5 Dec, night),
 * reworked after her notes on it (5 Dec, late night, and 6 Dec).
 *
 * Their half is the outside world: black, their logo in white, not a canvas. Our half
 * is a tldraw window, white. A pointer reaches out, grabs their logo and pulls it in;
 * the part of the logo inside tldraw's window is black (her rule, 6 Dec: the logo is one
 * colour, white on black, black on white). The window grows WITH the pull (her note,
 * 6 Dec: no pause between them): it opens as the drag starts and the screen is full as
 * the logo arrives in the middle. The pointer turns into a multiplayer cursor once it's
 * back inside, and two more people come in as the canvas fills: one waves hello by the
 * logo, one brings the welcome.
 *
 * The welcome, from her board (6 Dec): once the logo is in, the puller draws a rectangle
 * round it in the brand's colour (../brands.ts, the nearest in tldraw's style panel,
 * pattern fill, as she styled it; black for a black brand), behind the logo from the start
 * (her note), the logo centred in it. The welcomer drags a "Welcome to tldraw" sticker out
 * of the toolbar's image button (her liberty: real tldraw opens a file picker there) onto
 * its bottom-right corner. The other welcomes she tried (typed, sticky note, the sticker
 * alone) were dropped on 6 Dec; f107296 still has their code.
 *
 * Every hand moves the way people move a mouse (../hand.ts): a quick stroke that falls a
 * little short, then a small correction; timed by Fitts's law, slower when dragging; a
 * settle before each press.
 *
 * The loop: the canvas pans on (sideways, in every format) while the window shrinks
 * back to its half; once the canvas copy has gone, their white logo is back in their
 * black world = the first frame.
 *
 * Mac split view (her note, 6 Dec, task (c); v3, v2 kept to compare): the same story on a
 * Mac screen in split view, the structure measured from her screenshot (2380x1546 at 1.5 px
 * a point: WhatsApp left, Chrome right), not its apps' looks: two windows with square
 * corners; a black gap between them with a grey pill handle at the screen's middle;
 * inactive grey traffic lights on tldraw's window. The black strip her screenshot has
 * along the top is left out (her note, 6 Dec: it read as a bar of nothing). Their
 * world is the left (top, in 9:16) window, in macOS's dark window grey so the black gap
 * still reads; tldraw is the other. Pulling it in, tldraw's window takes the screen:
 * the gap and handle ride with its edge and slide off. Everything in points, at tldraw's
 * interface scale: one screen, one scale.
 *
 * The outro with causes (her pick from the motion review, 6 Dec, task 1; v4, v3 kept to
 * compare). v3's outro was the only move with no hand behind it, and the loudest: the canvas
 * panned off at ~8000 px/s on a hesitate-then-whip curve. In v4, Kofi takes the hand tool and
 * throws the canvas off to the right: it follows his hand while he holds it, then coasts on
 * with tldraw's own friction (HandTool Dragging.complete → editor.slideCamera, tldraw 5.7.0:
 * the pointer velocity smoothed by half every 16 ms, 0.09 friction a 60 Hz frame, stopping
 * under 0.01). Noor and Mei go with the canvas (their cursors sit on the page); Kofi's hand
 * follows through off the screen. Your own black pointer then comes in at the left edge and
 * drags the split-view divider back to the middle; their window uncovers their white logo as
 * its edge passes (the pull in reverse, no fade). It starts while the canvas is still coasting
 * (the choreograph skill: overlap, so the two read as one rightward move). The pointer rests
 * on the divider's handle: the first frame, and the opening reach starts from there.
 * (Liberty: in real tldraw a collaborator's pan moves only their own view unless you follow
 * them.) In 9:16 the throw is sideways too; its axis is task 5.
 *
 * Choreography (the choreograph skill; times in ms, worked out per logo and format):
 *   Lead      the logo: still until the hand has it, then dragged 1:1 with the hand, as
 *             tldraw drags a shape.
 *   Support   the window edge: TOGETHER with the logo, carried by the same hand. It runs on
 *             the drag's main stroke: same start, same minimum-jerk curve, same peak, same
 *             stop, so the two read as one gesture. The hand's small correction after that
 *             lands on a full canvas. The page menu and toolbar ride with the edge at one size.
 *   Support   the puller: crosses back over the moving edge = joins the canvas: their
 *             colour and name tag come in together (240 OUT).
 *   Support   the waver comes in as the window fills; the welcomer brings the sticker
 *             about half a second after the rectangle is drawn.
 *   Static    everything else.
 */

const TAG_H = 12 * 1.35 + 6 // a collaborator's name tag, in UI units (kit.cursor)
const THEIRS = '#000000' // their world: black, the logo in white

export const ENTER = 120 // the pointer comes in
export const SETTLE = 110 // on the target, before pressing
export const HOLD = 90 // button down before the hand moves (tldraw starts a drag after a few pixels)
const OUT_START = 6700
const OUT_DUR = 900
const LOOP = 8000

// v4's throw (tldraw 5.7.0: InputsManager.updatePointerVelocity, Editor.slideCamera, options).
const TICK = 1000 / 60
const VEL_SMOOTH = 1 - Math.pow(0.5, TICK / 16) // the pointer velocity's smoothing a tick
const FRICTION = 0.09 // cameraSlideFriction, a 60 Hz frame
const SLIDE_STOP = 0.01 // speedThreshold
// The hand's top speed while it holds the canvas: the distance the canvas must go over this, so
// the throw takes the same time in every format (16:9 with Replit: ~2.9 px/ms, the pull's edge ~3.8).
export const THROW_PACE = 540
export const END_REST = 250 // your pointer is still on the divider's handle this long before the loop ends
export const SLIDE_LEAD = 350 // the divider starts this long after Kofi lets go, while the canvas still coasts

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

// macOS split view, in points, from her screenshot (1.5 px a point).
export const MAC = {
  gap: 10, // the black gap between the windows (15 px)
  pillW: 3.5, // the divider handle: a grey pill (5 x 85 px), at the screen's middle
  pillH: 57,
  pill: '#8b8b8b',
  bar: 36, // tldraw's title bar: the lights centred in it, in the canvas colour
  light: 12, // traffic lights: 12 pt across, 20 apart, the first centred 18 in and 18 down
  pitch: 20,
  lightAt: 18,
  dark: '#1e1e1e', // their window: macOS's dark window grey, so the black gap shows
}

/** Where the two windows are. v2 has none of the Mac's furniture (all zero). */
export interface Screen {
  mac: boolean
  ui: number
  g: number // the gap
  bar: number // tldraw's title bar
  e0: number // tldraw window's leading edge (x, or y in 9:16) at rest
  eEnd: number // ... and once it has the screen
  y0: number // the canvas's top, once the window has the screen
}

export function screenOf(L: Layout, mac: boolean, env: Env): { L: Layout; M: Screen } {
  const ui = uiScale(L.ours.w, L.S)
  if (!mac) return { L, M: { mac, ui, g: 0, bar: 0, e0: L.land ? L.W / 2 : L.H / 2, eEnd: 0, y0: 0 } }
  const { W, H, land } = L
  // A whole, even number of pixels, so the gap sits exactly on the middle with crisp edges
  // and the two windows come out the same width to the pixel.
  const g = Math.max(2, Math.round((MAC.gap * ui) / 2) * 2)
  const bar = MAC.bar * ui
  const theirs: Box = land ? { x: 0, y: 0, w: W / 2 - g / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 - g / 2 }
  const ours: Box = land ? { x: W / 2 + g / 2, y: 0, w: W / 2 - g / 2, h: H } : { x: 0, y: H / 2 + g / 2, w: W, h: H / 2 - g / 2 }
  let logo: Box | null = null
  if (env.logo) {
    // As the split fits it (split.ts), in their window now.
    const { w, h } = fitLogo(env.logo, theirs.w, theirs.h, 0.46, 0.66, 0.4)
    logo = { x: theirs.x + (theirs.w - w) / 2, y: theirs.y + (theirs.h - h) / 2, w, h }
  }
  const e0 = land ? ours.x : ours.y
  return { L: { ...L, theirs, ours, logo }, M: { mac, ui, g, bar, e0, eEnd: 0, y0: bar } }
}

/** Inactive traffic lights, at a window's top-left corner. */
export function trafficLights(ctx: Ctx, x: number, y: number, ui: number) {
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.13)'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc(x + (MAC.lightAt + i * MAC.pitch) * ui, y + MAC.lightAt * ui, (MAC.light / 2) * ui, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export const textFont = (size: number) => `400 ${size}px 'Shantell Sans', sans-serif`

const WELCOME = 'Welcome to tldraw'

/**
 * The logo in one colour (her rule, 6 Dec: white on black, full black on white). Parts of
 * the logo that are white (a letter knocked out of a badge) become see-through, so a badge
 * stays a badge, reversed. A logo drawn all in white (a version for dark backgrounds, as the
 * Snaptrude and Aries files are) would vanish that way, so there the whole shape is the ink.
 *
 * `draft` (env.draft, the Size slider held): the nearest one already made, the callers draw it to size. A bit soft
 * while it's held when it grows; exact again once it's let go.
 */
export function logoOne(logo: NonNullable<Env['logo']>, w: number, h: number, color: string, draft = false): HTMLCanvasElement {
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  const of = `${idOf(logo)}:${color}`
  const key = (w: number, h: number) => `one:${idOf(logo)}:${w}:${h}:${color}`
  if (draft) {
    const near = nearestMade(of, w, key)
    if (near) return near
  }
  return memo(key(w, h), () => {
    made(of, w, h)
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.imageSmoothingQuality = 'high'
    x.drawImage(oneFull(logo, color), 0, 0, w, h)
    return c
  })
}

/** How much bigger each bake logoDrawn makes is than the last: a zoom bakes only a few sizes, each one drawn smaller. */
const DRAWN_STEP = 1.08

/**
 * logoOne for a logo drawn `drawnW` wide, in ctx's units, through ctx's transform. Baked at the layout's size (lw × lh),
 * as before, unless that lands it bigger on screen: then baked bigger, in steps of 8%, so it's never stretched. Her
 * report (8 Dec): 1:1's logo soft while the camera zooms into the canvas, drawn up to 1.18× its bake for about 2 s of
 * each loop. Drawn smaller (every other size, and 1:1 once it lands) it's exactly what it was.
 */
export function logoDrawn(ctx: Ctx, logo: NonNullable<Env['logo']>, lw: number, lh: number, drawnW: number, color: string, draft = false): HTMLCanvasElement {
  const t = ctx.getTransform()
  const up = (drawnW * Math.hypot(t.a, t.b)) / lw
  const k = up > 1.001 ? Math.pow(DRAWN_STEP, Math.ceil(Math.log(up) / Math.log(DRAWN_STEP) - 1e-9)) : 1
  return logoOne(logo, lw * k, lh * k, color, draft)
}

/**
 * The logo in one colour at its own size (the rule in logoOne), made once per colour; every size is this, scaled.
 * Its white is made clear BEFORE it's scaled (T8): scaled first, the soft edge where ink meets a white part turned
 * grey, and grey counts as ink, so it drew solid and the letters came out a pixel bolder round their white counters
 * (a PNG on a white box keeps its counters white). A logo with no white part looks the same either way.
 */
function oneFull(logo: NonNullable<Env['logo']>, color: string): HTMLCanvasElement {
  return memo(`oneFull:${idOf(logo)}:${color}`, () => {
    const w = logo.image.width
    const h = logo.image.height
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.drawImage(logo.image, 0, 0)
    try {
      const d = x.getImageData(0, 0, w, h)
      const px = d.data
      const white = (i: number) => oneWhite(px, i)
      let ink = 0
      let lightInk = 0
      for (let i = 0; i < px.length; i += 4) {
        ink += px[i + 3]
        lightInk += px[i + 3] * white(i)
      }
      const allWhite = lightInk > ink * ONE_ALL_WHITE
      const [r, g, b] = hexToRgb(color)
      for (let i = 0; i < px.length; i += 4) {
        if (!allWhite) px[i + 3] = Math.round(px[i + 3] * (1 - white(i)))
        px[i] = r
        px[i + 1] = g
        px[i + 2] = b
      }
      x.putImageData(d, 0, 0)
      return c
    } catch {
      return logoTinted(logo, w, h, color)
    }
  })
}

/** The sizes logoOne has made, by logo and colour (a logo keeps its shape, so its width is enough to compare). */
const oneMade = new Map<string, [number, number][]>()
function made(of: string, w: number, h: number) {
  const list = oneMade.get(of) ?? []
  list.push([w, h])
  if (list.length > 24) list.shift()
  oneMade.set(of, list)
}
/** The made one nearest `w`: the smallest at least as wide (drawn smaller stays crisp), else the widest. */
function nearestMade(of: string, w: number, key: (w: number, h: number) => string): HTMLCanvasElement | undefined {
  const list = (oneMade.get(of) ?? []).filter(([mw, mh]) => memoGet(key(mw, mh)))
  oneMade.set(of, list)
  const up = list.filter(([mw]) => mw >= w).sort((a, b) => a[0] - b[0])[0]
  const best = up ?? list.sort((a, b) => b[0] - a[0])[0]
  return best && memoGet<HTMLCanvasElement>(key(best[0], best[1]))
}

/** The logo in white for their black world (see logoOne). */
export const logoWhite = (logo: NonNullable<Env['logo']>, w: number, h: number) => logoOne(logo, w, h, '#ffffff')

/* ---------------------------------------------------------------- the sticker */

// In sticker units; drawn at the canvas zoom. A die-cut sticker: tldraw's blue card,
// tldraw's mark on a white tile, the words in tldraw's handwriting, a white cut edge.
export const ST = { h: 84, pad: 18, mark: 48, gap: 16, right: 26, font: 36, edge: 8, radius: 22, tilt: -0.07 }

export function stickerSize(ctx: Ctx): { w: number; h: number; tw: number } {
  ctx.save()
  ctx.font = textFont(ST.font)
  const tw = ctx.measureText(WELCOME).width
  ctx.restore()
  return { w: ST.pad + ST.mark + ST.gap + tw + ST.right + ST.edge * 2, h: ST.h + ST.edge * 2, tw }
}

/** The sticker centred on (cx, cy) at scale `k`; `lift` 1 = held up off the canvas, 0 = stuck down. */
export function sticker(ctx: Ctx, cx: number, cy: number, k: number, lift: number) {
  const { w, h } = stickerSize(ctx)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(ST.tilt)
  ctx.scale(k, k)
  const iw = w - ST.edge * 2
  const ih = h - ST.edge * 2
  // The cut edge, with the shadow it casts: soft and low when held, tight once stuck.
  ctx.save()
  ctx.shadowColor = `rgba(0,0,0,${lerp(0.2, 0.22, lift)})`
  ctx.shadowBlur = lerp(5, 18, lift) * k
  ctx.shadowOffsetY = lerp(1.5, 9, lift) * k
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, -w / 2, -h / 2, w, h, ST.radius + ST.edge)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = TL.blue
  roundRect(ctx, -iw / 2, -ih / 2, iw, ih, ST.radius)
  ctx.fill()
  tldrawMark(ctx, -iw / 2 + ST.pad, -ST.mark / 2, ST.mark, '#ffffff', TL.blue)
  ctx.fillStyle = '#ffffff'
  ctx.font = textFont(ST.font)
  ctx.textBaseline = 'middle'
  ctx.fillText(WELCOME, -iw / 2 + ST.pad + ST.mark + ST.gap, 1)
  ctx.restore()
}

/* ---------------------------------------------------------------- v4's throw */

/**
 * A hand throwing the canvas (v4): one fast stroke from `from`, `L` long, `T` ms, the button let
 * go at `r` of the way through (just past its top speed, as a throw is). Returns the hand's move,
 * when it lets go, and where the canvas has got to at any time: 1:1 with the hand while held,
 * then tldraw's slide.
 */
function throwOf(from: P, t0: number, L: number, T: number, r: number, ui: number) {
  const hand: Move = { from, to: [from[0] + L, from[1] - 0.02 * L], t0, t1: t0 + T, strokes: [{ at: t0, dur: T, d: [L, -0.02 * L], bow: -0.03 }] }
  const let0 = t0 + r * T
  // tldraw's pointer velocity on each 60 Hz tick up to the release, in screen (CSS) px a ms.
  let v: P = [0, 0]
  const n = Math.floor((let0 - t0) / TICK)
  let prev = at(hand, let0 - n * TICK)
  for (let i = n - 1; i >= 0; i--) {
    const p = at(hand, let0 - i * TICK)
    v = [v[0] + ((p[0] - prev[0]) / ui / TICK - v[0]) * VEL_SMOOTH, v[1] + ((p[1] - prev[1]) / ui / TICK - v[1]) * VEL_SMOOTH]
    prev = p
  }
  // slideCamera: the camera moves by velocity × speed each tick, the speed (at most 1) losing
  // 9% a tick, until it's under 0.01. Back in frame pixels (× ui).
  const c0 = Math.min(Math.hypot(v[0], v[1]), 1)
  const f = 1 - FRICTION
  const ticks = c0 > SLIDE_STOP ? Math.floor(Math.log(SLIDE_STOP / c0) / Math.log(f)) : 0
  const slide = (dt: number) => {
    const k = Math.min(Math.max(0, dt), ticks * TICK) / TICK
    const s = (TICK * c0 * (1 - Math.pow(f, k))) / (1 - f)
    return [v[0] * ui * s, v[1] * ui * s] as P
  }
  const held = at(hand, let0)
  const shift = (t: number): P => {
    if (t <= t0) return [0, 0]
    if (t < let0) {
      const h = at(hand, t)
      return [h[0] - from[0], h[1] - from[1]]
    }
    const s = slide(t - let0)
    return [held[0] - from[0] + s[0], held[1] - from[1] + s[1]]
  }
  return { hand, let0, shift, total: shift(Infinity), speed: Math.hypot(v[0], v[1]) * ui, stopAt: let0 + ticks * TICK }
}

/**
 * The throw that carries the canvas `need` px to the right, with the hand's top speed `peak`
 * (px/ms). Kofi's hand must also leave the screen after letting go (`exitX`): if a throw doesn't
 * reach, he lets go a little earlier in a longer stroke.
 */
export function throwFor(from: P, t0: number, need: number, peak: number, ui: number, exitX: number) {
  let best = null as ReturnType<typeof throwOf> | null
  for (const r of [0.55, 0.5, 0.45, 0.4]) {
    let L = need
    let th = throwOf(from, t0, L, (1.875 * L) / peak, r, ui)
    for (let i = 0; i < 12; i++) {
      const slid = th.total[0] - (at(th.hand, th.let0)[0] - from[0])
      L = Math.max(40, (need - slid) / minJerk(r))
      th = throwOf(from, t0, L, (1.875 * L) / peak, r, ui)
    }
    best = th
    if (from[0] + L >= exitX) break
  }
  return best!
}

/* ---------------------------------------------------------------- the plan */

/** Everything the timeline needs, worked out from the layout. */
function plan(ctx: Ctx, L: Layout, M: Screen, outro: boolean) {
  const { W, H, S, u, land } = L
  // The split's interface size, kept as the window grows: tldraw's UI doesn't scale with its window.
  const ui = M.ui
  const lb = L.logo!
  const lw = lb.w
  const lh = lb.h
  const bottom = H - 8 * ui // the toolbar's bottom, once the window is full
  const trayTop = H - (8 + 48 + 42) * ui
  // The canvas zoom for the sticker: tldraw's 200-unit note would be about a fifth of the frame.
  const z = (land ? 1.05 : 1.35) * u
  const st = stickerSize(ctx)
  const objW = st.w * z
  const objH = st.h * z + objW * Math.abs(Math.sin(ST.tilt))

  // The rectangle round the logo. Her board (6 Dec, at 1080) had it 190 left of the logo,
  // 240 right, 234 above, 222 below; her note: centre the logo in it. So the same box, evened
  // out: 215 each side, 228 above and below. The logo sits in the middle of the screen.
  const m = Math.min(W, H)
  let pl = 0.199 * m
  let pr = pl
  let pt = 0.2115 * m
  let pb = pt
  const room = W * 0.86 - lw // keeps the far corner, and the hand drawing it, off the frame's edge
  if (pl + pr > room) {
    const k = Math.max(0.15, room / (pl + pr))
    pl *= k
    pr *= k
  }
  const top = M.y0 + 64 * ui // under the page menu
  const floor = trayTop - 16 * ui - objH / 2 // the sticker sits on the rectangle's bottom edge
  const mid = (M.y0 + H) / 2 // the canvas's middle
  let P1y = Math.min(mid, floor - pb - lh / 2)
  if (P1y - lh / 2 - pt < top) {
    const k = Math.max(0.3, (floor - top - lh) / (pt + pb))
    pt *= k
    pb *= k
    P1y = Math.min(mid, floor - pb - lh / 2)
  }
  const box: Box = { x: W / 2 - lw / 2 - pl, y: P1y - lh / 2 - pt, w: lw + pl + pr, h: lh + pt + pb }
  // The sticker straddles the bottom edge near the right corner, a little past it.
  const objMid = box.y + box.h
  const objX = Math.min(box.x + box.w - 0.36 * objW, W - 24 * S - objW / 2)

  // Their logo, from the middle of their world to the middle of the screen.
  const P0: P = [lb.x + lw / 2, lb.y + lh / 2]
  const P1: P = [W / 2, P1y]
  const end: Box = { x: P1[0] - lw / 2, y: P1[1] - lh / 2, w: lw, h: lh }
  // Where the hand holds it, from its centre: past the middle, towards its lower edge, so the
  // name tag the pointer gains on the way in hangs under the logo rather than over its letters.
  const grab: P = land ? [lw * 0.12, lh * 0.4] : [lw * 0.06, lh * 0.4]

  // The puller: reaches for the logo, settles, presses, drags it in, lets go. In v4 the pointer
  // starts on the split-view divider's handle, where it came to rest at the end of the last loop:
  // on the grey pill, a little off its middle, as a hand leaves it.
  const onHandle: P = land ? [W / 2, H / 2 + 9 * ui] : [W / 2 + 9 * ui, H / 2]
  const enter: P = outro ? onHandle : land ? [W + 30 * S, H * 0.78] : [W * 0.8, H + 30 * S]
  const reach = aim(enter, [P0[0] + grab[0], P0[1] + grab[1]], ENTER, { width: Math.min(lw, lh), short: 0.07, side: 0.02, bow: 0.07 })
  const GRAB = reach.t1 + SETTLE
  const DRAG = GRAB + HOLD
  // Placing it in the middle by eye: a touch past, then nudged back.
  const drag = aim(P0, P1, DRAG, { width: lh, drag: true, short: -0.035, side: -0.012, bow: -0.05 })
  const RELEASE = drag.t1 + HOLD
  const logoAtT = (t: number): P => (t < DRAG ? P0 : at(drag, t))

  // The window grows with the pull, carried by the same hand: its edge runs on the drag's main
  // stroke (same start, same minimum-jerk curve), so it opens as the logo starts to move and
  // the screen is full as the logo arrives. The small correction after that is on a full canvas.
  const main = drag.strokes[0]
  const FULL = main.at + main.dur
  const span = M.e0 - M.eEnd
  // (v4: from the moment your pointer starts dragging the divider back, the edge is wherever it is.)
  let divFrom = Infinity
  let divEdge = (t: number) => t
  const edgeAt = (t: number) =>
    t >= divFrom ? divEdge(t) : M.eEnd + (t < OUT_START || outro ? span * (1 - minJerk((t - main.at) / main.dur)) : span * MOVE(win(t, OUT_START, OUT_DUR)))
  // The pointer is in the canvas again once it's past the moving edge.
  let cross = RELEASE
  for (let t = DRAG; t <= RELEASE; t += 5) {
    const c = logoAtT(t)
    if ((land ? c[0] + grab[0] : c[1] + grab[1]) >= edgeAt(t)) {
      cross = t
      break
    }
  }

  // Then the puller draws the rectangle: R (the rectangle tool), a press at its top-left corner,
  // a quick drag to the bottom-right, let go; tldraw selects the new shape; Escape. It sits
  // behind the logo the whole time (her note, 6 Dec: drawn on top it looked wrong; real tldraw
  // would put a new shape on top, so this is her liberty, as the sticker's button is).
  const held0: P = [P1[0] + grab[0], P1[1] + grab[1]]
  const toStart = aim(held0, [box.x, box.y], RELEASE + 160, { width: 24 * S, short: 0.06, side: 0.02, bow: 0.08 })
  const rp = toStart.t1 + SETTLE
  // A rough box, not a precise target: a quick, confident drag (Fitts's width = a third of its height).
  const rdrag = aim([box.x, box.y], [box.x + box.w, box.y + box.h], rp + HOLD, { width: box.h / 3, drag: true, short: -0.025, side: 0.012, bow: 0.05 })
  const release = rdrag.t1 + 70
  // Then rests inside it, under the left of the logo (her board).
  const rest = aim([box.x + box.w, box.y + box.h], [end.x + lw * 0.18, end.y + lh + (box.y + box.h - end.y - lh) * 0.3], release + 520, { width: 40 * S, short: 0.05, bow: -0.06 })
  const rect = { press: rp, drag: rdrag, release, esc: release + 870 }
  const after = [toStart, rdrag, rest]
  const DESELECT = rp // the logo's selection goes when the new shape starts

  // The welcomer (person 1): to the toolbar's image button, press, drag the sticker out and up
  // onto the rectangle's corner. Newcomers come in from edges that are already canvas, never
  // from under the dock.
  const from1: P = land ? [W + 30 * S, H * 0.7] : [-30 * S, H * 0.8]
  const btn = toolCentre(W / 2, bottom, ui, TOOL.image)
  const onBtn: P = [btn[0] + 4 * ui, btn[1] + 5 * ui] // over the icon, a hair low and right, as people do
  const held: P = [-st.w * z * 0.3, st.h * z * 0.22] // where the hand holds the sticker, from its centre
  const dropTo: P = [objX + held[0], objMid + held[1]]
  const go = (t0: number) => {
    const t1 = aim(from1, onBtn, t0, { width: 40 * ui, short: 0.05, side: -0.02, bow: 0.08 })
    const pressAt1 = t1.t1 + SETTLE
    const dropAt = pressAt1 + HOLD
    const drop = aim(onBtn, dropTo, dropAt, { width: objH, drag: true, short: -0.03, side: 0.015, bow: 0.06 })
    return { t1, pressAt1, dropAt, drop, released1: drop.t1 + HOLD }
  }
  // The sticker lands about half a second after the rectangle is drawn.
  const trip = go(0)
  const w1 = go(Math.max(FULL, release + 480 - trip.released1))
  // Then steps off onto the sticker's lower edge, two thirds along (her board).
  const rest1 = aim(dropTo, [objX - objW / 2 + objW * 0.68, objMid + objH / 2 + 2 * S], w1.released1 + 140, { width: 40 * S, short: 0.04 })
  const deselect1 = rest1.t1 + SETTLE

  // The waver (person 2): comes in as the window fills, to the logo's top right, and waves.
  const waverFrom: P = land ? [W + 30 * S, H * 0.14] : [W + 30 * S, H * 0.68]
  const waverRest: P = [P1[0] + lw * 0.28, end.y - 42 * S]
  const wave = aim(waverFrom, waverRest, FULL, { width: 60 * S, short: 0.06, bow: 0.12 })

  // The outro: the canvas pans on sideways by D (a hand-tool pan, in every format, so nothing
  // passes through the dock) while the window shrinks back along its own axis.
  const objLeft = objX - objW / 2 - 6 * z
  const nearest = Math.min(end.x, objLeft - 4 * S, at(rest, Infinity)[0] - 4 * S, at(rest1, Infinity)[0] - 4 * S, waverRest[0] - 4 * S, box.x - 2 * z)
  const D = W - nearest + 8 * S
  let shiftAt = (t: number): P => [D * MOVE(win(t, OUT_START, OUT_DUR)), 0]
  // Their logo is back once the canvas copy has gone.
  let back = OUT_START + OUT_DUR
  for (let t = OUT_START; t <= OUT_START + OUT_DUR; t += 10) {
    if (end.x + shiftAt(t)[0] >= W) {
      back = t
      break
    }
  }

  // v4's outro, worked out backwards from the loop's end. Your pointer has the divider's handle
  // back in the middle END_REST before the loop ends: that's when its drag lands.
  const drift0 = Math.max(DESELECT, rest.t1) + 200 // when Kofi's resting hand starts to drift
  let out = OUT_START
  let you: Move | null = null
  let div: Move | null = null
  let fling: ReturnType<typeof throwFor> | null = null
  if (outro) {
    const g = M.g
    // In at the left (top, in 9:16) edge, a little off the handle's line; a press right at the
    // edge, where the divider is (tldraw has the whole screen, so the handle is just off it).
    const pressAt: P = land ? [2 * S, onHandle[1] + 5 * S] : [onHandle[0] + 5 * S, 2 * S]
    const youFrom: P = land ? [-30 * S, H * 0.64] : [W * 0.64, -30 * S]
    // Back to the middle: a loose target (nothing marks the middle), a drag, a little short, then
    // nudged onto it.
    const dv = (t0: number) => aim(pressAt, onHandle, t0, { width: 160 * u, drag: true, short: 0.05, side: 0, bow: -0.015 })
    const divDur = dv(0).t1
    div = dv(LOOP - END_REST - divDur)
    const youPress = div.t0 - HOLD
    const yd = aim(youFrom, pressAt, 0, { width: 60 * S, short: 0.04, bow: 0.05 })
    you = aim(youFrom, pressAt, youPress - SETTLE - yd.t1, { width: 60 * S, short: 0.04, bow: 0.05 })
    // The divider follows the hand 1:1. It's grabbed a few pixels off the handle's middle (the
    // handle is just off the screen); the handle catches up under the hand in its first ~50 pt.
    const ax = land ? 0 : 1
    const h0 = M.eEnd - g / 2 // the handle's middle while tldraw has the screen
    const p0 = pressAt[ax]
    const p1 = onHandle[ax]
    const hm = land ? W / 2 : H / 2
    const dm = div
    divFrom = div.t0
    divEdge = (t: number) => {
      const p = at(dm, t)[ax]
      const catchUp = clamp((p - p0) / (50 * ui))
      return p + (h0 - p0) * (1 - catchUp) + (hm - p1) * clamp((p - p0) / (p1 - p0)) + g / 2
    }
    // Kofi's throw: he lets go SLIDE_LEAD before the divider starts, so the canvas is still
    // coasting as your pointer takes the divider. It must carry everything but his own cursor off
    // the right edge.
    const far = Math.min(end.x, objLeft - 4 * S, at(rest1, Infinity)[0] - 4 * S, waverRest[0] - 4 * S, box.x - 2 * z)
    const need = W - far + 40 * S
    const kofi = at(rest, Infinity)
    const peak = need / THROW_PACE
    const probe = throwFor(kofi, 0, need, peak, ui, W + 40 * S)
    out = div.t0 - SLIDE_LEAD - probe.let0 - HOLD
    const d0 = drift(out, drift0, 0, S)
    fling = throwFor([kofi[0] + d0[0], kofi[1] + d0[1]], out + HOLD, need, peak, ui, W + 40 * S)
    shiftAt = fling.shift
  }

  return { ui, z, lw, lh, objW, P0, P1, grab, reach, GRAB, DRAG, RELEASE, logoAtT, edgeAt, cross, after, DESELECT, box, rect, ...w1, held, rest1, deselect1, wave, shiftAt, back, drift0, out, you, div, fling }
}

/* ---------------------------------------------------------------- drawing */

/**
 * A pointer that becomes a collaborator's cursor: `become` 0 is your own pointer
 * (black, no name), 1 is how everyone else sees a person (their colour, their name).
 */
export function becoming(ctx: Ctx, x: number, y: number, S: number, color: string, name: string, become: number, press: number) {
  // Wholly theirs: a collaborator's cursor, drawn as everyone's is (the same tag, so the tool's Cursors look finds it).
  if (become >= 1) return cursor(ctx, x, y, S, color, name, press)
  cursor(ctx, x, y, S, mixHex('#000000', color, become), undefined, press)
  if (become <= 0) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(S, S)
  ctx.globalAlpha *= become
  ctx.translate(13, 16)
  const s = lerp(0.96, 1, become)
  ctx.scale(s, s)
  ctx.font = `400 12px Inter, sans-serif`
  const tag = tagText(ctx, name)
  ctx.fillStyle = color
  roundRect(ctx, 0, 0, tag.w + 2 * TAG_PAD, TAG_H, 6)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(tag.text, TAG_PAD, TAG_H / 2 + 0.5)
  ctx.restore()
}

/** A person's selection as everyone else sees it: 1.5px at 70% in their colour, on the shape's bounds. */
export function theirSelection(ctx: Ctx, b: Box, S: number, color: string, rot = 0) {
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * S
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2)
  ctx.rotate(rot)
  ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h)
  ctx.restore()
}

export function pullItIn(ctx: Ctx, ms: number, env: Env, L0: Layout, mac = false, outro = false) {
  const { L, M } = screenOf(L0, mac, env)
  const { W, H, S, land } = L
  const ui0 = M.ui
  if (!env.logo || !L.logo) {
    ctx.fillStyle = TL.canvas
    ctx.fillRect(0, 0, W, H)
    pageMenu(ctx, 12 * ui0, 12 * ui0, ui0)
    toolbar(ctx, W / 2, H - 8 * ui0, ui0, TOOL.select)
    madeWith(ctx, W, H, ui0)
    return
  }
  const G = plan(ctx, L, M, outro && mac)
  const { ui, z, lw, lh, P1, grab } = G
  const [puller, welcomer, waver] = crew(env)
  // Layers, for exporting the pieces one by one (lab ?layers=bg,ui,logo,welcome,people:0,people:1,people:2).
  const want = (id: string) => !env.layers || env.layers.includes(id)

  // The two worlds: theirs black, tldraw's window wherever its edge is.
  const e = G.edgeAt(ms)
  const view: Box = land ? { x: e, y: 0, w: W - e, h: H } : { x: 0, y: e, w: W, h: H - e }
  // Everything that isn't tldraw's window (their window, and the Mac's black gap).
  const outside: Box = land ? { x: 0, y: 0, w: e, h: H } : { x: 0, y: 0, w: W, h: e }
  if (want('bg')) {
    ctx.fillStyle = THEIRS
    ctx.fillRect(0, 0, W, H)
    if (M.mac) {
      ctx.fillStyle = MAC.dark
      // (never a negative size: canvas would paint it the other way)
      if (land) ctx.fillRect(0, 0, Math.max(0, e - M.g), H)
      else ctx.fillRect(0, 0, W, Math.max(0, e - M.g))
      // The divider handle, in the middle of the gap, at the screen's middle.
      const pw = Math.max(2, Math.round((MAC.pillW * M.ui) / 2) * 2) // whole pixels, centred on the gap
      const ph = MAC.pillH * M.ui
      ctx.fillStyle = MAC.pill
      if (land) roundRect(ctx, e - M.g / 2 - pw / 2, H / 2 - ph / 2, pw, ph, pw / 2)
      else roundRect(ctx, W / 2 - ph / 2, e - M.g / 2 - pw / 2, ph, pw, pw / 2)
      ctx.fill()
    }
    ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
    ctx.fillRect(view.x, view.y, view.w, view.h)
  }

  const d = G.shiftAt(ms)
  const sh = (p: P): P => [p[0] + d[0], p[1] + d[1]]
  const clip = (b: Box) => {
    ctx.beginPath()
    ctx.rect(b.x, b.y, b.w, b.h)
    ctx.clip()
  }
  /** Their logo at c: black inside tldraw's window, white outside it. */
  const drawLogo = (c: P, alpha = 1, scale = 1) => {
    if (!want('logo')) return
    const dl = (img: HTMLCanvasElement, b: Box) => {
      if (b.w <= 0 || b.h <= 0) return
      ctx.save()
      clip(b)
      ctx.globalAlpha *= alpha
      ctx.translate(c[0], c[1])
      ctx.scale(scale, scale)
      ctx.drawImage(img, -lw / 2, -lh / 2)
      ctx.restore()
    }
    dl(logoOne(env.logo!, lw, lh, '#000000'), view)
    dl(logoWhite(env.logo!, lw, lh), outside)
  }
  /** v4: their logo back in their window, in white, wherever the window has uncovered it. */
  const homeLogo = () => {
    if (!want('logo')) return
    const g = Math.max(0, e - M.g)
    const b: Box = land ? { x: 0, y: 0, w: g, h: H } : { x: 0, y: 0, w: W, h: g }
    if (b.w <= 0 || b.h <= 0) return
    ctx.save()
    clip(b)
    ctx.drawImage(logoWhite(env.logo!, lw, lh), G.P0[0] - lw / 2, G.P0[1] - lh / 2)
    ctx.restore()
  }

  // The puller: your own pointer until it's back in the canvas, then a collaborator.
  let pc: P | null = null
  // (v4: from the first frame, resting on the divider's handle.)
  if (ms >= (G.you ? 0 : ENTER) && ms < G.DRAG) pc = at(G.reach, ms)
  else if (ms >= G.DRAG && ms < G.RELEASE) {
    const c = G.logoAtT(ms)
    pc = [c[0] + grab[0], c[1] + grab[1]]
  } else if (G.fling && ms >= G.out) {
    // v4: Kofi throws the canvas, and his hand follows through off the screen. His cursor is
    // where his hand is (he's moving the view), not on the page.
    pc = at(G.fling.hand, ms)
  } else if (ms >= G.RELEASE) {
    // The latest of the hand's moves since letting go that has started.
    let m = G.after[0]
    for (const n of G.after) if (ms >= n.t0) m = n
    const a = at(m, ms)
    const b = drift(ms, G.drift0, 0, S)
    pc = sh([a[0] + b[0], a[1] + b[1]])
  }
  const become = OUT(win(ms, G.cross, 240))
  const pullerPress = press(ms, G.GRAB) + press(ms, G.DESELECT) + (G.fling ? press(ms, G.out) : 0)

  // The welcomer's hand.
  let wc: P | null = null
  if (ms >= G.t1.t0) {
    wc = ms < G.rest1.t0 ? (ms >= G.dropAt ? at(G.drop, ms) : at(G.t1, ms)) : at(G.rest1, ms)
    const b = drift(ms, G.rest1.t1 + 300, 1, S)
    wc = sh([wc[0] + b[0], wc[1] + b[1]])
  }
  const welcomerPress = press(ms, G.pressAt1) + press(ms, G.deselect1)

  // The sticker in the hand: centred off the hand by `held`; on the canvas once let go.
  let thing: P | null = null
  let lift = 0
  if (ms >= G.dropAt) {
    const h = ms < G.released1 ? at(G.drop, ms) : at(G.drop, Infinity)
    thing = sh([h[0] - G.held[0], h[1] - G.held[1]])
    lift = ms < G.released1 ? 1 : 1 - OUT(win(ms, G.released1, 320))
  }
  const dragging = thing !== null && ms < G.released1
  const thingSelected = thing !== null && ms < G.deselect1

  // The rectangle round the logo, from its first corner to the hand, as tldraw draws it while
  // the drag is on; in the puller's colour as everyone else sees their selection.
  const rectCol = nearestTl(brandColour(env))
  const drawRect = () => {
    if (ms < G.rect.press || !want('welcome')) return
    const h = at(G.rect.drag, ms)
    const [x0, y0] = sh([G.box.x, G.box.y])
    const [x1, y1] = sh(h)
    const b: Box = { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }
    geoShape(ctx, b.x, b.y, b.w, b.h, z, { geo: 'rectangle', dash: 'solid', fill: 'pattern', size: 's', color: rectCol, seed: 7 })
    if (ms < G.rect.esc && b.w > 1 && b.h > 1) theirSelection(ctx, b, S, puller.color)
  }

  // Canvas content, inside tldraw's window.
  ctx.save()
  clip(view)

  drawRect() // behind the logo, from the start
  if (ms >= G.out) drawLogo(sh(P1))
  // The puller's selection, from the moment they're a collaborator until they click away.
  if (want('people:0') && ms >= G.cross && ms < G.DESELECT) {
    const c = G.logoAtT(Math.min(ms, G.RELEASE))
    theirSelection(ctx, { x: c[0] - lw / 2, y: c[1] - lh / 2, w: lw, h: lh }, S, puller.color)
  }
  if (want('welcome') && thing && !dragging) {
    sticker(ctx, thing[0], thing[1], z * lerp(1, 1.035, lift), lift)
    if (thingSelected) theirSelection(ctx, { x: thing[0] - G.objW / 2, y: thing[1] - (stickerSize(ctx).h * z) / 2, w: G.objW, h: stickerSize(ctx).h * z }, S, welcomer.color, ST.tilt)
  }

  ctx.restore()

  // Their logo: in their world, in the hand, or back in their world for the next loop.
  if (ms < G.out) drawLogo(G.logoAtT(ms))
  else if (G.you) homeLogo()
  else if (ms >= G.back) {
    const t = OUT(win(ms, G.back, 300))
    drawLogo(G.P0, t, lerp(0.97, 1, t))
  }

  // Over the logo, inside tldraw's window: the people (tldraw draws collaborators' cursors
  // over every shape).
  ctx.save()
  clip(view)
  if (want('people:2') && ms >= G.wave.t0) {
    let p = at(G.wave, ms)
    // Hello: the quick side-to-side shake people give a cursor, dying away.
    const f = win(ms, G.wave.t1 + 80, 700)
    if (f > 0 && f < 1) {
      const amp = (1 - f) * (1 - f) * 10 * S
      p = [p[0] + Math.sin(f * Math.PI * 2 * 2.5) * amp, p[1] + Math.sin(f * Math.PI * 2 * 2.5 + 0.6) * amp * 0.25]
    }
    const b = drift(ms, G.wave.t1 + 800, 2, S)
    p = sh([p[0] + b[0], p[1] + b[1]])
    cursor(ctx, p[0], p[1], S, waver.color, waver.name)
  }
  // Once it's in the canvas, the puller is a collaborator: drawn with the others, under the interface.
  if (want('people:0') && pc && become > 0) becoming(ctx, pc[0], pc[1], S, puller.color, puller.name, become, pullerPress)
  ctx.restore()

  // tldraw's interface rides with its window. The welcomer's button shows tldraw's hover, then press.
  let hover = -1
  let pressed = false
  if (wc) {
    const tb = toolCentre(view.x + view.w / 2, H - 8 * ui, ui, TOOL.image)
    if (Math.abs(wc[0] - tb[0]) < 24 * ui && Math.abs(wc[1] - tb[1]) < 24 * ui) {
      hover = TOOL.image
      pressed = ms >= G.pressAt1 && ms < G.released1
    }
  }
  if (want('ui')) {
    if (M.mac) trafficLights(ctx, view.x, view.y, ui)
    pageMenu(ctx, view.x + 12 * ui, view.y + M.bar + 12 * ui, ui)
    toolbar(ctx, view.x + view.w / 2, H - 8 * ui, ui, TOOL.select, 1, false, { hover, pressed })
    madeWith(ctx, W, H, ui)
  }

  // A sticker in the hand comes up out of the toolbar, over it, growing from the button's size.
  if (want('welcome') && thing && dragging) {
    const grow = OUT(win(ms, G.dropAt, 200))
    const h = at(G.drop, ms)
    // While it grows, it grows from the hand, so the hand stays on the same spot of it.
    const k = lerp(0.12, 1, grow)
    const c: P = [h[0] - G.held[0] * k, h[1] - G.held[1] * k]
    sticker(ctx, c[0], c[1], z * 1.035 * k, lift)
  }
  // The welcomer works the toolbar, so their pointer shows over it.
  if (want('people:1') && wc) cursor(ctx, wc[0], wc[1], S, welcomer.color, welcomer.name, welcomerPress)

  // Your own pointer is the system's: above everything, until it joins the canvas.
  if (want('people:0') && pc && become <= 0) becoming(ctx, pc[0], pc[1], S, puller.color, puller.name, 0, pullerPress)
  // v4: your pointer comes back in at the edge, takes the divider and rests on its handle.
  if (want('people:0') && G.you && G.div && ms >= G.you.t0) {
    const p = ms < G.div.t0 ? at(G.you, ms) : at(G.div, ms)
    becoming(ctx, p[0], p[1], S, puller.color, puller.name, 0, press(ms, G.div.t0 - HOLD))
  }
}
