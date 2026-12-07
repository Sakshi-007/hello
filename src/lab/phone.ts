import { ratioOf } from '../lib/logo-size'
import { roundRect, tlIcon, tldrawMark, UI, type Box, type Ctx } from './kit'
import { TL_WATERMARK, type TlIcon } from './tldraw-ui'

/*
 * tldraw.com on a phone, for 9:16 only (her call, 7 Dec: "only 9:16 switches to the phone tldraw UI"; 16:9, 1:1 and
 * 4:3 keep the desktop's). Drawn in code from her phone's screenshot (tldraw.com in Chrome on Android, 630 × 1400 as
 * she sent it, 7 Dec night): every size here is in that screenshot's pixels, so `k`, film pixels per screenshot
 * pixel, is the film's width over 630 once tldraw fills the screen. Her phone's own status bar, its black browser bar
 * and its gesture bar are left out (her words: "don't include anything regarding the phone"). The address bar is the
 * desktop films' light one, laid out as a phone's. Left out too, her call: "Back to content" (tldraw only shows it
 * once you've scrolled away from your shapes). Share, not "Sign in to share", as on the desktop films.
 */

/** Whether a W × H screen gets tldraw's phone interface: 9:16 only. */
export const isPhone = (W: number, H: number) => ratioOf(W, H) === '9:16'

export const PHONE = {
  /** Her screenshot's width: the screen's, in its pixels. */
  w: 630,
  /** A CSS pixel, in the screenshot's pixels (the phone is 411 CSS pixels wide): tldraw's own scale on it. */
  css: 630 / 411,
  /** The address bar's height. */
  bar: 86,
  /** The address bar and tldraw's top row (its logo, its menu, Share): the canvas is free below this. */
  top: 141,
  /** The toolbar's bottom edge above the screen's (tldraw's 8 CSS px; her phone's gesture bar left out). */
  margin: 12,
  /** The toolbar (8 tools and the chevron), the style button beside it, and the quick actions' tray, which shows
   * this much above the toolbar and tucks behind it. */
  toolbar: { w: 488, h: 66, r: 16 },
  style: { gap: 11, w: 59 },
  tray: 54,
}

const LIGHT = UI.light
const BAR = { bg: '#f5f9f8', line: '#edf0f1', pill: '#e8edec', icon: '#6e6f6f' } // the desktop films' browser colours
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

/** The browser's bar along the window's top (`b`), `k` film pixels per screenshot pixel. */
export function phoneBar(ctx: Ctx, b: Box, k: number) {
  const x = (v: number) => b.x + v * k
  const cy = b.y + 47 * k
  ctx.fillStyle = BAR.bg
  ctx.fillRect(b.x, b.y, b.w, PHONE.bar * k)
  ctx.fillStyle = BAR.line
  ctx.fillRect(b.x, b.y + (PHONE.bar - 1) * k, b.w, k)
  // Home: a house, its door a gap in its floor.
  stroked(ctx, k, 2.4, BAR.icon, (c) => {
    c.beginPath()
    c.moveTo(x(29), cy + 10 * k)
    c.lineTo(x(23.5), cy + 10 * k)
    c.lineTo(x(23.5), cy - 2 * k)
    c.lineTo(x(33), cy - 9.5 * k)
    c.lineTo(x(42.5), cy - 2 * k)
    c.lineTo(x(42.5), cy + 10 * k)
    c.lineTo(x(37), cy + 10 * k)
    c.lineTo(x(37), cy + 3 * k)
    c.lineTo(x(29), cy + 3 * k)
    c.closePath()
    c.stroke()
  })
  // The address: a pill, the site's settings (two sliders) and the site.
  ctx.fillStyle = BAR.pill
  roundRect(ctx, x(66), cy - 26.5 * k, 360 * k, 53 * k, 26.5 * k)
  ctx.fill()
  stroked(ctx, k, 2.2, BAR.icon, (c) => {
    c.beginPath()
    c.moveTo(x(87), cy - 6 * k)
    c.lineTo(x(98), cy - 6 * k)
    c.moveTo(x(78), cy + 6 * k)
    c.lineTo(x(89), cy + 6 * k)
    c.stroke()
    c.beginPath()
    c.arc(x(81), cy - 6 * k, 3 * k, 0, Math.PI * 2)
    c.moveTo(x(98) + 3 * k, cy + 6 * k)
    c.arc(x(95), cy + 6 * k, 3 * k, 0, Math.PI * 2)
    c.stroke()
  })
  ctx.font = fit(ctx, 'tldraw.com', '400 {s} Inter, sans-serif', 87 * k)
  ctx.fillStyle = BAR.icon
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('tldraw.com', x(112), cy + 6.5 * k)
  // Right: a new tab, the tabs (one), the menu.
  stroked(ctx, k, 2.6, BAR.icon, (c) => {
    c.beginPath()
    c.moveTo(x(451), cy)
    c.lineTo(x(472), cy)
    c.moveTo(x(461.5), cy - 10.5 * k)
    c.lineTo(x(461.5), cy + 10.5 * k)
    c.stroke()
  })
  stroked(ctx, k, 2.4, BAR.icon, (c) => {
    roundRect(c, x(518.5), cy - 11.5 * k, 23 * k, 23 * k, 5 * k)
    c.stroke()
  })
  ctx.font = `700 ${11 * k}px Inter, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('1', x(530), cy + 0.5 * k)
  ctx.textAlign = 'left'
  for (const dy of [-8.5, 0, 8.5]) {
    ctx.beginPath()
    ctx.arc(x(596), cy + dy * k, 2.6 * k, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** tldraw.com's own top row on a phone, under the browser's bar: its logo and menu, and Share. */
export function phoneTop(ctx: Ctx, b: Box, k: number) {
  const top = b.y + PHONE.bar * k // the page's top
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
