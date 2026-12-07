/**
 * designme's parts, for the tool. Import them from here, never from src/components/designme directly: this file
 * loads their CSS in the order it has to cascade. designme's own first, then the theme bridge (the tool's shadcn
 * colours and corners), then the tool's look on top (src/tool/designme.css).
 */
import '@/components/designme/designme.css'
import '@/components/designme/segmented-control/segmented-control.css'
import '@/components/designme/theme-bridge.css'
import './designme.css'

export { SegmentedControl, type SegmentOption } from '@/components/designme/segmented-control/SegmentedControl'
/** designme's tooltip: a name and an optional shortcut, shown above its one child on hover or keyboard focus. */
export { Tip } from '@/components/designme/lib/motion'
