import { clamp, ctx2d, cursor, hexToRgb, idOf, lerp, logoTinted, madeWith, makeCanvas, memo, mixHex, pageMenu, rng, roundRect, TL, tldrawMark, toolbar, toolCentre, TOOL, uiScale, type Box, type Ctx, type Env } from '../kit'
import { aim, at, drift, press, type Move, type P } from '../hand'
import { brandColour } from '../brands'
import { geoShape, nearestTl } from '../tl-shapes'
import { DEFAULT_NOTE, drawNote, MOVE, NOTE, OUT, type Person } from './notes'
import { crew, type Layout } from './split'

/*
 * "Pull it in", Sakshi's idea from her feedback on the split screen (5 Dec, night),
 * reworked after her notes on it (5 Dec, late night).
 *
 * Their half is the outside world: black, their logo in white, not a canvas. Our half
 * is a tldraw window, white. A pointer reaches out, grabs their logo and pulls it in;
 * the part of the logo inside tldraw's window is black (her rule, 6 Dec: the logo is one
 * colour, white on black, black on white). As the logo reaches the line,
 * the window grows to take the whole screen. The pointer turns into a multiplayer
 * cursor once it's back inside, and two more people come in as the canvas fills: one
 * waves hello by the logo, one welcomes them, one of three ways (her idea: options
 * marketing can pick from):
 *   typed     "Welcome to tldraw" typed as a text shape, now at a quick typist's pace
 *   sticker   a "Welcome to tldraw" sticker dragged out of the toolbar's image button
 *             (her liberty: real tldraw opens a file picker from that button)
 *   note      a sticky note dragged out of the toolbar's note button (real tldraw:
 *             notes, text, shapes and arrows drag out), then the welcome typed on it
 *   rect      her board (6 Dec): once the logo is in, the puller draws a rectangle round
 *             it in the brand's colour (../brands.ts, the nearest in tldraw's style panel,
 *             pattern fill, as she styled it; black for a black brand), behind the logo
 *             from the start (her note), the logo centred in it; the sticker goes on its
 *             bottom-right corner
 *
 * Every hand moves the way people move a mouse (../hand.ts): a quick stroke that falls a
 * little short, then a small correction; timed by Fitts's law, slower when dragging; a
 * settle before each press.
 *
 * The loop: the canvas pans on (sideways, in every format) while the window shrinks
 * back to its half; once the canvas copy has gone, their white logo is back in their
 * black world = the first frame.
 *
 * Choreography (the choreograph skill; times in ms, worked out per logo and format):
 *   Lead      the logo: still until the hand has it, then dragged 1:1 with the hand, as
 *             tldraw drags a shape.
 *   Support   the window edge: starts when the logo touches the line (cause → effect),
 *             GROW MOVE; the page menu and toolbar ride with it at one size.
 *   Support   the puller: crosses back over the moving edge = joins the canvas: their
 *             colour and name tag come in together (240 OUT).
 *   Support   the welcomer, then the waver; the welcome holds about two seconds.
 *   Static    everything else.
 */

export type Welcome = 'typed' | 'sticker' | 'note' | 'rect'

const WELCOME = 'Welcome to tldraw'
const NOTE_TEXT = 'Welcome to tldraw!'
const TEXT_XL = 44 // tldraw's FONT_SIZES.xl for a text shape
const LEADING = 1.35 // tldraw's TEXT_PROPS.lineHeight
const TAG_H = 12 * LEADING + 6 // a collaborator's name tag, in UI units (kit.cursor)
const THEIRS = '#000000' // their world: black, the logo in white

const ENTER = 120 // the pointer comes in
export const SETTLE = 110 // on the target, before pressing
export const HOLD = 90 // button down before the hand moves (tldraw starts a drag after a few pixels)
const GROW = 900
const OUT_START = 6700
const OUT_DUR = 900

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)
export const textFont = (size: number) => `400 ${size}px 'Shantell Sans', sans-serif`

/**
 * The logo in one colour (her rule, 6 Dec: white on black, full black on white). Parts of
 * the logo that are white (a letter knocked out of a badge) become see-through, so a badge
 * stays a badge, reversed. A logo drawn all in white (a version for dark backgrounds, as the
 * Snaptrude and Aries files are) would vanish that way, so there the whole shape is the ink.
 */
export function logoOne(logo: NonNullable<Env['logo']>, w: number, h: number, color: string): HTMLCanvasElement {
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  return memo(`one:${idOf(logo)}:${w}:${h}:${color}`, () => {
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 0, 0, w, h)
    try {
      const d = x.getImageData(0, 0, w, h)
      const px = d.data
      const white = (i: number) => clamp((Math.min(px[i], px[i + 1], px[i + 2]) - 215) / 30)
      let ink = 0
      let lightInk = 0
      for (let i = 0; i < px.length; i += 4) {
        ink += px[i + 3]
        lightInk += px[i + 3] * white(i)
      }
      const allWhite = lightInk > ink * 0.9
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

/* ---------------------------------------------------------------- the plan */

/** Everything the timeline needs, worked out from the layout. */
function plan(ctx: Ctx, L: Layout, env: Env, welcome: Welcome) {
  const { W, H, S, u, land } = L
  const half = land ? W / 2 : H / 2
  // The split's interface size, kept as the window grows: tldraw's UI doesn't scale with its window.
  const ui = uiScale(L.ours.w, S)
  const lb = L.logo!
  const lw = lb.w
  const lh = lb.h
  const bottom = H - 8 * ui // the toolbar's bottom, once the window is full
  const trayTop = H - (8 + 48 + 42) * ui
  // The canvas zoom for a note or a sticker: tldraw's 200-unit note at about a fifth of the frame.
  const z = (land ? 1.05 : 1.35) * u

  // The welcome, centred under the logo.
  const size = TEXT_XL * ui
  ctx.save()
  ctx.font = textFont(size)
  const textW = ctx.measureText(WELCOME).width
  ctx.restore()
  const textH = size * LEADING
  const st = stickerSize(ctx)
  const stickerish = welcome === 'sticker' || welcome === 'rect'
  const objW = welcome === 'typed' ? textW : welcome === 'note' ? NOTE * z : st.w * z
  const objH = welcome === 'typed' ? textH : welcome === 'note' ? NOTE * z : st.h * z + objW * Math.abs(Math.sin(ST.tilt))
  // Under the logo there's room for the puller resting there (pointer and name tag).
  const gap = (28 + 16 + TAG_H) * S + 16 * ui
  let P1y: number
  let objMid: number
  let objX = W / 2
  let box: Box | null = null // the rectangle drawn round the logo
  if (welcome === 'rect') {
    // Her board (6 Dec, at 1080) had the rectangle 190 left of the logo, 240 right, 234 above,
    // 222 below; her note: centre the logo in it. So the same box, evened out: 215 each side,
    // 228 above and below. The logo sits in the middle of the screen.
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
    const top = 64 * ui // under the page menu
    const floor = trayTop - 16 * ui - objH / 2 // the sticker sits on the rectangle's bottom edge
    P1y = Math.min(H / 2, floor - pb - lh / 2)
    if (P1y - lh / 2 - pt < top) {
      const k = Math.max(0.3, (floor - top - lh) / (pt + pb))
      pt *= k
      pb *= k
      P1y = Math.min(H / 2, floor - pb - lh / 2)
    }
    box = { x: W / 2 - lw / 2 - pl, y: P1y - lh / 2 - pt, w: lw + pl + pr, h: lh + pt + pb }
    // The sticker straddles the bottom edge near the right corner, a little past it.
    objMid = box.y + box.h
    objX = Math.min(box.x + box.w - 0.36 * objW, W - 24 * S - objW / 2)
  } else if (welcome === 'typed') {
    // As before: the words at the bottom, clear of the tray and of the typist resting under them.
    objMid = trayTop - 16 * ui - (10 + 16 + TAG_H) * S - textH / 2
    P1y = Math.min(H / 2, objMid - textH / 2 - gap - lh / 2)
  } else {
    // Close under the logo, but never into the toolbar's tray.
    P1y = H / 2
    const lowest = trayTop - 20 * ui - objH / 2
    objMid = Math.min(lowest, P1y + lh / 2 + gap + objH / 2)
    P1y = Math.min(P1y, objMid - objH / 2 - gap - lh / 2)
  }
  const textLeft = W / 2 - textW / 2
  const textTop = objMid - textH / 2

  // Their logo, from the middle of their world to the middle of the screen.
  const P0: P = [lb.x + lw / 2, lb.y + lh / 2]
  const P1: P = [W / 2, P1y]
  const end: Box = { x: P1[0] - lw / 2, y: P1[1] - lh / 2, w: lw, h: lh }
  // Where the hand holds it, from its centre: past the middle, towards its lower edge, so the
  // name tag the pointer gains on the way in hangs under the logo rather than over its letters.
  const grab: P = land ? [lw * 0.12, lh * 0.4] : [lw * 0.06, lh * 0.4]

  // The puller: reaches for the logo, settles, presses, drags it in, lets go.
  const enter: P = land ? [W + 30 * S, H * 0.78] : [W * 0.8, H + 30 * S]
  const reach = aim(enter, [P0[0] + grab[0], P0[1] + grab[1]], ENTER, { width: Math.min(lw, lh), short: 0.07, side: 0.02, bow: 0.07 })
  const GRAB = reach.t1 + SETTLE
  const DRAG = GRAB + HOLD
  // Placing it in the middle by eye: a touch past, then nudged back.
  const drag = aim(P0, P1, DRAG, { width: lh, drag: true, short: -0.035, side: -0.012, bow: -0.05 })
  const RELEASE = drag.t1 + HOLD
  const logoAtT = (t: number): P => (t < DRAG ? P0 : at(drag, t))

  // The window starts growing when the logo touches the line.
  let touch = RELEASE
  for (let t = DRAG; t <= RELEASE; t += 5) {
    const c = logoAtT(t)
    if ((land ? c[0] + lw / 2 : c[1] + lh / 2) >= half) {
      touch = t
      break
    }
  }
  const edgeAt = (t: number) =>
    t < touch ? half : t < OUT_START ? half * (1 - MOVE(win(t, touch, GROW))) : half * MOVE(win(t, OUT_START, OUT_DUR))
  // The pointer is in the canvas again once it's past the moving edge.
  let cross = RELEASE + GROW
  for (let t = DRAG; t <= RELEASE + GROW; t += 5) {
    const c = logoAtT(Math.min(t, RELEASE))
    if ((land ? c[0] + grab[0] : c[1] + grab[1]) >= edgeAt(t)) {
      cross = t
      break
    }
  }
  // Then steps off the logo and clicks empty canvas.
  const awayTo: P = [P1[0] - lw * 0.32, end.y + lh + 28 * S]
  const away = aim([P1[0] + grab[0], P1[1] + grab[1]], awayTo, RELEASE + 140, { width: 40 * S, short: 0.05 })
  let DESELECT = away.t1 + SETTLE
  // The puller's hand after letting go: one move, or (rect) a chain of them.
  let after: Move[] = [away]
  // Or draws the rectangle: R (the rectangle tool), a press at its top-left corner, a careful
  // drag to the bottom-right, let go; tldraw selects the new shape; Escape. It sits behind the
  // logo the whole time (her note, 6 Dec: drawn on top it looked wrong; real tldraw would put
  // a new shape on top, so this is her liberty, as the sticker's button is).
  let rect: { press: number; drag: Move; release: number; esc: number } | null = null
  if (box) {
    const rs: P = [box.x, box.y]
    const re: P = [box.x + box.w, box.y + box.h]
    const toStart = aim([P1[0] + grab[0], P1[1] + grab[1]], rs, RELEASE + 160, { width: 24 * S, short: 0.06, side: 0.02, bow: 0.08 })
    const rp = toStart.t1 + SETTLE
    // A rough box, not a precise target: a quick, confident drag (Fitts's width = a third of its height).
    const drag = aim(rs, re, rp + HOLD, { width: box.h / 3, drag: true, short: -0.025, side: 0.012, bow: 0.05 })
    const release = drag.t1 + 70
    // Then rests inside it, under the left of the logo (her board).
    const rest = aim(re, [end.x + lw * 0.18, end.y + lh + (box.y + box.h - end.y - lh) * 0.3], release + 520, { width: 40 * S, short: 0.05, bow: -0.06 })
    rect = { press: rp, drag, release, esc: release + 870 }
    after = [toStart, drag, rest]
    DESELECT = rp // the logo's selection goes when the new shape starts
  }

  // The welcomer (person 1). Newcomers come in from edges that are already canvas, never from under the dock.
  const r = rng(env.seed + 31)
  const from1: P = land ? [W + 30 * S, H * 0.7] : [-30 * S, H * 0.8]
  let t1!: Move
  let pressAt1 = 0
  let dropAt = 0
  let drop = null as Move | null
  let held: P = [0, 0] // where the hand holds a dragged thing, from its centre
  let btn: P = [0, 0]
  let rest1: Move
  let keys: number[] = []
  let deselect1: number
  if (welcome === 'typed') {
    const click: P = [textLeft, objMid]
    t1 = aim(from1, click, Math.min(touch + 150, DRAG + 700), { width: 40 * S, bow: land ? 0.1 : -0.1 })
    pressAt1 = t1.t1 + SETTLE
    // Click, then step aside to just under the start of the line, so the name tag covers nothing.
    rest1 = aim(click, [textLeft - 2 * S, textTop + textH + 10 * S], pressAt1 + 160, { width: 30 * S, short: 0.04 })
  } else {
    // To the toolbar button, press, drag the thing out and up to under the logo.
    btn = toolCentre(W / 2, bottom, ui, stickerish ? TOOL.image : TOOL.note)
    const onBtn: P = [btn[0] + 4 * ui, btn[1] + 5 * ui] // over the icon, a hair low and right, as people do
    held = stickerish ? [-st.w * z * 0.3, st.h * z * 0.22] : [-NOTE * z * 0.18, NOTE * z * 0.3]
    const dropTo: P = [objX + held[0], objMid + held[1]]
    const go = (t0: number) => {
      t1 = aim(from1, onBtn, t0, { width: 40 * ui, short: 0.05, side: -0.02, bow: 0.08 })
      pressAt1 = t1.t1 + SETTLE
      dropAt = pressAt1 + HOLD
      drop = aim(onBtn, dropTo, dropAt, { width: objH, drag: true, short: -0.03, side: 0.015, bow: 0.06 })
      return drop.t1 + HOLD
    }
    let released = go(touch + 450)
    // With the rectangle, the sticker lands about half a second after it's drawn.
    if (rect) released = go(Math.max(touch + 450, rect.release + 480 - (released - touch - 450)))
    // Step off to the right of it, so the name tag covers nothing; with the rectangle (her
    // board), onto the sticker's lower edge, two thirds along.
    const restTo: P = welcome === 'rect' ? [objX - objW / 2 + objW * 0.68, objMid + objH / 2 + 2 * S] : [objX + objW / 2 + 22 * S, objMid + objH * 0.18]
    rest1 = aim(dropTo, restTo, released + 140, { width: 40 * S, short: 0.04 })
  }
  // Typing: a quick typist's bursts, a beat at each space, never metronomic.
  if (!stickerish) {
    const text = welcome === 'typed' ? WELCOME : NOTE_TEXT
    let k = welcome === 'typed' ? pressAt1 + 180 : drop!.t1 + HOLD + 260
    for (const ch of text) {
      keys.push(k)
      k += ch === ' ' ? 115 + r() * 40 : 52 + r() * 34
    }
    deselect1 = k + 280
  } else deselect1 = rest1.t1 + SETTLE
  const released1 = drop ? drop.t1 + HOLD : 0

  // The waver (person 2): comes to the logo's top right and waves.
  const waverFrom: P = land ? [W + 30 * S, H * 0.14] : [W + 30 * S, H * 0.68]
  const waverRest: P = [P1[0] + lw * 0.28, end.y - 42 * S]
  const wave = aim(waverFrom, waverRest, touch + (welcome === 'typed' ? 460 : 300), { width: 60 * S, short: 0.06, bow: 0.12 })

  // The outro: the canvas pans on sideways by D (a hand-tool pan, in every format, so nothing
  // passes through the dock) while the window shrinks back along its own axis.
  const objLeft = welcome === 'typed' ? textLeft : objX - objW / 2 - (stickerish ? 6 * z : 0)
  const restAfter = at(after[after.length - 1], Infinity)
  const nearest = Math.min(end.x, objLeft - 4 * S, restAfter[0] - 4 * S, at(rest1, Infinity)[0] - 4 * S, waverRest[0] - 4 * S, box ? box.x - 2 * z : Infinity)
  const D = W - nearest + 8 * S
  const shiftAt = (t: number) => D * MOVE(win(t, OUT_START, OUT_DUR))
  // Their logo is back once the canvas copy has gone.
  let back = OUT_START + OUT_DUR
  for (let t = OUT_START; t <= OUT_START + OUT_DUR; t += 10) {
    if (end.x + shiftAt(t) >= W) {
      back = t
      break
    }
  }

  return { half, ui, z, lw, lh, size, textW, textH, textTop, textLeft, objX, objMid, objW, objH, P0, P1, end, grab, reach, GRAB, DRAG, drag, RELEASE, logoAtT, touch, edgeAt, cross, after, DESELECT, box, rect, stickerish, t1, pressAt1, btn, held, dropAt, drop, released1, rest1, keys, deselect1, wave, shiftAt, back }
}

/* ---------------------------------------------------------------- drawing */

/**
 * A pointer that becomes a collaborator's cursor: `become` 0 is your own pointer
 * (black, no name), 1 is how everyone else sees a person (their colour, their name).
 */
export function becoming(ctx: Ctx, x: number, y: number, S: number, color: string, name: string, become: number, press: number) {
  cursor(ctx, x, y, S, become >= 1 ? color : mixHex('#000000', color, become), undefined, press)
  if (become <= 0) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(S, S)
  ctx.globalAlpha *= become
  ctx.translate(13, 16)
  const s = lerp(0.96, 1, become)
  ctx.scale(s, s)
  ctx.font = `400 12px Inter, sans-serif`
  const tw = ctx.measureText(name).width
  ctx.fillStyle = color
  roundRect(ctx, 0, 0, tw + 12, TAG_H, 6)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, 6, TAG_H / 2 + 0.5)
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

export function pullItIn(ctx: Ctx, ms: number, env: Env, L: Layout, welcome: Welcome = 'typed') {
  const { W, H, S, land } = L
  const ui0 = uiScale(L.ours.w, S)
  if (!env.logo || !L.logo) {
    ctx.fillStyle = TL.canvas
    ctx.fillRect(0, 0, W, H)
    pageMenu(ctx, 12 * ui0, 12 * ui0, ui0)
    toolbar(ctx, W / 2, H - 8 * ui0, ui0, TOOL.select)
    madeWith(ctx, W, H, ui0)
    return
  }
  const G = plan(ctx, L, env, welcome)
  const { ui, z, lw, lh, P1, grab } = G
  const [puller, welcomer, waver] = crew(env)
  // Layers, for exporting the pieces one by one (lab ?layers=bg,ui,logo,welcome,people:0,people:1,people:2).
  const want = (id: string) => !env.layers || env.layers.includes(id)

  // The two worlds: theirs black, tldraw's window wherever its edge is.
  const e = G.edgeAt(ms)
  const view: Box = land ? { x: e, y: 0, w: W - e, h: H } : { x: 0, y: e, w: W, h: H - e }
  const outside: Box = land ? { x: 0, y: 0, w: e, h: H } : { x: 0, y: 0, w: W, h: e }
  if (want('bg')) {
    ctx.fillStyle = THEIRS
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
    ctx.fillRect(view.x, view.y, view.w, view.h)
  }

  const d = G.shiftAt(ms)
  const sh = (p: P): P => [p[0] + d, p[1]]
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

  // The puller: your own pointer until it's back in the canvas, then a collaborator.
  let pc: P | null = null
  if (ms >= ENTER && ms < G.DRAG) pc = at(G.reach, ms)
  else if (ms >= G.DRAG && ms < G.RELEASE) {
    const c = G.logoAtT(ms)
    pc = [c[0] + grab[0], c[1] + grab[1]]
  } else if (ms >= G.RELEASE) {
    // The latest of the hand's moves since letting go that has started.
    let m = G.after[0]
    for (const n of G.after) if (ms >= n.t0) m = n
    const a = at(m, ms)
    const last = G.after[G.after.length - 1]
    const b = drift(ms, Math.max(G.DESELECT, last.t1) + 200, 0, S)
    pc = sh([a[0] + b[0], a[1] + b[1]])
  }
  const become = OUT(win(ms, G.cross, 240))
  const pullerPress = press(ms, G.GRAB) + press(ms, G.DESELECT)

  // The welcomer's hand.
  let wc: P | null = null
  if (ms >= G.t1.t0) {
    wc = ms < G.rest1.t0 ? (G.drop && ms >= G.dropAt ? at(G.drop, ms) : at(G.t1, ms)) : at(G.rest1, ms)
    const b = drift(ms, G.rest1.t1 + 300, 1, S)
    wc = sh([wc[0] + b[0], wc[1] + b[1]])
  }
  const welcomerPress = press(ms, G.pressAt1) + press(ms, G.deselect1)

  // A note or sticker in the hand: centred off the hand by `held`; on the canvas once let go.
  let thing: P | null = null
  let lift = 0
  if (G.drop && ms >= G.dropAt) {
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
    if (!G.rect || !G.box || ms < G.rect.press || !want('welcome')) return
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
  if (ms >= OUT_START) drawLogo(sh(P1))
  // The puller's selection, from the moment they're a collaborator until they click away.
  if (want('people:0') && ms >= G.cross && ms < G.DESELECT) {
    const c = G.logoAtT(Math.min(ms, G.RELEASE))
    theirSelection(ctx, { x: c[0] - lw / 2, y: c[1] - lh / 2, w: lw, h: lh }, S, puller.color)
  }

  if (want('welcome') && welcome === 'typed' && ms >= G.pressAt1) {
    // "Welcome to tldraw", typed by a person, letter by letter.
    const n = G.keys.filter((t) => ms >= t).length
    const shown = WELCOME.slice(0, n)
    ctx.save()
    ctx.font = textFont(G.size)
    const w = ctx.measureText(shown).width
    const [tx, ty] = sh([G.textLeft, G.objMid])
    if (n) {
      ctx.fillStyle = TL.black
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(shown, tx, ty)
    }
    ctx.restore()
    if (ms < G.deselect1) theirSelection(ctx, { x: tx, y: ty - G.textH / 2, w: Math.max(w, 4 * ui), h: G.textH }, S, welcomer.color)
  }
  if (want('welcome') && welcome === 'note' && thing) {
    // A tldraw note: under the toolbar as it comes out of it, as shapes are.
    const n = G.keys.filter((t) => ms >= t).length
    const p: Person = { color: welcomer.color, name: welcomer.name, fill: DEFAULT_NOTE, text: NOTE_TEXT, lift: 0.8, from: [0, 0], rest: [0, 0], bend: 0 }
    drawNote(ctx, thing[0], thing[1], z, p, NOTE_TEXT.slice(0, n), 1 - lift, 1)
    if (thingSelected) theirSelection(ctx, { x: thing[0] - (NOTE * z) / 2, y: thing[1] - (NOTE * z) / 2, w: NOTE * z, h: NOTE * z }, S, welcomer.color)
  }
  if (want('welcome') && G.stickerish && thing && !dragging) {
    sticker(ctx, thing[0], thing[1], z * lerp(1, 1.035, lift), lift)
    if (thingSelected) theirSelection(ctx, { x: thing[0] - (G.objW - 0) / 2, y: thing[1] - (stickerSize(ctx).h * z) / 2, w: G.objW, h: stickerSize(ctx).h * z }, S, welcomer.color, ST.tilt)
  }

  ctx.restore()

  // Their logo: in their world, in the hand, or back in their world for the next loop.
  if (ms < OUT_START) drawLogo(G.logoAtT(ms))
  else if (ms >= G.back) {
    const t = OUT(win(ms, G.back, 300))
    drawLogo(G.P0, t, lerp(0.97, 1, t))
  }

  // Over the logo, inside tldraw's window: the people (tldraw draws collaborators' cursors
  // over every shape).
  ctx.save()
  clip(view)
  // The newcomers on the canvas.
  if (want('people:1') && welcome === 'typed' && wc) cursor(ctx, wc[0], wc[1], S, welcomer.color, welcomer.name, welcomerPress)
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
  if (welcome !== 'typed' && wc) {
    const tb = toolCentre(view.x + view.w / 2, H - 8 * ui, ui, G.stickerish ? TOOL.image : TOOL.note)
    if (Math.abs(wc[0] - tb[0]) < 24 * ui && Math.abs(wc[1] - tb[1]) < 24 * ui) {
      hover = G.stickerish ? TOOL.image : TOOL.note
      pressed = ms >= G.pressAt1 && ms < G.released1
    }
  }
  if (want('ui')) {
    pageMenu(ctx, view.x + 12 * ui, view.y + 12 * ui, ui)
    toolbar(ctx, view.x + view.w / 2, H - 8 * ui, ui, TOOL.select, 1, false, { hover, pressed })
    madeWith(ctx, W, H, ui)
  }

  // A sticker in the hand comes up out of the toolbar, over it, growing from the button's size.
  if (want('welcome') && G.stickerish && thing && dragging) {
    const grow = OUT(win(ms, G.dropAt, 200))
    const h = at(G.drop!, ms)
    // While it grows, it grows from the hand, so the hand stays on the same spot of it.
    const k = lerp(0.12, 1, grow)
    const c: P = [h[0] - G.held[0] * k, h[1] - G.held[1] * k]
    sticker(ctx, c[0], c[1], z * 1.035 * k, lift)
  }
  // The welcomer works the toolbar, so their pointer shows over it.
  if (want('people:1') && welcome !== 'typed' && wc) cursor(ctx, wc[0], wc[1], S, welcomer.color, welcomer.name, welcomerPress)

  // Your own pointer is the system's: above everything, until it joins the canvas.
  if (want('people:0') && pc && become <= 0) becoming(ctx, pc[0], pc[1], S, puller.color, puller.name, 0, pullerPress)
}
