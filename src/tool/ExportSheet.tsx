import { useEffect, useId, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { getFormat } from '../lib/types'
import { ChevronDown, ChevronUp, Download } from './icons'

/**
 * Export (N5; the Figma's "Export open", 188:1378): the row pinned under the groups opens a sheet from the bottom of
 * the panel. The groups fade back under white at 72% (they can't be used meanwhile); the sheet has its header, the four
 * sizes, each a tick, and "Export 3 videos". Each ratio is made at its own logo size (export.ts draws each frame at
 * its ratio, and the films read that ratio's size).
 *
 * The main button never moves: the row's "Export" and the sheet's "Export 3 videos" are one button in one place (the
 * row and the sheet both keep it 12 from the bottom). Opening, the sheet rises behind it and its words grow by
 * " 3 videos"; the row's chevron goes, the header's comes. Its motion isn't drawn: this is a first take, options for
 * her later (plan, N11).
 *
 * Shut it's a disclosure (aria-expanded); open it's the export. The focus stays on it when it opens, so Shift+Tab
 * reaches the ticks. Escape, the header, or a click on the faded groups shuts it, and the focus comes back here.
 * Progress and done aren't drawn: a stand-in dialog (ExportProgress) shows them.
 */

/** The four sizes, in the sheet's order, and what each is for (188:1437). Ids are FORMATS' (types.ts). */
export const EXPORT_SIZES = [
  { id: 'landscape', use: 'Website' },
  { id: 'square', use: 'Feed' },
  { id: 'vertical', use: 'Stories' },
  { id: 'classic', use: 'Slides' },
] as const

/** A video's saved sizes as the sheet ticks them, in its order. An older video's other sizes (4:5, 1.91:1) drop out. */
export function exportIds(formats: string[]): string[] {
  return EXPORT_SIZES.filter((s) => formats.includes(s.id)).map((s) => s.id)
}

/** What stops an export besides the ticks (N8): no logo yet, or a browser that can't make videos. */
export type ExportBlocked = 'logo' | 'browser'

/**
 * Why the button is dimmed, said under the ticks (N8), so it's never dimmed without a reason. None ticked needs no
 * words: the button says "Export 0 videos".
 */
const BLOCKED: Record<ExportBlocked, string> = {
  logo: 'Add a logo first: drop one on the video.',
  browser: 'This browser can’t make videos. Use Chrome.',
}

/** The sheet's height, and how much more when it gives a reason (a 16 line, 16 above it, 8 below). */
const SHEET_H = 257
const REASON_H = 24

/** A click this soon after opening is the same double click, not an export. */
const OPEN_GUARD_MS = 400

export function ExportSheet({
  open,
  onOpenChange,
  formats,
  onFormats,
  onExport,
  blocked,
  exporting,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The video's saved sizes (Settings.formats). */
  formats: string[]
  onFormats: (ids: string[]) => void
  /** Make these, in the sheet's order. */
  onExport: (ids: string[]) => void
  /** What stops an export besides the ticks; null when nothing does. */
  blocked: ExportBlocked | null
  /** The export's dialog is up: when it goes, the focus comes back to the button. */
  exporting: boolean
}) {
  const ticked = exportIds(formats)
  const count = ticked.length
  const more = ` ${count} ${count === 1 ? 'video' : 'videos'}`
  const button = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(0)
  const bodyId = useId()
  const reasonId = useId()
  // Dimmed, but it keeps the focus (aria-disabled, not disabled): it has it when the sheet opens, and a disabled
  // button would drop it to the page. Its reason is read with it.
  const dimmed = open && (count === 0 || blocked !== null || exporting)
  const height = SHEET_H + (blocked ? REASON_H : 0)

  const shut = () => {
    onOpenChange(false)
    button.current?.focus()
  }

  // Back from the export's dialog: the focus returns to where it was sent from.
  const wasExporting = useRef(exporting)
  useEffect(() => {
    if (wasExporting.current && !exporting) button.current?.focus()
    wasExporting.current = exporting
  }, [exporting])

  const onButton = (e: MouseEvent) => {
    if (!open) {
      openedAt.current = e.timeStamp
      onOpenChange(true)
      return
    }
    if (e.timeStamp - openedAt.current < OPEN_GUARD_MS || dimmed) return
    onExport(ticked)
  }

  return (
    <>
      {/* The groups fade back under white at 72% (188:1428). A click on them shuts the sheet. */}
      <div
        aria-hidden
        data-open={open ? '' : undefined}
        className="export-scrim absolute inset-0 bg-white/72"
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.preventDefault()
            shut()
          }
        }}
      />
      {/* The row's place under the groups: the sheet rises over them from here. */}
      <div className="h-[60px] shrink-0" />
      <div
        data-open={open ? '' : undefined}
        className="export-sheet absolute inset-x-0 bottom-0 bg-background"
        // Shut, only its bottom 60 shows (the row). A reason makes it taller; the clip moves with it, so shut, the
        // row stays as it is, and open it grows from the top (tool.css glides both).
        style={{ height, ['--export-shut' as string]: `${height - 60}px` }}
        onKeyDown={(e: KeyboardEvent) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation()
            shut()
          }
        }}
      >
        <div aria-hidden className="export-line absolute inset-x-0 top-0 h-px bg-border" />
        <div id={bodyId} role="group" aria-label="Export" inert={!open} className="export-body px-4 pt-px">
          <div className="relative flex h-12 items-center justify-between">
            {/* The whole header shuts it, as a group's header does. */}
            <button
              type="button"
              aria-expanded
              aria-controls={bodyId}
              onClick={shut}
              className="text-sm font-semibold outline-none after:absolute after:inset-0 after:rounded focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              Export
            </button>
            <ChevronDown className="pointer-events-none text-muted-foreground" />
          </div>
          <div className="flex flex-col">
            {EXPORT_SIZES.map((s) => {
              const f = getFormat(s.id)
              const on = ticked.includes(s.id)
              return (
                <label key={s.id} className="flex h-9 items-center gap-3">
                  <Checkbox
                    checked={on}
                    onCheckedChange={(c) =>
                      onFormats(EXPORT_SIZES.filter((x) => (x.id === s.id ? c === true : ticked.includes(x.id))).map((x) => x.id))
                    }
                  />
                  <span className="w-[34px] text-sm">{f.ratio}</span>
                  <span className="text-xs text-muted-foreground">
                    {f.width} × {f.height} · {s.use}
                  </span>
                </label>
              )
            })}
          </div>
          {blocked && (
            <p id={reasonId} className="mt-4 text-xs text-muted-foreground">
              {BLOCKED[blocked]}
            </p>
          )}
        </div>
        <Button
          ref={button}
          aria-expanded={open ? undefined : false}
          aria-controls={open ? undefined : bodyId}
          aria-disabled={dimmed || undefined}
          aria-describedby={open && blocked ? reasonId : undefined}
          onClick={onButton}
          // A held Enter would press it again and again: once to open, the rest would export.
          onKeyDown={(e) => e.repeat && (e.key === 'Enter' || e.key === ' ') && e.preventDefault()}
          className="absolute inset-x-4 bottom-3 w-auto aria-disabled:opacity-50"
        >
          <Download />
          <span className="flex">
            Export
            <span aria-hidden={!open} className="export-more">
              <span>{more}</span>
            </span>
          </span>
          <ChevronUp aria-hidden className="export-chevron absolute right-3" />
        </Button>
      </div>
    </>
  )
}
