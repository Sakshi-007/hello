import { useId, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import './switch-badge.css'

/**
 * The switcher badge (her ask, 8 Dec; her pick E, the sticker, in her dark red, from Figma 436:1346, reading 1): the
 * bottom left of the tool's Home, its editor and the Videos page, 20 in from the left and the bottom. It's the only way
 * between the take-home's two parts, the tool and its videos, so it says it leaves the part you're in.
 *
 * At rest it's the icon alone, tilted 4° like a sticker: play on the tool (the videos are where it goes), a pencil on
 * the videos (the tool). Under the pointer, or on a keyboard's focus, it straightens, lifts, opens to its words with a
 * "leaves" arrow, and a tip above it says what it does: one line of text, no title (her call, 8 Dec), 260 wide.
 *
 * Chunky (her word, 8 Dec): 40 tall, where Figma's was 34. Her icons are still to come ("not happy with the icon
 * details, but let's build it first").
 */

const SIDES = {
  tool: {
    to: '/videos',
    icon: 'play',
    label: 'see the videos',
  },
  videos: {
    to: '/',
    icon: 'pencil',
    label: 'try the tool',
  },
} as const

const TIP_TEXT = 'Only here for this take-home: it switches between its two parts'


/** `on`: the part the badge sits on. It leads to the other one. */
export function SwitchBadge({ on }: { on: keyof typeof SIDES }) {
  const side = SIDES[on]
  const tipId = useId()
  const navigate = useNavigate()

  // The way across is a heavy blur (her ask, 8 Dec): the page blurs away and the other part blurs in, through the
  // browser's view transition (switch-badge.css), marked on <html> so only this way across blurs. Started here, not by
  // the Link's own viewTransition, which only works under a data router (main.tsx has the plain BrowserRouter). A
  // click with a modifier (a new tab) or a browser without view transitions just goes.
  const go = (e: MouseEvent, to: string) => {
    if (!document.startViewTransition || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    const root = document.documentElement
    root.classList.add('switching')
    const t = document.startViewTransition(() => flushSync(() => navigate(to)))
    t.finished.finally(() => root.classList.remove('switching'))
  }
  return (
    <div className="switch-badge">
      <Link
        to={side.to}
        className="switch-badge-sticker"
        aria-describedby={tipId}
        onClick={(e) => go(e, side.to)}
      >
        {side.icon === 'play' ? <PlayIcon /> : <PencilIcon />}
        <span className="switch-badge-more">
          <span className="switch-badge-words">
            <span className="switch-badge-line">
              {side.label}
              <LeaveIcon />
            </span>
          </span>
        </span>
      </Link>
      <div id={tipId} role="tooltip" className="switch-badge-tip">
        {TIP_TEXT}
      </div>
    </div>
  )
}

// Figma 436:1348 / 436:1351 / the "leaves" arrow, drawn on a 16 (14) grid and shown at 18 (16).
function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0">
      <path d="M4.5 2.75L12.75 8L4.5 13.25V2.75Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0">
      <path d="M10.75 2.5L13.5 5.25L5.5 13.25H2.75V10.5L10.75 2.5Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M9 4.25L11.75 7" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  )
}

function LeaveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 14 14" fill="none" aria-hidden className="shrink-0">
      <path d="M6 2.25H2.25V11.75H11.75V8" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 2.25H11.75V5.5" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.75 2.25L6.75 7.25" stroke="currentColor" strokeWidth="1.17" strokeLinecap="round" />
    </svg>
  )
}
