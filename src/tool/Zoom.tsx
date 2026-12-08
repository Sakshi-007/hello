import { Tip } from './designme'
import { Minus, Plus } from './icons'
import './zoom.css'

/**
 * Zoom (N24, her ask, Tue 8 Dec): a "−" and a "+" hanging off the player's right, as the "+" hangs off the size
 * switch's. Undo's pair in shape (32 square, a 16 icon, 4 apart), in the "+"'s grey, the stage's own button. They only
 * scale the film up from today's size and back; the stage (Preview.tsx) does the rest.
 * Closed here, as the "+" does: at an end the button greys to 30% with no hover, and its tooltip says why.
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
      <Tip label={on || off ? label : which === 'in' ? 'As big as it fits' : 'As small as it goes'}>
        <button
          type="button"
          className="zoom-button"
          aria-label={label}
          aria-disabled={!on || undefined}
          onClick={() => on && (which === 'in' ? onIn() : onOut())}
        >
          {which === 'in' ? <Plus /> : <Minus />}
        </button>
      </Tip>
    )
  }
  return (
    <div className="zoom" role="group" aria-label="Zoom">
      {button('out')}
      {button('in')}
    </div>
  )
}
