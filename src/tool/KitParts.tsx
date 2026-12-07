import { useState, type ReactNode } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SegmentedControl, Tip } from './designme'
import { Alert as AlertIcon, ChevronDown, ChevronUp, Download, Reset, Star, Upload } from './icons'

/**
 * /kit's parts (T2): three panels from the Figma built from the parts, each beside the Figma's own (exported
 * from "Final final handoff" at 1×), then every part in its states. The panels here are only for checking the
 * parts; the real panel is built from T3 on. The pictures are the Figma's stand-ins (public/kit/stand-ins).
 */

const FIGMA = '/kit/figma/'
const STAND_IN = '/kit/stand-ins/'

const SIZES = [
  { value: '16:9', label: '16:9' },
  { value: '1:1', label: '1:1' },
  { value: '9:16', label: '9:16' },
  { value: '4:3', label: '4:3' },
]

const STICKER_STYLES = ['Digital', 'Paper', 'Aluminium', 'Foil'] as const

const EXPORT_SIZES = [
  { ratio: '16:9', what: '1920 × 1080 · Website', on: true },
  { ratio: '1:1', what: '1080 × 1080 · Feed', on: true },
  { ratio: '9:16', what: '1080 × 1920 · Stories', on: true },
  { ratio: '4:3', what: '1440 × 1080 · Slides', on: false },
]

/* ---------- small compositions the panels share ---------- */

/** A label over its control: Regular 12 grey, an optional note on the right (a counter), 8 above the control. */
function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-4 items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        {note && <span>{note}</span>}
      </div>
      {children}
    </div>
  )
}

/** The Style group: always open, so a plain header (no chevron) over the two cards. */
function StyleGroup() {
  const [style, setStyle] = useState('recommended')
  return (
    <div className="border-b px-4 pb-6">
      <div className="flex h-12 items-center text-sm font-semibold">Style</div>
      <div className="pt-2">
        <ToggleGroup type="single" size="card" value={style} onValueChange={(v) => v && setStyle(v)} aria-label="Style">
          <ToggleGroupItem value="recommended" aria-label="Recommended">
            <img src={STAND_IN + 'thumb-recommended.png'} alt="" className="h-[78px] w-[138px] rounded-[3px] object-cover" />
            <span className="flex h-8 items-center gap-2">
              Recommended
              <span className="grid size-4 place-items-center rounded bg-primary text-primary-foreground">
                <Star />
              </span>
            </span>
          </ToggleGroupItem>
          <ToggleGroupItem value="calm" aria-label="Calm">
            <img src={STAND_IN + 'thumb-calm.png'} alt="" className="h-[78px] w-[138px] rounded-[3px] object-cover" />
            <span className="flex h-8 items-center">Calm</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  )
}

/** The pinned Export row: 60 tall, the ink button across it, its chevron saying it opens upward. */
function ExportRow() {
  return (
    <div className="border-t">
      <div className="flex h-[60px] items-center px-4">
        <Button className="w-full justify-between">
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

function StickerStyles({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <ToggleGroup type="single" size="tile" value={value} onValueChange={(v) => v && onChange(v)} aria-label="Sticker style" className="w-full">
      {STICKER_STYLES.map((s) => (
        <ToggleGroupItem key={s} value={s.toLowerCase()}>
          <img src={`${STAND_IN}sticker-${s.toLowerCase()}.png`} alt="" className="size-10" />
          {s}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/* ---------- the three panels ---------- */

/** Figma panel 7: Logo open, a PNG whose background was removed, Size being dragged. */
function PanelLogo() {
  return (
    <div className="w-80 bg-background">
      <StyleGroup />
      <Accordion type="single" collapsible defaultValue="logo">
        <AccordionItem value="logo">
          <AccordionTrigger
            value="google.svg"
            actions={
              <Button variant="quiet">
                <Reset />
                Reset
              </Button>
            }
          >
            Logo
          </AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-col gap-2">
              <div className="flex h-9 items-center justify-between">
                <div className="flex h-9 w-52 items-center gap-2 rounded bg-field pr-3 pl-1">
                  <span className="grid h-7 w-10 shrink-0 place-items-center rounded-[2px] bg-background">
                    <img src={STAND_IN + 'logo-google-black.png'} alt="" className="h-3 w-[34px] object-contain" />
                  </span>
                  <span className="truncate">google.png</span>
                </div>
                <Button variant="quiet">
                  <Upload />
                  Replace
                </Button>
              </div>
              <Alert>
                <AlertIcon />
                <AlertDescription>We removed the background. Check the edges look clean.</AlertDescription>
              </Alert>
            </div>
            <div className="flex h-9 items-center gap-3">
              <span className="w-10 shrink-0 text-xs text-muted-foreground">Size</span>
              <Slider defaultValue={[62]} aria-label="Logo size" className="kit-dragging w-[236px]" />
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="tagline">
          <AccordionTrigger value="imagining experiences">Tagline</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
        <AccordionItem value="stickers">
          <AccordionTrigger value="Digital">Stickers</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
        <AccordionItem value="cursors">
          <AccordionTrigger value="Max, Mei, Jonas">Cursors</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
      </Accordion>
    </div>
  )
}

/** Figma panel 11: Stickers open, its text field focused. */
function PanelStickers() {
  const [style, setStyle] = useState('digital')
  const [text, setText] = useState('Build on top')
  return (
    <div className="w-80 bg-background">
      <StyleGroup />
      <Accordion type="single" collapsible defaultValue="stickers">
        <AccordionItem value="logo">
          <AccordionTrigger value="google.svg">Logo</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
        <AccordionItem value="tagline">
          <AccordionTrigger value="imagining experiences">Tagline</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
        <AccordionItem value="stickers">
          <AccordionTrigger value="Digital">Stickers</AccordionTrigger>
          <AccordionContent>
            <Field label="Sticker style">
              <StickerStyles value={style} onChange={setStyle} />
            </Field>
            <Field label="Sticker text" note={`${text.length} / 16`}>
              {/* Shown focused (the darker fill) without taking the page's focus. */}
              <Input value={text} maxLength={16} onChange={(e) => setText(e.target.value)} aria-label="Sticker text" className="bg-field-focus" />
            </Field>
            <Field label="Extra sticker">
              <Collapsible>
                <CollapsibleTrigger className="flex h-12 w-full items-center justify-between rounded bg-field px-3 text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  None
                  <ChevronDown />
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2 text-xs text-muted-foreground">The picker opens here (T11).</CollapsibleContent>
              </Collapsible>
            </Field>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="cursors">
          <AccordionTrigger value="Max, Mei, Jonas">Cursors</AccordionTrigger>
          <AccordionContent />
        </AccordionItem>
      </Accordion>
    </div>
  )
}

/** Figma panel 6: the Export sheet, opened. */
function PanelExport() {
  const [on, setOn] = useState(() => EXPORT_SIZES.map((s) => s.on))
  const count = on.filter(Boolean).length
  return (
    <div className="w-80 border-t bg-background px-4 pb-3">
      <div className="flex h-12 items-center justify-between">
        <span className="text-sm font-semibold">Export</span>
        <Button variant="icon" aria-label="Close">
          <ChevronDown />
        </Button>
      </div>
      <div className="flex flex-col">
        {EXPORT_SIZES.map((s, i) => (
          <label key={s.ratio} className="flex h-9 items-center gap-3">
            <Checkbox checked={on[i]} onCheckedChange={(c) => setOn((o) => o.map((x, j) => (j === i ? c === true : x)))} />
            <span className="w-[34px]">{s.ratio}</span>
            <span className="text-xs text-muted-foreground">{s.what}</span>
          </label>
        ))}
      </div>
      <div className="h-4" />
      <Button className="w-full" disabled={count === 0}>
        <Download />
        Export {count} {count === 1 ? 'video' : 'videos'}
      </Button>
    </div>
  )
}

/* ---------- layout helpers ---------- */

function Pair({ title, figma, children }: { title: string; figma: string[]; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs text-muted-foreground">{title}</h3>
      <div className="flex items-start gap-6">
        <div className="flex flex-col shadow-[0_0_0_1px_#ebebeb]">
          {figma.map((src) => (
            <img key={src} src={FIGMA + src} alt={`The Figma: ${title}`} className="w-80" />
          ))}
        </div>
        <div data-kit-ours={title} className="shadow-[0_0_0_1px_#ebebeb]">{children}</div>
      </div>
    </div>
  )
}

function StateRow({ part, from, children }: { part: string; from: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[160px_1fr] items-start gap-x-6 border-t py-4">
      <div className="flex flex-col">
        <span className="text-sm font-medium">{part}</span>
        <span className="text-xs text-muted-foreground">{from}</span>
      </div>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">{children}</div>
    </div>
  )
}

function State({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2">
      {children}
      <span className="text-xs text-muted-foreground">{name}</span>
    </div>
  )
}

/* ---------- the section ---------- */

export function KitParts() {
  const [size, setSize] = useState('16:9')
  const [tiles, setTiles] = useState('digital')
  const [typed, setTyped] = useState('')
  return (
    <>
      {/* The slider "while dragging", held there for comparing (the real halo is :active). */}
      <style>{`.kit-dragging [data-slot=slider-thumb]{box-shadow:0 0 0 6px color-mix(in oklab,var(--foreground) 10%,transparent)}`}</style>

      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold">Panels: the Figma (left), built from the parts (right)</h2>
          <p className="text-xs text-muted-foreground">
            Same states as the Figma’s panels 7, 11 and 6. The right-hand ones work: open and shut the groups, type, tick.
          </p>
        </div>
        <Pair title="7 · Logo open, background removed, dragging Size" figma={['panel-7-logo-open.png', 'export-row.png']}>
          <PanelLogo />
          <ExportRow />
        </Pair>
        <Pair title="11 · Sticker text focused" figma={['panel-11-stickers-open.png', 'export-row.png']}>
          <PanelStickers />
          <ExportRow />
        </Pair>
        <Pair title="6 · Export open (the sheet)" figma={['panel-6-export-sheet.png']}>
          <PanelExport />
        </Pair>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold">Parts in their states</h2>
          <p className="text-xs text-muted-foreground">Hover and Tab through them for hover and focus; the Figma draws neither.</p>
        </div>

        <StateRow part="Size switch" from="designme · SegmentedControl">
          <State name="Figma">
            <img src={FIGMA + 'size-switch.png'} alt="The Figma's size switch" />
          </State>
          <State name={`Ours (picked: ${size})`}>
            <SegmentedControl as="radio" label="Preview size" options={SIZES} value={size} onValueChange={setSize} />
          </State>
        </StateRow>

        <StateRow part="Tooltip" from="designme · Tip">
          <State name="Figma">
            <img src={FIGMA + 'tooltip.png'} alt="The Figma's tooltip" />
          </State>
          <State name="Ours, on hover (waits a moment)">
            <Tip label="Pause" kbd="Space">
              <button type="button" className="h-9 rounded bg-field px-3 text-sm">
                Hover me
              </button>
            </Tip>
          </State>
        </StateRow>

        <StateRow part="Main button" from="shadcn · Button">
          <State name="Rest">
            <Button>
              <Download />
              Export 3 videos
            </Button>
          </State>
          <State name="Can’t (nothing ticked)">
            <Button disabled>
              <Download />
              Export 0 videos
            </Button>
          </State>
        </StateRow>

        <StateRow part="Header actions" from="shadcn · Button, quiet">
          <State name="Reset">
            <Button variant="quiet">
              <Reset />
              Reset
            </Button>
          </State>
          <State name="Replace">
            <Button variant="quiet">
              <Upload />
              Replace
            </Button>
          </State>
          <State name="Icon (close)">
            <Button variant="icon" aria-label="Close">
              <ChevronDown />
            </Button>
          </State>
        </StateRow>

        <StateRow part="Group header" from="shadcn · Accordion">
          <div className="w-80">
            <Accordion type="single" collapsible defaultValue="open">
              <AccordionItem value="shut">
                <AccordionTrigger value="deutsche-telekom-mono.svg">Logo</AccordionTrigger>
                <AccordionContent />
              </AccordionItem>
              <AccordionItem value="open">
                <AccordionTrigger
                  value="Digital"
                  actions={
                    <Button variant="quiet">
                      <Reset />
                      Reset
                    </Button>
                  }
                >
                  Stickers
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">Open: the value goes, Reset shows.</AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </StateRow>

        <StateRow part="Field" from="shadcn · Input">
          <State name="Rest">
            <Input className="w-72" defaultValue="imagining experiences" aria-label="Rest" />
          </State>
          <State name="Empty">
            <Input className="w-72" placeholder="What they’re building" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Empty" />
          </State>
          <State name="Focused (shown)">
            <Input className="w-72 bg-field-focus" defaultValue="imagining better tools" aria-label="Focused" />
          </State>
        </StateRow>

        <StateRow part="Slider" from="shadcn · Slider">
          <State name="Rest">
            <Slider defaultValue={[62]} aria-label="Rest" className="w-[236px]" />
          </State>
          <State name="Dragging (shown)">
            <Slider defaultValue={[62]} aria-label="Dragging" className="kit-dragging w-[236px]" />
          </State>
        </StateRow>

        <StateRow part="Choices on a track" from="shadcn · ToggleGroup">
          <State name="Tiles, one picked">
            <div className="w-72">
              <StickerStyles value={tiles} onChange={setTiles} />
            </div>
          </State>
        </StateRow>

        <StateRow part="Checkbox" from="shadcn · Checkbox">
          <State name="On">
            <Checkbox defaultChecked aria-label="On" />
          </State>
          <State name="Off">
            <Checkbox aria-label="Off" />
          </State>
          <State name="Can’t">
            <Checkbox disabled aria-label="Can’t" />
          </State>
        </StateRow>

        <StateRow part="Warning" from="shadcn · Alert">
          <div className="w-72">
            <Alert>
              <AlertIcon />
              <AlertDescription>We removed the background. Check the edges look clean.</AlertDescription>
            </Alert>
          </div>
        </StateRow>
      </section>
    </>
  )
}
