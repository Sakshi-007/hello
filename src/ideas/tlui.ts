/**
 * tldraw's real interface for the ideas: its toolbar (with the quick-actions tray),
 * its style panel and its "Made with tldraw" badge, drawn from tldraw's own icons
 * (`../lab/tldraw-ui.ts`). Copied as is from the main session's kit (Hello `bb32db3`,
 * src/lab/kit.ts), the same pieces Sakshi put on the ideas board, so the ideas don't
 * touch the lab's kit. Measured from tldraw 5.7.0; `u` is the interface's scale
 * (1 = tldraw at 100%).
 */
import { TAU, TL, lerp, roundRect, type Ctx } from '../lab/kit'
import { TL_ICONS, TL_ICON_SIZE, TL_WATERMARK, type IconPath, type TlIcon } from '../lab/tldraw-ui'

/* tldraw's interface tokens, from tldraw.css 5.7.0: light, then dark. */
const UI = {
  light: {
    background: 'hsl(210, 20%, 98%)',
    low: 'hsl(204, 16%, 94%)',
    panel: 'hsl(0, 0%, 99%)',
    panelContrast: 'hsl(0, 0%, 100%)',
    text: 'hsl(0, 0%, 0%)',
    text1: 'hsl(0, 0%, 18%)',
    disabled: 'hsl(204, 4%, 55%)',
    selected: 'hsl(214, 84%, 56%)',
    // --tl-shadow-2, outer layers: [offsetY, blur, alpha]
    shadow: [[0, 2, 0.16], [2, 3, 0.24], [2, 6, 0.1]],
  },
  dark: {
    background: 'hsl(240, 5%, 6.5%)',
    low: 'hsl(260, 4.5%, 10.5%)',
    panel: 'hsl(235, 6.8%, 13.5%)',
    panelContrast: 'hsl(245, 12%, 23%)',
    text: 'hsl(210, 17%, 98%)',
    text1: 'hsl(0, 0%, 85%)',
    disabled: 'hsl(204, 4%, 50%)',
    selected: 'hsl(217, 89%, 61%)',
    shadow: [[1, 3, 0.666], [2, 6, 0.33]],
  },
}


const iconPaths = new Map<string, Path2D>()

/** One of tldraw's own 30x30 icons, drawn `size` wide around (cx, cy) in one colour. */
export function tlIcon(ctx: Ctx, name: TlIcon, cx: number, cy: number, size: number, color: string) {
  drawPaths(ctx, TL_ICONS[name], cx - size / 2, cy - size / 2, size / TL_ICON_SIZE, color, TL_ICON_SIZE)
}

function drawPaths(ctx: Ctx, paths: IconPath[], x: number, y: number, k: number, color: string, box: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  for (const p of paths) {
    let path = iconPaths.get(p.d)
    if (!path) iconPaths.set(p.d, (path = new Path2D(p.d)))
    ctx.save()
    if (p.mirror) ctx.transform(-1, 0, 0, 1, box, 0)
    if (p.alpha !== undefined) ctx.globalAlpha *= p.alpha
    if (p.fill) ctx.fill(path, p.evenodd ? 'evenodd' : 'nonzero')
    if (p.stroke) {
      ctx.lineWidth = p.stroke
      ctx.lineCap = p.cap ?? 'butt'
      ctx.lineJoin = p.join ?? 'miter'
      ctx.stroke(path)
    }
    ctx.restore()
  }
  ctx.restore()
}

/**
 * tldraw's "Made with tldraw" watermark, exactly as the SDK draws it: its artwork in the
 * text colour at 38% in a 96x32 box, on a 2px pad of 62% canvas colour, 4px from the
 * window's bottom-right corner (`right`, `bottom`).
 */
export function madeWith(ctx: Ctx, right: number, bottom: number, u: number, alpha = 1, dark = false) {
  const T = dark ? UI.dark : UI.light
  const w = 96 * u
  const h = 32 * u
  const x = right - 4 * u - 2 * u - w
  const y = bottom - 4 * u - 2 * u - h
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.save()
  ctx.globalAlpha *= 0.62
  ctx.fillStyle = T.background
  roundRect(ctx, x - 2 * u, y - 2 * u, w + 4 * u, h + 4 * u, 5 * u)
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha *= 0.38
  drawPaths(ctx, TL_WATERMARK.paths, x, y, w / TL_WATERMARK.w, T.text, TL_WATERMARK.w)
  ctx.restore()
}

/** A tldraw panel: radius 11 (the toolbar's; the style panel's is 9), --tl-shadow-2, its 1px inner edge. */
function panel(ctx: Ctx, x: number, y: number, w: number, h: number, u: number, dark = false, r = 11) {
  const T = dark ? UI.dark : UI.light
  ctx.save()
  for (const [dy, blur, a] of T.shadow) {
    ctx.save()
    ctx.shadowColor = `rgba(0,0,0,${a})`
    ctx.shadowBlur = blur * u
    ctx.shadowOffsetY = dy * u
    ctx.fillStyle = T.panel
    roundRect(ctx, x, y, w, h, r * u)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = T.panel
  roundRect(ctx, x, y, w, h, r * u)
  ctx.fill()
  ctx.strokeStyle = T.panelContrast
  ctx.lineWidth = u
  roundRect(ctx, x + 0.5 * u, y + 0.5 * u, w - u, h - u, (r - 0.5) * u)
  ctx.stroke()
  ctx.restore()
}

/** The tools on tldraw's toolbar, left to right, then its "more tools" chevron. */
const TOOLS: TlIcon[] = ['select', 'hand', 'draw', 'eraser', 'arrow', 'text', 'note', 'image', 'rect']
export const TOOL = { select: 0, hand: 1, draw: 2, eraser: 3, arrow: 4, text: 5, note: 6, image: 7, rect: 8 }

/* Toolbar geometry, in CSS pixels (ui.css 5.7.0): 48px tool buttons in a row that overlaps
   each by 2px, then the 40px overflow button. Its spot (right after the last tool, 4px of
   panel after it) is measured from Sakshi's screenshot of the SDK's toolbar. */
const TOOL_B = 48
const TOOL_STEP = TOOL_B - 2
const TOOLS_END = TOOL_B + (TOOLS.length - 1) * TOOL_STEP
const TOOLBAR_W = TOOLS_END + 40 + 4
const TOOLBAR_H = 48
/** Width of tldraw's toolbar, in CSS pixels. */
export const TOOLBAR_WIDTH = TOOLBAR_W

export interface ToolbarOptions {
  /** Something is selected, so delete and duplicate are live. */
  selected?: boolean
  /** Something can be redone. */
  redo?: boolean
  /** Show the quick-actions tray above the tools (undo, redo, delete, duplicate, comment, more). */
  actions?: boolean
  /** A tool under the pointer (TOOL index): tldraw's hover fill, muted-2, 4px in, radius 8. */
  hover?: number
  /** The hovered tool is being pressed: tldraw's :active fill, hint. */
  pressed?: boolean
}

/** Centre of a tool button on the toolbar `toolbar(ctx, cx, bottom, u)` draws. */
export function toolCentre(cx: number, bottom: number, u: number, tool: number): [number, number] {
  const x = cx - (TOOLBAR_W * u) / 2
  return [x + (tool * TOOL_STEP + TOOL_B / 2) * u, bottom - (TOOLBAR_H * u) / 2]
}

/**
 * tldraw's bottom toolbar, centred on `cx`, its tools `bottom` pixels down (the window's
 * bottom edge less tldraw's 8px). The quick-actions tray tucks behind its top-left.
 */
export function toolbar(ctx: Ctx, cx: number, bottom: number, u: number, active = 0, alpha = 1, dark = false, opts: ToolbarOptions = {}) {
  const T = dark ? UI.dark : UI.light
  const { selected = false, redo = false, actions = true, hover = -1, pressed = false } = opts
  const w = TOOLBAR_W * u
  const h = TOOLBAR_H * u
  const x = cx - w / 2
  const y = bottom - h
  ctx.save()
  ctx.globalAlpha *= alpha

  if (actions) {
    // .tlui-main-toolbar__extras: 48px tall, nudged 6px down so the tools cover its foot;
    // the tray inside starts 8px in, with a 2px border in the canvas colour.
    const quick: [TlIcon, boolean][] = [
      ['undo', true],
      ['redo', redo],
      ['trash', selected],
      ['duplicate', selected],
      ['comment', true],
      ['actions', true],
    ]
    const tw = (2 + 40 + (quick.length - 1) * 38 + 2 + 4) * u
    const tx = x + 8 * u
    const ty = y - 42 * u
    ctx.fillStyle = T.background
    ctx.beginPath()
    ctx.roundRect(tx, ty, tw, 44 * u, [11 * u, 11 * u, 0, 0])
    ctx.fill()
    ctx.fillStyle = T.low
    ctx.beginPath()
    ctx.roundRect(tx + 2 * u, ty + 2 * u, tw - 4 * u, 40 * u, [9 * u, 9 * u, 0, 0])
    ctx.fill()
    quick.forEach(([name, on], i) => {
      tlIcon(ctx, name, tx + (2 + 2 + 20 + i * 38) * u, ty + (2 + 20) * u, 18 * u, on ? T.text1 : T.disabled)
    })
  }

  panel(ctx, x, y, w, h, u, dark)
  TOOLS.forEach((name, i) => {
    const bx = x + (i * TOOL_STEP) * u
    const icx = bx + (TOOL_B / 2) * u
    const icy = y + h / 2
    const on = i === active
    if (i === hover && !on) {
      // .tlui-button::after on hover (muted-2), or while pressed (hint).
      ctx.fillStyle = pressed ? (dark ? 'hsla(0, 0%, 100%, 0.07)' : 'hsla(0, 0%, 0%, 0.055)') : dark ? 'hsla(0, 0%, 100%, 0.05)' : 'hsla(0, 0%, 0%, 0.043)'
      roundRect(ctx, bx + 4 * u, y + 4 * u, (TOOL_B - 8) * u, (TOOL_B - 8) * u, 8 * u)
      ctx.fill()
    }
    if (on) {
      ctx.fillStyle = T.selected
      roundRect(ctx, bx + 4 * u, y + 4 * u, (TOOL_B - 8) * u, (TOOL_B - 8) * u, 8 * u)
      ctx.fill()
    }
    tlIcon(ctx, name, icx, icy, 18 * u, on ? '#ffffff' : T.text1)
  })
  tlIcon(ctx, 'more', x + (TOOLS_END + 20) * u, y + h / 2, 18 * u, T.text1)
  ctx.restore()
}


/* ------------------------------------------------------------ style panel */

/* tldraw's style panel as desktop tldraw shows it with nothing selected (useRelevantStyles:
   colour, dash, fill, size, plus opacity), from DefaultStylePanelContent and tldraw.css 5.7.0,
   checked against Sakshi's screenshot of tldraw.dev (5 Dec). 148px wide. Section 1: a 4-wide
   grid of 40px buttons on a 36px pitch (2px grid padding), then the opacity slider (44px
   track). A 1px divider, 7px, then three 40px rows: fill (none, semi, solid, and the extra
   fills' dropdown showing pattern), dash, size. Active buttons get the hint fill, 4px in. */
export const STYLE_PANEL_W = 148
export const STYLE_PANEL_H = 2 + 36 * 3 + 2 + 44 + 1 + 7 + 40 * 3 + 1
/** The style panel's 12 colours, in its order (light theme, solid). */
const PANEL_COLOURS = [TL.black, TL.grey, TL.lightViolet, TL.violet, TL.blue, TL.lightBlue, TL.yellow, TL.orange, TL.green, TL.lightGreen, TL.lightRed, TL.red]

export interface StylePanelState {
  color?: number // index into the panel's colours
  fill?: number
  dash?: number
  size?: number
  /** 0..1, the opacity slider. */
  opacity?: number
}

/** tldraw's style panel, its top-left corner at (x, y). */
export function stylePanel(ctx: Ctx, x: number, y: number, u: number, st: StylePanelState = {}, alpha = 1) {
  const T = UI.light
  const { color = 0, fill = 0, dash = 0, size = 1, opacity = 1 } = st
  const hint = 'hsla(0, 0%, 0%, 0.055)'
  ctx.save()
  ctx.globalAlpha *= alpha
  panel(ctx, x, y, STYLE_PANEL_W * u, STYLE_PANEL_H * u, u, false, 9)
  const button = (cx: number, cy: number, icon: TlIcon, col: string, on: boolean) => {
    if (on) {
      ctx.fillStyle = hint
      roundRect(ctx, cx - 16 * u, cy - 16 * u, 32 * u, 32 * u, 6 * u)
      ctx.fill()
    }
    tlIcon(ctx, icon, cx, cy, 18 * u, col)
  }
  const col = (i: number) => x + (20 + i * 36) * u
  PANEL_COLOURS.forEach((c, i) => button(col(i % 4), y + (20 + Math.floor(i / 4) * 36) * u, 'color', c, i === color))
  // Opacity: a 3px track in muted-1, its range in the selection blue, an 18px thumb with a 2px ring.
  const sy = y + (112 + 22) * u
  const tx0 = x + 12 * u
  const tx1 = x + (STYLE_PANEL_W - 12) * u
  const thumb = lerp(tx0 + 9 * u, tx1 - 9 * u, opacity)
  ctx.fillStyle = 'hsla(0, 0%, 0%, 0.1)'
  roundRect(ctx, tx0, sy - 1.5 * u, tx1 - tx0, 3 * u, 1.5 * u)
  ctx.fill()
  ctx.fillStyle = T.selected
  roundRect(ctx, tx0, sy - 1.5 * u, thumb - tx0, 3 * u, 1.5 * u)
  ctx.fill()
  ctx.fillStyle = T.panel
  ctx.beginPath()
  ctx.arc(thumb, sy - u, 9 * u, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = T.text1
  ctx.lineWidth = 2 * u
  ctx.beginPath()
  ctx.arc(thumb, sy - u, 8 * u, 0, TAU)
  ctx.stroke()
  // Divider, then fill, dash and size.
  ctx.fillStyle = 'hsl(0, 0%, 91%)'
  ctx.fillRect(x, y + 156 * u, STYLE_PANEL_W * u, u)
  const rows: [TlIcon[], number][] = [
    [['fill-none', 'fill-semi', 'fill-solid', 'fill-pattern'], fill],
    [['dash-draw', 'dash-dashed', 'dash-dotted', 'dash-solid'], dash],
    [['size-s', 'size-m', 'size-l', 'size-xl'], size],
  ]
  rows.forEach(([icons, on], r) => icons.forEach((icon, i) => button(col(i), y + (164 + 20 + r * 40) * u, icon, T.text1, i === on)))
  ctx.restore()
}
