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
 * A sheet over Home (New video, 205:1234; and Delete's question): white, corners 4, 24 in and 24 between its parts,
 * its title (Medium 15) with a 32 × on the right. Her rules for every sheet: the whole page behind blurs, 12 px under
 * ink at 32%, it sits in the middle, and a click outside closes it, as do × and Esc. It comes and goes as the export
 * dialog does (tool.css, export-in and export-out; reduced motion: it just appears).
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
  /** More on the sheet itself (New video takes a paste or a dropped file anywhere on it). */
  contentProps?: ComponentProps<'div'>
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="export-scrim fixed inset-0 z-50 bg-foreground/32" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          // Centred by its margins (fixed, inset 0, margin auto), as tall as what's in it.
          className="export-dialog fixed inset-0 z-50 m-auto flex h-fit flex-col gap-6 rounded bg-background p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_16px_40px_rgba(0,0,0,0.16)] outline-none"
          style={{ width }}
          {...contentProps}
        >
          <div className="flex h-8 items-center justify-between">
            <Dialog.Title className="text-[15px] leading-5 font-medium">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-8 place-items-center rounded text-quiet outline-none hover:bg-field-hover focus-visible:ring-2 focus-visible:ring-ring"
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

/** A file's name, cut in the middle past 32 characters so its end (its type) still shows: “brand-kit-fin…-v3.pdf”. */
export function shortName(name: string, max = 32): string {
  if (name.length <= max) return name
  const tail = Math.min(10, name.length - name.lastIndexOf('.') + 4)
  return `${name.slice(0, max - tail - 1)}…${name.slice(-tail)}`
}
