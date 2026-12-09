import { type ReactNode, useSyncExternalStore } from 'react'
import { ToolScope } from '../tool/ToolScope'
import { DESKTOP_ONLY } from './words'

/**
 * The whole site is for desktop only (her answer to question 4, 7 Dec; Home and the editor too, her ask, 9 Dec): on a
 * phone every page shows her message instead, and nothing of the page runs (no films drawing behind it). Her words, in words.ts: the first sentence as a title, the
 * rest as its text, in the page's own type (a film's title over its text: Semibold 16 on 24, Regular 13 on 20),
 * centred on the stage's grey. Her GitHub repository is a link, to read more about it.
 *
 * Who gets the message is decided by the device, not the window (her call, 8 Dec: the skills review found 200% zoom on
 * a laptop showed it, since a 1440 window zoomed in is 720 wide to the page):
 * - A computer, anything with a mouse or a trackpad, always gets the page. A window under 1024 wide, or a zoomed-in
 *   one, keeps the page at 1024 and scrolls sideways (VideosPage.tsx): cramped, but everything works.
 * - A touch-only device gets the page from 1024 wide (an iPad held sideways: her call, 7 Dec) and the message under
 *   it (a phone, an iPad held upright).
 *
 * 1024 (Claude's call, 7 Dec): the stage is 704 wide there and the page still holds together.
 */

export const PAGE_MIN_W = 1024

const QUERY = `(min-width: ${PAGE_MIN_W}px), (any-pointer: fine)`

/** Whether the page shows (not her message): kept up to date as the window is resized or a mouse comes and goes. */
export function useDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = matchMedia(QUERY)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => matchMedia(QUERY).matches,
  )
}

/** A page, or on a phone, her message in its place: Home and the editor (main.tsx); Videos has its own (VideosPage). */
export function DesktopPage({ children }: { children: ReactNode }) {
  return useDesktop() ? children : <DesktopOnly />
}

export function DesktopOnly() {
  const { title, text, link, href, after } = DESKTOP_ONLY
  return (
    <ToolScope>
      <main className="grid min-h-dvh place-items-center bg-stage px-6 py-10">
        <div className="max-w-[340px]">
          <h1 className="text-base leading-6 font-semibold">{title}</h1>
          <p className="mt-1 leading-5">
            {text}{' '}
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="rounded-[2px] underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {link}
              </a>
            ) : (
              link
            )}
            {after}.
          </p>
        </div>
      </main>
    </ToolScope>
  )
}
