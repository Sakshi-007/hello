import type { SVGProps } from 'react'
import { Tip } from './designme'

/**
 * Zoom (N24, her ask, Tue 8 Dec): zoom out and zoom in, in the stage's top right with Undo and Redo (stage-tools.css;
 * her second note: right of the player they moved away from the pointer as the film grew). A magnifier with a "−" or
 * a "+", as zooming reads in most tools, where a bare "+" and "−" read as add and take away. They only scale the film
 * up from today's size and back; the stage (Preview.tsx) does the rest.
 * Closed here, as the size switch's "+" does: at an end the button greys to 30% with no hover, and its tooltip says why.
 */
export function Zoom({
  canIn,
  canOut,
  off = false,
  onIn,
  onOut,
}: {
  canIn: boolean
  canOut: boolean
  /** While a video exports: the film isn't drawn, so it can't be resized. */
  off?: boolean
  onIn: () => void
  onOut: () => void
}) {
  const button = (which: 'out' | 'in') => {
    const on = !off && (which === 'in' ? canIn : canOut)
    const label = which === 'in' ? 'Zoom in' : 'Zoom out'
    return (
      <Tip label={on || off ? label : which === 'in' ? 'As big as it fits' : 'As small as it goes'} side="bottom">
        <button
          type="button"
          className="st-button"
          aria-label={label}
          aria-disabled={!on || undefined}
          onClick={() => on && (which === 'in' ? onIn() : onOut())}
        >
          <Magnifier plus={which === 'in'} />
        </button>
      </Tip>
    )
  }
  return (
    <div role="group" aria-label="Zoom">
      {button('out')}
      {button('in')}
    </div>
  )
}

/** Lucide's zoom-out and zoom-in (ISC licence, lucide.dev), drawn 16 with a 1 px line, as Undo's arrows. */
function Magnifier({ plus, ...props }: { plus?: boolean } & Omit<SVGProps<SVGSVGElement>, 'children'>) {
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
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
      <path d="M8 11h6" />
      {plus && <path d="M11 8v6" />}
    </svg>
  )
}
