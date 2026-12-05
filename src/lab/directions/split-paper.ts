import { clamp, ctx2d, cursor, idOf, lerp, madeWith, makeCanvas, memo, pageMenu, rng, TL, toolbar, toolCentre, TOOL, uiScale, type Box, type Ctx, type Env } from '../kit'
import { aim, at, drift, press, type P } from '../hand'
import { MOVE, NAMES, OUT, PEOPLE } from './notes'
import type { Layout } from './split'
import { HOLD, SETTLE, ST, sticker, stickerSize, theirSelection } from './split-pull'

/*
 * "Pull it in: paper", Sakshi's second option for Pull it in (her board and notes, 6 Dec).
 *
 * The first frame is a grey sheet that fills the screen, their logo printed on it, big and
 * centred: a sleek print, after her reference (a mark on grey paper, Pinterest pin
 * 1132655375080405093). The camera pulls back and it turns out to be on tldraw's canvas: an
 * image on the page, with tldraw's interface round it. Then people pop in, one waves, and
 * someone sticks the "Welcome to tldraw" sticker on its bottom-right corner (her board:
 * sticker, three cursors; she asked for "a lot" of cursors, so five). To loop, everyone
 * leaves and the camera goes back in until the sheet fills the screen again; the sticker
 * leaves the frame on the way in, because the start is zoomed in far enough to lose it.
 *
 * The sheet is her reference measured, not guessed: it is a digital grain, not a photographed
 * paper (equal R, G and B; grain one pixel wide, its neighbours half alike and the next ones
 * not at all: white noise through a 2 × 2 box; spread 16.8 levels), a flat grey from 163 at
 * the top to 176 at the bottom, the mark solid black. So it is rebuilt exactly, at one grain
 * per screen pixel in the first frame, and the logo is printed into it at that size: when the
 * camera pulls back, the whole sheet shrinks as one picture.
 *
 * Choreography (the choreograph skill; times in ms):
 *   Lead      the camera: holds on the sheet, pulls back (1300, MOVE, even in zoom), later
 *             goes back in (1100).
 *   Support   tldraw's interface: appears once the sheet's edges are in view, goes before
 *             they leave it.
 *   Support   five people pop in, staggered; the welcomer fetches the sticker from the
 *             toolbar's image button (as in "Pull it in: sticker"), the waver shakes hello.
 *   Static    the sheet itself: a picture on the canvas, never touched.
 */

// The sheet, in canvas units: 4:5, like her reference. The sticker is drawn at the same zoom.
const PW = 440
const PH = 550
// Her board (6 Dec, 1920 × 1080 frame): the sheet 468 × 586 with its centre at (962, 478);
// the sticker's centre at 89% of its width and on its bottom edge; Kofi at its bottom left,
// Noor right of the logo, Mei on the sticker.
const END_H = 0.54 // the sheet's height in the zoomed-out frame (landscape)
const END_Y = 0.443 // its centre, as a share of the frame's height
const STICK: P = [(0.889 - 0.5) * PW, (1.01 - 0.5) * PH]

const GREY_TOP = 163
const GREY_BOTTOM = 176
const GRAIN = 16.8
const INK = '#000000'

const OUT1 = 650 // the camera starts to pull back
const OUT1_DUR = 1300
const IN2 = 6850 // and goes back in
const IN2_DUR = 1100
const POP = 180
const LEAVE = 150

const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

/** The logo printed in one ink: its white parts (a letter knocked out of a badge) left as paper. */
function logoInk(logo: NonNullable<Env['logo']>, w: number, h: number, ink: string): HTMLCanvasElement {
  w = Math.max(1, Math.round(w))
  h = Math.max(1, Math.round(h))
  return memo(`ink:${idOf(logo)}:${w}:${h}:${ink}`, () => {
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    x.imageSmoothingQuality = 'high'
    x.drawImage(logo.image, 0, 0, w, h)
    const n = parseInt(ink.slice(1), 16)
    const d = x.getImageData(0, 0, w, h)
    const px = d.data
    for (let i = 0; i < px.length; i += 4) {
      const m = Math.min(px[i], px[i + 1], px[i + 2])
      px[i + 3] = Math.round(px[i + 3] * (1 - clamp((m - 215) / 30)))
      px[i] = (n >> 16) & 255
      px[i + 1] = (n >> 8) & 255
      px[i + 2] = n & 255
    }
    x.putImageData(d, 0, 0)
    return c
  })
}

/** The grey sheet at `k` screen pixels per canvas unit, with the logo printed on it. */
function sheet(logo: Env['logo'], k: number, lw: number, lh: number): HTMLCanvasElement {
  const w = Math.round(PW * k)
  const h = Math.round(PH * k)
  return memo(`sheet:${idOf(logo)}:${w}:${h}:${Math.round(lw * k)}`, () => {
    const c = makeCanvas(w, h)
    const x = ctx2d(c)
    const img = x.createImageData(w, h)
    const d = img.data
    // White noise, then a 2 × 2 box: one grain per pixel, half alike with its neighbours.
    const w1 = w + 1
    const n = new Float32Array(w1 * (h + 1))
    const r = rng(1132655)
    const amp = (GRAIN * 2) / Math.sqrt(4 / 12) // four uniforms make a near-normal; the box halves it
    for (let i = 0; i < n.length; i++) n[i] = (r() + r() + r() + r() - 2) * amp
    for (let y = 0; y < h; y++) {
      const base = lerp(GREY_TOP, GREY_BOTTOM, y / (h - 1))
      for (let xx = 0; xx < w; xx++) {
        const j = y * w1 + xx
        const v = base + (n[j] + n[j + 1] + n[j + w1] + n[j + w1 + 1]) / 4
        const o = (y * w + xx) * 4
        d[o] = d[o + 1] = d[o + 2] = v < 0 ? 0 : v > 255 ? 255 : v
        d[o + 3] = 255
      }
    }
    x.putImageData(img, 0, 0)
    if (logo) {
      const iw = Math.round(lw * k)
      const ih = Math.round(lh * k)
      x.drawImage(logoInk(logo, iw, ih, INK), Math.round((w - iw) / 2), Math.round((h - ih) / 2))
    }
    return c
  })
}

/**
 * The sheet halved `level` times, each an exact 2 × 2 average of the one before: the grain
 * averages out as the camera pulls back, as a real picture does, instead of shimmering
 * (Chrome samples a big canvas drawn small without filtering it).
 */
function sheetLevel(logo: Env['logo'], k: number, lw: number, lh: number, level: number): HTMLCanvasElement {
  const base = sheet(logo, k, lw, lh)
  if (level <= 0) return base
  return memo(`sheet-mip:${idOf(base)}:${level}`, () => {
    const src = sheetLevel(logo, k, lw, lh, level - 1)
    const c = makeCanvas(Math.max(1, Math.round(src.width / 2)), Math.max(1, Math.round(src.height / 2)))
    const x = ctx2d(c)
    x.imageSmoothingEnabled = true
    x.imageSmoothingQuality = 'high'
    x.drawImage(src, 0, 0, c.width, c.height)
    return c
  })
}

/** Five people, the first three exactly as `crew` seeds them, two more from the same draw. */
function people(env: Env) {
  const r = rng(env.seed + 11)
  const k = Math.floor(r() * PEOPLE.length)
  const names = [...NAMES].sort(() => r() - 0.5)
  return [0, 1, 2, 3, 4].map((i) => ({ color: PEOPLE[(k + i * 5) % PEOPLE.length], name: names[i] }))
}

/** A collaborator's cursor popping in (t 0 → 1) or leaving (1 → 0): a quick fade and grow from the tip. */
function popCursor(ctx: Ctx, x: number, y: number, S: number, color: string, name: string, t: number, pressK = 0) {
  if (t <= 0) return
  ctx.save()
  ctx.globalAlpha *= t
  ctx.translate(x, y)
  const s = lerp(0.82, 1, t)
  ctx.scale(s, s)
  cursor(ctx, 0, 0, S, color, name, pressK)
  ctx.restore()
}

export function pullPaper(ctx: Ctx, ms: number, env: Env, L: Layout) {
  const { W, H, S, land } = L
  const ui = uiScale(L.ours.w, S) // as in Pull it in, so the end states match
  const want = (id: string) => !env.layers || env.layers.includes(id)

  // The camera. End: the sheet at her board's size and place. Start: the sheet fills the
  // screen, and the sticker (on its corner) is out of the frame.
  const Ze = Math.min(END_H * H, (0.6 * W) / (PW / PH)) / PH // landscape and square: her board's size; 9:16 by width
  const Ye = END_Y * H
  const st = stickerSize(ctx)
  const hx = (st.w / 2) * Math.cos(ST.tilt) + (st.h / 2) * Math.abs(Math.sin(ST.tilt))
  const hy = (st.w / 2) * Math.abs(Math.sin(ST.tilt)) + (st.h / 2) * Math.cos(ST.tilt)
  const margin = 24 * S
  // Where the sticker goes, on the sheet's corner, but never past the frame's edge (9:16).
  const stickX = Math.min(STICK[0], (W - margin - hx * Ze - W / 2) / Ze)
  const stick: P = [stickX, STICK[1]]
  const cover = Math.max(W / PW, H / PH) * 1.02
  const lose = Math.min(stick[1] > hy ? (H / 2 + margin) / (stick[1] - hy) : Infinity, stick[0] > hx ? (W / 2 + margin) / (stick[0] - hx) : Infinity)
  const Zs = Math.max(cover, lose)
  const e = ms < IN2 ? MOVE(win(ms, OUT1, OUT1_DUR)) : 1 - MOVE(win(ms, IN2, IN2_DUR))
  const z = Zs * (Ze / Zs) ** e
  const cy = lerp(H / 2, Ye, e)
  const scr = (p: P): P => [W / 2 + p[0] * z, cy + p[1] * z]
  // Everything people do happens with the camera still and zoomed out: worked out in that
  // frame's pixels, then pinned to the canvas so it rides any camera move.
  const pin = (s: P): P => scr([(s[0] - W / 2) / Ze, (s[1] - Ye) / Ze])
  const endScr = (p: P): P => [W / 2 + p[0] * Ze, Ye + p[1] * Ze]

  // The logo on the sheet: big; never wider than about two thirds of the first frame.
  let lw = 0
  let lh = 0
  if (env.logo) {
    const a = env.logo.width / env.logo.height
    const maxW = Math.min(0.42 * PW, (0.66 * W) / Zs)
    const maxH = Math.min(0.2 * PH, (0.36 * H) / Zs)
    lw = Math.min(maxW, maxH * a)
    lh = lw / a
  }

  // The canvas and the sheet on it.
  if (want('bg')) {
    ctx.fillStyle = TL.canvas
    ctx.fillRect(0, 0, W, H)
  }
  if (want('paper')) {
    const [x0, y0] = scr([-PW / 2, -PH / 2])
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    if (e <= 0.0005) ctx.drawImage(sheet(env.logo, Zs, lw, lh), Math.round(x0), Math.round(y0)) // the first frame: pixel for pixel
    else {
      // Between the two nearest levels, blended: no step as the camera moves.
      const lv = Math.max(0, Math.log2(Zs / z))
      const l0 = Math.floor(lv)
      ctx.drawImage(sheetLevel(env.logo, Zs, lw, lh, l0), x0, y0, PW * z, PH * z)
      const f = lv - l0
      if (f > 0.002) {
        ctx.globalAlpha = f
        ctx.drawImage(sheetLevel(env.logo, Zs, lw, lh, l0 + 1), x0, y0, PW * z, PH * z)
      }
    }
    ctx.restore()
  }

  // tldraw's interface: in once the sheet's edges show, out before they go.
  const uiAlpha = ms < IN2 ? OUT(win(ms, OUT1 + OUT1_DUR * 0.55, 220)) : 1 - OUT(win(ms, IN2 + IN2_DUR * 0.12, 160))

  const [kofi, mei, noor, extraA, extraB] = people(env)
  const end = (p: P) => endScr(p)

  // The welcomer: pops in, fetches the sticker from the image button, sticks it on the corner.
  const bottom = H - 8 * ui
  const btn = toolCentre(W / 2, bottom, ui, TOOL.image)
  const onBtn: P = [btn[0] + 4 * ui, btn[1] + 5 * ui]
  const stickC = end(stick)
  const objW = st.w * Ze
  const objH = st.h * Ze
  const held: P = [-objW * 0.3, objH * 0.22]
  const meiPop = 2300
  const meiAt: P = land ? [W * 0.74, H * 0.66] : [W * 0.82, H * 0.7]
  const toBtn = aim(meiAt, onBtn, meiPop + 260, { width: 40 * ui, short: 0.05, side: -0.02, bow: 0.08 })
  const pressAt = toBtn.t1 + SETTLE
  const dropAt = pressAt + HOLD
  const dropTo: P = [stickC[0] + held[0], stickC[1] + held[1]]
  const drop = aim(onBtn, dropTo, dropAt, { width: objH, drag: true, short: -0.03, side: 0.015, bow: 0.06 })
  const released = drop.t1 + HOLD
  // Her board: Mei rests on the sticker's lower edge, two thirds along.
  const meiRest: P = [stickC[0] - objW / 2 + objW * 0.68, stickC[1] + objH / 2 + 2 * S]
  const rest = aim(dropTo, meiRest, released + 140, { width: 40 * S, short: 0.04 })
  const deselect = rest.t1 + SETTLE // a click on empty canvas, under the sticker

  // The waver: pops in up top and comes to the right of the logo, then shakes hello.
  const noorPop = 2120
  const noorAt: P = land ? [W * 0.68, H * 0.12] : [W * 0.86, H * 0.2]
  const noorRest = end([(0.875 - 0.5) * PW, (0.325 - 0.5) * PH])
  const wave = aim(noorAt, noorRest, noorPop + 240, { width: 60 * S, short: 0.06, bow: 0.12 })

  // Kofi pops in by the sheet's bottom left and nudges into place; the other two just arrive.
  const kofiPop = 1880
  const kofiRest = end([(0.058 - 0.5) * PW, (0.826 - 0.5) * PH])
  const kofiIn = aim([kofiRest[0] - 36 * S, kofiRest[1] + 22 * S], kofiRest, kofiPop + 160, { width: 30 * S, short: 0.08 })
  const aPop = 2460
  const aAt: P = land ? [W * 0.25, H * 0.37] : [W * 0.13, H * 0.3]
  const bPop = 2680
  const bAt: P = land ? [W * 0.71, H * 0.2] : [W * 0.8, H * 0.17]

  // In, and out again (staggered, last in first out) before the camera goes back in.
  const pop = (inAt: number, outAt: number) => OUT(win(ms, inAt, POP)) * (1 - OUT(win(ms, outAt, LEAVE)))

  // The sticker: in the hand, coming up out of the toolbar; then stuck to the sheet.
  let thing: P | null = null
  let lift = 0
  const dragging = ms >= dropAt && ms < released
  if (ms >= dropAt) {
    const h = ms < released ? at(drop, ms) : at(drop, Infinity)
    thing = pin([h[0] - held[0], h[1] - held[1]])
    lift = ms < released ? 1 : 1 - OUT(win(ms, released, 320))
  }
  if (want('welcome') && thing && !dragging) {
    sticker(ctx, thing[0], thing[1], z * lerp(1, 1.035, lift), lift)
    if (ms < deselect) {
      const sh = st.h * Ze
      theirSelection(ctx, { x: thing[0] - objW / 2, y: thing[1] - sh / 2, w: objW, h: sh } as Box, S, mei.color, ST.tilt)
    }
  }

  // The people, over every shape.
  if (want('people:0')) {
    const p = pin(ms < kofiIn.t0 ? kofiIn.from : at(kofiIn, ms))
    const b = drift(ms, kofiIn.t1 + 300, 0, S)
    popCursor(ctx, p[0] + b[0], p[1] + b[1], S, kofi.color, kofi.name, pop(kofiPop, 6640))
  }
  if (want('people:2')) {
    let p = at(wave, ms)
    const f = win(ms, wave.t1 + 80, 700)
    if (f > 0 && f < 1) {
      const amp = (1 - f) * (1 - f) * 10 * S
      p = [p[0] + Math.sin(f * Math.PI * 2 * 2.5) * amp, p[1] + Math.sin(f * Math.PI * 2 * 2.5 + 0.6) * amp * 0.25]
    }
    const b = drift(ms, wave.t1 + 800, 2, S)
    p = pin([p[0] + b[0], p[1] + b[1]])
    popCursor(ctx, p[0], p[1], S, noor.color, noor.name, pop(noorPop, 6700))
  }
  if (want('people:3')) {
    const b = drift(ms, aPop, 3, S)
    const p = pin(aAt)
    popCursor(ctx, p[0] + b[0], p[1] + b[1], S, extraA.color, extraA.name, pop(aPop, 6520))
  }
  if (want('people:4')) {
    const b = drift(ms, bPop, 4, S)
    const p = pin(bAt)
    popCursor(ctx, p[0] + b[0], p[1] + b[1], S, extraB.color, extraB.name, pop(bPop, 6470))
  }

  // tldraw's interface. The welcomer's button shows tldraw's hover, then press (her liberty,
  // as in "Pull it in: sticker": real tldraw opens a file picker there).
  let meiP: P = ms < toBtn.t0 ? meiAt : ms < dropAt ? at(toBtn, ms) : ms < rest.t0 ? at(drop, ms) : at(rest, ms)
  const mb = drift(ms, rest.t1 + 300, 1, S)
  meiP = pin([meiP[0] + mb[0], meiP[1] + mb[1]])
  let hover = -1
  let pressed = false
  if (Math.abs(meiP[0] - btn[0]) < 24 * ui && Math.abs(meiP[1] - btn[1]) < 24 * ui) {
    hover = TOOL.image
    pressed = ms >= pressAt && ms < released
  }
  if (want('ui') && uiAlpha > 0) {
    pageMenu(ctx, 12 * ui, 12 * ui, ui, uiAlpha)
    toolbar(ctx, W / 2, bottom, ui, TOOL.select, uiAlpha, false, { hover, pressed })
    madeWith(ctx, W, H, ui, uiAlpha)
  }
  // A sticker in the hand comes up out of the toolbar, over it, growing from the button's size.
  if (want('welcome') && thing && dragging) {
    const grow = OUT(win(ms, dropAt, 200))
    const h = at(drop, ms)
    const k = lerp(0.12, 1, grow)
    sticker(ctx, h[0] - held[0] * k, h[1] - held[1] * k, Ze * 1.035 * k, lift)
  }
  // The welcomer works the toolbar, so their pointer shows over it.
  if (want('people:1')) popCursor(ctx, meiP[0], meiP[1], S, mei.color, mei.name, pop(meiPop, 6580), press(ms, pressAt) + press(ms, deselect))
}
