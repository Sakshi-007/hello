import { clamp, madeWith, mixed, smooth, stylePanel, toolbar, toolCentre, TOOL, type Box, type Ctx, type ToolbarOptions } from './kit'
import type { Layout } from './making'
import { PHONE, phoneDockMargin, phoneToolbar, phoneToolCentre, phoneTop, phoneWatermark } from './phone'
import { browserBar, topBar, zoomTab } from './directions/snap'

/*
 * tldraw.com's interface for the films she kept (Recommended, Lite): the desktop's, or on 9:16 the phone's (phone.ts).
 * `c` is how big the window is against the screen (1 once it fills it): the interface scales with it as it opens and
 * closes. Each is drawn at its own scale (Layout.ui): mid-switch to or from 9:16, each at its own end's.
 */

/** The share of a switch to or from 9:16 that the desktop's interface and the phone's cross-fade over. */
const PHONE_FADE = [0.2, 0.8] as const
/**
 * Mid-switch to or from 9:16 (Env.between), how far the phone's interface has come in over the desktop's: the two
 * cross-fade through the middle of the switch, each at its own size on the box's edges, so each end is seen alone for
 * longer than both together. At rest 1 on the phone, else 0.
 */
const phoneIn = (L: Layout) => (L.phoneMix <= 0 || L.phoneMix >= 1 ? L.phoneMix : smooth(clamp((L.phoneMix - PHONE_FADE[0]) / (PHONE_FADE[1] - PHONE_FADE[0]))))

/** tldraw.com's interface on the window `wb`'s edges, all but the toolbar: the browser's bar (not on the
 * phone), tldraw's top bar (the desktop's also has the style panel, the zoom, "Made with tldraw"; the phone's, its watermark). */
export function tlChrome(ctx: Ctx, L: Layout, wb: Box, c: number, alpha: number) {
  if (alpha <= 0) return
  const f = phoneIn(L)
  ctx.save()
  ctx.beginPath()
  ctx.rect(wb.x, wb.y, wb.w, wb.h)
  ctx.clip()
  if (f > 0) {
    ctx.globalAlpha = alpha * f
    const k = L.ui.phone * c
    phoneTop(ctx, wb, k)
    phoneWatermark(ctx, wb, k, wb.y + wb.h - phoneDockMargin(k))
  }
  if (f < 1) {
    ctx.globalAlpha = alpha * (1 - f)
    const k = L.ui.desk * c
    browserBar(ctx, wb, k)
    topBar(ctx, wb, k)
    stylePanel(ctx, wb.x + wb.w - (8 + 148) * k, wb.y + 88 * k, k, { color: 0, fill: 3, dash: 0, size: 1 })
    zoomTab(ctx, wb, k)
    madeWith(ctx, wb.x + wb.w, wb.y + wb.h, k)
  }
  ctx.restore()
}

/** tldraw's toolbar (the select tool on), centred on `cx`, its bottom edge at `bottom`, at the window's scale `c`. */
export function tlToolbar(ctx: Ctx, L: Layout, cx: number, bottom: number, c: number, alpha = 1, opts: ToolbarOptions = {}) {
  const f = phoneIn(L)
  if (f < 1) toolbar(ctx, cx, bottom, L.ui.dock * c, TOOL.select, alpha * (1 - f), false, opts)
  if (f > 0) phoneToolbar(ctx, cx, bottom, L.ui.phone * c, TOOL.select, alpha * f, opts)
}

/** Centre of a tool's button on the toolbar `tlToolbar` draws. */
export function tlToolCentre(L: Layout, cx: number, bottom: number, c: number, tool: number): [number, number] {
  const d = toolCentre(cx, bottom, L.ui.dock * c, tool)
  const p = phoneToolCentre(cx, bottom, L.ui.phone * c, tool)
  return [mixed(d[0], p[0], L.phoneMix), mixed(d[1], p[1], L.phoneMix)]
}

/** Half a tool button's width, at the window's scale `c` (for "is the pointer on it"). */
export const tlToolHalf = (L: Layout, c = 1) => mixed(24 * L.ui.dock, 24.5 * L.ui.phone, L.phoneMix) * c

/** The gap under the toolbar, at the window's scale `c`. */
export const dockMargin = (L: Layout, c = 1) => mixed(8 * L.ui.dock * c, phoneDockMargin(L.ui.phone * c), L.phoneMix)

/** How far under the window's bottom edge the toolbar's bottom starts as it comes up, so none of it shows. */
export const dockHidden = (L: Layout, c = 1) => mixed((48 + 42 + 12) * L.ui.dock, (PHONE.toolbar.h + PHONE.tray + 20) * L.ui.phone, L.phoneMix) * c
