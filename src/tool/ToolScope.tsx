import { useLayoutEffect, type ReactNode } from 'react'
import './tool.css'

/**
 * Wrap every page of the tool in this. It puts the class "tool" on <body> while the page is
 * mounted, which switches on the tool's theme (src/tool/tool.css): the reset, the font and the
 * colours. On <body> rather than a wrapper div so Radix's portals (tooltips, popovers), which
 * render into <body>, wear the theme too. /lab, /stickers and the films never mount it.
 */
export function ToolScope({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    document.body.classList.add('tool')
    return () => document.body.classList.remove('tool')
  }, [])
  return children
}
