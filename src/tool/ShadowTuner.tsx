import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { POP_MS, POP_SHADOW } from '../lab/directions/option-d'
import { slotById, type StickerPicks } from '../lib/sticker-slots'
import { popLab } from './pop-lab'

/**
 * Dev only: a small panel over the stage for setting Pop + Press's lifted shadow by eye (her ask, 7 Dec, late night:
 * "the shadow is too harsh"). Opened by `?shadow` on a Recommended video's address; it stays on every video until
 * closed. Every change shows at once on the film (and in an export), and is kept between reloads. When she's happy,
 * "Copy numbers" gives the values that become POP_SHADOW's in option-d.ts.
 *
 * To watch it: Play the pop (on the slot picked here, slower if asked), or Hold it at one moment and move the
 * Moment slider through it. Reset goes back to the film's own (POP_SHADOW: hers since 7 Dec, late night, 0 10 29 at
 * 8%, cast by 1.23× the cut; the handoff's were 0 10 9 at 28%, cast by the Figma's sticker box, 1.43×).
 */

const SHOW = 'hello.shadowTuner'
const KEEP = 'hello.popShadow'
const FILM = { ...POP_SHADOW }

// What she last set, back on reload (before anything draws).
if (import.meta.env.DEV) {
  try {
    const kept = JSON.parse(localStorage.getItem(KEEP) ?? 'null')
    if (kept && typeof kept === 'object') Object.assign(POP_SHADOW, kept)
  } catch {
    // Nothing kept, or not readable: the handoff's.
  }
}

/** Whether the tuner shows: once opened (`?shadow` on an editor address) it stays on every video until closed. */
export function shadowTunerShown(): boolean {
  if (!import.meta.env.DEV) return false
  if (new URLSearchParams(location.search).has('shadow')) localStorage.setItem(SHOW, '1')
  return localStorage.getItem(SHOW) === '1'
}

const SLOTS = [
  ['select', 'Yellow'],
  ['hand', 'Blue'],
  ['build', 'Grey'],
] as const

export function ShadowTuner({
  picks,
  onShow,
  onClose,
}: {
  picks: StickerPicks | undefined
  /** Bring the film to the grid at rest (2.0 s), paused, where the pop shows. */
  onShow: () => void
  onClose: () => void
}) {
  const [v, setV] = useState({ ...POP_SHADOW })
  const [slot, setSlot] = useState<string>('select')
  const [slow, setSlow] = useState(false)
  const [hold, setHold] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  const change = (next: typeof v) => {
    setV(next)
    Object.assign(POP_SHADOW, next)
    localStorage.setItem(KEEP, JSON.stringify(next))
    setCopied(false)
  }
  // The pop comes from another sticker on the shelf than the one showing, as a real pick does.
  const fromOf = (id: string) => {
    const s = slotById(id)
    const now = picks?.[id] ?? s?.start
    return s?.shelf.find((x) => x.id !== now)?.id ?? null
  }
  const play = () => {
    onShow()
    setHold(null)
    Object.assign(popLab, { slot, from: fromOf(slot), t0: performance.now() + 120, slow: slow ? 4 : 1, hold: null })
  }
  const holdAt = (ms: number | null, on = slot) => {
    setHold(ms)
    if (ms === null) return Object.assign(popLab, { slot: null, hold: null })
    onShow()
    Object.assign(popLab, { slot: on, from: fromOf(on), hold: ms })
  }
  const numbers = `0 ${v.y} ${v.blur}, black ${Math.round(v.alpha * 100)}% (on a 960 film), cast by ${v.box.toFixed(2)}× the cut`

  return (
    <div className="fixed bottom-4 left-4 z-50 flex w-64 flex-col gap-3 rounded bg-background p-4 text-sm shadow-[0_4px_24px_rgba(0,0,0,0.12)]">
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Pop shadow</p>
        <button
          type="button"
          aria-label="Close the tuner"
          className="text-muted-foreground"
          onClick={() => {
            localStorage.removeItem(SHOW)
            holdAt(null)
            onClose()
          }}
        >
          ×
        </button>
      </div>

      <div className="flex gap-1" role="radiogroup" aria-label="Which sticker">
        {SLOTS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={slot === id}
            onClick={() => {
              setSlot(id)
              if (hold !== null) holdAt(hold, id)
            }}
            className="h-7 flex-1 rounded aria-checked:bg-field aria-checked:font-medium"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <Button className="flex-1" onClick={play}>
          Play the pop
        </Button>
        <Button variant="quiet" aria-pressed={slow} onClick={() => setSlow(!slow)}>
          {slow ? 'Slow ×4 ✓' : 'Slow ×4'}
        </Button>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={hold !== null} onChange={(e) => holdAt(e.target.checked ? 160 : null)} />
        Hold it still
      </label>
      {hold !== null && (
        <Row label="Moment" value={`${hold} ms${hold >= 120 && hold <= 160 ? ' · lifted' : ''}`}>
          <Slider aria-label="Moment" min={0} max={POP_MS - 1} step={5} value={[hold]} onValueChange={([ms]) => holdAt(ms)} />
        </Row>
      )}

      <Row label="Opacity" value={`${Math.round(v.alpha * 100)}%`}>
        <Slider aria-label="Opacity" min={0} max={0.4} step={0.01} value={[v.alpha]} onValueChange={([a]) => change({ ...v, alpha: a })} />
      </Row>
      <Row label="Blur" value={`${v.blur}`}>
        <Slider aria-label="Blur" min={0} max={40} step={0.5} value={[v.blur]} onValueChange={([b]) => change({ ...v, blur: b })} />
      </Row>
      <Row label="Drop" value={`${v.y}`}>
        <Slider aria-label="Drop" min={0} max={24} step={0.5} value={[v.y]} onValueChange={([y]) => change({ ...v, y })} />
      </Row>
      <Row label="Size" value={`${v.box.toFixed(2)}×`}>
        <Slider aria-label="Size" min={0.8} max={1.8} step={0.01} value={[v.box]} onValueChange={([box]) => change({ ...v, box })} />
      </Row>

      <div className="flex gap-2">
        <Button variant="quiet" onClick={() => change({ ...FILM })}>
          Reset
        </Button>
        <Button variant="quiet" onClick={() => void navigator.clipboard.writeText(numbers).then(() => setCopied(true))}>
          {copied ? 'Copied' : 'Copy numbers'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{numbers}</p>
    </div>
  )
}

function Row({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  )
}
