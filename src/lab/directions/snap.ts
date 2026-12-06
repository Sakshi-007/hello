import { clamp, cursor, fitLogo, lerp, logoAt, madeWith, makeCanvas, ctx2d, memo, rng, roundRect, stylePanel, tlIcon, toolbar, toolCentre, TOOL, TOOLBAR_WIDTH, TL, tweak, uiScale, type Box, type Ctx, type Direction, type Env, type Tweak } from '../kit'
import { aim, at, drift, press, type P } from '../hand'
import { brandColour } from '../brands'
import { geoShape, nearestTl } from '../tl-shapes'
import { OUT } from './notes'
import { crew } from './split'
import { becoming, SETTLE, HOLD, ST, sticker, stickerSize, theirSelection } from './split-pull'

/*
 * "Snap open", Sakshi's own choreography (Figma, 6 Dec: hello, "Frame 2", six frames),
 * with her notes on how it moves:
 *
 *   1-4  Four quick cuts, all inside half a second: tldraw's mark white on black; the mark
 *        blue on black; black on white; then white on her noisy blue, SELECTED (a black box
 *        with four big square handles: they appear with the cut, no animation).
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
 *   7    On black, the window is cropped down to the rectangle (906 x 510 at 1920, the screen's
 *        shape, centred), selected in her blue; the canvas inside hasn't moved, the interface is gone.
 *   8    The blue mark on black (frame 2's colourway), no selection.
 *   9    The white mark on black: frame 1, so the loop starts again.
 *        How it moves (mine, flagged): the interface cuts away as a third SNAP closes the window
 *        from the screen's edges to frame 7's crop, the blue selection riding in from past the
 *        edges (snap 2's exit, reversed); a beat; a fourth SNAP closes it onto the mark, and as it
 *        lands it cuts to the blue mark; one cut later it's frame 1. Same spring as the opening.
 *
 * Values measured from her frames (1920x1080): the mark 106 px, corners 8, glyph 61% of it,
 * centred (tldraw's watermark semicolon); the selection 5 px black, handles 30 px (a 5 px
 * black edge round a 20 px white square) centred on the corners; her blue #0084F6, the
 * noisy blue its green channel darkened per pixel (mean 16, so ~exponential, almost
 * uncorrelated between neighbours: a mono grain, darken only); the window in frame 5 is
 * 0.675 x 0.753 of the screen, centred; the dock there 2.24x tldraw's size, its tools
 * straddling the window's bottom edge. tldraw.com's chrome from her screenshot in frame 6.
 *
 * Her liberties, kept: the browser around tldraw, the logo in its own colours, the
 * "Made with tldraw" badge on tldraw.com. Left out on purpose: "Back to content" (real
 * tldraw only shows it when no shape is in view, and the logo is).
 *
 * Motion (the animate skill): both snaps are one spring, Apple-style (response 450 ms,
 * bounce 0.2: ~1.5% overshoot, settled in ~400 ms), so they read as the same gesture; the
 * dock comes up on the iOS drawer curve (0.32, 0.72, 0, 1), 450 ms, and settles on the same
 * spring as the snaps. People move as people (../hand.ts).
 */

const LOOP = 8000
const win = (ms: number, start: number, dur: number) => clamp((ms - start) / dur)

/*
 * The lab's sliders (Sakshi, 6 Dec: the handles and the toolbar look too big full screen, and the
 * cuts go by too fast to see). Sizes are pixels at 1080p, as in her Figma frames.
 */
const TWEAKS: Tweak[] = [
  { group: 'Selection (px at 1080p)', id: 'handle', label: 'Handles', min: 8, max: 40, step: 1, value: 30, unit: 'px' },
  { group: 'Selection (px at 1080p)', id: 'line', label: 'Line', min: 1, max: 8, step: 0.5, value: 5, unit: 'px' },
  { group: 'Toolbar (× tldraw)', id: 'dock5', label: 'Frame 5', min: 1, max: 3, step: 0.05, value: 2.24, unit: '×' },
  { group: 'Toolbar (× tldraw)', id: 'dock6', label: 'Frame 6 on', min: 0.75, max: 1.5, step: 0.05, value: 1, unit: '×' },
  { group: 'Opening cuts (each one’s length)', id: 'cut1', label: 'Frame 1', min: 40, max: 400, step: 10, value: 110, unit: 'ms' },
  { group: 'Opening cuts (each one’s length)', id: 'cut2', label: 'Frame 2', min: 40, max: 400, step: 10, value: 110, unit: 'ms' },
  { group: 'Opening cuts (each one’s length)', id: 'cut3', label: 'Frame 3', min: 40, max: 400, step: 10, value: 110, unit: 'ms' },
  { group: 'Opening cuts (each one’s length)', id: 'cut4', label: 'Frame 4', min: 40, max: 400, step: 10, value: 150, unit: 'ms' },
  { group: 'Ending', id: 'hold7', label: 'Frame 7 still', min: 100, max: 1200, step: 50, value: 500, unit: 'ms' },
  { group: 'Ending', id: 'cut8', label: 'Frame 8', min: 40, max: 400, step: 10, value: 110, unit: 'ms' },
]

const RESPONSE = 450
/** After the first snap: the dock starts up, and how long it takes. */
const DOCK_UP_AFTER = 280
const DOCK_UP_DUR = 450
/** The spring first reaches its target (bounce 0.2: (π - atan(0.75)) / ωd ≈ 298 ms), and is within 1% by ~410 ms. */
const CROSS = ((Math.PI - Math.atan(0.75)) / ((2 * Math.PI) / RESPONSE)) / 0.6
const SETTLED = 410

const BLUE = '#0084f6'
const BLACK = '#000000'
const WHITE = '#ffffff'

/** Apple-style spring (SwiftUI's response + damping = 1 - bounce), from rest to 1. */
function spring(t: number, response = RESPONSE, bounce = 0.2): number {
  if (t <= 0) return 0
  const zeta = 1 - bounce
  const w = (2 * Math.PI) / response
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

/* ---------------------------------------------------------------- the plan */

function plan(ctx: Ctx, W: number, H: number, env: Env) {
  const u = Math.min(W, H) / 1080
  const land = W >= H
  const uf = uiScale(W, u) // tldraw's interface once the window is the screen
  const ud = uf * tweak(env, TWEAKS, 'dock6') // the toolbar from frame 6 on (a slider; 1 = tldraw's size)
  const m = Math.min(W, H)
  const S = 1.4 * u // the cursors, as her frame has them
  const z = (land ? 0.95 : 1.2) * u // the canvas zoom for the sticker and the rectangle's lines

  // The cuts: how long each of frames 1-4 shows (sliders), then the first snap.
  const c = ['cut1', 'cut2', 'cut3', 'cut4'].map((id) => tweak(env, TWEAKS, id))
  const CUT = [0, c[0], c[0] + c[1], c[0] + c[1] + c[2]]
  const SNAP1 = CUT[3] + c[3]
  const DOCK_UP = SNAP1 + DOCK_UP_AFTER

  // The logo: Pull it in's fit to half the screen, capped at her frame's size (Replit 532 px
  // wide at 1920, where Pull it in would give it 634).
  const half = land ? { w: W / 2, h: H } : { w: W, h: H / 2 }
  const { w: lw, h: lh } = env.logo ? fitLogo(env.logo, half.w, half.h, 0.46, 0.555, 0.4) : { w: 0, h: 0 }

  // The mark, and the box the selection starts on (the tile less the selection's own edge).
  const T = (106 / 1080) * m
  const tile: Box = { x: W / 2 - T / 2, y: H / 2 - T / 2, w: T, h: T }
  const inner = T - 2 * 4 * u
  const B4: Box = { x: W / 2 - inner / 2, y: H / 2 - inner / 2, w: inner, h: inner }

  // The rectangle round the logo: her frame 6's padding (161 / 203 left and right, 198 / 187 top
  // and bottom at 1080), evened out so the logo sits in its middle; centred between tldraw.com's
  // top bar and the toolbar's tray, so the sticker clears the tray.
  const st = stickerSize(ctx)
  const objW = st.w * z
  const objH = st.h * z + objW * Math.abs(Math.sin(ST.tilt))
  const topUI = (BROWSER.h + 46) * uf
  const trayTop = H - (8 + 48 + 42) * ud
  let pl = 0.169 * m
  let pt = 0.178 * m
  const room = W * 0.86 - lw
  if (2 * pl > room) pl = Math.max(0.15 * pl, room / 2)
  const floor = trayTop - 16 * ud - objH / 2
  let cy = (topUI + trayTop) / 2
  if (cy + lh / 2 + pt > floor) {
    const k = Math.max(0.3, (floor - topUI - 30 * u - lh) / (2 * pt))
    pt *= k
    cy = Math.min(cy, floor - pt - lh / 2)
  }
  const logo: Box = { x: W / 2 - lw / 2, y: cy - lh / 2, w: lw, h: lh }
  const box: Box = { x: logo.x - pl, y: logo.y - pt, w: lw + 2 * pl, h: lh + 2 * pt }
  const objMid = box.y + box.h
  const objX = Math.min(box.x + box.w - 0.36 * objW, W - 24 * u - objW / 2)

  // The window in frame 5: her 0.675 x 0.753 of the screen, centred, grown if the rectangle
  // (and Noor above it) wouldn't fit inside it with its chrome.
  const B5w = clamp(Math.max(0.675 * W, box.w + 2 * 70 * u), 0, 0.94 * W)
  const B5h = clamp(Math.max(0.753 * H, box.h + 2 * 110 * u), 0, 0.9 * H)
  const B5: Box = { x: W / 2 - B5w / 2, y: H / 2 - B5h / 2, w: B5w, h: B5h }
  const full: Box = { x: 0, y: 0, w: W, h: H }

  // The window in frame 7: the screen's shape, centred, as wide as the rectangle (hers: 906 at
  // 1920 round an 897 rectangle, so its top and bottom edges crop it a little).
  let w7 = Math.min(box.w * 1.01, 0.92 * W)
  let h7 = (w7 * H) / W
  if (h7 > 0.9 * H) {
    h7 = 0.9 * H
    w7 = (h7 * W) / H
  }
  const C7: Box = { x: W / 2 - w7 / 2, y: H / 2 - h7 / 2, w: w7, h: h7 }

  // The dock: in frame 5 a slider's times tldraw's size (hers 2.24x; no wider than the screen),
  // its tools straddling the window's bottom edge; it comes up from below the screen.
  const D5 = Math.min(tweak(env, TWEAKS, 'dock5') * uf, (0.94 * W) / TOOLBAR_WIDTH)
  const dockBottom5 = B5.y + B5.h + 24 * D5
  const dockBelow = H + (48 + 42 + 12) * D5

  // Kofi: on the rectangle's first corner when the window opens (her frame 5); once the dock is
  // up, a press and a quick, confident drag to the far corner (a rough box, not a precise target).
  const corner: P = [box.x, box.y]
  const kofiPress = DOCK_UP + DOCK_UP_DUR + 120
  const rdrag = aim(corner, [box.x + box.w, box.y + box.h], kofiPress + HOLD, { width: box.h / 3, drag: true, short: -0.025, side: 0.012, bow: 0.05 })
  const release = rdrag.t1 + 70
  // The second snap a beat after he lets go; the dock settles as it lands.
  const SNAP2 = release + 260
  const DOCK_DOWN = SNAP2 + 300
  const esc = release + 870
  // Then he rests inside it, under the left of the logo (her frame 6), once the window is full.
  const kofiRest = aim([box.x + box.w, box.y + box.h], [logo.x + lw * 0.18, logo.y + lh + (box.y + box.h - logo.y - lh) * 0.3], SNAP2 + 520, { width: 40 * S, short: 0.05, bow: -0.06 })

  // Noor: already by the logo's top right when the window opens (her frame 5).
  const noor: P = [W / 2 + lw * 0.28, logo.y - 42 * S]

  // Mei: in from the right as the dock settles, to its image button, press, drag the sticker
  // out and onto the rectangle's corner, then step off onto its lower edge (as in Pull it in).
  const bottom = H - 8 * ud
  const btn = toolCentre(W / 2, bottom, ud, TOOL.image)
  const onBtn: P = [btn[0] + 4 * ud, btn[1] + 5 * ud]
  const meiFrom: P = land ? [W + 30 * S, H * 0.7] : [W + 30 * S, H * 0.8]
  const held: P = [-objW * 0.3, st.h * z * 0.22]
  const dropTo: P = [objX + held[0], objMid + held[1]]
  const probe = aim(meiFrom, onBtn, 0, { width: 40 * ud, short: 0.05, side: -0.02, bow: 0.08 })
  const meiGo = Math.max(DOCK_DOWN + 520 - probe.t1, SNAP2 + 200) // on the button once the dock has settled
  const toBtn = aim(meiFrom, onBtn, meiGo, { width: 40 * ud, short: 0.05, side: -0.02, bow: 0.08 })
  const meiPress = toBtn.t1 + SETTLE
  const dropAt = meiPress + HOLD
  const drop = aim(onBtn, dropTo, dropAt, { width: objH, drag: true, short: -0.03, side: 0.015, bow: 0.06 })
  const released = drop.t1 + HOLD
  const meiRest = aim(dropTo, [objX - objW / 2 + objW * 0.68, objMid + objH / 2 + 2 * S], released + 140, { width: 40 * S, short: 0.04 })
  const meiDeselect = meiRest.t1 + SETTLE

  // The ending, worked out backwards from the loop's end: frame 8 shows for its slider's time
  // before frame 1 comes round; the fourth snap cuts to it as it first lands on the mark; frame 7
  // holds still for its slider's time after the third snap settles. If long cuts push Mei late,
  // frame 7's hold gives way first, so frame 6 keeps a beat after she lets go.
  const F8 = LOOP - tweak(env, TWEAKS, 'cut8')
  const SNAP4 = F8 - CROSS
  const SNAP3 = Math.max(SNAP4 - SETTLED - tweak(env, TWEAKS, 'hold7'), Math.min(meiDeselect + 300, SNAP4 - 300))

  return { u, land, uf, ud, S, z, lw, lh, T, tile, B4, B5, C7, full, logo, box, objW, objMid, objX, D5, dockBottom5, dockBelow, bottom, CUT, SNAP1, DOCK_UP, corner, kofiPress, rdrag, release, SNAP2, DOCK_DOWN, esc, kofiRest, noor, held, toBtn, meiPress, dropAt, drop, released, meiRest, meiDeselect, SNAP3, SNAP4, F8 }
}

/* ---------------------------------------------------------------- drawing */

/** Frames 1-3 and 8: the mark in one of its colourways, nothing selected. */
function markFrame(ctx: Ctx, W: number, H: number, T: number, tile: Box, stage: 0 | 1 | 2) {
  ctx.fillStyle = [BLACK, BLACK, WHITE][stage]
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = [WHITE, BLUE, BLACK][stage]
  roundRect(ctx, tile.x, tile.y, T, T, (8 / 106) * T)
  ctx.fill()
  ctx.fillStyle = [BLACK, BLACK, WHITE][stage]
  ctx.fill(semicolonPath(W / 2, H / 2, T * 0.61))
}

function draw(ctx: Ctx, W: number, H: number, p: number, env: Env) {
  const ms = p * LOOP
  const G = plan(ctx, W, H, env)
  const { u, S, z, uf, CUT, SNAP1, DOCK_UP } = G

  // 1-4: the cuts.
  if (ms < SNAP1) {
    const stage = ms < CUT[1] ? 0 : ms < CUT[2] ? 1 : ms < CUT[3] ? 2 : 3
    if (stage < 3) markFrame(ctx, W, H, G.T, G.tile, stage as 0 | 1 | 2)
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

  // 8: the blue mark on black, cut to as the last snap lands; frame 1 follows as the loop comes round.
  if (ms >= G.F8) {
    markFrame(ctx, W, H, G.T, G.tile, 1)
    return
  }

  const [kofi, mei, noor] = crew(env)
  const ending = ms >= G.SNAP3

  // The window: snapped open from the mark, then to the screen; at the end, closed down to
  // frame 7's crop, then onto the mark.
  const s1 = spring(ms - SNAP1)
  const s2 = spring(ms - G.SNAP2)
  const s3 = spring(ms - G.SNAP3)
  const s4 = spring(ms - G.SNAP4)
  const wb = ms < G.SNAP2 ? lerpBox(G.B4, G.B5, s1) : ms < G.SNAP3 ? lerpBox(G.B5, G.full, s2) : ms < G.SNAP4 ? lerpBox(G.full, G.C7, s3) : lerpBox(G.C7, G.B4, s4)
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
  const rectCol = nearestTl(brandColour(env))
  if (ms >= G.kofiPress + HOLD) {
    const h = at(G.rdrag, ms)
    const b: Box = { x: Math.min(G.corner[0], h[0]), y: Math.min(G.corner[1], h[1]), w: Math.abs(h[0] - G.corner[0]), h: Math.abs(h[1] - G.corner[1]) }
    if (b.w > 1 && b.h > 1) {
      geoShape(ctx, b.x, b.y, b.w, b.h, z, { geo: 'rectangle', dash: 'solid', fill: 'pattern', size: 's', color: rectCol, seed: 7 })
      if (ms < G.esc) theirSelection(ctx, b, S, kofi.color)
    }
  }
  if (env.logo) ctx.drawImage(logoAt(env.logo, G.lw, G.lh), G.logo.x, G.logo.y, G.lw, G.lh)

  // The sticker, once it's down on the canvas.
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

  // Selected until it's the screen: as it snaps full, the box is pushed out past the screen's
  // edges with it, so the handles leave rather than sit in the corners.
  if (ms < G.SNAP2 + 700) {
    const o = ms < G.SNAP2 ? 0 : 40 * u * clamp(s2)
    bigSelection(ctx, { x: wb.x - o, y: wb.y - o, w: wb.w + 2 * o, h: wb.h + 2 * o }, u, env)
  }
  // And selected again at the end, in her blue: it rides in from past the edges as the window
  // closes (the reverse of that), and stays on the window down to the mark.
  if (ending) {
    const o = 40 * u * clamp(1 - s3)
    bigSelection(ctx, { x: wb.x - o, y: wb.y - o, w: wb.w + 2 * o, h: wb.h + 2 * o }, u, env, BLUE)
    return
  }

  // The dock: up from below the screen after the first snap, then down to the size of frame 6 on.
  let dockScale = G.D5
  let dockBottom = lerp(G.dockBelow, G.dockBottom5, drawer(win(ms, DOCK_UP, DOCK_UP_DUR)))
  if (ms >= G.DOCK_DOWN) {
    const s = spring(ms - G.DOCK_DOWN)
    dockScale = lerp(G.D5, G.ud, s)
    dockBottom = lerp(G.dockBottom5, G.bottom, s)
  }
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
  if (ms >= G.dropAt && ms < G.released) {
    const grow = OUT(win(ms, G.dropAt, 200))
    const h = at(G.drop, ms)
    const kk = lerp(0.12, 1, grow)
    sticker(ctx, h[0] - G.held[0] * kk, h[1] - G.held[1] * kk, z * 1.035 * kk, 1)
  }
  if (mp) cursor(ctx, mp[0], mp[1], S, mei.color, mei.name, press(ms, G.meiPress) + press(ms, G.meiDeselect))
}

export const snap: Direction = {
  id: 'snap',
  title: 'Snap open: the mark becomes the canvas',
  note: 'her Figma choreography (6 Dec): four quick cuts of the mark, then it snaps open into tldraw',
  idea: 'tldraw’s mark cuts through four colourways in under half a second, gets selected, and snaps open into a browser window with their logo on the canvas; the dock comes up, Kofi draws a box round the logo, the window snaps to full screen, Mei sticks the welcome on. Then it snaps shut, to the logo on black, selected in blue, and down to the blue mark, and the loop starts again.',
  variants: ['Snap open'],
  shortlisted: true, // Sakshi, 6 Dec: replaces the cutout as the third of the three
  tweaks: TWEAKS,
  draw,
}
