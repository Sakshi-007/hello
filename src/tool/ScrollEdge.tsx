import { useEffect, useState, type RefObject } from 'react'
import { EASE_OUT, reducedMotion } from './glide'
import { ChevronDown } from './icons'

/**
 * A pill at the panel's bottom edge while there's more under it (C2 finding 5, her pick of four, 8 Dec: fade, shadow,
 * rail, pill; the other three are in `41e62ab`). At 200 % zoom, or in a short window, Cursors sits wholly under the
 * edge, the Stickers row ends right on Export's line so the list looks complete, and macOS hides the scrollbar.
 *
 * The pill names the first group whose header is wholly under the edge ("Cursors"); while a header is coming up
 * through the edge it keeps the word it has; otherwise it says "More" (an open group running on under it). A click
 * scrolls to the end. It comes in from 4 px lower and goes the same way, 200 ms on the tool's ease-out (a fade only
 * with reduced motion), and keeps its word while it goes.
 *
 * For the pointer only: it never takes the focus and is hidden from screen readers. The keyboard gets there by Tab,
 * which scrolls each header into view, and a screen reader reads every group regardless.
 */

const T = `200ms ${EASE_OUT}`

export function ScrollEdge({ scroller }: { scroller: RefObject<HTMLDivElement | null> }) {
  const [more, setMore] = useState(false)
  const [below, setBelow] = useState('More')

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const measure = () => {
      const isMore = el.scrollHeight - el.scrollTop - el.clientHeight > 1
      setMore(isMore)
      if (!isMore) return
      const edge = el.getBoundingClientRect().bottom
      const headers = [...el.querySelectorAll<HTMLElement>('[data-slot="accordion-trigger"]')].map((h) => ({
        r: h.getBoundingClientRect(),
        name: h.querySelector('span')?.textContent?.trim(),
      }))
      const under = headers.find((h) => h.r.top >= edge - 4)
      const coming = headers.some((h) => h.r.top < edge - 4 && h.r.bottom > edge + 1)
      setBelow((was) => under?.name || (coming ? was : 'More'))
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
  }, [scroller])

  const still = reducedMotion()
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const el = scroller.current
          el?.scrollTo({ top: el.scrollHeight, behavior: still ? 'auto' : 'smooth' })
        }}
        className="flex h-7 items-center gap-1 rounded-full bg-background pr-2 pl-3 text-xs font-medium text-foreground shadow-popover"
        style={{
          opacity: more ? 1 : 0,
          pointerEvents: more ? 'auto' : 'none',
          transform: more || still ? 'none' : 'translateY(4px)',
          transition: still ? `opacity ${T}` : `opacity ${T}, transform ${T}`,
        }}
      >
        {below}
        <ChevronDown className="text-muted-foreground" />
      </button>
    </div>
  )
}
