import { useEffect } from 'react'

// shadcn's class helper: joins class names and lets later Tailwind classes win over earlier ones.
export { cn } from 'cn'

/**
 * The focus to the page's heading (C4): where it starts as Home or the editor opens, so a screen reader says where it
 * is, and where it goes when what had it is gone. Headings aren't stops on Tab, so it's focusable from code only
 * (tabindex -1) and draws no ring.
 */
export function focusHeading() {
  const h = document.querySelector<HTMLElement>('main h1, h1')
  if (!h) return
  h.tabIndex = -1
  h.style.outline = 'none'
  h.focus({ preventScroll: true })
}

/** Once `ready` (the page's content is in), the focus starts on the heading, unless something has it already (C4).
 * Home and the editor both open this way. */
export function useFocusHeadingOnce(ready: boolean) {
  useEffect(() => {
    if (ready && (!document.activeElement || document.activeElement === document.body)) focusHeading()
  }, [ready])
}
