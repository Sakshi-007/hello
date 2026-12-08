import { useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

/**
 * Dev only, until Sakshi picks (C2 finding 6): how the first-run film shows it can be paused. Every one keeps her
 * editor's rule (D41): a click anywhere on the film pauses it on the frame pressed, and plays it again; Tab lands on
 * the film, and Space or Enter does the same. They differ only in what you see:
 * - Click: nothing; the film is the control, as the editor's stage is.
 * - Hover: a small round Pause button in the film's corner while the pointer's on the film, while it has the focus,
 *   and for as long as it's paused (then it says Play).
 * - Always: that button there all the time, as Apple's own films on apple.com have it.
 * - Flash: nothing while it plays; a press flashes Pause or Play in the middle, and it fades.
 * Opened by `?pause` on any address (Home then shows the first run even with videos saved); ⌥P flips. Strip after
 * her pick, as the edge and ring switches were.
 */
export const CUES = [
  { id: 'click', name: 'Click' },
  { id: 'hover', name: 'Hover' },
  { id: 'always', name: 'Always' },
  { id: 'flash', name: 'Flash' },
] as const
export type PauseCue = (typeof CUES)[number]['id']

const SHOW = 'hello.pauseSwitch'
const KEEP = 'hello.pause'
/** Until she picks, the build has D41 alone. */
const BUILT: PauseCue = 'click'

if (import.meta.env.DEV && new URLSearchParams(location.search).has('pause')) localStorage.setItem(SHOW, '1')

function read() {
  const open = import.meta.env.DEV && localStorage.getItem(SHOW) === '1'
  const k = localStorage.getItem(KEEP)
  const cue: PauseCue = open && CUES.some((c) => c.id === k) ? (k as PauseCue) : open ? 'hover' : BUILT
  return { open, cue }
}

let state = read()
const subs = new Set<() => void>()
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}
function set(next: Partial<typeof state>) {
  state = { ...state, ...next }
  if (next.cue) localStorage.setItem(KEEP, next.cue)
  if (next.open === false) localStorage.removeItem(SHOW)
  subs.forEach((f) => f())
}

/** Whether the switch is open, and the cue it shows. */
export function usePauseSwitch() {
  return useSyncExternalStore(subscribe, () => state)
}

/** The switch, bottom left, as the edge switch was. A press on it keeps the focus where it is. */
export function PauseSwitch() {
  const { open, cue } = usePauseSwitch()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      // Code, not key: on a Mac ⌥P types π.
      if (!e.altKey || e.metaKey || e.ctrlKey || e.code !== 'KeyP') return
      e.preventDefault()
      e.stopPropagation()
      set({ cue: CUES[(CUES.findIndex((c) => c.id === state.cue) + 1) % CUES.length].id })
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])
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
  return createPortal(
    <div
      ref={root}
      className="pointer-events-auto fixed bottom-4 left-4 z-[100] flex w-72 flex-col gap-2 rounded bg-background p-3 text-xs text-foreground shadow-popover"
    >
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Pausing the first-run film</p>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close the pause switch"
          className="text-muted-foreground"
          onClick={() => set({ open: false })}
        >
          ×
        </button>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Pause cue">
        {CUES.map((c) => (
          <button
            key={c.id}
            type="button"
            tabIndex={-1}
            role="radio"
            aria-checked={cue === c.id}
            onClick={() => set({ cue: c.id })}
            className="h-7 flex-1 rounded aria-checked:bg-field aria-checked:font-medium"
          >
            {c.name}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground">
        A click on the film pauses and plays it in all four, and Tab then Space does too. ⌥P to flip.
      </p>
    </div>,
    document.body,
  )
}
