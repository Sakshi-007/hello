import { ratioOf } from '../lib/logo-size'
import { roundRect, tlIcon, tldrawMark, UI, type Box, type Ctx } from './kit'
import { TL_WATERMARK, type TlIcon } from './tldraw-ui'

/*
 * tldraw.com on a phone, for 9:16 only (her call, 7 Dec: "only 9:16 switches to the phone tldraw UI"; 16:9, 1:1 and
 * 4:3 keep the desktop's). Drawn in code from her phone's screenshot (tldraw.com in Chrome on Android, 630 × 1400 as
 * she sent it, 7 Dec night): every size here is in that screenshot's pixels, so `k`, film pixels per screenshot
 * pixel, is the film's width over 630 once tldraw fills the screen. Her phone's own status bar, its black browser bar
 * and its gesture bar are left out (her words: "don't include anything regarding the phone"), and so is an address
 * bar (her call, 7 Dec night: "it's just a creative decision... I need it to be minimal"): tldraw's own top row is the
 * screen's top. A light one, the desktop films', was drawn in e5ce6d3 (phoneBar), if it's ever wanted back. Left out
 * too, her call: "Back to content" (tldraw only shows it once you've scrolled away from your shapes). Share, not
 * "Sign in to share", as on the desktop films.
 */

/** Whether a W × H screen gets tldraw's phone interface: 9:16 only. */
export const isPhone = (W: number, H: number) => ratioOf(W, H) === '9:16'

export const PHONE = {
  /** Her screenshot's width: the screen's, in its pixels. */
  w: 630,
  /** A CSS pixel, in the screenshot's pixels (the phone is 411 CSS pixels wide): tldraw's own scale on it. */
  css: 630 / 411,
  /** tldraw's top row (its logo, its menu, Share), the screen's top (no address bar, her call): the canvas is free below this. */
  top: 55,
  /** The toolbar's bottom edge above the screen's (tldraw's 8 CSS px; her phone's gesture bar left out). */
  margin: 12,
  /** The toolbar (8 tools and the chevron), the style button beside it, and the quick actions' tray, which shows
   * this much above the toolbar and tucks behind it. */
  toolbar: { w: 488, h: 66, r: 16 },
  style: { gap: 11, w: 59 },
  tray: 54,
}

const LIGHT = UI.light
const SHARE = '#3783f2' // her phone's
const WORD = '#1d1d1d'
const MENU = '#626365'

/** The size that sets `text` `width` wide in `font` (a CSS font with `{s}` for the size). */
function fit(ctx: Ctx, text: string, font: string, width: number): string {
  ctx.font = font.replace('{s}', '100px')
  const s = (100 * width) / ctx.measureText(text).width
  return font.replace('{s}', `${s}px`)
}

function stroked(ctx: Ctx, k: number, w: number, color: string, draw: (c: Ctx) => void) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = w * k
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  draw(ctx)
  ctx.restore()
}

/** tldraw.com's own top row on a phone, along the screen's top: its logo and menu, and Share. */
export function phoneTop(ctx: Ctx, b: Box, k: number) {
  const top = b.y // the page's top
  const cy = top + 32.5 * k
  tldrawMark(ctx, b.x + 16 * k, top + 18 * k, 24 * k, WORD)
  ctx.font = fit(ctx, 'tldraw', '800 {s} Inter, sans-serif', 63 * k)
  ctx.fillStyle = WORD
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('tldraw', b.x + 47 * k, top + 38 * k)
  ctx.fillStyle = MENU
  for (const dy of [-5.5, 0, 5.5]) {
    ctx.beginPath()
    ctx.arc(b.x + 145.5 * k, cy + dy * k, 1.7 * k, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.font = `600 ${17 * k}px Inter, sans-serif`
  const tw = ctx.measureText('Share').width
  const bw = tw + 2 * 19 * k
  const r = b.x + b.w - 9 * k
  ctx.fillStyle = SHARE
  roundRect(ctx, r - bw, top + 12 * k, bw, 42 * k, 8 * k)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('Share', r - bw / 2, cy + 0.5 * k)
  ctx.textAlign = 'left'
}

/** The SDK's watermark on a phone: just TLDRAW, turned to read down the screen's right edge, by the toolbar. */
export function phoneWatermark(ctx: Ctx, b: Box, k: number, bottom: number) {
  // Its lettering is the desktop watermark's TLDRAW (paths 4 to 6, in a 3001 × 1000 box: x 1181 to 2751, its
  // letters' tops at 541, their feet at 803), 40 long, its feet 7 in from the edge, its end 5 above the toolbar's.
  const s = (40 * k) / 1570
  ctx.save()
  ctx.translate(b.x + b.w - 9 * k, bottom - 5 * k - 40 * k)
  ctx.rotate(Math.PI / 2)
  ctx.scale(s, s)
  ctx.translate(-1181, -803)
  // Path 6 also holds the desktop watermark's divider (x 938 to 1000): just the lettering.
  ctx.beginPath()
  ctx.rect(1150, 500, 1650, 340)
  ctx.clip()
  ctx.globalAlpha *= 0.5
  ctx.fillStyle = LIGHT.text
  for (const p of TL_WATERMARK.paths.slice(4)) ctx.fill(new Path2D(p.d))
  ctx.restore()
}

/** The tools on a phone's toolbar: the desktop's, less the rectangle, then the chevron. */
const TOOLS: TlIcon[] = ['select', 'hand', 'draw', 'eraser', 'arrow', 'text', 'note', 'image']
const STEP = 53.6
const FIRST = 30
const GROUP = PHONE.toolbar.w + PHONE.style.gap + PHONE.style.w

/** Centre of a tool's button on the toolbar `phoneToolbar(ctx, cx, bottom, k)` draws. */
export function phoneToolCentre(cx: number, bottom: number, k: number, tool: number): [number, number] {
  const x = cx - (GROUP / 2) * k
  return [x + (FIRST + tool * STEP) * k, bottom - (PHONE.toolbar.h / 2) * k]
}

/** A tldraw panel at the phone's scale (the desktop's look: its fill, --tl-shadow-2, its 1px inner edge). */
function panel(ctx: Ctx, x: number, y: number, w: number, h: number, k: number) {
  const u = k * PHONE.css
  const r = PHONE.toolbar.r * k
  for (const [dy, blur, a] of LIGHT.shadow) {
    ctx.save()
    ctx.shadowColor = `rgba(0,0,0,${a})`
    ctx.shadowBlur = blur * u
    ctx.shadowOffsetY = dy * u
    ctx.fillStyle = LIGHT.panel
    roundRect(ctx, x, y, w, h, r)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = LIGHT.panel
  roundRect(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.strokeStyle = LIGHT.panelContrast
  ctx.lineWidth = u
  roundRect(ctx, x + 0.5 * u, y + 0.5 * u, w - u, h - u, r - 0.5 * u)
  ctx.stroke()
}

export interface PhoneToolbarOptions {
  selected?: boolean
  redo?: boolean
  /** A tool under the pointer (TOOL index), and whether it's pressed: the desktop's hover and :active fills. */
  hover?: number
  pressed?: boolean
}

/**
 * tldraw's toolbar on a phone, the tools' bottom `bottom` pixels down, the toolbar and the style button beside it
 * centred on `cx`; the quick actions' tray (undo, redo, delete, duplicate, comment, more) tucks behind its top left.
 */
export function phoneToolbar(ctx: Ctx, cx: number, bottom: number, k: number, active = 0, alpha = 1, opts: PhoneToolbarOptions = {}) {
  const { selected = false, redo = false, hover = -1, pressed = false } = opts
  const { w, h } = PHONE.toolbar
  const x = cx - (GROUP / 2) * k
  const y = bottom - h * k
  ctx.save()
  ctx.globalAlpha *= alpha

  // The tray: 300 wide, 15 in from the toolbar's left, its top 54 above the toolbar's; a 2 px edge in the canvas colour.
  const tx = x + 15 * k
  const ty = y - PHONE.tray * k
  ctx.fillStyle = LIGHT.background
  ctx.beginPath()
  ctx.roundRect(tx - 2 * k, ty - 2 * k, 304 * k, (PHONE.tray + 14) * k, [16 * k, 16 * k, 0, 0])
  ctx.fill()
  ctx.fillStyle = LIGHT.low
  ctx.beginPath()
  ctx.roundRect(tx, ty, 300 * k, (PHONE.tray + 12) * k, [14 * k, 14 * k, 0, 0])
  ctx.fill()
  const quick: [TlIcon, boolean][] = [
    ['undo', true],
    ['redo', redo],
    ['trash', selected],
    ['duplicate', selected],
    ['comment', true],
    ['actions', true],
  ]
  quick.forEach(([name, on], i) => tlIcon(ctx, name, tx + (26 + i * 49.6) * k, ty + 26 * k, 22 * k, on ? LIGHT.text1 : LIGHT.disabled))

  panel(ctx, x, y, w * k, h * k, k)
  TOOLS.forEach((name, i) => {
    const icx = x + (FIRST + i * STEP) * k
    const icy = y + (h / 2) * k
    const on = i === active
    const hx = icx - 24.5 * k
    const hy = y + 5.5 * k
    if (i === hover && !on) {
      ctx.fillStyle = pressed ? 'hsla(0, 0%, 0%, 0.055)' : 'hsla(0, 0%, 0%, 0.043)'
      roundRect(ctx, hx, hy, 49 * k, 55 * k, 10 * k)
      ctx.fill()
    }
    if (on) {
      ctx.fillStyle = LIGHT.selected
      roundRect(ctx, hx, hy, 49 * k, 55 * k, 10 * k)
      ctx.fill()
    }
    tlIcon(ctx, name, icx, icy, 22 * k, on ? '#ffffff' : LIGHT.text1)
  })
  tlIcon(ctx, 'more', x + (w - 29) * k, y + (h / 2) * k, 22 * k, LIGHT.text1)

  // The style button: its own panel, the style's blob in it (pale: nothing selected to style).
  const sx = x + (w + PHONE.style.gap) * k
  panel(ctx, sx, y, PHONE.style.w * k, h * k, k)
  const bx = sx + 20 * k
  const by = y + 23 * k
  stroked(ctx, k, 4.5, '#dadada', (c) => {
    c.beginPath()
    c.moveTo(bx + 2 * k, by + 13 * k)
    c.lineTo(bx + 7 * k, by + 2 * k)
    c.lineTo(bx + 8 * k, by + 9 * k)
    c.lineTo(bx + 17 * k, by + 1.5 * k)
    c.lineTo(bx + 14 * k, by + 10 * k)
    c.lineTo(bx + 6 * k, by + 17 * k)
    c.stroke()
  })
  ctx.restore()
}

/** How far the toolbar and its tray reach up from its bottom edge, and the margin under it, at `k`. */
export const phoneDockHeight = (k: number) => (PHONE.toolbar.h + PHONE.tray) * k
export const phoneDockMargin = (k: number) => PHONE.margin * k
