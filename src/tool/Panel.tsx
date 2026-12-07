import { useEffect, useRef, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { FILMS } from '../lib/films'
import { ACCEPTED_TYPES, opticalShift, type PreparedLogo } from '../lib/logo'
import { ChevronUp, Download, Star, Upload } from './icons'

/**
 * The editor's panel ("Final final handoff", 188:2143): 320 wide, docked to the right, full height. Style, then the
 * groups that open one at a time (Logo, Frame name, Stickers, Cursors), scrolling; Export pinned under them.
 *
 * T3 builds its frame. What's inside each group comes in its own task (plan, docs/tool-build-plan.md): Style's
 * looping thumbnails T6, Logo T7–T8, Frame name T9, Stickers T10–T11, Cursors T12, the Export sheet T13. Until
 * then Logo and Frame name keep what the old sidebar did (replace the logo, type the name).
 */

const STAND_IN = '/kit/stand-ins/'

/** The two Style cards, in the Figma's order: Recommended (Option D) and Calm (Selection, renamed later). */
const STYLES = [
  { film: FILMS[0].id, name: 'Recommended', thumb: 'thumb-recommended.png', badge: true },
  { film: FILMS[1].id, name: 'Calm', thumb: 'thumb-calm.png', badge: false },
]

/**
 * Style: always open, so a plain header (no chevron) over the two cards on their grey track. Picking one switches
 * the film. The thumbnails are the Figma's still stand-ins until T6 draws each film looping, small.
 */
export function StyleGroup({ film, onFilm }: { film: string; onFilm: (id: string) => void }) {
  return (
    <div className="border-b px-4 pb-6">
      <div className="flex h-12 items-center text-sm font-semibold">Style</div>
      <div className="pt-2">
        <ToggleGroup type="single" size="card" value={film} onValueChange={(v) => v && onFilm(v)} aria-label="Style">
          {STYLES.map((s) => (
            <ToggleGroupItem key={s.film} value={s.film} aria-label={s.name}>
              <img src={STAND_IN + s.thumb} alt="" className="h-[78px] w-[138px] rounded-[3px] object-cover" />
              <span className="flex h-8 items-center gap-2">
                {s.name}
                {s.badge && (
                  <span className="grid size-4 place-items-center rounded bg-primary text-primary-foreground">
                    <Star />
                  </span>
                )}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}

/** The pinned Export row: 60 tall, the ink button across it, its chevron saying it opens upward (the sheet, T13). */
export function ExportRow({ onExport }: { onExport?: () => void }) {
  return (
    <div className="border-t">
      <div className="flex h-[60px] items-center px-4">
        <Button className="w-full justify-between" onClick={onExport}>
          <span className="size-4" />
          <span className="flex items-center gap-1.5">
            <Download />
            Export
          </span>
          <ChevronUp />
        </Button>
      </div>
    </div>
  )
}

function NotYet({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>
}

export function Panel({
  film,
  onFilm,
  logo,
  logoName,
  logoError,
  onLogoFile,
  frameName,
  frameNameShown,
  onFrameName,
}: {
  film: string
  onFilm: (id: string) => void
  logo: PreparedLogo | null
  logoName: string | null
  logoError: string | null
  onLogoFile: (file: File) => void
  /** As typed; empty means the film shows its own (frameNameShown). */
  frameName: string
  /** What the film shows as the frame's name. */
  frameNameShown: string
  onFrameName: (name: string) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <aside className="flex w-80 shrink-0 flex-col bg-background" aria-label="Video settings">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <StyleGroup film={film} onFilm={onFilm} />
        <Accordion type="single" collapsible>
          <AccordionItem value="logo">
            <AccordionTrigger value={logoName ?? undefined}>Logo</AccordionTrigger>
            <AccordionContent>
              <input
                ref={fileInput}
                type="file"
                accept={ACCEPTED_TYPES}
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onLogoFile(file)
                  e.target.value = ''
                }}
              />
              <div className="flex flex-col gap-2">
                <div className="flex h-9 items-center justify-between">
                  <div className="flex h-9 w-52 items-center gap-2 rounded bg-field pr-3 pl-1">
                    <span className="grid h-7 w-10 shrink-0 place-items-center rounded-[2px] bg-background">
                      {logo && <LogoThumb logo={logo} />}
                    </span>
                    <span className="truncate">{logoName ?? 'No logo yet'}</span>
                  </div>
                  <Button variant="quiet" onClick={() => fileInput.current?.click()}>
                    <Upload />
                    Replace
                  </Button>
                </div>
                {logoError && <p className="text-xs text-destructive">{logoError}</p>}
              </div>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="frame-name">
            <AccordionTrigger value={frameNameShown}>Frame name</AccordionTrigger>
            <AccordionContent>
              <Input
                value={frameName}
                placeholder={frameNameShown}
                maxLength={40}
                onChange={(e) => onFrameName(e.target.value)}
                aria-label="Frame name"
              />
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="stickers">
            <AccordionTrigger>Stickers</AccordionTrigger>
            <AccordionContent>
              <NotYet>Its choices come in T10 and T11.</NotYet>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="cursors">
            <AccordionTrigger>Cursors</AccordionTrigger>
            <AccordionContent>
              <NotYet>Its names and colours come in T12.</NotYet>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
      <ExportRow />
    </aside>
  )
}

/** The logo, small, in the file chip's white box (40 × 28, the Figma's panel 7). */
function LogoThumb({ logo }: { logo: PreparedLogo }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = 34
    const h = 20
    c.width = w * dpr
    c.height = h * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const k = Math.min(w / logo.width, h / logo.height)
    const lw = logo.width * k
    const lh = logo.height * k
    ctx.drawImage(logo.image, (w - lw) / 2, (h - lh) / 2 + opticalShift(logo, lh), lw, lh)
  }, [logo])
  return <canvas ref={ref} className="h-5 w-[34px]" />
}
