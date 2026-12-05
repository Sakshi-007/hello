import { madeWith, roundRect, STYLE_PANEL_H, STYLE_PANEL_W, stylePanel, TAU, TL, toolbar, TOOL, uiScale, type Box, type Ctx, type StylePanelState } from './kit'

/**
 * tldraw.dev's stage, for any direction that wants it (Sakshi, 6 Dec: "this entire thing, with the
 * toolbar and everything, can sit in a black box, which is very tldraw … add a bit of green").
 *
 * What tldraw's own site does (her screenshots of tldraw.dev, 5 Dec): black is the accent (the
 * "npm create tldraw" button, the code panel); the canvas is a framed window, and its interface
 * hangs over the frame's edges: the toolbar across the bottom edge, the style panel over the top
 * right corner. Next to it, App.tsx: a few lines of code that make the canvas.
 *
 * Here: a black box on white; the tldraw canvas window inside it, ringed in the green tldraw.dev
 * gives `<Tldraw` in its code; the toolbar and style panel hang over the window's edges onto the
 * black. With `code`, App.tsx sits beside the window (above it in square and 9:16).
 */

/** tldraw.dev's colours. Page and box from her screenshot; the code colours are VS Code's Dark+, which its code panel uses. */
export const DEV = {
  page: '#ffffff',
  box: '#0d0d0d', // the "npm create tldraw" button
  code: '#18181b', // the code panel (zinc 900)
  edge: '#27272a', // zinc 800: the code panel's edge and its tab bar's rule
  tab: '#fafafa',
  text: '#d4d4d4',
  keyword: '#c586c0', // import, from, export default, return
  storage: '#569cd6', // function, const, JSX braces
  variable: '#9cdcfe',
  constant: '#4fc1ff',
  string: '#ce9178',
  fn: '#dcdcaa',
  component: '#4ec9b0', // <Tldraw: the green
  punct: '#808080', // < and />
  selection: '#264f78',
  caret: '#aeafad',
}

export interface Stage {
  /** The black box. */
  box: Box
  /** The tldraw canvas window. */
  win: Box
  /** App.tsx, if shown. */
  code?: Box
  /** tldraw's interface scale. */
  ui: number
  /** The style panel, in frame pixels. */
  panel: Box
}

export function stageLayout(W: number, H: number, withCode: boolean): Stage {
  const u = Math.min(W, H) / 1080
  const landscape = W > H * 1.2
  const square = !landscape && H < W * 1.2
  const m = 40 * u
  const box = { x: m, y: m, w: W - 2 * m, h: H - 2 * m }
  // Inside the box: room above for the style panel's overhang, below for the toolbar's. In 9:16
  // the sides are tighter, so tldraw's interface (capped by the window's width) reads on a phone.
  const side = landscape ? 64 * u : 48 * u
  let inner = { x: box.x + side, y: box.y + 84 * u, w: box.w - 2 * side, h: box.h - 84 * u - 120 * u }
  let code: Box | undefined
  if (withCode && landscape) {
    const cw = inner.w * 0.4
    code = { x: inner.x, y: inner.y, w: cw, h: inner.h }
    inner = { x: inner.x + cw + 56 * u, y: inner.y, w: inner.w - cw - 56 * u, h: inner.h }
  } else if (withCode) {
    const font = codeFont(inner.w, u, square ? 16 : 24)
    code = { x: inner.x, y: box.y + 48 * u, w: inner.w, h: codeHeight(font) }
    const ch = code.h
    const top = code.y + ch + 64 * u
    inner = { x: inner.x, y: top, w: inner.w, h: box.y + box.h - 120 * u - top }
  }
  // Square with code has the shortest window: its interface a size down, so the style panel fits.
  const ui = uiScale(inner.w, (W < H ? 2 : square && withCode ? 1.15 : 1.7) * u)
  const panel = { x: inner.x + inner.w + 6 * ui - STYLE_PANEL_W * ui, y: inner.y - 12 * ui, w: STYLE_PANEL_W * ui, h: STYLE_PANEL_H * ui }
  return { box, win: inner, code, ui, panel }
}

/** The page, the black box, the code panel's body and the canvas window, before the canvas is drawn. */
export function stageBack(ctx: Ctx, W: number, H: number, st: Stage) {
  const u = Math.min(W, H) / 1080
  ctx.fillStyle = DEV.page
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = DEV.box
  roundRect(ctx, st.box.x, st.box.y, st.box.w, st.box.h, 36 * u)
  ctx.fill()
  if (st.code) {
    ctx.fillStyle = DEV.code
    roundRect(ctx, st.code.x, st.code.y, st.code.w, st.code.h, 16 * u)
    ctx.fill()
    ctx.strokeStyle = DEV.edge
    ctx.lineWidth = u
    roundRect(ctx, st.code.x + 0.5 * u, st.code.y + 0.5 * u, st.code.w - u, st.code.h - u, 15.5 * u)
    ctx.stroke()
  }
  const w = st.win
  ctx.fillStyle = DEV.component
  roundRect(ctx, w.x - 4 * u, w.y - 4 * u, w.w + 8 * u, w.h + 8 * u, 18 * u)
  ctx.fill()
  ctx.fillStyle = TL.canvas
  roundRect(ctx, w.x, w.y, w.w, w.h, 14 * u)
  ctx.fill()
}

/** Clip to the canvas window and move the origin to its corner; draw the canvas, then call the returned function. */
export function inWindow(ctx: Ctx, W: number, H: number, st: Stage): () => void {
  const u = Math.min(W, H) / 1080
  ctx.save()
  roundRect(ctx, st.win.x, st.win.y, st.win.w, st.win.h, 14 * u)
  ctx.clip()
  ctx.translate(st.win.x, st.win.y)
  return () => {
    // The badge stays inside the canvas, in its corner, as the SDK draws it.
    madeWith(ctx, st.win.w, st.win.h, st.ui)
    ctx.restore()
  }
}

/** tldraw's interface, hanging over the window's edges: the toolbar across the bottom, the style panel over the top right. */
export function stageUI(ctx: Ctx, st: Stage, tool = TOOL.select, style: StylePanelState = {}) {
  const ui = st.ui
  toolbar(ctx, st.win.x + st.win.w / 2, st.win.y + st.win.h + (48 - 19) * ui, ui, tool)
  stylePanel(ctx, st.panel.x, st.panel.y, ui, style)
}

/* ------------------------------------------------------------------ App.tsx */

type Tok = [string, string]

/** A room id from the customer's name, as a developer would type it. */
export function roomId(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'welcome'
  )
}

/**
 * tldraw's multiplayer quickstart (tldraw.dev, "Collaboration"): a shared room in a few lines.
 * The room is named after the customer; `typed` is how much of that name is in so far.
 */
function codeTokens(typed: string): Tok[][] {
  const D = DEV
  return [
    [['import', D.keyword], [' { ', D.text], ['Tldraw', D.variable], [' } ', D.text], ['from', D.keyword], [' ', D.text], ["'tldraw'", D.string]],
    [['import', D.keyword], [' { ', D.text], ['useSyncDemo', D.variable], [' } ', D.text], ['from', D.keyword], [' ', D.text], ["'@tldraw/sync'", D.string]],
    [['import', D.keyword], [' ', D.text], ["'tldraw/tldraw.css'", D.string]],
    [],
    [['export default', D.keyword], [' ', D.text], ['function', D.storage], [' ', D.text], ['App', D.fn], ['() {', D.text]],
    [['  ', D.text], ['const', D.storage], [' ', D.text], ['store', D.constant], [' = ', D.text], ['useSyncDemo', D.fn], ['({', D.text]],
    [['    ', D.text], ['roomId', D.variable], [': ', D.text], ["'" + typed + "'", D.string], [',', D.text]],
    [['  ', D.text], ['})', D.text]],
    [['  ', D.text], ['return', D.keyword], [' ', D.text], ['<', D.punct], ['Tldraw', D.component], [' ', D.text], ['store', D.variable], ['=', D.text], ['{', D.storage], ['store', D.constant], ['}', D.storage], [' />', D.punct]],
    [['}', D.text]],
  ]
}
const LINES = 11
const ROOM_LINE = 6
const ROOM_COL = "    roomId: '".length
/** The widest line; a room name up to 27 letters fits inside it. */
const LONGEST = "import { useSyncDemo } from '@tldraw/sync'".length

const MONO = "'SF Mono', Menlo, monospace"

/** The code size for a panel `w` wide: as big as fits the longest line, at most `max` px at 1080. */
function codeFont(w: number, u: number, max = 24) {
  return Math.min(max * u, (w - 2 * 28 * u) / (LONGEST * 0.602))
}
/** Tab bar, a gap, the lines, a margin. */
const codeHeight = (font: number) => font * (3 + 1.4 + LINES * 1.6 + 0.6)

export interface CodeState {
  /** The room name as typed so far. */
  typed: string
  /** The typed name is selected (about to be replaced). */
  selected?: boolean
  /** Caret visible. */
  caret: boolean
}

/** App.tsx, tldraw.dev's code panel: a tab with React's atom, then the code in Dark+. */
export function codePanel(ctx: Ctx, b: Box, u: number, s: CodeState) {
  const font = Math.min(codeFont(b.w, u), b.h / (codeHeight(1) + 0.01))
  const pad = 28 * u
  const tabH = font * 3
  ctx.save()
  roundRect(ctx, b.x, b.y, b.w, b.h, 16 * u)
  ctx.clip()
  // Tab bar: the atom, "App.tsx", a 2px rule under the open tab, a hairline under the bar.
  ctx.font = `500 ${font * 1.02}px Inter, sans-serif`
  ctx.textBaseline = 'middle'
  const label = 'App.tsx'
  const iw = font * 1.1
  const lw = ctx.measureText(label).width
  const tx = b.x + pad
  const ty = b.y + tabH / 2
  atom(ctx, tx + iw / 2, ty, iw, DEV.tab, u)
  ctx.fillStyle = DEV.tab
  ctx.fillText(label, tx + iw + font * 0.6, ty)
  ctx.fillRect(tx, b.y + tabH - 2 * u, iw + font * 0.6 + lw, 2 * u)
  ctx.fillStyle = DEV.edge
  ctx.fillRect(b.x, b.y + tabH, b.w, u)
  // The code.
  ctx.font = `400 ${font}px ${MONO}`
  const cw = ctx.measureText('M').width
  const lh = font * 1.6
  const x0 = b.x + pad
  const y0 = b.y + tabH + font * 1.4 + lh / 2
  const lines = codeTokens(s.typed)
  if (s.selected && s.typed) {
    ctx.fillStyle = DEV.selection
    ctx.fillRect(x0 + ROOM_COL * cw, y0 + ROOM_LINE * lh - lh / 2 + 2 * u, s.typed.length * cw, lh - 4 * u)
  }
  lines.forEach((toks, i) => {
    let col = 0
    for (const [text, colour] of toks) {
      ctx.fillStyle = colour
      ctx.fillText(text, x0 + col * cw, y0 + i * lh)
      col += text.length
    }
  })
  if (s.caret) {
    ctx.fillStyle = DEV.caret
    ctx.fillRect(x0 + (ROOM_COL + (s.selected ? 0 : s.typed.length)) * cw - u, y0 + ROOM_LINE * lh - font * 0.62, 2 * u, font * 1.24)
  }
  ctx.restore()
}

/** React's atom, outlined, `size` wide. */
function atom(ctx: Ctx, cx: number, cy: number, size: number, color: string, u: number) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.3 * u
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.ellipse(cx, cy, size / 2, size / 5.2, (i * TAU) / 6, 0, TAU)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, size / 11, 0, TAU)
  ctx.fill()
  ctx.restore()
}
