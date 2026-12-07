import { madeWith, stylePanel, toolbar, toolCentre, TOOL, type Box, type Ctx, type ToolbarOptions } from './kit'
import type { Layout } from './making'
import { PHONE, phoneBar, phoneDockMargin, phoneToolbar, phoneToolCentre, phoneTop, phoneWatermark } from './phone'
import { browserBar, topBar, zoomTab } from './directions/snap'

/*
 * tldraw.com's interface for the films she kept (Recommended, Lite): the desktop's, or on 9:16 the phone's (phone.ts).
 * `c` is how big the window is against the screen (1 once it fills it): the interface scales with it as it opens and
 * closes.
 */

/** tldraw.com's interface on the window `wb`'s edges, all but the toolbar: the browser's bar, tldraw's top bar
 * (the desktop's also has the style panel, the zoom, "Made with tldraw"; the phone's, its watermark). */
export function tlChrome(ctx: Ctx, L: Layout, wb: Box, c: number, alpha: number) {
  if (alpha <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(wb.x, wb.y, wb.w, wb.h)
  ctx.clip()
  ctx.globalAlpha = alpha
  if (L.phone) {
    const k = L.pk * c
    phoneBar(ctx, wb, k)
    phoneTop(ctx, wb, k)
    phoneWatermark(ctx, wb, k, wb.y + wb.h - phoneDockMargin(k))
  } else {
    const k = L.uf * c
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
  if (L.phone) phoneToolbar(ctx, cx, bottom, L.pk * c, TOOL.select, alpha, opts)
  else toolbar(ctx, cx, bottom, L.ud * c, TOOL.select, alpha, false, opts)
}

/** Centre of a tool's button on the toolbar `tlToolbar` draws. */
export function tlToolCentre(L: Layout, cx: number, bottom: number, c: number, tool: number): [number, number] {
  return L.phone ? phoneToolCentre(cx, bottom, L.pk * c, tool) : toolCentre(cx, bottom, L.ud * c, tool)
}

/** Half a tool button's width, at the window's scale `c` (for "is the pointer on it"). */
export const tlToolHalf = (L: Layout, c = 1) => (L.phone ? 24.5 * L.pk : 24 * L.ud) * c

/** The gap under the toolbar, at the window's scale `c`. */
export const dockMargin = (L: Layout, c = 1) => (L.phone ? phoneDockMargin(L.pk * c) : 8 * L.ud * c)

/** How far under the window's bottom edge the toolbar's bottom starts as it comes up, so none of it shows. */
export const dockHidden = (L: Layout, c = 1) => (L.phone ? (PHONE.toolbar.h + PHONE.tray + 20) * L.pk : (48 + 42 + 12) * L.ud) * c
