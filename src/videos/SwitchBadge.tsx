import { useId } from 'react'
import { Link } from 'react-router-dom'
import './switch-badge.css'

/**
 * The switcher badge (her ask, 8 Dec; her pick E, the sticker, in her dark red, from Figma 436:1346, reading 1): the
 * bottom left of the tool's Home, its editor and the Videos page, 20 in from the left and the bottom. It's the only way
 * between the take-home's two parts, the tool and its videos, so it says it leaves the part you're in.
 *
 * At rest it's the icon alone, tilted 4° like a sticker: play on the tool (the videos are where it goes), a pencil on
 * the videos (the tool). Under the pointer, or on a keyboard's focus, it straightens, lifts, opens to its words with a
 * "leaves" arrow, and a tip above it says what it does (her tip: 260 wide, two lines).
 *
 * Chunky (her word, 8 Dec): 40 tall, where Figma's was 34. Her icons are still to come ("not happy with the icon
 * details, but let's build it first").
 */

const SIDES = {
  tool: {
    to: '/videos',
    icon: 'play',
    label: 'see the videos',
    tip: 'Leaves the tool',
  },
  videos: {
    to: '/',
    icon: 'pencil',
    label: 'try the tool',
    tip: 'Opens the tool',
  },
} as const

const TIP_TEXT = 'Only here for this take-home: it switches between its two parts'

/** `on`: the part the badge sits on. It leads to the other one. */
export function SwitchBadge({ on }: { on: keyof typeof SIDES }) {
  const side = SIDES[on]
  const tipId = useId()
  return (
    <div className="switch-badge">
      <Link to={side.to} className="switch-badge-sticker" aria-describedby={tipId}>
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
        <span className="switch-badge-tip-title">{side.tip}</span>
        <span className="switch-badge-tip-text">{TIP_TEXT}</span>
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
