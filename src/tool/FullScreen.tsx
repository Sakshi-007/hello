import { useEffect, useRef, useState, type RefObject, type SVGProps } from 'react'
import { Tip } from './designme'

/**
 * Full screen (her ask, Tue 8 Dec: "there should be a way to preview the video full screen… this is a video editor"):
 * not drawn in the Figma, closed from her system.
 *
 * - The button sits with Undo, Redo and Zoom in the stage's top right corner (stage-tools.css), after Zoom in: it's
 *   the last step of making the film bigger. The same 32 square, its tooltip "Full screen · F", as Pause's says Space.
 * - Full screen is the film alone, as big as the screen holds it, on black: the video as it exports, no switch, no
 *   player, no handles. It plays as it opens (you went there to watch it); a click or Space pauses, as on the stage.
 * - Esc (the browser's own) or F leaves. So does the button, which comes back in the screen's top right, 24 in, as
 *   it sits in the stage's: it shows while the pointer moves and goes, with the pointer, after 2 s still, as a video
 *   player's controls do. No tooltip there: the tool's tooltips are drawn outside the film, where full screen hides
 *   them. On the way out the focus goes back where it was (the button, if it was pressed).
 * - The keyboard (C4, her call A, 8 Dec): going in, the focus goes to the exit button, the one thing there to reach;
 *   Tab stays on it (the page behind is still in the tab order, drawn under the film). It stays shown while it has
 *   the keyboard's focus: the 2 s fade is for the pointer's. Space on it still plays and pauses, as everywhere in
 *   full screen; Return, Esc or F leaves.
 */

/** How long the pointer rests before the exit button and the pointer itself go. */
const IDLE_MS = 2000

/** The screen the film has while it's full screen (CSS pixels), or null. */
export function useFullScreen(ref: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let ro: ResizeObserver | null = null
    let timer = 0
    const wake = () => {
      delete el.dataset.idle
      clearTimeout(timer)
      timer = window.setTimeout(() => (el.dataset.idle = ''), IDLE_MS)
    }
    const onChange = () => {
      ro?.disconnect()
      ro = null
      clearTimeout(timer)
      el.removeEventListener('pointermove', wake)
      delete el.dataset.idle
      if (document.fullscreenElement !== el) return setFull(null)
      // Its box is the screen's once it's full screen: measured, rather than read off the window mid-change.
      ro = new ResizeObserver(([entry]) => setFull({ w: entry.contentRect.width, h: entry.contentRect.height }))
      ro.observe(el)
      el.addEventListener('pointermove', wake)
      wake()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      el.removeEventListener('pointermove', wake)
      clearTimeout(timer)
      ro?.disconnect()
    }
  }, [ref])
  return full
}

/** Full screen can be asked for here (not in a frame that forbids it, nor on an iPhone). */
export const canFullScreen = () => typeof document !== 'undefined' && document.fullscreenEnabled

export function FullScreenButton({ off = false, onClick }: { off?: boolean; onClick: () => void }) {
  return (
    <div role="group" aria-label="View">
      <Tip label="Full screen" kbd="F" side="bottom">
        <button
          type="button"
          className="st-button"
          aria-label="Full screen"
          aria-keyshortcuts="F"
          aria-disabled={off || undefined}
          onClick={() => !off && onClick()}
        >
          <Corners />
        </button>
      </Tip>
    </div>
  )
}

/** The way back, in full screen: the same button, in the same corner. */
export function ExitFullScreen({ onClick }: { onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  // In, the focus lands here (C4). Ringed only if full screen was opened from the keyboard (:focus-visible's call).
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <div className="stage-tools fs-tools">
      <button
        ref={ref}
        type="button"
        className="st-button"
        aria-label="Exit full screen"
        // Not a click on the film (which plays and pauses).
        onPointerDown={(e) => e.stopPropagation()}
        // Space plays and pauses (Preview's keys), so it doesn't press the button too.
        onKeyUp={(e) => e.code === 'Space' && e.preventDefault()}
        onClick={onClick}
      >
        <Corners inward />
      </button>
    </div>
  )
}

/** Lucide's maximize and minimize (ISC licence, lucide.dev), drawn 16 with a 1 px line, as Zoom's magnifiers. */
function Corners({ inward, ...props }: { inward?: boolean } & Omit<SVGProps<SVGSVGElement>, 'children'>) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {inward ? (
        <>
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </>
      ) : (
        <>
          <path d="M8 3H5a2 2 0 0 0-2 2v3" />
          <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
          <path d="M3 16v3a2 2 0 0 0 2 2h3" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        </>
      )}
    </svg>
  )
}
