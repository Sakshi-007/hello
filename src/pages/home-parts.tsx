import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { fitLogo } from '../lab/kit'
import { logoOne } from '../lab/directions/split-pull'
import { opticalShift, type PreparedLogo } from '../lib/logo'
import { INK_BOX, inkTile, type InkTile } from '../videos/logos'
import { Close } from '../tool/icons'

/**
 * Parts Home and its sheets share (N10).
 */

/* ---------------------------------------------------------------- a sheet */

/**
 * A sheet over Home (New video and Delete, 397:1164): the export dialog's shell (ExportDialog.tsx), so every sheet in
 * the tool is one thing. White, corners 9, its shadow; a 48 header with the title (SemiBold 14) at 16 in and a 28 ×
 * at 10 from the right. What's under the header is the sheet's own: a body at the panel's spacing, then a footer
 * (SheetFooter). Her rules for every sheet: the whole page behind blurs, 12 px under ink at 32%, it sits in the
 * middle, and a click outside closes it, as do × and Esc. It comes and goes as the export dialog does (tool.css,
 * export-in and export-out; reduced motion: it just appears).
 */
export function Sheet({
  open,
  onClose,
  title,
  width,
  onOpenAutoFocus,
  contentProps,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  width: number
  /** Where the focus starts (Radix's own: the first thing that takes it). */
  onOpenAutoFocus?: (e: Event) => void
  /** More on the sheet itself. */
  contentProps?: ComponentProps<'div'>
  children: ReactNode
}) {
  // What had the focus as it opened (New video's button, a card's ⋯ once its menu shuts), to hand it back as it closes
  // (C4): with no Radix Trigger to return to, the focus fell to the page. If that's gone (the video just deleted), the
  // page's heading takes it, so the next Tab goes on from there.
  const opener = useRef<HTMLElement | null>(null)
  if (open && !opener.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
    // Opened from a menu's item (a card's Delete): the item goes with the menu, so its ⋯ (the menu's label) instead.
    const menu = document.activeElement.closest('[role="menu"]')?.getAttribute('aria-labelledby')
    opener.current = (menu && document.getElementById(menu)) || document.activeElement
  }
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="export-scrim fixed inset-0 z-50 bg-foreground/32" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            const back = opener.current
            opener.current = null
            if (back?.isConnected) back.focus({ preventScroll: true })
            else focusHeading()
          }}
          // Centred by its margins (fixed, inset 0, margin auto), as tall as what's in it, but never past the window
          // (24 clear above and below): a short window or 200 % zoom scrolls the sheet's middle (C2 finding 3).
          className="export-dialog fixed inset-0 z-50 m-auto flex h-fit max-h-[calc(100dvh-48px)] flex-col rounded-[9px] bg-background shadow-dialog focus-visible:outline-hidden"
          style={{ width }}
          {...contentProps}
        >
          {/* A long title (Delete "an 80-character name"?) wraps to more lines rather than losing its end and its
              question mark (C2 break-ui, finding 6). One line is 48 tall, as before; the × stays on the first line. */}
          <div className="flex min-h-12 shrink-0 items-start justify-between gap-2 py-[15px] pr-[10px] pl-4">
            <Dialog.Title className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="-my-[5px] grid size-7 shrink-0 place-items-center rounded text-quiet focus-visible:outline-hidden hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Close />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * The focus to the page's heading (C4): where a screen reader starts reading a view it has just been taken to, and
 * where the focus goes when what had it is gone. Headings aren't stops on Tab, so it's focusable from code only
 * (tabindex -1) and draws no ring.
 */
export function focusHeading() {
  const h = document.querySelector<HTMLElement>('main h1, h1')
  if (!h) return
  h.tabIndex = -1
  h.style.outline = 'none'
  h.focus({ preventScroll: true })
}

/**
 * A sheet's foot: the panel's Export row (a line, then 60 tall, 16 in). `line` is a red line over the buttons, for
 * what went wrong when they were pressed (the panel's red, 12; said as it comes).
 */
export function SheetFooter({ line, children }: { line?: string | null; children: ReactNode }) {
  return (
    <div className="shrink-0 border-t">
      <div className="flex min-h-[60px] flex-col justify-center gap-2 px-4 py-3">
        {line && (
          <p role="alert" className="text-xs text-destructive">
            {line}
          </p>
        )}
        <div className="flex items-center justify-end gap-2">{children}</div>
      </div>
    </div>
  )
}

/** A sheet's busy button's spinner (14, as the Figma's): a quarter of a ring going round; still with reduced motion. */
export function Spinner() {
  return (
    <svg viewBox="0 0 14 14" fill="none" aria-hidden="true" className="size-3.5 motion-safe:animate-spin">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
      <path d="M7 1.5A5.5 5.5 0 0 1 12.5 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/* ---------------------------------------------------------------- a logo in ink */

/**
 * How a logo sits in a box, as the editor's Logo tile has it (Panel.tsx, LogoThumb): in black, sized by area with the
 * films' own rule (fitLogo), so a wide wordmark and a square mark carry the same weight, and centred as the eye sees it.
 * `scale` is set from the Figma's logos (see each use); `maxW` and `maxH` stop a very wide or very tall one.
 */
export interface InkFit {
  scale: number
  maxW: number
  maxH: number
}

/** A video's logo, in black, in the middle of a `width` × `height` box (a canvas the box's size, in CSS pixels). */
export function InkLogo({ logo, width, height, fit }: { logo: PreparedLogo; width: number; height: number; fit: InkFit }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c || width <= 0 || height <= 0) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const { w, h } = fitLogo(logo, width, height, fit.scale, fit.maxW, fit.maxH)
    ctx.drawImage(logoOne(logo, w * dpr, h * dpr, '#000000'), (width - w) / 2, (height - h) / 2 + opticalShift(logo, h), w, h)
  }, [logo, width, height, fit.scale, fit.maxW, fit.maxH])
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 block" style={{ width, height }} />
}

/**
 * A sample logo in ink, fitted in 76 × 24 and centred as the eye sees it: the Videos page's switcher tiles and the
 * editor's sample menu draw them the same way (videos/logos.ts, inkTile). Its name until it's drawn, or if it fails.
 */
export function SampleInk({ fileName, name }: { fileName: string; name: string }) {
  const [tile, setTile] = useState<InkTile | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    inkTile(fileName).then(
      (t) => alive && setTile(t),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [fileName])

  if (failed) return <span className="text-xs text-muted-foreground">{name}</span>
  if (!tile) return <span style={{ width: INK_BOX.w, height: INK_BOX.h }} />
  return (
    <img
      src={tile.url}
      alt=""
      draggable={false}
      style={{ width: tile.w, height: tile.h, transform: tile.dy ? `translateY(${tile.dy}px)` : undefined }}
    />
  )
}

/** The viewer asked for reduced motion (and keeps up if they change it). */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

/**
 * tldraw's mark, 24 square: the round semicolon, path for path from @tldraw/editor 5.7.0's "made with tldraw"
 * watermark (as the sticker sheet's and the films' marks are: src/stickers/designs.ts SEMICOLON), on a square tile
 * whose corners and glyph are measured off her Figma mark (Frame 4's start, 29:336): corners 10 on 106, the
 * semicolon 61% of the tile tall, centred. Her mark is a white tile on black; on Home's white page it's the same
 * mark in ink: an ink tile, a white semicolon. Home's top bar shows it before "project hello" (her pick C of
 * 422:1164, 8 Dec).
 */
const SEMICOLON =
  'M590.656 300.449c0 49.706-40.294 90-90 90-49.705 0-90-40.294-90-90 0-49.705 40.295-90 90-90 49.706 0 90 40.295 90 90' +
  'M569.431 719.011c-15.247 32.821-56.006 91.589-98.338 91.438-32.004-.115-38.642-30.904-17.414-50.856 17.381-16.337 28.246-48.075 31.995-72.719.415-2.728-1.556-5.197-4.272-5.679-39.666-7.04-70.746-40.877-70.746-83.417 0-48.23 38.983-87.329 87.07-87.329 39.936 0 70.172 22.237 83.369 52.397 18.839 43.055 7.117 115.733-11.664 156.165'
const GLYPH_K = (0.61 * 106) / 600

export function TldrawMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 106 106" aria-hidden className="shrink-0">
      <rect width="106" height="106" rx="10" fill="var(--foreground)" />
      <path
        d={SEMICOLON}
        fill="var(--background)"
        transform={`translate(53 53) scale(${GLYPH_K}) translate(-500.656 -510.449)`}
      />
    </svg>
  )
}
