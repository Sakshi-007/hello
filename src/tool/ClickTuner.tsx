import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import {
  CLICK_DEFAULT,
  CLICK_SOUNDS,
  getClickTuning,
  loadAllClickSounds,
  playClick,
  setClickTuning,
  tunedHz,
  type ClickTuning,
} from './click-sound'

/**
 * Dev only: a small panel over the stage for tuning the click by ear against Buzz (her ask, 7 Dec: "go as close
 * as you can, then we'll edit the frequency and match it by ear"). Shows when the editor's address has `?tune`.
 * Every change is heard at once and kept between reloads, and the editor's own clicks use it straight away.
 * Parked (7 Dec): nothing mounts it while the click is off the editor; it moves to /videos with the click.
 * When she's happy, "Copy numbers" gives the values that become CLICK_DEFAULT in click-sound.ts.
 */

const WHOLE = 200 // the Length slider's end: the whole sound, no fade
const SHOW = 'hello.clickTuner'

/** Whether the tuner shows: once opened (/tune, or `?tune` on an editor address) it stays on every video until closed. */
export function tunerShown(): boolean {
  if (!import.meta.env.DEV) return false
  if (new URLSearchParams(location.search).has('tune')) showTuner(true)
  return localStorage.getItem(SHOW) === '1'
}

export function showTuner(on: boolean) {
  if (on) localStorage.setItem(SHOW, '1')
  else localStorage.removeItem(SHOW)
}

export function ClickTuner({ onClose }: { onClose: () => void }) {
  const [t, setT] = useState<ClickTuning>(getClickTuning)
  const [copied, setCopied] = useState(false)
  useEffect(loadAllClickSounds, [])

  const change = (next: ClickTuning, hear = false) => {
    setT(next)
    setClickTuning(next)
    setCopied(false)
    if (hear) playClick(next)
  }
  const numbers = `${t.sound}, pitch ${sign(t.pitch)} (${Math.round(tunedHz(t))} Hz), length ${t.length ? `${t.length} ms` : 'whole'}, volume ${Math.round(t.volume * 100)}%`

  return (
    <div
      data-own-click
      className="fixed bottom-4 left-4 z-50 flex w-72 flex-col gap-3 rounded bg-background p-4 text-sm shadow-[0_4px_24px_rgba(0,0,0,0.12)]"
    >
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Click sound</p>
        <div className="flex items-baseline gap-3">
          <a className="text-xs text-muted-foreground underline" href="https://bencho.dev/sounds/buzz" target="_blank" rel="noreferrer">
            Hear Buzz ↗
          </a>
          <button
            type="button"
            aria-label="Close the tuner"
            className="text-muted-foreground"
            onClick={() => {
              showTuner(false)
              onClose()
            }}
          >
            ×
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1" role="radiogroup" aria-label="Sound">
        {CLICK_SOUNDS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={t.sound === s.id}
            onClick={() => change({ ...t, sound: s.id }, true)}
            className="flex h-8 items-center justify-between rounded px-2 text-left aria-checked:bg-field aria-checked:font-medium"
          >
            <span>{s.label}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{s.hz} Hz</span>
          </button>
        ))}
      </div>

      <Row label="Pitch" value={`${sign(t.pitch)} · ${Math.round(tunedHz(t))} Hz`}>
        <Slider
          aria-label="Pitch"
          min={-12}
          max={12}
          step={0.25}
          value={[t.pitch]}
          onValueChange={([v]) => change({ ...t, pitch: v })}
          onValueCommit={([v]) => playClick({ ...t, pitch: v })}
        />
      </Row>
      <Row label="Length" value={t.length ? `${t.length} ms` : 'Whole'}>
        <Slider
          aria-label="Length"
          min={8}
          max={WHOLE}
          step={1}
          value={[t.length || WHOLE]}
          onValueChange={([v]) => change({ ...t, length: v >= WHOLE ? 0 : v })}
          onValueCommit={([v]) => playClick({ ...t, length: v >= WHOLE ? 0 : v })}
        />
      </Row>
      <Row label="Volume" value={`${Math.round(t.volume * 100)}%`}>
        <Slider
          aria-label="Volume"
          min={0}
          max={1}
          step={0.05}
          value={[t.volume]}
          onValueChange={([v]) => change({ ...t, volume: v })}
          onValueCommit={([v]) => playClick({ ...t, volume: v })}
        />
      </Row>

      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => playClick(t)}>
          Play
        </Button>
        <Button variant="quiet" onClick={() => change(CLICK_DEFAULT, true)}>
          Reset
        </Button>
        <Button
          variant="quiet"
          onClick={() => void navigator.clipboard.writeText(numbers).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy numbers'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{numbers}</p>
    </div>
  )
}

function Row({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  )
}

function sign(st: number): string {
  return `${st > 0 ? '+' : st < 0 ? '−' : '±'}${Math.abs(st)} st`
}
