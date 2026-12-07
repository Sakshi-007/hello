import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { getFontsVersion, measurerFor, middleCut, subscribeFonts } from './middle-cut'

/**
 * One line of text that fits its own box by losing its middle ("deutsche-t…o-mono.svg"): give it a width (the panel's
 * shut groups use the 160 column). The width is read from the box's CSS, so it's right even while the box is hidden
 * (an open group hides its value), and the cut is ready the moment the group shuts.
 *
 * Screen readers get the whole text; the cut one is only for the eye.
 */
export function MiddleCut({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const fonts = useSyncExternalStore(subscribeFonts, getFontsVersion)
  const [shown, setShown] = useState(text)
  useLayoutEffect(() => {
    const el = ref.current!
    setShown(middleCut(text, parseFloat(getComputedStyle(el).width), measurerFor(el)))
  }, [text, fonts])
  return (
    <span ref={ref} className={cn('overflow-hidden whitespace-nowrap', className)}>
      {shown === text ? (
        text
      ) : (
        <>
          <span aria-hidden="true">{shown}</span>
          <span className="sr-only">{text}</span>
        </>
      )}
    </span>
  )
}
