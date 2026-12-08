import { useLayoutEffect, type ReactNode } from 'react'
import { RingSwitch } from './RingSwitch'
import './tool.css'

/**
 * Wrap every page of the tool in this. It puts the class "tool" on <body> while the page is
 * mounted, which switches on the tool's theme (src/tool/tool.css): the reset, the font and the
 * colours. On <body> rather than a wrapper div so Radix's portals (tooltips, popovers), which
 * render into <body>, wear the theme too. /lab, /stickers and the films never mount it.
 *
 * It also sets data-style="studio", designme's Studio style, the base its parts are restyled from
 * (src/tool/designme.css). designme's light theme is pinned on <html> in index.html.
 */
export function ToolScope({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    document.body.classList.add('tool')
    document.body.dataset.style = 'studio'
    return () => {
      document.body.classList.remove('tool')
      delete document.body.dataset.style
    }
  }, [])
  return (
    <>
      {children}
      {import.meta.env.DEV && <RingSwitch />}
    </>
  )
}
