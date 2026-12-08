import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { EASE_OUT, reducedMotion } from './glide'
import { ChevronDown } from './icons'

/**
 * A cue at the panel's bottom edge while there's more under it (C2 finding 5). At 200 % zoom, or in a short window,
 * Cursors sits wholly under the edge, nothing peeks, and macOS hides the scrollbar, so nothing says it's there.
 *
 * Four ways, hers to pick live (dev only: `?edge` on any address opens the switch, on every video until closed; ⌥E flips):
 * - fade: the panel's white, 40 tall, over the last rows while there's more below;
 * - shadow: a soft shade cast up from Export's line while rows are under it;
 * - rail: a thin scroll thumb on the right edge, whenever the panel overflows;
 * - pill: a small pill naming the group under the edge ("Cursors"), or "More"; a click scrolls to the end.
 * Each comes and goes in 200 ms on the tool's ease-out; with reduced motion, a fade only.
 */

const CUES = [
  { id: 'none', name: 'None' },
  { id: 'fade', name: 'Fade' },
  { id: 'shadow', name: 'Shadow' },
  { id: 'rail', name: 'Rail' },
  { id: 'pill', name: 'Pill' },
] as const
export type EdgeCue = (typeof CUES)[number]['id']

const SHOW = 'hello.edgeSwitch'
const KEEP = 'hello.edge'
/** Until she picks, the build shows none (what it had before). */
const BUILT: EdgeCue = 'none'

// `?edge` on any address (Home too: this loads with the app), then open a video.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('edge')) localStorage.setItem(SHOW, '1')

function switchShown(): boolean {
  return import.meta.env.DEV && localStorage.getItem(SHOW) === '1'
}
function keptCue(): EdgeCue {
  if (!switchShown()) return BUILT
  const k = localStorage.getItem(KEEP)
  return CUES.some((c) => c.id === k) ? (k as EdgeCue) : 'fade'
}

const T = `200ms ${EASE_OUT}`

export function ScrollEdge({ scroller }: { scroller: RefObject<HTMLDivElement | null> }) {
  const [cue, setCue] = useState<EdgeCue>(keptCue)
  const [open, setOpen] = useState(switchShown)
  const [more, setMore] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const [below, setBelow] = useState('More')
  const thumb = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scroller.current
    if (!el || cue === 'none') return
    const measure = () => {
      const { scrollTop: st, scrollHeight: sh, clientHeight: ch } = el
      const isMore = sh - st - ch > 1
      setMore(isMore)
      setOverflows(sh > ch + 1)
      if (cue === 'rail' && thumb.current && sh > ch) {
        const h = Math.max(24, (ch - 8) * (ch / sh))
        thumb.current.style.height = `${h}px`
        thumb.current.style.transform = `translateY(${(st / (sh - ch)) * (ch - 8 - h)}px)`
      }
      // The pill keeps its word while it goes.
      if (cue === 'pill' && isMore) {
        // The first group whose header is wholly under the edge; if none is, more of what's showing.
        const edge = el.getBoundingClientRect().bottom
        const header = [...el.querySelectorAll<HTMLElement>('[data-slot="accordion-trigger"]')].find(
          (h) => h.getBoundingClientRect().top >= edge - 4,
        )
        setBelow(header?.querySelector('span')?.textContent?.trim() || 'More')
      }
    }
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    // The panel's own size (the window, the zoom) and its content's (a group opening or shutting).
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const child of el.children) ro.observe(child)
    return () => {
      el.removeEventListener('scroll', measure)
      ro.disconnect()
    }
  }, [scroller, cue])

  const shown = (on: boolean) => ({
    opacity: on ? 1 : 0,
    transition: `opacity ${T}${reducedMotion() ? '' : `, transform ${T}`}`,
  })

  return (
    <>
      {cue === 'fade' && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-background to-transparent"
          style={shown(more)}
        />
      )}
      {cue === 'shadow' && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-linear-to-t from-black/[0.07] to-transparent"
          style={shown(more)}
        />
      )}
      {cue === 'rail' && (
        <div aria-hidden className="pointer-events-none absolute inset-y-1 right-[3px] w-1" style={shown(overflows)}>
          <div ref={thumb} className="w-1 rounded-full bg-hint" />
        </div>
      )}
      {cue === 'pill' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => {
              const el = scroller.current
              el?.scrollTo({
                top: el.scrollHeight,
                behavior: reducedMotion() ? 'auto' : 'smooth',
              })
            }}
            className="flex h-7 items-center gap-1 rounded-full bg-background pr-2 pl-3 text-xs font-medium text-foreground shadow-popover"
            style={{
              ...shown(more),
              pointerEvents: more ? 'auto' : 'none',
              transform: more || reducedMotion() ? 'none' : 'translateY(4px)',
            }}
          >
            {below}
            <ChevronDown className="text-muted-foreground" />
          </button>
        </div>
      )}
      {import.meta.env.DEV && open && (
        <EdgeSwitch
          cue={cue}
          onCue={(c) => {
            setCue(c)
            localStorage.setItem(KEEP, c)
          }}
          onClose={() => {
            localStorage.removeItem(SHOW)
            setOpen(false)
            setCue(BUILT)
          }}
        />
      )}
    </>
  )
}

/** Dev only: the four cues and none, switched live (as the ring was, 8 Dec). ⌥E: the next one, focus left where it is. */
function EdgeSwitch({ cue, onCue, onClose }: { cue: EdgeCue; onCue: (c: EdgeCue) => void; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const next = useRef(() => {})
  next.current = () => onCue(CUES[(CUES.findIndex((c) => c.id === cue) + 1) % CUES.length].id)

  // ⌥E (code, not key: on a Mac ⌥E is a dead key).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.ctrlKey || e.code !== 'KeyE') return
      e.preventDefault()
      e.stopPropagation()
      next.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  // A press here keeps the focus where it is, and isn't a press outside an open dialog.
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
  }, [])

  return createPortal(
    <div
      ref={root}
      className="pointer-events-auto fixed bottom-4 left-4 z-[100] flex w-72 flex-col gap-2 rounded bg-background p-3 text-xs text-foreground shadow-popover"
    >
      <div className="flex items-baseline justify-between">
        <p className="font-medium">Panel's scroll edge</p>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close the edge switch"
          className="text-muted-foreground"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Scroll edge cue">
        {CUES.map((c) => (
          <button
            key={c.id}
            type="button"
            tabIndex={-1}
            role="radio"
            aria-checked={cue === c.id}
            onClick={() => onCue(c.id)}
            className="h-7 flex-1 rounded aria-checked:bg-field aria-checked:font-medium"
          >
            {c.name}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground">
        Zoom to 200 % (⌘+) or make the window short, or open a group, so the panel scrolls. ⌥E to flip.
      </p>
    </div>,
    document.body,
  )
}
