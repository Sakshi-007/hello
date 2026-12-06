import { clamp, cursor, lerp, madeWith, makeCanvas, ctx2d, memo, rng, roundRect, smooth, stylePanel, tlIcon, toolbar, toolCentre, TOOL, TL, tweak, uiScale, type Box, type Ctx, type Direction, type Env, type Tweak } from '../kit'
import { aim, at, drift, press, type P } from '../hand'
import { tldrawUse } from '../brands'
import { frameShape, hintOutline, selectionBox } from '../tl-shapes'
import { OUT } from './notes'
import { crew } from './split'
import { becoming, SETTLE, HOLD, logoOne, ST, sticker, stickerSize, theirSelection } from './split-pull'

/*
 * "Snap open", Sakshi's own choreography (Figma, 6 Dec: hello, "Frame 2", six frames),
 * with her notes on how it moves:
 *
 *   1-4  Hard cuts of the mark: white on black; black on white; then white on her noisy blue,
 *        SELECTED (a black box with four big square handles: they appear with the cut, no
 *        animation). Her frame 2 (the mark blue on black) is gone (6 Dec: too little contrast),
 *        and its time went to the other three.
 *   5    A SNAP: the selection box springs open from the mark into a browser window showing
 *        tldraw, the customer's logo already on its canvas, revealed as the box opens. Then
 *        the dock (tldraw's toolbar, big) comes up out of the bottom of the screen. It stays
 *        about a second while Kofi draws the rectangle round the logo.
 *   6    Another SNAP: the window fills the screen. Only the browser window grows (its
 *        browser bar, tldraw.com's top bar, the style panel ride its edges and scale with it);
 *        the logo, the rectangle and the cursors stay exactly where they are. Once it's full,
 *        the dock scales down and settles at the bottom, and Mei pulls the "Welcome to tldraw"
 *        sticker out of the image button onto the rectangle's corner.
 *   The ending (her Frame 3, 6 Dec: frames 7-9), so it loops:
 *   7    On black, the window is cropped down to the rectangle and the sticker (her 906 x 510 at 1920
 *        was the rectangle alone; now ~1300 x 730, still the screen's shape and centred across),
 *        selected in her blue; the canvas inside hasn't moved, the interface is gone.
 *   8    The white mark on black, which is frame 1 (6 Dec: her blue mark on black is gone too),
 *        so the window closing onto the mark lands straight on the loop's first frame.
 *
 * Her notes after playing it (6 Dec): "between frame 4 and frame 7 there are a lot of stops";
 * after the sticker "a smooth transition to the ending frame". A first fix glided slowly from
 * frame 5 to the screen, and she said the slow pace didn't work: it "should basically snap from
 * frame 4 to frame 6, passing through frame 5". So it is now ONE snap, from the mark straight to
 * the screen (frame 5's window is a size it passes through). The dock comes up as it lands, Kofi
 * draws the rectangle, Mei comes in as he moves off and sticks the welcome on; her click as she
 * steps off closes the window, smoothly, to frame 7's crop (the interface cuts away, the blue
 * selection on the window's edge), it holds there, then snaps onto the mark and cuts to frame 1 as
 * it lands. The loop is 8 s (the brief).
 *
 * Values measured from her frames (1920x1080): the mark 106 px, corners 8, glyph 61% of it,
 * centred (tldraw's watermark semicolon); the selection 5 px black, handles 30 px (a 5 px
 * black edge round a 20 px white square) centred on the corners; her blue #0084F6, the
 * noisy blue its green channel darkened per pixel (mean 16, so ~exponential, almost
 * uncorrelated between neighbours: a mono grain, darken only); the window in frame 5 is
 * 0.675 x 0.753 of the screen, centred; the dock there 2.24x tldraw's size, its tools
 * straddling the window's bottom edge. tldraw.com's chrome from her screenshot in frame 6.
 *
 * Her liberties, kept: the browser around tldraw, the
 * "Made with tldraw" badge on tldraw.com. Left out on purpose: "Back to content" (real
 * tldraw only shows it when no shape is in view, and the logo is).
 *
 * Her notes on the one snap (6 Dec): the idea works, the problem is how it moves. The snap open was too
 * quick, the close to frame 7 too slow, and then it stopped on frame 7, which she likes (the logo
 * shows again) and wants longer. Frame 7's crop was too small ("Welcome to tldraw" must be clearly in
 * it; with Google's wide wordmark the sticker was cut off), and the selection didn't sit on the
 * window's edge in the snap open's first half (it was pushed out early) or while it closed (it rode
 * in from outside). Now: the selection IS the window's edge in every frame while it moves (checked at
 * 10 ms steps in all three formats), and its handles leave only once the window is full; frame 7 is
 * cropped round the rectangle, the sticker and Mei with a margin; and the timing has three sliders.
 *
 * Her note on the rectangle (6 Dec): make it a REAL tldraw frame, "people know the UX of making a
 * frame". Kofi drags one round the logo, drawn from tldraw 5.7.0's frame (tl-shapes frameShape): while
 * he drags, its blue outline and no fill, the logo outlined in blue as it comes wholly inside; when
 * he lets go, white with its grey border and its name, selected with handles until he deselects. The
 * name is what that customer uses tldraw for (brands.ts tldrawUse, every one with a source; else
 * tldraw's "Frame"), typed in the lab's "Frame name" field; it appears already named (her call: no
 * renaming on camera; a liberty). The making is shown as the person making it sees it (the blue
 * outline, the hint and the handles are his screen's); everyone else on the board would only see the
 * frame and his coloured outline. Frame 7 holds the frame's name too.
 *
 * Her notes on the frame (6 Dec): every logo is black, no colours (Snaptrude's white file was
 * invisible on the white frame); and the sticker inside the frame looked like it was floating, not
 * placed. It now sits OVER the frame's lower-right corner, as her two mock-ups have it (measured:
 * its centre a quarter of its width in from the frame's right edge and ~5% of its height above the
 * bottom edge, so a quarter hangs past the right and about half below). Real tldraw allows it: a
 * dragged shape joins a frame only if the POINTER is over the frame (DragAndDropManager,
 * getDraggingOverShape(point)), and Mei lets go just below its edge, so the sticker stays on the
 * page, whole, above the frame.
 *
 * Motion: the window is a sum of three legs, each from rest: the snap open (Apple-style spring,
 * bounce 0.2, ~1.5% overshoot; response 650 ms, a slider, was 450), the close to frame 7 on Mei's
 * click (critically damped, 550 ms, a slider, was ~2 s), a real still on frame 7 (whatever is left,
 * ~1.3-1.6 s; a slider can shorten it, the rest then waits on frame 6), and the snap onto the mark
 * (response 450, bounce 0.2, landing as the loop comes round). The dock comes up on the iOS drawer
 * curve (0.32, 0.72, 0, 1), 450 ms, as the window first reaches the screen. People move as people (../hand.ts).
 */

const LOOP = 8000
const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

/*
 * The lab's sliders (Sakshi, 6 Dec: the handles and the toolbar look too big full screen, and the
 * cuts go by too fast to see). Sizes are pixels at 1080p, as in her Figma frames.
 */
const TWEAKS: Tweak[] = [
  { group: 'Selection (px at 1080p)', id: 'handle', label: 'Handles', min: 8, max: 40, step: 1, value: 36, unit: 'px' }, // hers, 6 Dec (was 30)
  { group: 'Selection (px at 1080p)', id: 'line', label: 'Line', min: 1, max: 8, step: 0.5, value: 2.5, unit: 'px' }, // hers, 6 Dec (was 5)
  { group: 'Toolbar (× tldraw)', id: 'dock6', label: 'Frame 6 on', min: 0.75, max: 1.5, step: 0.05, value: 1, unit: '×' },
  // New ids for the cuts (6 Dec, frames 2 and 8 gone), so the values this browser
  // kept for the old ones don't override the new defaults. Her 900 ms of cuts, frame 2's 200
  // shared out: each of the three gets 100 more than she gave it.
  { group: 'Opening cuts (each one’s length)', id: 'f1', label: 'Frame 1', min: 100, max: 800, step: 10, value: 300, unit: 'ms' },
  { group: 'Opening cuts (each one’s length)', id: 'f3', label: 'Frame 3', min: 100, max: 800, step: 10, value: 300, unit: 'ms' },
  { group: 'Opening cuts (each one’s length)', id: 'f4', label: 'Frame 4', min: 100, max: 800, step: 10, value: 400, unit: 'ms' },
  // Her notes on the one snap (6 Dec): the snap open too quick, the close to frame 7 too slow, and a
  // longer stop on frame 7 (the logo shows again). Frame 6's rest went: frame 7's stay is the slider
  // now, and if it asks for less than there is, the spare time waits on frame 6 instead.
  { group: 'Timing', id: 'open', label: 'Snap open', min: 300, max: 1500, step: 25, value: 650, unit: 'ms' }, // the spring's response (was 450)
  { group: 'Timing', id: 'close', label: 'Close to frame 7', min: 200, max: 2000, step: 25, value: 550, unit: 'ms' }, // the spring's response (was ~2000)
  { group: 'Timing', id: 'hold7', label: 'Frame 7 stay (at most what’s left)', min: 0, max: 2500, step: 50, value: 2500, unit: 'ms' },
  // Her rule (6 Dec): every logo Google's height, long ones wider. The slider tries the textbook
  // alternative on the long ones: 100 = same height (hers), 50 = same area (they get shorter).
  { group: 'Logo size', id: 'long', label: 'Long logos: 100 = same height, 50 = same area', min: 50, max: 100, step: 5, value: 100, unit: '' },
]

/** The last snap, from frame 7 onto the mark (unchanged: she didn't ask). */
const RESPONSE = 450
/** The dock comes up this long before the window first reaches the screen's size, and takes this long. */
const DOCK_UP_EARLY = 20
const DOCK_UP_DUR = 450
/** A spring with bounce 0.2 first reaches its target here: (π - atan(0.75)) / ωd, ≈ 0.66 of its response. */
const crossing = (response: number) => (Math.PI - Math.atan(0.75)) / (((2 * Math.PI) / response) * 0.6)
const CROSS = crossing(RESPONSE)
/** A critically damped spring is within 0.5% of its target here (ωt ≈ 7.4): from then on it's still. */
const settled = (response: number) => (7.4 * response) / (2 * Math.PI)

const BLUE = '#0084f6'
const BLACK = '#000000'
const WHITE = '#ffffff'

/** Apple-style spring (SwiftUI's response + damping = 1 - bounce), from rest to 1. */
function spring(t: number, response = RESPONSE, bounce = 0.2): number {
  if (t <= 0) return 0
  const zeta = 1 - bounce
  const w = (2 * Math.PI) / response
  if (zeta >= 1) return 1 - Math.exp(-w * t) * (1 + w * t) // critically damped (bounce 0)
  const wd = w * Math.sqrt(1 - zeta * zeta)
  const e = Math.exp(-zeta * w * t)
  return 1 - e * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t))
}

/** The iOS drawer curve (Ionic): cubic-bezier(0.32, 0.72, 0, 1). */
function drawer(t: number): number {
  t = clamp(t)
  let lo = 0
  let hi = 1
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * 0.32 + 3 * (1 - s) * s * s * 0 + s * s * s
  const by = (s: number) => 3 * (1 - s) * (1 - s) * s * 0.72 + 3 * (1 - s) * s * s * 1 + s * s * s
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (bx(m) < t) lo = m
    else hi = m
  }
  return by((lo + hi) / 2)
}

const lerpBox = (a: Box, b: Box, t: number): Box => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) })

/* ---------------------------------------------------------------- the mark */

// tldraw's semicolon, path for path from @tldraw/editor 5.7.0's "made with tldraw" watermark
// (as src/stickers/designs.ts has it): 600 tall in a 1000-unit square, centred on (500.656, 510.449).
const SEMICOLON = new Path2D(
  'M590.656 300.449c0 49.706-40.294 90-90 90-49.705 0-90-40.294-90-90 0-49.705 40.295-90 90-90 49.706 0 90 40.295 90 90' +
    'M569.431 719.011c-15.247 32.821-56.006 91.589-98.338 91.438-32.004-.115-38.642-30.904-17.414-50.856 17.381-16.337 28.246-48.075 31.995-72.719.415-2.728-1.556-5.197-4.272-5.679-39.666-7.04-70.746-40.877-70.746-83.417 0-48.23 38.983-87.329 87.07-87.329 39.936 0 70.172 22.237 83.369 52.397 18.839 43.055 7.117 115.733-11.664 156.165',
)

/** The semicolon `h` tall centred on (cx, cy), as a path in frame pixels. */
function semicolonPath(cx: number, cy: number, h: number): Path2D {
  const k = h / 600
  const p = new Path2D()
  p.addPath(SEMICOLON, new DOMMatrix([k, 0, 0, k, cx - 500.656 * k, cy - 510.449 * k]))
  return p
}

/** Her noisy blue: #0084F6 with its green darkened per pixel (a mono grain, darken only). */
function noisyBlue(W: number, H: number): HTMLCanvasElement {
  W = Math.round(W)
  H = Math.round(H)
  return memo(`snap-blue:${W}x${H}`, () => {
    const c = makeCanvas(W, H)
    const x = ctx2d(c)
    const d = x.createImageData(W, H)
    const px = d.data
    const r = rng(20261206)
    for (let i = 0; i < px.length; i += 4) {
      const n = Math.min(110, -16 * Math.log(1 - r()))
      px[i] = 0
      px[i + 1] = 132 - n
      px[i + 2] = 246 - n * 0.08
      px[i + 3] = 255
    }
    x.putImageData(d, 0, 0)
    return c
  })
}

/* ---------------------------------------------------------------- the selection */

/**
 * Her selection: a 5 px line round `b` (black; her blue in frame 7), and 30 px handles on its
 * corners (a 5 px edge in the line's colour round a white square). Both sizes are sliders.
 */
function bigSelection(ctx: Ctx, b: Box, u: number, env: Env, color = BLACK) {
  const t = tweak(env, TWEAKS, 'line') * u
  const hs = tweak(env, TWEAKS, 'handle') * u
  const e = Math.min(t, hs / 4) // the handle's edge: the line's weight, as hers
  ctx.fillStyle = color
  ctx.fillRect(b.x - t, b.y - t, b.w + 2 * t, t)
  ctx.fillRect(b.x - t, b.y + b.h, b.w + 2 * t, t)
  ctx.fillRect(b.x - t, b.y, t, b.h)
  ctx.fillRect(b.x + b.w, b.y, t, b.h)
  for (const [x, y] of [
    [b.x - t / 2, b.y - t / 2],
    [b.x + b.w + t / 2, b.y - t / 2],
    [b.x - t / 2, b.y + b.h + t / 2],
    [b.x + b.w + t / 2, b.y + b.h + t / 2],
  ]) {
    ctx.fillStyle = color
    ctx.fillRect(x - hs / 2, y - hs / 2, hs, hs)
    ctx.fillStyle = WHITE
    ctx.fillRect(x - hs / 2 + e, y - hs / 2 + e, hs - 2 * e, hs - 2 * e)
  }
}

/* ---------------------------------------------------------------- tldraw.com in a browser */

// Measured from her screenshot (frame 6, 1920 wide, tldraw at 1 CSS px a pixel).
const BROWSER = { h: 35, bg: '#f5f9f8', line: '#edf0f1', icon: '#6e6f6f', faint: '#b4b6b6' }
const FILE = ['Hello · video ideas', 'fresh mind'] // her board's name, as in her frame
const SHARE = '#4880e6'

function strokeIcon(ctx: Ctx, k: number, color: string, draw: (c: Ctx) => void) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.5 * k
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  draw(ctx)
  ctx.restore()
}

function arrowIcon(ctx: Ctx, cx: number, cy: number, k: number, dir: 1 | -1, color: string) {
  strokeIcon(ctx, k, color, (c) => {
    // `dir` is where it points: the tip at that end, the wings back from it.
    const tip = cx + 7 * k * dir
    c.beginPath()
    c.moveTo(cx - 7 * k * dir, cy)
    c.lineTo(tip, cy)
    c.moveTo(tip - 5.5 * k * dir, cy - 5.5 * k)
    c.lineTo(tip, cy)
    c.lineTo(tip - 5.5 * k * dir, cy + 5.5 * k)
    c.stroke()
  })
}

/** The browser's bar along the window's top, `k` its scale. */
function browserBar(ctx: Ctx, b: Box, k: number) {
  const y = b.y
  const cy = y + 17 * k
  ctx.fillStyle = BROWSER.bg
  ctx.fillRect(b.x, y, b.w, BROWSER.h * k)
  ctx.fillStyle = BROWSER.line
  ctx.fillRect(b.x, y + (BROWSER.h - 1) * k, b.w, k)
  // Sidebar (a pane with a tab in it), back, forward, reload.
  strokeIcon(ctx, k, BROWSER.icon, (c) => {
    roundRect(c, b.x + 13 * k, cy - 7 * k, 18 * k, 14 * k, 3 * k)
    c.stroke()
    c.beginPath()
    c.moveTo(b.x + 19 * k, cy - 7 * k)
    c.lineTo(b.x + 19 * k, cy + 7 * k)
    c.moveTo(b.x + 16 * k, cy - 3 * k)
    c.lineTo(b.x + 16 * k, cy - 1 * k)
    c.stroke()
  })
  arrowIcon(ctx, b.x + 62 * k, cy, k, -1, BROWSER.faint)
  arrowIcon(ctx, b.x + 101 * k, cy, k, 1, BROWSER.faint)
  strokeIcon(ctx, k, BROWSER.icon, (c) => {
    c.beginPath()
    c.arc(b.x + 141 * k, cy + 1 * k, 6.5 * k, -Math.PI * 0.35, Math.PI * 1.45)
    c.stroke()
    c.beginPath()
    c.moveTo(b.x + 141 * k + 1 * k, cy - 8.5 * k)
    c.lineTo(b.x + 141 * k + 5 * k, cy - 5.5 * k)
    c.lineTo(b.x + 141 * k + 1.5 * k, cy - 2 * k)
    c.stroke()
  })
  // The address, centred: a link and the site.
  ctx.font = `500 ${13 * k}px Inter, sans-serif`
  const label = 'tldraw.com'
  const tw = ctx.measureText(label).width
  const lx = b.x + b.w / 2 - (tw + 18 * k) / 2
  strokeIcon(ctx, k, BROWSER.icon, (c) => {
    c.save()
    c.translate(lx + 6 * k, cy)
    c.rotate(-Math.PI / 4)
    roundRect(c, -6 * k, -2.6 * k, 7.5 * k, 5.2 * k, 2.6 * k)
    c.stroke()
    roundRect(c, -1.5 * k, -2.6 * k, 7.5 * k, 5.2 * k, 2.6 * k)
    c.stroke()
    c.restore()
  })
  ctx.fillStyle = BROWSER.icon
  ctx.textBaseline = 'middle'
  ctx.fillText(label, lx + 18 * k, cy + 0.5 * k)
  // Right: the site's settings, and split view.
  const r = b.x + b.w
  strokeIcon(ctx, k, BROWSER.icon, (c) => {
    roundRect(c, r - 69 * k, cy - 8 * k, 17 * k, 16 * k, 4 * k)
    c.stroke()
    // Two sliders, their knobs at opposite ends.
    c.beginPath()
    c.moveTo(r - 65 * k, cy - 2.5 * k)
    c.lineTo(r - 56 * k, cy - 2.5 * k)
    c.moveTo(r - 65 * k, cy + 2.5 * k)
    c.lineTo(r - 56 * k, cy + 2.5 * k)
    c.stroke()
    c.fillStyle = BROWSER.bg
    for (const [x, y] of [[r - 58.5 * k, cy - 2.5 * k], [r - 62.5 * k, cy + 2.5 * k]]) {
      c.beginPath()
      c.arc(x, y, 1.8 * k, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    roundRect(c, r - 31 * k, cy - 8 * k, 17 * k, 16 * k, 3 * k)
    c.stroke()
    c.beginPath()
    c.moveTo(r - 22.5 * k, cy - 8 * k)
    c.lineTo(r - 22.5 * k, cy + 8 * k)
    c.stroke()
  })
}

/** tldraw.com's own top bar under the browser's: the file, and Share. */
function topBar(ctx: Ctx, b: Box, k: number) {
  const cy = b.y + 59 * k
  strokeIcon(ctx, k, TL.black, (c) => {
    roundRect(c, b.x + 17 * k, cy - 8 * k, 16 * k, 16 * k, 2.5 * k)
    c.stroke()
    c.beginPath()
    c.moveTo(b.x + 22 * k, cy - 8 * k)
    c.lineTo(b.x + 22 * k, cy + 8 * k)
    c.stroke()
  })
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${13 * k}px Inter, sans-serif`
  ctx.fillStyle = TL.black
  let x = b.x + 53 * k
  ctx.fillText(FILE[0], x, cy)
  x += ctx.measureText(FILE[0]).width + 13 * k
  ctx.font = `400 ${13 * k}px Inter, sans-serif`
  ctx.fillStyle = TL.grey
  ctx.fillText('/', x, cy)
  x += ctx.measureText('/').width + 12 * k
  ctx.fillStyle = TL.black
  ctx.fillText(FILE[1], x, cy)
  x += ctx.measureText(FILE[1]).width + 30 * k
  tlIcon(ctx, 'actions', x, cy, 16 * k, TL.black)
  // Right: comments, Share.
  const r = b.x + b.w
  tlIcon(ctx, 'comment', r - 99 * k, cy, 18 * k, TL.black)
  ctx.fillStyle = SHARE
  roundRect(ctx, r - 73 * k, b.y + 43 * k, 64 * k, 32 * k, 6 * k)
  ctx.fill()
  ctx.font = `600 ${13 * k}px Inter, sans-serif`
  ctx.fillStyle = WHITE
  ctx.textAlign = 'center'
  ctx.fillText('Share', r - 41 * k, b.y + 59.5 * k)
  ctx.textAlign = 'left'
}

/** tldraw.com's zoom, bottom left: a grey tab with "37%" and the minimap's chevron. */
function zoomTab(ctx: Ctx, b: Box, k: number) {
  const y = b.y + b.h - 42 * k
  ctx.fillStyle = '#eef0f2'
  ctx.beginPath()
  ctx.roundRect(b.x, y, 101 * k, 42 * k, [0, 10 * k, 0, 0])
  ctx.fill()
  ctx.font = `500 ${13 * k}px Inter, sans-serif`
  ctx.fillStyle = TL.black
  ctx.textBaseline = 'middle'
  ctx.fillText('37%', b.x + 18 * k, y + 21 * k)
  strokeIcon(ctx, k, TL.black, (c) => {
    c.beginPath()
    c.moveTo(b.x + 80 * k, y + 16.5 * k)
    c.lineTo(b.x + 84.5 * k, y + 21 * k)
    c.lineTo(b.x + 80 * k, y + 25.5 * k)
    c.stroke()
  })
}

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
function logoSize(r: number, half: { w: number; h: number }, maxW: number, long: number): { w: number; h: number } {
  const w0 = WIDTH0 * half.w
  const w = r >= GOOGLE ? w0 * Math.pow(r / GOOGLE, long) : w0 * Math.sqrt(r / GOOGLE)
  const h = w / r
  const k = Math.min(1, maxW / w, (0.4 * half.h) / h)
  return { w: w * k, h: h * k }
}

/* ---------------------------------------------------------------- the plan */

function plan(ctx: Ctx, W: number, H: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const land = W >= H
  const uf = uiScale(W, u) // tldraw's interface once the window is the screen
  const ud = uf * tweak(env, TWEAKS, 'dock6') // the toolbar from frame 6 on (a slider; 1 = tldraw's size)
  const m = Math.min(W, H)
  const S = 1.4 * u // the cursors, as her frame has them
  const z = (land ? 0.95 : 1.2) * u // the canvas zoom for the sticker and the rectangle's lines

  // The cuts: how long each of frames 1, 3 and 4 shows (sliders), then the snap open.
  const c = ['f1', 'f3', 'f4'].map((id) => tweak(env, TWEAKS, id))
  const CUT = [0, c[0], c[0] + c[1]]
  const SNAP1 = c[0] + c[1] + c[2]
  const OPEN = tweak(env, TWEAKS, 'open')
  const CROSS1 = crossing(OPEN)
  const DOCK_UP = SNAP1 + CROSS1 - DOCK_UP_EARLY

  // The logo (her note, 6 Dec: "for Playground the logo is becoming smaller, we don't want that";
  // make the frame wider, not taller). Every logo now gets Google's height; a longer one keeps it and
  // grows wider, and the frame widens with it. See logoSize().
  const half = land ? { w: W / 2, h: H } : { w: W, h: H / 2 }
  const sidesMin = 0.06 * m // the frame's side padding never goes below this; past it the logo shrinks
  const { w: lw, h: lh } = env.logo ? logoSize(env.logo.width / env.logo.height, half, W * 0.86 - 2 * sidesMin, tweak(env, TWEAKS, 'long') / 100) : { w: 0, h: 0 }

  // The mark, and the box the selection starts on (the tile less the selection's own edge).
  const T = (106 / 1080) * m
  const tile: Box = { x: W / 2 - T / 2, y: H / 2 - T / 2, w: T, h: T }
  const inner = T - 2 * 4 * u
  const B4: Box = { x: W / 2 - inner / 2, y: H / 2 - inner / 2, w: inner, h: inner }

  // The frame round the logo (her note, 6 Dec: a real tldraw frame, not the hatched rectangle):
  // her frame 6's padding (161 / 203 left and right, 198 / 187 top and bottom at 1080), evened out
  // so the logo sits in its middle. "Welcome to tldraw" sits OVER its lower-right corner (her
  // mock-ups, 6 Dec): its centre a quarter of its width in from the right edge and 5% of its height
  // above the bottom edge. Where that would run off the screen (9:16), it hangs over less; the frame
  // keeps its size. Its bottom padding grows if the sticker would reach the logo. The whole frame is centred between
  // tldraw.com's top bar (plus the frame's name above it) and the toolbar's tray.
  const st = stickerSize(ctx)
  const objW = st.w * z
  const objH = st.h * z + objW * Math.abs(Math.sin(ST.tilt))
  // The stuck sticker's reach from its centre, tilted.
  const sw = st.w * z
  const sh = st.h * z
  const hx = (sw / 2) * Math.cos(ST.tilt) + (sh / 2) * Math.abs(Math.sin(ST.tilt))
  const hy = (sw / 2) * Math.abs(Math.sin(ST.tilt)) + (sh / 2) * Math.cos(ST.tilt)
  const over = 0.5 * hx // the sticker's centre this far in from the frame's right edge (a quarter of its width)
  const up = 0.1 * hy // and this far above its bottom edge (5% of its height)
  const edge = 0.03 * m // its tilted corners stay this far inside the screen
  const gap = 0.025 * m // and clear the logo by this much
  const topUI = (BROWSER.h + 46) * uf + 28 * uf // tldraw.com's bars, and the frame's name above it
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
  const box: Box = { x: logo.x - pl, y: fy, w: lw + 2 * pl, h: fh }
  // The sticker's centre, over the frame's lower-right corner (and never off the screen).
  const objX = Math.min(box.x + box.w - over, W - edge - hx)
  const objMid = box.y + box.h - up
  // Frame 7 is at most this much of the screen, with this margin round what it shows.
  const CAP7 = 0.94
  const margin = 0.03 * m
  const name = env.frame ?? tldrawUse(env.name)

  const full: Box = { x: 0, y: 0, w: W, h: H }

  // The window in frame 7: the screen's shape, round the frame (its name too) and the sticker with a
  // margin (her note, 6 Dec: "Welcome to tldraw" must be clearly in it; with Google's wide wordmark it
  // was cropped out). Hers was 906 at 1920, as wide as the rectangle, which left no room for the sticker.
  // Centred across the screen, as hers; up and down, on what it shows, so the margins match.
  // Mei rests just under the sticker after her click, so her cursor and name tag (and their idle
  // drift) are in it too, rather than cut off by its bottom edge.
  const meiRestAt: P = [objX - objW / 2 + objW * 0.68, objMid + objH / 2 + 2 * S]
  const meiReach = { x: meiRestAt[0] + 64 * S, y: meiRestAt[1] + 41 * S }
  // Kofi rests under the left of the logo (her frame 6), clear of the sticker. Where the sticker
  // leaves him no room beside it (the square's frame is narrow, so the sticker spans most of it),
  // he rests just under the frame's bottom-left corner instead.
  const tagW = 64 * S
  const tagH = 41 * S
  const stL = objX - hx
  const stT = objMid - hy
  let kofiRestAt: P = [logo.x + lw * 0.18, logo.y + lh + pb * 0.3]
  if (kofiRestAt[0] + tagW > stL - 0.01 * m && kofiRestAt[1] + tagH > stT - 0.01 * m && kofiRestAt[1] < objMid + hy) {
    const x = stL - 0.01 * m - tagW
    kofiRestAt = x >= box.x + 0.02 * m ? [Math.min(kofiRestAt[0], x), kofiRestAt[1]] : [kofiRestAt[0], box.y + box.h + 0.02 * m]
  }
  const kofiReach = { x: kofiRestAt[0] + tagW, y: kofiRestAt[1] + tagH }
  const top = box.y - 28 * uf - margin // the frame's name sits above it
  const bot = Math.max(box.y + box.h, objMid + hy + 6 * z, meiReach.y, kofiReach.y) + margin
  const halfW = Math.max(W / 2 - (box.x - margin), Math.max(box.x + box.w, objX + hx, meiReach.x, kofiReach.x) + margin - W / 2)
  const w7 = Math.min(CAP7 * W, Math.max(2 * halfW, ((bot - top) * W) / H))
  const h7 = (w7 * H) / W
  const y7 = clamp((top + bot) / 2 - h7 / 2, ((1 - CAP7) / 2) * H, H - ((1 - CAP7) / 2) * H - h7)
  const C7: Box = { x: W / 2 - w7 / 2, y: y7, w: w7, h: h7 }

  // The dock: at frame 6's size, up from below the screen as the window lands.
  const dockBelow = H + (48 + 42 + 12) * ud

  // Kofi: on the rectangle's first corner when the window opens (her frame 5); as the dock
  // arrives, a press and a quick, confident drag to the far corner (a rough box, not a precise
  // target).
  const corner: P = [box.x, box.y]
  const kofiPress = DOCK_UP + DOCK_UP_DUR - 80
  const rdrag = aim(corner, [box.x + box.w, box.y + box.h], kofiPress + HOLD, { width: box.h / 3, drag: true, short: -0.025, side: 0.012, bow: 0.05 })
  const release = rdrag.t1 + 70
  const esc = release + 870
  // Then he moves off to rest under the left of the logo (her frame 6), clear of where the sticker lands.
  const kofiRest = aim([box.x + box.w, box.y + box.h], kofiRestAt, release + 150, { width: 40 * S, short: 0.05, bow: -0.06 })

  // Noor: already by the logo's top right when the window opens (her frame 5).
  const noor: P = [W / 2 + lw * 0.28, logo.y - 42 * S]

  // Where Mei goes: the dock's image button, the rectangle's corner, then its lower edge (as in Pull it in).
  const bottom = H - 8 * ud
  const btn = toolCentre(W / 2, bottom, ud, TOOL.image)
  const onBtn: P = [btn[0] + 4 * ud, btn[1] + 5 * ud]
  const meiFrom: P = land ? [W + 30 * S, H * 0.7] : [W + 30 * S, H * 0.8]
  // Where she holds it: left of its middle, low, and always so her pointer lets go below the frame's
  // bottom edge, where tldraw leaves it on the page instead of putting it in the frame.
  const held: P = [-objW * 0.3, Math.max(st.h * z * 0.22, box.y + box.h + 8 * u - objMid)]
  const dropTo: P = [objX + held[0], objMid + held[1]]
  const toOpts = { width: 40 * ud, short: 0.05, side: -0.02, bow: 0.08 }
  // Her drag bows in, away from the screen's edge (the corner is near it in 9:16).
  const dropOpts = { width: objH, drag: true, short: -0.03, side: -0.015, bow: -0.06 }
  const restOpts = { width: 40 * S, short: 0.04 }

  // Mei: in from the right as Kofi moves off, to the dock's image button, press, drag the sticker
  // out and onto the rectangle's corner, step off onto its lower edge, and click: that closes it.
  const toBtn = aim(meiFrom, onBtn, release + 450, toOpts)
  const meiPress = toBtn.t1 + SETTLE
  const dropAt = meiPress + HOLD
  const drop = aim(onBtn, dropTo, dropAt, dropOpts)
  const released = drop.t1 + HOLD
  const meiRest = aim(dropTo, meiRestAt, released + 140, restOpts)
  const meiDeselect = meiRest.t1 + SETTLE

  // The ending, backwards from the loop's end: the last snap lands on the mark as the loop comes
  // round (frame 1 is the white mark on black). Before it, frame 7 stays still for its slider's
  // time; before that the close (critically damped, a slider) settles into it. The close starts on
  // Mei's click, never before, so frame 7 gets at most what's left after her; if its slider asks for
  // less, the spare time waits on frame 6. (If long cuts push Mei late, the loop's end still doesn't move.)
  const SNAP4 = LOOP - CROSS
  const R3 = tweak(env, TWEAKS, 'close')
  const SNAP3 = Math.min(Math.max(meiDeselect, SNAP4 - tweak(env, TWEAKS, 'hold7') - settled(R3)), SNAP4 - 300)

  return { u, land, uf, ud, S, z, lw, lh, T, tile, B4, C7, full, logo, box, name, objW, objMid, objX, dockBelow, bottom, CUT, SNAP1, DOCK_UP, corner, kofiPress, rdrag, release, esc, kofiRest, noor, held, toBtn, meiPress, dropAt, drop, released, meiRest, meiDeselect, SNAP3, SNAP4, R3, OPEN, CROSS1 }
}

/* ---------------------------------------------------------------- drawing */

/** Frames 1 and 3: the mark white on black, or black on white, nothing selected. */
function markFrame(ctx: Ctx, W: number, H: number, T: number, tile: Box, dark: boolean) {
  const [back, fore] = dark ? [BLACK, WHITE] : [WHITE, BLACK]
  ctx.fillStyle = back
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = fore
  roundRect(ctx, tile.x, tile.y, T, T, (8 / 106) * T)
  ctx.fill()
  ctx.fillStyle = back
  ctx.fill(semicolonPath(W / 2, H / 2, T * 0.61))
}

/** Box `a` moved by `t` of the way from `from` to `to` (one leg of the window's journey). */
const addLeg = (a: Box, from: Box, to: Box, t: number): Box => ({ x: a.x + (to.x - from.x) * t, y: a.y + (to.y - from.y) * t, w: a.w + (to.w - from.w) * t, h: a.h + (to.h - from.h) * t })

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * LOOP
  const G = plan(ctx, W, H, env)
  const { u, S, z, uf, CUT, SNAP1, DOCK_UP } = G

  // 1, 3, 4: the cuts.
  if (ms < SNAP1) {
    if (ms < CUT[2]) markFrame(ctx, W, H, G.T, G.tile, ms < CUT[1])
    else {
      // Selected: a white square in the box, the glyph cut out of it (her blue shows through).
      ctx.drawImage(noisyBlue(W, H), 0, 0, W, H)
      ctx.fillStyle = WHITE
      ctx.fillRect(G.B4.x, G.B4.y, G.B4.w, G.B4.h)
      ctx.fillStyle = ctx.createPattern(noisyBlue(W, H), 'no-repeat')!
      ctx.fill(semicolonPath(W / 2, H / 2, G.T * 0.61))
      bigSelection(ctx, G.B4, u, env)
    }
    return
  }

  const [kofi, mei, noor] = crew(env)
  const ending = ms >= G.SNAP3

  // The window: three legs added together, each from rest. Snapped open from the mark straight to
  // the screen (through frame 5's size); closed down to frame 7's crop after Mei's click; snapped
  // onto the mark as the loop comes round.
  const s1 = spring(ms - SNAP1, G.OPEN)
  const s3 = spring(ms - G.SNAP3, G.R3, 0)
  const s4 = spring(ms - G.SNAP4)
  let wb = lerpBox(G.B4, G.full, s1)
  wb = addLeg(wb, G.full, G.C7, s3)
  wb = addLeg(wb, G.C7, G.B4, s4)
  // The chrome scales with the window; tldraw's own scale once it's the screen.
  const k = uf * Math.min(wb.w / W, wb.h / H)

  // Outside the window: her noisy blue as it opens, black as it closes (frames 7 and 8).
  if (ending) {
    ctx.fillStyle = BLACK
    ctx.fillRect(0, 0, W, H)
  } else ctx.drawImage(noisyBlue(W, H), 0, 0, W, H)
  ctx.save()
  ctx.beginPath()
  ctx.rect(wb.x, wb.y, wb.w, wb.h)
  ctx.clip()
  ctx.fillStyle = TL.canvas
  ctx.fillRect(wb.x, wb.y, wb.w, wb.h)

  // The canvas: nothing on it scales or moves with the window.
  // Kofi makes a tldraw FRAME round the logo (her note, 6 Dec: "people know the UX of making a
  // frame"), and it's shown the way the person making one sees it: while he drags, only its outline
  // in the selection blue, no fill, no name (FrameShapeUtil's isCreating), and the logo, once it's
  // wholly inside, outlined in blue as the shape it will take in; when he lets go it's a frame (white,
  // its grey border, its name above), the logo is its child, and it stays selected with handles
  // until he deselects. Its name appears already (her call, 6 Dec: no renaming on camera).
  const kofiDown = ms >= G.kofiPress + HOLD
  const fb: Box | null = (() => {
    if (!kofiDown) return null
    const h = at(G.rdrag, Math.min(ms, G.release))
    const b: Box = { x: Math.min(G.corner[0], h[0]), y: Math.min(G.corner[1], h[1]), w: Math.abs(h[0] - G.corner[0]), h: Math.abs(h[1] - G.corner[1]) }
    return b.w > 1 && b.h > 1 ? b : null
  })()
  const made = fb !== null && ms >= G.release
  const inFrame = (c: Ctx, f: () => void) => {
    // A frame's children are clipped to it.
    if (!made || !fb) return f()
    c.save()
    c.beginPath()
    c.rect(fb.x, fb.y, fb.w, fb.h)
    c.clip()
    f()
    c.restore()
  }
  if (made && fb) frameShape(ctx, fb.x, fb.y, fb.w, fb.h, uf, G.name)
  // Every logo in black, no colours (her note, 6 Dec).
  if (env.logo) inFrame(ctx, () => ctx.drawImage(logoOne(env.logo!, G.lw, G.lh, '#000000'), G.logo.x, G.logo.y, G.lw, G.lh))
  if (fb && !made) {
    frameShape(ctx, fb.x, fb.y, fb.w, fb.h, uf, G.name, true)
    const L = G.logo
    if (fb.x <= L.x && fb.y <= L.y && fb.x + fb.w >= L.x + L.w && fb.y + fb.h >= L.y + L.h) hintOutline(ctx, L.x, L.y, L.w, L.h, uf)
  }

  // The sticker, once it's down: on the page, over the frame's corner (her pointer let go outside the frame).
  if (ms >= G.released) {
    const h = at(G.drop, Infinity)
    const lift = 1 - OUT(win(ms, G.released, 320))
    const c: P = [h[0] - G.held[0], h[1] - G.held[1]]
    sticker(ctx, c[0], c[1], z * lerp(1, 1.035, lift), lift)
    if (ms < G.meiDeselect) {
      const sh = stickerSize(ctx).h * z
      theirSelection(ctx, { x: c[0] - G.objW / 2, y: c[1] - sh / 2, w: G.objW, h: sh }, S, mei.color, ST.tilt)
    }
  }

  // Kofi's frame, selected, from when he lets go until he deselects: tldraw's selection, over the shapes.
  if (made && fb && ms < G.esc) selectionBox(ctx, fb.x, fb.y, fb.w, fb.h, uf)

  // Collaborators' cursors, over the shapes and under the interface.
  {
    let kp: P
    if (ms < G.kofiPress + HOLD) kp = G.corner
    else if (ms < G.kofiRest.t0) kp = at(G.rdrag, ms)
    else kp = at(G.kofiRest, ms)
    const d = drift(ms, ms < G.kofiPress ? SNAP1 : G.kofiRest.t1 + 200, 0, S)
    kp = ms < G.kofiPress || ms >= G.kofiRest.t1 ? [kp[0] + d[0], kp[1] + d[1]] : kp
    becoming(ctx, kp[0], kp[1], S, kofi.color, kofi.name, 1, press(ms, G.kofiPress))
    const dn = drift(ms, SNAP1, 2, S)
    cursor(ctx, G.noor[0] + dn[0], G.noor[1] + dn[1], S, noor.color, noor.name)
  }

  // Mei, where she is.
  let mp: P | null = null
  if (ms >= G.toBtn.t0) {
    mp = ms < G.dropAt ? at(G.toBtn, ms) : ms < G.meiRest.t0 ? at(G.drop, ms) : at(G.meiRest, ms)
    const d = drift(ms, G.meiRest.t1 + 300, 1, S)
    mp = [mp[0] + d[0], mp[1] + d[1]]
  }

  // The window's chrome: tldraw.com in a browser, riding the window's edges. At the end it cuts
  // away as the window starts to close (her frame 7 has none), and Mei's cursor, with the
  // interface gone, is just one more on the canvas, cropped with it.
  if (!ending) {
    ctx.globalAlpha = OUT(win(ms, SNAP1, 120))
    browserBar(ctx, wb, k)
    topBar(ctx, { ...wb, y: wb.y }, k)
    stylePanel(ctx, wb.x + wb.w - (8 + 148) * k, wb.y + 88 * k, k, { color: 0, fill: 3, dash: 0, size: 1 })
    zoomTab(ctx, wb, k)
    madeWith(ctx, wb.x + wb.w, wb.y + wb.h, k)
    ctx.globalAlpha = 1
  } else if (mp) cursor(ctx, mp[0], mp[1], S, mei.color, mei.name)
  ctx.restore()

  // The mark gives way to the window as it opens.
  const markGone = win(ms, SNAP1, 90)
  if (markGone < 1) {
    ctx.save()
    ctx.globalAlpha = 1 - markGone
    ctx.fillStyle = WHITE
    ctx.fillRect(wb.x, wb.y, wb.w, wb.h)
    ctx.fillStyle = ctx.createPattern(noisyBlue(W, H), 'no-repeat')!
    ctx.fill(semicolonPath(W / 2, H / 2, G.T * 0.61))
    ctx.restore()
  }

  // Selected, ON the window's edge in every frame while it moves (her note, 6 Dec: it ran ahead of
  // the edge halfway through the snap). Only once the window has reached the screen's size do the
  // handles leave, pushed out past the corners.
  const LEAVE = SNAP1 + G.CROSS1
  if (ms < LEAVE + 300) {
    const o = 40 * u * smooth(win(ms, LEAVE, 300))
    bigSelection(ctx, { x: wb.x - o, y: wb.y - o, w: wb.w + 2 * o, h: wb.h + 2 * o }, u, env)
  }
  // And selected again at the end, in her blue: on the window's edge from her click (its handles in
  // the screen's corners) all the way down to the mark.
  if (ending) {
    bigSelection(ctx, wb, u, env, BLUE)
    return
  }

  // The dock: up from below the screen as the window lands.
  const dockScale = G.ud
  const dockBottom = lerp(G.dockBelow, G.bottom, drawer(win(ms, DOCK_UP, DOCK_UP_DUR)))
  let hover = -1
  let pressed = false
  if (mp) {
    const tb = toolCentre(W / 2, dockBottom, dockScale, TOOL.image)
    if (Math.abs(mp[0] - tb[0]) < 24 * dockScale && Math.abs(mp[1] - tb[1]) < 24 * dockScale) {
      hover = TOOL.image
      pressed = ms >= G.meiPress && ms < G.released
    }
  }
  if (ms >= DOCK_UP) toolbar(ctx, W / 2, dockBottom, dockScale, TOOL.select, 1, false, { hover, pressed })

  // The sticker in Mei's hand comes up out of the toolbar, growing from the button's size.
  // Once her pointer has been over the frame for tldraw's drag-and-drop lag (60 ms, DragAndDropManager),
  // the frame takes the sticker in, and clips it: it slides into the frame across its bottom edge.
  if (ms >= G.dropAt && ms < G.released) {
    const grow = OUT(win(ms, G.dropAt, 200))
    const h = at(G.drop, ms)
    const kk = lerp(0.12, 1, grow)
    const over = (q: P) => !!fb && q[0] > fb.x && q[0] < fb.x + fb.w && q[1] > fb.y && q[1] < fb.y + fb.h
    const taken = made && fb && over(h) && over(at(G.drop, ms - 60))
    ctx.save()
    if (taken && fb) {
      ctx.beginPath()
      ctx.rect(fb.x, fb.y, fb.w, fb.h)
      ctx.clip()
    }
    sticker(ctx, h[0] - G.held[0] * kk, h[1] - G.held[1] * kk, z * 1.035 * kk, 1)
    ctx.restore()
  }
  if (mp) {
    // In tldraw's window, like everyone else: she comes in from the right as the window reaches it.
    ctx.save()
    ctx.beginPath()
    ctx.rect(wb.x, wb.y, wb.w, wb.h)
    ctx.clip()
    cursor(ctx, mp[0], mp[1], S, mei.color, mei.name, press(ms, G.meiPress) + press(ms, G.meiDeselect))
    ctx.restore()
  }
}

export const snap: Direction = {
  id: 'snap',
  title: 'Snap open: the mark becomes the canvas',
  note: 'her Figma choreography (6 Dec): cuts of the mark, then one snap open into tldraw, full screen',
  idea: 'tldraw’s mark cuts through three colourways, gets selected, and snaps open, in one go, into a full-screen browser window with their logo on the canvas; the dock comes up, Kofi makes a frame round the logo, named for what they use tldraw for, and Mei sticks the welcome inside it. Her click closes it, smoothly, to the logo on black, selected in blue, and it snaps down onto the white mark, where the loop starts.',
  variants: ['Snap open'],
  shortlisted: true, // Sakshi, 6 Dec: replaces the cutout as the third of the three
  tweaks: TWEAKS,
  frameName: true,
  draw,
}
