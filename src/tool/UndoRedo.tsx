import { useEffect, useState, type SVGProps } from 'react'
import { Tip } from './designme'
import './undo-redo.css'

/**
 * Undo and Redo (N13): two buttons and the keys, ⌘Z and ⇧⌘Z (Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y off a Mac). The history is
 * src/lib/history.ts.
 *
 * Not drawn in the Figma, so built in three places for her to pick, `?undo=` on a video's address (kept after):
 *   a · the top bar's right end, over the panel;
 *   b · the top bar, right of the video's name;
 *   c · on the stage, its top-left corner, in the "+"'s grey, as tldraw keeps them on its canvas.
 * Closed here (her system, as N14 did): nothing to undo greys the button to 30%, with no hover, and its tooltip says
 * so ("Nothing to undo"), as the "+" says "All sizes added"; the shortcut shows in the tooltip, as Pause's does.
 * In a text field ⌘Z stays the field's own (it takes back typing); the video's history is everywhere else. Nothing
 * happens while a dialog is up (the export).
 */

export type UndoPlace = 'a' | 'b' | 'c'
const KEY = 'hello.undoPlace'

/** Where the buttons go: `?undo=a|b|c` on the address, kept for next time. */
export function undoPlace(): UndoPlace {
  const asked = new URLSearchParams(location.search).get('undo')
  if (asked === 'a' || asked === 'b' || asked === 'c') {
    localStorage.setItem(KEY, asked)
    return asked
  }
  const kept = localStorage.getItem(KEY)
  return kept === 'b' || kept === 'c' ? kept : 'a'
}

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Lucide's undo-2 and redo-2 (ISC licence, lucide.dev), as the tool's other icons, drawn 16 with a 1 px line. */
function Arrow({ redo, ...props }: { redo?: boolean } & Omit<SVGProps<SVGSVGElement>, 'children'>) {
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
      {redo ? (
        <>
          <path d="m15 14 5-5-5-5" />
          <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
        </>
      ) : (
        <>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
        </>
      )}
    </svg>
  )
}

/** A text field's own ⌘Z: an input that takes typing, or a textarea. */
function isTyping(t: EventTarget | null) {
  if (t instanceof HTMLTextAreaElement) return true
  if (!(t instanceof HTMLInputElement)) return false
  return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color'].includes(t.type)
}

export function UndoRedo({
  place,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: {
  place: UndoPlace
  canUndo: boolean
  canRedo: boolean
  onUndo: () => boolean
  onRedo: () => boolean
}) {
  // What a screen reader hears: a change it can't see.
  const [said, setSaid] = useState('')
  const undo = () => onUndo() && setSaid('Undone')
  const redo = () => onRedo() && setSaid('Redone')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || isTyping(e.target)) return
      const mod = MAC ? e.metaKey : e.ctrlKey
      if (!mod) return
      const key = e.key.toLowerCase()
      const back = key === 'z' && !e.shiftKey
      const forward = (key === 'z' && e.shiftKey) || (!MAC && key === 'y')
      if (!back && !forward) return
      if (document.querySelector('[role="dialog"][data-state="open"]')) return
      e.preventDefault()
      if (back ? onUndo() : onRedo()) setSaid(back ? 'Undone' : 'Redone')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onUndo, onRedo])

  // The same word twice is read twice: cleared once it's been said.
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(''), 1000)
    return () => clearTimeout(t)
  }, [said])

  const mod = MAC ? '⌘' : 'Ctrl+'
  const button = (which: 'undo' | 'redo') => {
    const on = which === 'undo' ? canUndo : canRedo
    const label = which === 'undo' ? 'Undo' : 'Redo'
    return (
      <Tip
        label={on ? label : `Nothing to ${which}`}
        kbd={on ? (which === 'undo' ? `${mod}Z` : MAC ? '⇧⌘Z' : 'Ctrl+Y') : undefined}
        // below in every place: above, the stage's pair would cross into the top bar
        side="bottom"
      >
        <button
          type="button"
          className="ur-button"
          aria-label={label}
          aria-disabled={!on || undefined}
          onClick={() => (which === 'undo' ? undo() : redo())}
        >
          <Arrow redo={which === 'redo'} />
        </button>
      </Tip>
    )
  }

  return (
    <div className="undo-redo" data-place={place} role="group" aria-label="History">
      {button('undo')}
      {button('redo')}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </div>
  )
}
