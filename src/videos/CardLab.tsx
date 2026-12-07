import { useState, type ReactNode } from 'react'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { BLUES, EASES, ENTERS, SHADOWS, setCardLook, useCardLook, type CardLook, type Enter } from './cardLook'

/**
 * The card lab (her ask, 7 Dec): a floating panel, on the dev server only (VideosPage renders it under
 * import.meta.env.DEV, so the deployed page never has it), to try the rail cards' look live: the sheet's colour and
 * strength, how far it shows, its slide, where it comes from, and the lift's shadow and rise. What she sets stays over
 * reloads; Reset goes back to what the page ships with (CARD_LOOK); Copy puts the values on the clipboard, to paste
 * back so they become CARD_LOOK.
 *
 * It floats at the stage's bottom right, 16 in from the rail, and opens upward from its button.
 */
export function CardLab() {
  const look = useCardLook()
  const [open, setOpen] = useState(true)
  const [copied, setCopied] = useState(false)
  const set = (next: Partial<CardLook>) => setCardLook(next)

  const copy = async () => {
    await navigator.clipboard.writeText(describe(look))
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div className="fixed right-[336px] bottom-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div
          role="region"
          aria-label="Card lab"
          className="max-h-[calc(100vh-88px)] w-[280px] overflow-y-auto rounded-md bg-background p-4 text-sm shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)]"
        >
          <Section title="Sheet colour">
            <div className="flex items-center gap-2">
              {Object.entries(BLUES).map(([name, hex]) => (
                <button
                  key={name}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={look.color === hex}
                  onClick={() => set({ color: hex })}
                  className="size-7 rounded outline-offset-2 aria-pressed:outline-2 aria-pressed:outline-foreground"
                  style={{ background: hex }}
                />
              ))}
              <label className="ml-auto flex items-center gap-2 text-muted-foreground">
                Any
                <input
                  type="color"
                  value={look.color}
                  onChange={(e) => set({ color: e.target.value })}
                  className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            </div>
            <Range
              label="Strength"
              value={Math.round(look.strength * 100)}
              unit="%"
              min={20}
              max={100}
              step={5}
              onChange={(v) => set({ strength: v / 100 })}
            />
            <Range label="Shows past the card" value={look.inset} unit=" px" min={2} max={14} step={1} onChange={(v) => set({ inset: v })} />
          </Section>

          <Section title="Slide">
            <Range label="Time" value={look.duration} unit=" ms" min={150} max={900} step={10} onChange={(v) => set({ duration: v })} />
            <Choices
              label="Ease"
              options={Object.keys(EASES) as (keyof typeof EASES)[]}
              value={look.ease}
              onChange={(ease) => set({ ease })}
            />
          </Section>

          <Section title="Comes from" note="when the pick was on the other tab">
            <Choices label="Comes from" options={[...ENTERS]} value={look.enter} onChange={(enter: Enter) => set({ enter })} />
          </Section>

          <Section title="Lift on hover">
            <Choices
              label="Shadow"
              options={Object.keys(SHADOWS) as (keyof typeof SHADOWS)[]}
              value={look.shadow}
              onChange={(shadow) => set({ shadow })}
            />
            <Range label="Rise" value={look.rise} unit=" px" min={0} max={8} step={1} onChange={(v) => set({ rise: v })} />
          </Section>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => setCardLook(null)} className="h-8 flex-1 rounded bg-field hover:bg-[#e6e6e6]">
              Reset
            </button>
            <button
              type="button"
              onClick={copy}
              className="h-8 flex-1 rounded bg-primary font-medium text-primary-foreground"
            >
              {copied ? 'Copied' : 'Copy values'}
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="h-8 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_1px_3px_rgba(0,0,0,0.06),0_8px_24px_rgba(0,0,0,0.1)]"
      >
        {open ? 'Close lab' : 'Card lab'}
      </button>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-4 flex flex-col gap-2 border-b pb-4 last-of-type:border-b-0">
      <h3 className="text-sm font-semibold">
        {title}
        {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
      </h3>
      {children}
    </section>
  )
}

function Range({
  label,
  value,
  unit,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  unit: string
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex justify-between text-muted-foreground">
        <span>{label}</span>
        <span className="text-foreground tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <Slider
        aria-label={label}
        aria-valuetext={`${value}${unit}`}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v)}
      />
    </div>
  )
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      className="w-full flex-wrap"
    >
      {options.map((o) => (
        <ToggleGroupItem key={o} value={o} className="flex-auto">
          {o}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** The look in words, for her to paste back. */
function describe(l: CardLook) {
  const blue = Object.entries(BLUES).find(([, hex]) => hex === l.color)?.[0]
  return [
    `Card look: sheet ${blue ? `${blue} ` : ''}${l.color} at ${Math.round(l.strength * 100)}%, ${l.inset} px past the card;`,
    `slide ${l.duration} ms ${l.ease}; comes from ${l.enter}; lift ${l.rise} px, ${l.shadow} shadow.`,
    JSON.stringify(l),
  ].join('\n')
}
