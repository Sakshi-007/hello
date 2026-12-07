import { useSyncExternalStore } from 'react'
import { ToolScope } from '../tool/ToolScope'
import { DESKTOP_ONLY } from './words'

/**
 * The Videos page is for desktop only (her answer to question 4, 7 Dec): under a desktop window it shows her message
 * instead, and nothing of the page runs (no films drawing behind it). Her words, in words.ts: the first sentence as a
 * title, the rest as its text, in the page's own type (a film's title over its text: Semibold 16 on 24, Regular 13
 * on 20), centred on the stage's grey. "here" links to her Google Drive of videos once she shares it.
 *
 * Desktop starts at 1024 wide (Claude's call: under it are tablets and phones; at 1024 the stage is 704 wide and the
 * page still holds together).
 */

export const DESKTOP_MIN_W = 1024

const QUERY = `(min-width: ${DESKTOP_MIN_W}px)`

/** Whether the window is desktop-wide, kept up to date as it's resized. */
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

export function DesktopOnly() {
  const { title, text, link, href } = DESKTOP_ONLY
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
            .
          </p>
        </div>
      </main>
    </ToolScope>
  )
}
