import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Dev only: switches the focus ring's colour live, on every page of the tool, for picking C2 finding 2 by eye
 * (docs/checks/c2-interface-review.md). The ring today, --ring #a3a3a3 (tool.css), is under 3:1 on all three surfaces
 * it touches; the two candidates are greys the tool already has, both over 3:1 on all three.
 *
 * Opened by `?ring` on any tool address; it stays on every page until closed. ⌥R moves to the next colour without
 * touching the focus, so Tab to a control, then flip. The buttons work too: they never take the focus. Closing it
 * puts back the ring tool.css has.
 */

const SHOW = 'hello.ringSwitch'
const KEEP = 'hello.ring'

// Contrast against white (the panel), #f2f2f2 (a field) and #d9d9d9 (the stage), worst last: 3:1 is the bar.
const RINGS = [
  { id: 'now', hex: '#a3a3a3', name: 'Now', on: '2.5 · 2.3 · 1.8' },
  { id: 'a', hex: '#737373', name: 'A', on: '4.7 · 4.2 · 3.4' },
  { id: 'b', hex: '#5c5c5c', name: 'B', on: '6.7 · 6.0 · 4.7' },
] as const
type RingId = (typeof RINGS)[number]['id']

function shown(): boolean {
  if (!import.meta.env.DEV) return false
  if (new URLSearchParams(location.search).has('ring')) localStorage.setItem(SHOW, '1')
  return localStorage.getItem(SHOW) === '1'
}

function kept(): RingId {
  const k = localStorage.getItem(KEEP)
  return RINGS.some((r) => r.id === k) ? (k as RingId) : 'now'
}

export function RingSwitch() {
  const [open, setOpen] = useState(shown)
  const [pick, setPick] = useState<RingId>(kept)
  const root = useRef<HTMLDivElement>(null)

  // The pick, on <body> (where the tool's theme lives, so Radix's portals get it too), only while the switch is open.
  useEffect(() => {
    if (!open) return
    document.body.style.setProperty('--ring', RINGS.find((r) => r.id === pick)!.hex)
    localStorage.setItem(KEEP, pick)
    return () => {
      document.body.style.removeProperty('--ring')
    }
  }, [open, pick])

  // ⌥R: the next colour, wherever the focus is (code, not key: on a Mac ⌥R types ®).
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || e.code !== 'KeyR') return
      e.preventDefault()
      e.stopPropagation()
      setPick((p) => RINGS[(RINGS.findIndex((r) => r.id === p) + 1) % RINGS.length].id)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  // A press here keeps the focus where it is, and doesn't count as a press outside an open dialog (which would shut it).
  useEffect(() => {
    const el = root.current
    if (!el) return
    const inside = (e: Event) => e.stopPropagation()
    const keepFocus = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
    }
    el.addEventListener('pointerdown', inside)
    el.addEventListener('mousedown', keepFocus)
    return () => {
      el.removeEventListener('pointerdown', inside)
      el.removeEventListener('mousedown', keepFocus)
    }
  }, [open])

  if (!open) return null
  const now = RINGS.find((r) => r.id === pick)!

  return createPortal(
    <div
      ref={root}
      className="pointer-events-auto fixed bottom-4 left-4 z-[100] flex w-56 flex-col gap-2 rounded bg-background p-3 text-xs text-foreground shadow-popover"
    >
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Focus ring</p>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close the ring switch"
          className="text-muted-foreground"
          onClick={() => {
            localStorage.removeItem(SHOW)
            setOpen(false)
          }}
        >
          ×
        </button>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Ring colour">
        {RINGS.map((r) => (
          <button
            key={r.id}
            type="button"
            tabIndex={-1}
            role="radio"
            aria-checked={pick === r.id}
            onClick={() => setPick(r.id)}
            className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded aria-checked:bg-field aria-checked:font-medium"
          >
            <span className="size-2.5 rounded-full" style={{ background: r.hex }} />
            {r.name}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground">
        {now.hex}: {now.on} : 1
        <br />
        on panel · field · stage (3 : 1 needed)
        <br />
        Tab to a control, then ⌥R to flip
      </p>
    </div>,
    document.body,
  )
}
