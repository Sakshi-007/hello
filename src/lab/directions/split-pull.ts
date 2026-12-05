import { clamp, cursor, lerp, logoAt, madeWith, mixHex, pageMenu, rng, roundRect, TL, toolbar, TOOL, uiScale, type Box, type Ctx, type Env } from '../kit'
import { MOVE, OUT } from './notes'
import { crew, type Layout } from './split'

/*
 * "Pull it in", Sakshi's idea from her feedback on the split screen (5 Dec, night).
 *
 * Their half is the outside world: plain white, their logo, not a canvas. Our half
 * is a tldraw window. A pointer reaches out of it, grabs their logo and pulls it
 * in; as the logo reaches the line, tldraw's window grows to take the whole screen.
 * The pointer turns into a multiplayer cursor (a colour and a name) the moment it
 * is back inside, and two more people come in as the canvas fills: one types
 * "Welcome to tldraw" at the bottom, one waves hello by the logo. No traced logo.
 *
 * The loop: the canvas pans on (sideways, in every format) while the window shrinks
 * back to its half, and once the canvas copy has gone, their logo is back in their
 * world = the first frame.
 *
 * Choreography (the choreograph skill; times in ms):
 *   Lead      the logo: still until 1300, dragged 1300 – 2800 by a hand (minimum-jerk,
 *             with a slight bow, as a wrist moves a mouse).
 *   Support   the window edge: starts when the logo touches the line (cause → effect),
 *             1100 MOVE; the page menu and the toolbar ride with it (tldraw's interface
 *             doesn't scale with the window, so it keeps one size throughout).
 *   Support   the pointer: crosses back over the moving edge = joins the canvas: its
 *             colour and name tag come in together (240 OUT).
 *   Support   two people, 250 and 560 after the touch (gaps shrink), from edges that
 *             are already canvas and clear of the dock. Typing at a person's pace
 *             (about 100 ms a letter).
 *   Static    everything else, including their logo once it's in.
 */

type P = [number, number]

const WELCOME = 'Welcome to tldraw'
const TEXT_XL = 44 // tldraw's FONT_SIZES.xl for a text shape
const LEADING = 1.35 // tldraw's TEXT_PROPS.lineHeight
const TAG_H = 12 * LEADING + 6 // a collaborator's name tag, in UI units (kit.cursor)

const ENTER = 250 // the pointer comes in
const REACH = 950
const GRAB = ENTER + REACH // presses on their logo
const DRAG = 1300
const DRAG_DUR = 1500
const RELEASE = DRAG + DRAG_DUR
const GROW = 1100
const AWAY = RELEASE + 150 // the puller steps off the logo…
const AWAY_DUR = 450
const DESELECT = AWAY + AWAY_DUR + 50 // …and clicks empty canvas
const TRAVEL = 850 // a newcomer's trip from the edge
const OUT_START = 6700
const OUT_DUR = 900

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)
const pressAt = (ms: number, at: number) => Math.sin(Math.PI * win(ms, at, 110))
/** Minimum jerk: how a hand moves a mouse from rest to rest. Used for every hand; MOVE is for the camera and the window. */
const hand = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
const textFont = (size: number) => `400 ${size}px 'Shantell Sans', sans-serif`

/** A point along a gentle arc from a to b, bowed sideways by `bend`. */
function arc(a: P, b: P, bend: number, t: number): P {
  const c: P = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend]
  const q = 1 - t
  return [q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], q * q * a[1] + 2 * q * t * c[1] + t * t * b[1]]
}

/** A resting hand is never perfectly still: a few pixels of drift, once `since` has passed. */
function idle(ms: number, since: number, i: number, S: number): P {
  const k = win(ms, since, 400)
  const ph = (ms / 1000) * (0.55 + i * 0.13) + i * 2.1
  return [k * Math.sin(ph) * 3 * S, k * Math.cos(ph * 0.8) * 2.2 * S]
}

/** Everything the timeline needs, worked out from the layout. */
function plan(ctx: Ctx, L: Layout, env: Env) {
  const { W, H, S, land } = L
  const half = land ? W / 2 : H / 2
  // The split's interface size, kept as the window grows: tldraw's UI doesn't scale with its window.
  const ui = uiScale(L.ours.w, S)
  const lb = L.logo!
  const lw = lb.w
  const lh = lb.h

  // "Welcome to tldraw": a text shape at the bottom, clear of the toolbar's tray and of
  // the typist resting just under it (pointer and name tag).
  const size = TEXT_XL * ui
  ctx.save()
  ctx.font = textFont(size)
  const textW = ctx.measureText(WELCOME).width
  ctx.restore()
  const textH = size * LEADING
  const trayTop = H - (8 + 48 + 42) * ui
  const textMid = trayTop - 16 * ui - (10 + 16 + TAG_H) * S - textH / 2
  const textTop = textMid - textH / 2
  const textLeft = W / 2 - textW / 2

  // Their logo, from the middle of their world to the middle of the screen (higher if
  // the puller resting under it would crowd the welcome).
  const P0: P = [lb.x + lw / 2, lb.y + lh / 2]
  const room = textTop - 16 * ui - (28 + 16 + TAG_H) * S
  const P1: P = [W / 2, Math.min(H / 2, room - lh / 2)]
  const end: Box = { x: P1[0] - lw / 2, y: P1[1] - lh / 2, w: lw, h: lh }
  // Where the hand holds it, from its centre: past the middle, towards its lower edge, so the
  // name tag the pointer gains on the way in hangs under the logo rather than over its letters.
  const grab: P = land ? [lw * 0.12, lh * 0.4] : [lw * 0.06, lh * 0.4]
  // The drag bows a little: up in 16:9, right in 9:16, where it keeps the logo clear of the
  // page menu riding up with the window.
  const bend = -0.07
  const logoAtT = (t: number): P => (t < DRAG ? P0 : arc(P0, P1, bend, hand(win(t, DRAG, DRAG_DUR))))

  // The window starts growing when the logo touches the line.
  let touch = RELEASE
  for (let t = DRAG; t <= RELEASE; t += 10) {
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
  for (let t = DRAG; t <= RELEASE + GROW; t += 10) {
    const c = t < RELEASE ? logoAtT(t) : P1
    if ((land ? c[0] + grab[0] : c[1] + grab[1]) >= edgeAt(t)) {
      cross = t
      break
    }
  }

  // The people. 0 pulls, 1 types the welcome, 2 waves.
  const enter: P = land ? [W + 30 * S, H * 0.78] : [W * 0.8, H + 30 * S]
  const away: P = [P1[0] - lw * 0.32, end.y + lh + 28 * S]
  // Newcomers come in from edges that are already canvas, and never from under the dock.
  const typerFrom: P = land ? [W + 30 * S, H * 0.7] : [-30 * S, H * 0.8]
  const click: P = [textLeft, textMid]
  const typerRest: P = [textLeft - 2 * S, textTop + textH + 10 * S]
  const waverFrom: P = land ? [W + 30 * S, H * 0.14] : [W + 30 * S, H * 0.68]
  const waverRest: P = [P1[0] + lw * 0.28, end.y - 42 * S]
  // As the canvas fills, but no later than 900 into the drag: in 9:16 the logo touches the
  // line late, and waiting for it would leave the welcome no time to be read.
  const typerAt = Math.min(touch + 250, DRAG + 900)
  const waverAt = typerAt + 310
  const typerArrive = typerAt + TRAVEL
  // A person's typing: about 100 ms a letter, a beat longer at each space, never metronomic.
  const r = rng(env.seed + 31)
  const keys: number[] = []
  let k = typerArrive + 260
  for (const ch of WELCOME) {
    keys.push(k)
    k += ch === ' ' ? 170 : 80 + r() * 50
  }
  const typed = k
  const typerDeselect = typed + 300

  // The outro: the canvas pans on sideways by D (a hand-tool pan, in every format, so nothing
  // passes through the dock) while the window shrinks back along its own axis.
  const nearest = Math.min(end.x, textLeft - 4 * S, away[0] - 4 * S, typerRest[0] - 4 * S, waverRest[0] - 4 * S)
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

  return { half, ui, lw, lh, size, textW, textH, textTop, textLeft, textMid, P0, P1, end, grab, logoAtT, touch, edgeAt, cross, enter, away, typerFrom, click, typerRest, waverFrom, waverRest, typerAt, waverAt, typerArrive, keys, typed, typerDeselect, shiftAt, back }
}

/**
 * A pointer that becomes a collaborator's cursor: `become` 0 is your own pointer
 * (black, no name), 1 is how everyone else sees a person (their colour, their name).
 */
function becoming(ctx: Ctx, x: number, y: number, S: number, color: string, name: string, become: number, press: number) {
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
function theirSelection(ctx: Ctx, b: Box, S: number, color: string) {
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 * S
  ctx.strokeRect(b.x, b.y, b.w, b.h)
  ctx.restore()
}

export function pullItIn(ctx: Ctx, ms: number, env: Env, L: Layout) {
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
  const G = plan(ctx, L, env)
  const { ui, lw, lh, P1, grab } = G
  const people = crew(env)
  const [puller, typer, waver] = people

  // The two worlds: theirs white, tldraw's window wherever its edge is.
  const e = G.edgeAt(ms)
  const view: Box = land ? { x: e, y: 0, w: W - e, h: H } : { x: 0, y: e, w: W, h: H - e }
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = TL.canvas // tldraw's default canvas: no grid
  ctx.fillRect(view.x, view.y, view.w, view.h)
  if (e > 0.5) {
    const hair = Math.max(1, L.u)
    ctx.fillStyle = '#e4e4e7'
    if (land) ctx.fillRect(e - hair / 2, 0, hair, H)
    else ctx.fillRect(0, e - hair / 2, W, hair)
  }

  const d = G.shiftAt(ms)
  const sh = (p: P): P => [p[0] + d, p[1]]
  const drawLogo = (c: P, alpha = 1, scale = 1) => {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.translate(c[0], c[1])
    ctx.scale(scale, scale)
    ctx.drawImage(logoAt(env.logo!, lw, lh), -lw / 2, -lh / 2)
    ctx.restore()
  }

  // The puller: your own pointer until it's back in the canvas, then a collaborator.
  let pc: P | null = null
  if (ms >= ENTER && ms < GRAB) pc = arc(G.enter, [G.P0[0] + grab[0], G.P0[1] + grab[1]], 0.12, hand(win(ms, ENTER, REACH)))
  else if (ms >= GRAB && ms < RELEASE) {
    const c = G.logoAtT(ms)
    pc = [c[0] + grab[0], c[1] + grab[1]]
  } else if (ms >= RELEASE) {
    const from: P = [P1[0] + grab[0], P1[1] + grab[1]]
    const a = arc(from, G.away, 0.1, hand(win(ms, AWAY, AWAY_DUR)))
    const b = idle(ms, DESELECT + 200, 0, S)
    pc = sh([a[0] + b[0], a[1] + b[1]])
  }
  const become = OUT(win(ms, G.cross, 240))
  const pullerPress = pressAt(ms, GRAB - 40) + pressAt(ms, DESELECT - 40)

  // Canvas content, inside tldraw's window.
  ctx.save()
  ctx.beginPath()
  ctx.rect(view.x, view.y, view.w, view.h)
  ctx.clip()

  if (ms >= OUT_START) drawLogo(sh(P1))
  // The puller's selection, from the moment they're a collaborator until they click away.
  if (ms >= G.cross && ms < DESELECT) {
    const c = G.logoAtT(Math.min(ms, RELEASE))
    theirSelection(ctx, { x: c[0] - lw / 2, y: c[1] - lh / 2, w: lw, h: lh }, S, puller.color)
  }

  // "Welcome to tldraw", typed by a person, letter by letter.
  if (ms >= G.typerArrive) {
    const n = G.keys.filter((t) => ms >= t).length
    const shown = WELCOME.slice(0, n)
    ctx.save()
    ctx.font = textFont(G.size)
    const w = ctx.measureText(shown).width
    const [tx, ty] = sh([G.textLeft, G.textMid])
    if (n) {
      ctx.fillStyle = TL.black
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(shown, tx, ty)
    }
    ctx.restore()
    if (ms < G.typerDeselect) theirSelection(ctx, { x: tx, y: ty - G.textH / 2, w: Math.max(w, 4 * ui), h: G.textH }, S, typer.color)
  }

  // The newcomers.
  if (ms >= G.typerAt) {
    let p: P
    if (ms < G.typerArrive) p = arc(G.typerFrom, G.click, land ? 0.14 : -0.14, hand(win(ms, G.typerAt, TRAVEL))) // bowed away from the dock
    else {
      // Click, then step aside to just under the start of the line, so the name tag covers nothing.
      p = arc(G.click, G.typerRest, 0.1, hand(win(ms, G.typerArrive + 140, 480)))
      const b = idle(ms, G.typerArrive + 700, 1, S)
      p = [p[0] + b[0], p[1] + b[1]]
    }
    p = sh(p)
    cursor(ctx, p[0], p[1], S, typer.color, typer.name, pressAt(ms, G.typerArrive - 40) + pressAt(ms, G.typerDeselect - 40))
  }
  if (ms >= G.waverAt) {
    const arrive = G.waverAt + TRAVEL
    let p = arc(G.waverFrom, G.waverRest, 0.16, hand(win(ms, G.waverAt, TRAVEL)))
    // Hello: the quick side-to-side shake people give a cursor, dying away.
    const f = win(ms, arrive + 80, 700)
    if (f > 0 && f < 1) {
      const amp = (1 - f) * (1 - f) * 10 * S
      p = [p[0] + Math.sin(f * Math.PI * 2 * 2.5) * amp, p[1] + Math.sin(f * Math.PI * 2 * 2.5 + 0.6) * amp * 0.25]
    }
    const b = idle(ms, arrive + 800, 2, S)
    p = sh([p[0] + b[0], p[1] + b[1]])
    cursor(ctx, p[0], p[1], S, waver.color, waver.name)
  }
  // Once it's in the canvas, the puller is a collaborator: drawn with the others, under the interface.
  if (pc && become > 0) becoming(ctx, pc[0], pc[1], S, puller.color, puller.name, become, pullerPress)
  ctx.restore()

  // Their logo: in their world, in the hand, or back in their world for the next loop.
  if (ms < OUT_START) drawLogo(G.logoAtT(ms))
  else if (ms >= G.back) {
    const t = OUT(win(ms, G.back, 300))
    drawLogo(G.P0, t, lerp(0.97, 1, t))
  }

  // tldraw's interface rides with its window.
  pageMenu(ctx, view.x + 12 * ui, view.y + 12 * ui, ui)
  toolbar(ctx, view.x + view.w / 2, H - 8 * ui, ui, TOOL.select)
  madeWith(ctx, W, H, ui)

  // Your own pointer is the system's: above everything, until it joins the canvas.
  if (pc && become <= 0) becoming(ctx, pc[0], pc[1], S, puller.color, puller.name, 0, pullerPress)
}
