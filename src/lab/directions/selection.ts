import { clamp, ease, hexToRgb, lerp, mixed, roundRect, scratchCanvas, TL, TOOL, tweak, type Box, type Ctx, type Direction, type Env, type Tweak } from '../kit'
import { opticalShift } from '../../lib/logo'
import { arrive, atEnds, bringSticker, drawCanvas, drawOver, layout, makeFrame, outside, person, stageOf, where, type Making } from '../making'
import { crew } from './split'
import { logoOne } from './split-pull'
import { peelWelcome } from './peel'
import { BROWSER, crossing, drawer, semicolonPath, spring } from './snap'
import { dockHidden, dockMargin, tlChrome, tlToolbar, tlToolCentre, tlToolHalf } from '../interface'

/*
 * "Selection": Sakshi's other option from Figma (her file `hello`, Frame 7's top row, 6 Dec; seven
 * frames, no times, no name). Task 6.
 *
 *   1  tldraw's mark on black, 106 px (Snap open's first frame).
 *   2  four white handles come out of its corners, 32 px, touching it corner to corner.
 *   3  the handles turn tldraw blue (#4465e9).
 *   4  the selection stretches round the partner's wordmark: the mark's white square becomes a white
 *      plate with sharp corners, their wordmark black on it, the handles sharp squares.
 *   5  "snap to multiplayer": the making, full screen (Snap open's: Kofi frames the logo, Mei brings
 *      "Welcome to tldraw" from the toolbar, Noor watches).
 *   6  it snaps back to black: the mark with white handles.
 *   7  the handles go, and it loops.
 *
 * What her frames leave open, and what's here (my calls, all open for her):
 *   - The times: none in her frames. Snap open's pace for the opening beats (a few hundred ms each),
 *     the making as in Snap open, then a stay on it; the close as quick as the opening (her note, 7 Dec),
 *     gone as the loop comes round. Every start is a slider.
 *   - How 4 gets to 5, in two takes (the variants):
 *       0  "Opens into tldraw": the plate IS tldraw's canvas. It springs open to the screen (Snap open's
 *          snap) with their logo on it, growing a little as more canvas comes into view; the blue
 *          handles ride the window's corners out past the screen's.
 *       1  "Stays on their logo": the plate opens the same way, but the selection stays on their logo
 *          and becomes tldraw's own (the blue line and small white handles): it was Kofi's selection
 *          all along. It goes as he starts the frame, as tldraw's does when a new shape is made.
 *   - The plate: her 470 x 188 round Google's 408-wide wordmark, 31 px in. Here every logo is drawn
 *     at that same share of its size on the canvas (408 / 534, Google's on the making), so the open
 *     only ever grows it by the same amount; the plate is the logo plus her 31 px.
 *
 * Motion (her rule: always moving, smooth, morphs): the handles grow out of the mark's corners and go
 * back into them; the white turns blue in a quick ease; the square morphs into the plate on one spring
 * (size, corners, handles' corners), the semicolon giving way to the wordmark with the close's blur swap; under it all a slow
 * push-in from the moment the mark lands to the open, so the holds never stand still. The open is
 * Snap open's spring (650 ms, bounce 0.2), geometric so its speed reads even. The close is Option D's
 * (the window down onto the mark) on her spring (775 ms), with white handles on its corners; inside it their
 * canvas blurs out as the mark blurs in, heavily and overlapping, the mark coming into focus as it lands;
 * its last overshoot plays into the next loop, so the seam is a landing.
 */

const WHITE = '#ffffff'
const BLACK = '#000000'
const BLUE = TL.blue // her handles' blue, #4465e9: tldraw's blue
/** tldraw's selection blue, hsl(214, 84%, 56%) (tl-shapes TLC.selection), as hex. */
const TL_SELECTION = '#3182ed'
/** Her sizes at 1080p: the mark, the handles, the plate's padding round the wordmark. */
const MARK = 106
const HANDLE = 32
const HANDLE_R = 6
const PAD_X = 31
const PAD_Y = 32
/** On the phone (9:16), the mark and its handles are this many times her size (her note, 7 Dec night: as tiny as
 * it was, it wanted Recommended's 2×), and so is the plate's padding (her next note: more breathing space inside the
 * white box; BlackRock nearly touched its sides). Their logo on it is as big as before: the plate grows round it. The
 * handles come back to her size as the mark stretches to the plate, and go out to 2× again on the close, onto the
 * mark. */
const PHONE_MARK = 2
/** The wordmark on the plate, as a share of the logo on the making (hers: 408 / Google's 534). */
const K = 408 / 534
/** The slow push-in, from the mark's landing to the open. */
const PUSH = 0.04
/** The stretch to the plate: a spring (response ms, bounce). */
const STRETCH_R = 550
const STRETCH_B = 0.15
/** The close (her note, 7 Dec): it ran from 6.3 s to the end, 1.7 s for what the opening does in about
 * half a second, and its last 0.3 s stood still. Now it is as quick as the opening: the window snaps
 * down onto the mark (the "Close: spring" slider; her pick, 7 Dec: 775 ms, lands in 0.51 s), the white handles stay a
 * beat (frame 6), then go back into the corners, gone as the loop comes round. No rest after: the
 * loop's own first 250 ms are the mark alone. The time it gave back goes to the making, a stay on it
 * with everyone at rest (as Option D's), so the close starts at about 7.2 s. */
const STAY6 = 100
const HANDLES_GO = 200
/** The swap inside the closing window: their canvas blurs out as tldraw's mark blurs in. Her second
 * note (7 Dec): the mark came too soon (all there by 7.4 s), theirs went too soon, the blur was too
 * light, and the two should overlap more. Now, at her defaults: theirs blurs and fades from 7.30 to
 * 7.54 s; the mark fades in from 7.36 and is all there at 7.60 (the "Mark fully in" slider), heavily
 * blurred while they overlap, then comes into focus as it lands (7.70). Both fades are as long, and
 * overlap for 180 of their 240 ms. The blur is a share of the window's short side (the "Blur" slider):
 * a fixed 40 px washed the small window out to a blank white box mid-swap; this stays heavy at every size
 * and still leaves a soft shape. The fades are equal-power (each ~71% at the middle, not 50%), so there
 * is always ink in the window. */
const MARK_FADE = 240
const THEIRS_LEAD = 60
const THEIRS_FADE = 240
const HANDLES_COME = 280
const BLUE_TURN = 160
const DOCK_UP_DUR = 450

const TWEAKS: Tweak[] = [
  { group: 'Timing (when each starts)', id: 'hin', label: 'Handles come', min: 0, max: 800, step: 10, value: 250, unit: 'ms' },
  { group: 'Timing (when each starts)', id: 'blue', label: 'Handles turn blue', min: 100, max: 1500, step: 10, value: 600, unit: 'ms' },
  { group: 'Timing (when each starts)', id: 'stretch', label: 'Stretch to their logo', min: 200, max: 2000, step: 10, value: 850, unit: 'ms' },
  { group: 'Timing (when each starts)', id: 'open', label: 'Open to tldraw', min: 600, max: 3000, step: 25, value: 1650, unit: 'ms' },
  { group: 'Timing (when each starts)', id: 'openR', label: 'Open: spring', min: 300, max: 1500, step: 25, value: 650, unit: 'ms' },
  { group: 'Timing (when each starts)', id: 'closeR', label: 'Close: spring', min: 300, max: 1200, step: 25, value: 775, unit: 'ms' },
  { group: 'The swap (in the close)', id: 'markIn', label: 'Mark fully in', min: 7350, max: 7700, step: 10, value: 7600, unit: 'ms' },
  { group: 'The swap (in the close)', id: 'swapBlur', label: 'Blur (of the window)', min: 0, max: 30, step: 1, value: 12, unit: '%' },
]

/** The loop, by variant: both 8 s, the brief's length, unless the making runs long (see plan). */
const LOOP = 8000

/** The swap at her tuned values (the sliders' defaults), for Recommended's close too (her polish note: copy Calm's
 * blur values exactly): the mark all there this long before the window lands, and the blur's share of the window's
 * short side. */
const tuned = (id: string) => TWEAKS.find((w) => w.id === id)!.value
export const SWAP = { markInBefore: LOOP - STAY6 - HANDLES_GO - tuned('markIn'), blur: tuned('swapBlur') / 100 }

const mix = (a: string, b: string, t: number) => {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], clamp(t)))).join(',')})`
}

type P = [number, number]

/* ---------------------------------------------------------------- the plan */

export function plan(ctx: Ctx, W: number, H: number, env: Env) {
  // The making, as Snap open lays it out (her frame 5 is Snap open's main): the browser, tldraw.com's bar.
  // The welcome is peel's arrow, in the video's Sticker style (T10, her pick: the older blue badge couldn't change).
  const L = layout(ctx, W, H, env, { dock: 1, topBar: BROWSER.h + 46, long: 0.75, ink: true, panel: true, phone: true, fill: true, welcome: peelWelcome(1, env.stickers) })
  const { u, S, uf } = L
  // The opening's 1080p pixel (bigger on 21:9 and 2:3: making.ts STAGE), and the mark's: that, or PHONE_MARK times
  // it on the phone (L.phone: 9:16, tldraw.com's phone interface).
  // Mid-switch to or from 9:16 (Env.between), each a share of the way between its two ends', each on its own frame
  // (making.ts atEnds), so the mark never swells past both.
  const us = atEnds(W, H, env, true, (w, h) => (Math.min(w, h) / 1080) * stageOf(w, h))
  const um = atEnds(W, H, env, true, (w, h, _, onPhone) => (Math.min(w, h) / 1080) * stageOf(w, h) * (onPhone ? PHONE_MARK : 1))
  // The plate holds their logo at Kp of its size on the canvas: K, or more where the opening is bigger than the
  // making (21:9); the open zooms the canvas from Kp to 1.
  const Kp = (K * us) / u
  const C: P = [W / 2, H / 2]
  const t = (id: string) => tweak(env, TWEAKS, id)
  const HIN = t('hin')
  const BLUE_AT = Math.max(HIN + HANDLES_COME * 0.6, t('blue'))
  const STRETCH = Math.max(BLUE_AT + BLUE_TURN, t('stretch'))
  const OPEN = Math.max(STRETCH + 300, t('open'))
  const OPEN_R = t('openR')

  // The plate: their logo at K of its size on the canvas, her padding round it (Google's size if there's no logo;
  // the padding 2× on the phone, with the mark).
  const lw = (env.logo ? L.lw : L.google) * Kp
  const lh = (env.logo ? L.lh : L.google / 3) * Kp
  const plate = { w: lw + 2 * PAD_X * um, h: lh + 2 * PAD_Y * um }
  // The canvas point the plate shows at its centre: their logo's middle, as the eye sees it (her note,
  // 7 Dec: Runway "is not centred"; its box was, but its y hangs below its letters).
  const F: P = L.mid

  // The making, as Snap open's (her frame 5): Kofi on the frame's first corner as it opens; he draws the
  // frame round the logo as the toolbar lands, moves off and deselects; Mei comes in from the right to
  // the toolbar's image button, brings "Welcome to tldraw" onto the frame's corner, steps off and clicks to
  // deselect it; everyone stays at rest on it (hands drifting) until the close. Noor watches, by the logo's
  // top right.
  const DOCK_UP = OPEN + crossing(OPEN_R) - 20
  const frame = makeFrame(L, DOCK_UP + DOCK_UP_DUR - 80)
  const kofi = person(0, frame.corner, OPEN, frame)
  const st = bringSticker(L, { from: 'dock', enter: outside(L, 'right', mixed(0.8, 0.7, L.landMix)), t: frame.release + 450 })
  const mei = person(1, st.reach!.from, st.begins, st)
  // Noor (Snap open has her by the logo's top right as it opens) comes in from the top as it opens: standing
  // there already, she'd pop onto the plate in its last frame before the open.
  const nIn = outside(L, 'top', 0.72)
  const noor = person(2, nIn, OPEN - 150, arrive(L, nIn, L.rests.watch, OPEN - 150))
  const who = crew(env)
  const M: Making = {
    L,
    frame,
    sticker: { beat: st, by: who[1] },
    people: [
      { part: kofi, who: who[0], become: () => 1 },
      { part: mei, who: who[1], over: true },
      { part: noor, who: who[2] },
    ],
  }

  // The close, timed back from the loop's end: it lands (first crossing), the handles stay a beat and go,
  // gone as the loop comes round. Between Mei's last click and it, the stay on the making (never shorter
  // than 50 ms: if the making runs long, the loop grows).
  const RC = t('closeR')
  const CLOSE = Math.max(st.deselect + 50, LOOP - crossing(RC) - STAY6 - HANDLES_GO)
  const LAND = CLOSE + crossing(RC)
  const loop = Math.max(LOOP, LAND + STAY6 + HANDLES_GO)
  const GO = loop - HANDLES_GO
  // The swap: the mark all there at her time (moved with the landing, if the making ran long), never
  // before the close has room for both fades, nor after the landing.
  const MARK_IN = clamp(t('markIn') + LAND - (LOOP - STAY6 - HANDLES_GO), CLOSE + THEIRS_LEAD + MARK_FADE, LAND)
  const SWAP_BLUR = t('swapBlur') / 100
  // The opening's swap (her note, 8 Dec: the close's blur at the start too): the semicolon goes and their wordmark
  // comes as the close's mark does, timed back from the stretch's landing (its first crossing) as the close's is from
  // its own: the wordmark all there as long before it (her "Mark fully in"), in focus as the plate lands.
  const STRETCH_LAND = STRETCH + firstCrossing(STRETCH_R, STRETCH_B)
  const LOGO_IN = STRETCH_LAND - (LAND - MARK_IN)
  return { L, u, us, um, Kp, S, uf, C, HIN, BLUE_AT, STRETCH, STRETCH_LAND, LOGO_IN, OPEN, OPEN_R, DOCK_UP, plate, lw, lh, F, M, st, mei, RC, CLOSE, LAND, GO, MARK_IN, SWAP_BLUR, loop }
}

type Plan = ReturnType<typeof plan>

/** When a spring (response ms, bounce) first reaches its target: snap.ts's crossing, at any bounce. */
function firstCrossing(response: number, bounce: number): number {
  const zeta = 1 - bounce
  const wd = ((2 * Math.PI) / response) * Math.sqrt(1 - zeta * zeta)
  return (Math.PI - Math.atan(Math.sqrt(1 - zeta * zeta) / zeta)) / wd
}

/** The slow push-in: from the mark's landing (end of the loop before) to the open, wrapping round the seam. */
function pushAt(G: Plan, ms: number): number {
  const span = G.OPEN + G.loop - G.LAND
  const tau = ms >= G.LAND ? ms - G.LAND : ms + G.loop - G.LAND
  return 1 + PUSH * clamp(tau / span)
}

/* ---------------------------------------------------------------- drawing */

function rr(ctx: Ctx, b: Box, r: number) {
  ctx.beginPath()
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.max(0, r))
}

/**
 * Her handles on box `b`'s corners, outside it, each touching it corner to corner: `size` square,
 * corners `r`, in `color`, grown by `grow` (0 to 1) out of the corner they touch.
 */
function handles(ctx: Ctx, b: Box, size: number, r: number, color: string, grow = 1) {
  if (grow <= 0) return
  const s = size * grow
  ctx.fillStyle = color
  for (const [x, y, dx, dy] of [
    [b.x, b.y, -1, -1],
    [b.x + b.w, b.y, 1, -1],
    [b.x, b.y + b.h, -1, 1],
    [b.x + b.w, b.y + b.h, 1, 1],
  ]) {
    const hx = dx < 0 ? x - s : x
    const hy = dy < 0 ? y - s : y
    rr(ctx, { x: hx, y: hy, w: s, h: s }, r * grow)
    ctx.fill()
  }
}

/** Frames 1 to 4: the mark, its handles, the stretch to their plate (and the seam's mark, from the landing on). */
function opening(ctx: Ctx, G: Plan, ms: number, env: Env, W: number, H: number) {
  const { us, um, C } = G
  const P = pushAt(G, ms)
  const ending = ms >= G.LAND
  const e = ending ? 0 : spring(ms - G.STRETCH, STRETCH_R, STRETCH_B)
  // From the landing on, the close's spring is still settling (its overshoot): the mark keeps its last
  // bit of motion rather than stopping dead as it lands, carried over the seam into the next loop.
  const sc = spring(ending ? ms - G.CLOSE : ms + G.loop - G.CLOSE, G.RC)
  const T = MARK * um
  const w = lerp(T, G.plate.w, e) * P * Math.pow(W / T, 1 - sc)
  const h = lerp(T, G.plate.h, e) * P * Math.pow(H / T, 1 - sc)
  const r = (8 / 106) * Math.min(w, h) * clamp(1 - e)
  const b: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  rr(ctx, b, r)
  ctx.fillStyle = WHITE
  ctx.fill()
  ctx.clip()
  // The semicolon gives way to their wordmark as the square stretches: the close's swap (her note, 8 Dec: its blur
  // wherever a logo turns into another), the semicolon blurring as it fades, the wordmark coming in a beat later fully
  // blurred and into focus as the plate lands. A plain cross-fade showed both, readable, on top of each other. The blur
  // is the close's share of the box's short side.
  const B = G.SWAP_BLUR * Math.min(w, h)
  const sw = ending ? { out: 0, goA: 1, come: 0, focus: 0 } : swapAt(ms, G.LOGO_IN, G.STRETCH_LAND)
  const g = clamp(e / 0.4)
  if (sw.goA > 1e-3) {
    ctx.globalAlpha = sw.goA
    ctx.filter = sw.out > 0 ? `blur(${B * sw.out}px)` : 'none'
    ctx.fillStyle = BLACK
    ctx.fill(semicolonPath(C[0], C[1], Math.min(w, h) * 0.61 * (1 - 0.35 * g)))
    ctx.filter = 'none'
  }
  // The wordmark grows with the plate, her padding round it all the way (a morph, not a wipe: revealed by
  // the plate's edges, it showed cut-off letters for a few frames).
  if (sw.come > 0 && env.logo) {
    ctx.globalAlpha = sw.come
    ctx.filter = sw.focus < 1 ? `blur(${B * (1 - sw.focus)}px)` : 'none'
    const fit = Math.max(0, Math.min((w - 2 * PAD_X * um * P) / G.lw, (h - 2 * PAD_Y * um * P) / G.lh))
    const lw = G.lw * fit
    const lh = G.lh * fit
    ctx.drawImage(logoOne(env.logo, G.L.lw, G.L.lh, BLACK, env.draft), C[0] - lw / 2, C[1] - lh / 2 + opticalShift(env.logo, lh), lw, lh)
    ctx.filter = 'none'
  }
  ctx.restore()

  // The handles: out of the corners (frame 2), blue (3), sharp on the plate (4); at the end white, back in.
  const grow = ending ? 1 - ease.in(clamp((ms - G.GO) / HANDLES_GO)) : ease.out(clamp((ms - G.HIN) / HANDLES_COME))
  const blue = ending ? 0 : ease.inOut(clamp((ms - G.BLUE_AT) / BLUE_TURN))
  // On the phone they're the mark's size (2×) on the mark, and come back to hers on the plate, with the stretch.
  const hu = lerp(um, us, e)
  handles(ctx, b, HANDLE * hu * P, HANDLE_R * hu * P * clamp(1 - e), mix(WHITE, BLUE, blue), grow)
}

/** Draw `f` on the canvas seen through `wb`, scaled by `c` about canvas point `F` (to the window's centre). */
function onCanvas(ctx: Ctx, wb: Box, r: number, c: number, F: P, f: () => void) {
  ctx.save()
  rr(ctx, wb, r)
  ctx.clip()
  ctx.translate(wb.x + wb.w / 2, wb.y + wb.h / 2)
  ctx.scale(c, c)
  ctx.translate(-F[0], -F[1])
  f()
  ctx.restore()
}

/** The toolbar's image button under Mei's pointer, pressed while she pulls the sticker out (Snap open's). */
function dockState(G: Plan, ms: number, bottom: number) {
  const mp = where(G.mei, ms, G.S)
  if (!mp) return { hover: -1, pressed: false }
  const tb = tlToolCentre(G.L, G.C[0], bottom, 1, TOOL.image)
  const half = tlToolHalf(G.L)
  const on = Math.abs(mp[0] - tb[0]) < half && Math.abs(mp[1] - tb[1]) < half
  return { hover: on ? TOOL.image : -1, pressed: on && ms >= G.st.press && ms < G.st.released }
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const G0 = plan(ctx, W, H, env)
  const ms = p * G0.loop
  const G = G0
  const { L, u, C, uf } = G
  const v = env.variant

  if (ms < G.OPEN || ms >= G.LAND) return opening(ctx, G, ms, env, W, H)

  ctx.fillStyle = BLACK
  ctx.fillRect(0, 0, W, H)

  if (ms < G.CLOSE) {
    // Frame 4 to 5: the plate opens to the screen, geometric; the canvas in it grows from K to 1, its
    // centre moving from their logo's to the screen's.
    const s = spring(ms - G.OPEN, G.OPEN_R)
    const P = pushAt(G, G.OPEN)
    const pw = G.plate.w * P
    const ph = G.plate.h * P
    const w = pw * Math.pow(W / pw, s)
    const h = ph * Math.pow(H / ph, s)
    const wb: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
    const c0 = G.Kp * P
    const c = c0 * Math.pow(1 / c0, s)
    const F: P = [lerp(G.F[0], C[0], s), lerp(G.F[1], C[1], s)]
    ctx.save()
    rr(ctx, wb, 0)
    ctx.fillStyle = mix(WHITE, TL.canvas, clamp(s / 0.5))
    ctx.fill()
    ctx.restore()
    onCanvas(ctx, wb, 0, c, F, () => drawCanvas(ctx, G.M, ms, env))

    // tldraw.com's interface on the window's edges over the open's second half; the toolbar comes up from
    // below the screen as the window first reaches it (Snap open's).
    tlChrome(ctx, L, wb, Math.min(wb.w / W, wb.h / H), clamp((s - 0.45) / 0.4))
    if (ms >= G.DOCK_UP) {
      const bottom = lerp(H + dockHidden(L), L.dockBottom, drawer((ms - G.DOCK_UP) / DOCK_UP_DUR))
      tlToolbar(ctx, L, C[0], bottom, 1, 1, dockState(G, ms, bottom))
    }
    onCanvas(ctx, wb, 0, c, F, () => drawOver(ctx, G.M, ms))

    // The selection.
    if (v === 1) {
      // Take 1: it stays on their logo and becomes tldraw's own selection, Kofi's, until he starts the frame.
      if (ms < G.M.frame!.press) {
        const q = spring(ms - G.OPEN, 550, 0)
        const lg = L.logo
        const at = (x: number, y: number): P => [wb.x + wb.w / 2 + (x - F[0]) * c, wb.y + wb.h / 2 + (y - F[1]) * c]
        const [x0, y0] = at(lg.x, lg.y)
        const [x1, y1] = at(lg.x + lg.w, lg.y + lg.h)
        // From the plate's corners (her handles outside them) to the logo's (tldraw's, centred on them).
        const from: Box = { x: wb.x, y: wb.y, w: wb.w, h: wb.h }
        const s0 = HANDLE * u * P
        const s1 = (8 + 1.5) * uf // tldraw's 8 px handle with its 1.5 px line straddling the edge
        const hs = lerp(s0, s1, q)
        const off = lerp(hs / 2, 0, q) // her handles sit outside the corner; tldraw's are centred on it
        const box: Box = { x: lerp(from.x, x0, q), y: lerp(from.y, y0, q), w: lerp(from.w, x1 - x0, q), h: lerp(from.h, y1 - y0, q) }
        // Her blue turns into tldraw's selection blue; the handles go from filled to white with its line
        // (tl-shapes selectionBox: a 1.5 px line, 8 px handles centred on the corners), the line coming in.
        const tl = mix(BLUE, TL_SELECTION, q)
        const inner = smoothA(clamp((q - 0.35) / 0.55))
        ctx.save()
        ctx.strokeStyle = tl
        ctx.lineWidth = 1.5 * uf
        ctx.globalAlpha = inner
        ctx.strokeRect(box.x, box.y, box.w, box.h)
        ctx.globalAlpha = 1
        for (const [x, y, dx, dy] of [
          [box.x, box.y, -1, -1],
          [box.x + box.w, box.y, 1, -1],
          [box.x, box.y + box.h, -1, 1],
          [box.x + box.w, box.y + box.h, 1, 1],
        ]) {
          const hx = x + dx * off - hs / 2
          const hy = y + dy * off - hs / 2
          ctx.fillStyle = tl
          ctx.fillRect(hx, hy, hs, hs)
          // The white comes in from the middle, leaving tldraw's 1.5 px line round it.
          const k = 1.5 * uf
          const wi = Math.max(0, hs - 2 * k) * inner
          ctx.fillStyle = TL.canvas // tldraw's handle fill (TLC.background)
          ctx.fillRect(hx + hs / 2 - wi / 2, hy + hs / 2 - wi / 2, wi, wi)
        }
        ctx.restore()
      }
    } else {
      // Take 0: her handles ride the window's corners, out past the screen's.
      handles(ctx, wb, HANDLE * u * P, 0, BLUE)
    }
    return
  }

  // Frame 5 to 6: the close, after the stay: the window snaps down onto the mark, geometric, square at the
  // end; the canvas shrinks with it and whitens into the mark as it lands. White handles on its corners.
  const s = spring(ms - G.CLOSE, G.RC)
  const T = MARK * G.um
  const w = W * Math.pow(T / W, s)
  const h = H * Math.pow(T / H, s)
  const wb: Box = { x: C[0] - w / 2, y: C[1] - h / 2, w, h }
  const r = (8 / 106) * Math.min(w, h) * clamp(s)
  const c = Math.max(w / W, h / H)
  const fade = 1 - clamp((ms - G.CLOSE) / 120)
  // Their canvas, all of it (logo, sticker, people, tldraw.com's interface), on `x`.
  const theirs = (x: Ctx) => {
    onCanvas(x, wb, r, c, C, () => drawCanvas(x, G.M, ms, env))
    tlChrome(x, L, wb, c, fade)
    if (fade > 0) {
      x.save()
      rr(x, wb, r)
      x.clip()
      tlToolbar(x, L, wb.x + wb.w / 2, wb.y + wb.h - dockMargin(L, c), c, fade)
      x.restore()
    }
    onCanvas(x, wb, r, c, C, () => drawOver(x, G.M, ms))
  }
  closeSwap(ctx, { W, H, wb, r, C, ms, land: G.LAND, markIn: G.MARK_IN, blur: G.SWAP_BLUR, layer: 'selection-close', theirs })
  handles(ctx, wb, HANDLE * G.um, HANDLE_R * G.um * clamp(s), WHITE)
}

/**
 * The swap's curves at `ms`, for what goes and what comes (her tuned close, the same at Lite's opening): what goes
 * starts THEIRS_LEAD before what comes, blurring as it fades (`out`, 0 to 1: the blur's share of the swap's full blur;
 * `goA` its opacity, equal-power); what comes fades in (`come`) fully blurred, all there at `markIn`, and comes into
 * focus (`focus`, 0 to 1) as it lands at `land`.
 */
export function swapAt(ms: number, markIn: number, land: number) {
  const markFrom = markIn - MARK_FADE
  const theirsFrom = markFrom - THEIRS_LEAD
  const pOut = clamp((ms - theirsFrom) / THEIRS_FADE)
  return {
    out: smoothA(pOut),
    goA: Math.cos((Math.PI / 2) * pOut),
    come: Math.sin((Math.PI / 2) * clamp((ms - markFrom) / MARK_FADE)),
    focus: ease.inOut(clamp((ms - markFrom) / (land - markFrom))),
  }
}

/**
 * The swap inside a closing window `wb` (corners `r`) as it lands on tldraw's mark at `land` (her notes, 7 Dec: a blur,
 * so no one can spot it; then: later, heavier, more overlap). Their canvas (`theirs`, drawn on a layer named `layer`)
 * blurs as it fades (the blur growing with the fade), and the mark fades in a beat later, fully blurred, so while the
 * two overlap both are soft shapes, never a readable double image. The mark is all there at `markIn` and comes into
 * focus until it lands. The window's edges stay sharp: only what's inside it swaps. Lite's, and Recommended's since her
 * polish note (copy Calm's blur values exactly).
 */
export function closeSwap(ctx: Ctx, o: { W: number; H: number; wb: Box; r: number; C: P; ms: number; land: number; markIn: number; blur: number; layer: string; theirs: (x: Ctx) => void }) {
  const { W, H, wb, r, C, ms } = o
  const B = o.blur * Math.min(wb.w, wb.h)
  const { out, goA, come, focus } = swapAt(ms, o.markIn, o.land)
  ctx.save()
  rr(ctx, wb, r)
  ctx.fillStyle = mix(TL.canvas, WHITE, out)
  ctx.fill()
  ctx.clip()
  if (out <= 0) o.theirs(ctx)
  else if (out < 1) {
    const [layer, lx] = scratchCanvas(o.layer, W, H)
    o.theirs(lx)
    const x0 = Math.max(0, Math.floor(wb.x - B))
    const y0 = Math.max(0, Math.floor(wb.y - B))
    const x1 = Math.min(W, Math.ceil(wb.x + wb.w + B))
    const y1 = Math.min(H, Math.ceil(wb.y + wb.h + B))
    ctx.globalAlpha = goA
    ctx.filter = `blur(${B * out}px)`
    ctx.drawImage(layer, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0)
    ctx.filter = 'none'
  }
  if (come > 0) {
    ctx.globalAlpha = come
    ctx.filter = focus < 1 ? `blur(${B * (1 - focus)}px)` : 'none'
    ctx.fillStyle = BLACK
    ctx.fill(semicolonPath(C[0], C[1], Math.min(wb.w, wb.h) * 0.61))
    ctx.filter = 'none'
  }
  ctx.restore()
}

const smoothA = (x: number) => x * x * (3 - 2 * x)

export const selection: Direction = {
  id: 'selection',
  title: 'Selection: the mark stretches into theirs',
  note: 'her Figma option (6 Dec, Frame 7, top row): the mark, selected, stretches round their wordmark, snaps open to the making, snaps back',
  idea: 'tldraw’s mark on black; white handles come out of its corners and turn tldraw blue; the selection stretches the mark into a white plate with their wordmark on it; the plate snaps open into tldraw, full screen, where Kofi frames their logo and Mei sticks the welcome on; after a moment on it, it snaps back down onto the mark, white handles on it, and the handles go.',
  variants: ['Opens into tldraw (the handles ride out)', 'Stays on their logo (the selection becomes tldraw’s)'],
  tweaks: TWEAKS,
  frameName: true,
  seconds: () => LOOP / 1000,
  draw,
  // At its slot (2.5 s) tldraw fills the screen as laid out: the logo is where the layout puts it.
  logoBox: (ctx, W, H, env) => {
    if (!env.logo) return null
    const { L } = plan(ctx, W, H, env)
    return { box: L.logo, ui: L.uf, safe: L.safe }
  },
}
