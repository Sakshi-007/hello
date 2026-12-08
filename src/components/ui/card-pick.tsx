import * as React from "react"
import { cn } from "cn"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { reducedMotion } from "@/tool/glide"

/*
  The picked card and the card under the pointer, one look for every row of cards: the Videos rail's (her idea, 7 Dec;
  her values from the card lab, 7 Dec night, 027640b) and, since 7 Dec late night, the tool's Style cards too, where
  the sheet takes over from the picked card's ink name bar. Both draw their cards with these, so the values live here
  only.

  - CardGroup: a ToggleGroup of cards (size "card") with a sheet behind the picked one: tldraw's selection blue
    #3182ed at 35% over the white, 6 past the card on every side, its corners the card's own plus 6 (10 round the
    rail's and the Style cards' 4). When another card is picked it slides there, behind the cards in between, in
    450 ms "in and out"; with reduced motion it jumps. Opening the list, it's already in place.
  - CardFace: what rises under the pointer. The card's button stays put and unclipped; its face, clipped to the
    corners, rises 4 and takes tldraw's shadow-2 in 200 ms on a strong ease-out, so the pointer never slips off a card
    as it lifts and the shadow is never cut. Only where the pointer can hover (Tailwind's hover is); with reduced
    motion, the shadow without the rise.
*/

const SHEET_INSET = 6
const SHEET_COLOUR = "color-mix(in srgb, #3182ed 35%, transparent)"
const SHEET_MOTION = "transform 450ms cubic-bezier(0.77, 0, 0.175, 1)"

type SingleGroupProps = Extract<React.ComponentProps<typeof ToggleGroup>, { type: "single" }>

/**
 * `enterFrom`: where the sheet comes in from when the pick arrives from somewhere this list doesn't show (the rail's
 * other tab, from the left or right; another of its groups, from above or below: a pick there leaves this list with no
 * card picked). Without it, the sheet just appears in place.
 * Remount the group (a `key`) when it's a different list, so it opens with the sheet in place.
 */
function CardGroup({
  value,
  enterFrom,
  className,
  children,
  ...props
}: Omit<SingleGroupProps, "type" | "size" | "value" | "ref"> & {
  value: string
  enterFrom?: "left" | "right" | "top" | "bottom"
}) {
  const group = React.useRef<HTMLDivElement>(null)
  const sheet = React.useRef<HTMLSpanElement>(null)
  // Whether the sheet showed when last placed; null until the list's first placing (no motion then).
  const shown = React.useRef<boolean | null>(null)

  const place = React.useRef<(moving: boolean) => boolean>(() => false)
  place.current = (moving: boolean) => {
    const list = group.current
    const el = sheet.current
    if (!list || !el) return false
    const card = list.querySelector<HTMLElement>('[data-slot="toggle-group-item"][data-state="on"]')
    if (!card) {
      el.style.opacity = "0"
      return false
    }
    const l = list.getBoundingClientRect()
    const c = card.getBoundingClientRect()
    const w = c.width + 2 * SHEET_INSET
    const h = c.height + 2 * SHEET_INSET
    const x = c.left - l.left - SHEET_INSET
    const y = c.top - l.top - SHEET_INSET
    el.style.width = `${w}px`
    el.style.height = `${h}px`
    el.style.borderRadius = `${parseFloat(getComputedStyle(card).borderTopLeftRadius) + SHEET_INSET}px`
    const jump = (dx: number, dy = y) => {
      el.style.transition = "none"
      el.style.transform = `translate(${dx}px, ${dy}px)`
      void el.offsetWidth // commit it before the motion comes back
    }
    const wasShown = shown.current === true
    // In from its side, past the list's edge (whatever holds the list clips it).
    if (moving && !wasShown && enterFrom) {
      if (enterFrom === "top") jump(x, -h)
      else if (enterFrom === "bottom") jump(x, l.height)
      else jump(enterFrom === "right" ? l.width : -w)
    }
    else if (!moving || !wasShown) jump(x)
    el.style.transition = reducedMotion() ? "none" : SHEET_MOTION
    el.style.transform = `translate(${x}px, ${y}px)`
    el.style.opacity = "1"
    return true
  }

  // A new pick slides the sheet there (a CSS transition, so a quick second pick turns it mid-way).
  React.useLayoutEffect(() => {
    shown.current = place.current(shown.current !== null)
  }, [value])

  // The list's size changing (the fonts arriving) moves the cards: follow them, with no motion. The observer's first
  // call, on observing, is the size it already has, and mustn't stop a slide just begun.
  React.useLayoutEffect(() => {
    const list = group.current
    if (!list) return
    let size = `${list.offsetWidth} ${list.offsetHeight}`
    const ro = new ResizeObserver(() => {
      const now = `${list.offsetWidth} ${list.offsetHeight}`
      if (now === size || shown.current === null) return
      size = now
      shown.current = place.current(false)
    })
    ro.observe(list)
    return () => ro.disconnect()
  }, [])

  return (
    <ToggleGroup
      type="single"
      size="card"
      value={value}
      ref={group}
      // isolate: the sheet sits under the cards, but over nothing outside the list.
      className={cn("relative isolate", className)}
      {...props}
    >
      <span
        ref={sheet}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 -z-10 opacity-0"
        style={{ background: SHEET_COLOUR }}
      />
      {children}
    </ToggleGroup>
  )
}

/** A card's face: everything the card shows, picture over name, clipped to its corners; it lifts under the pointer. */
function CardFace({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="card-face"
      className={cn(
        "flex flex-col overflow-hidden rounded transition-[translate,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/toggle:shadow-[0_0_2px_hsl(0_0%_0%/16%),0_2px_3px_hsl(0_0%_0%/24%),0_2px_6px_hsl(0_0%_0%/10%)] motion-safe:group-hover/toggle:-translate-y-[4px]",
        className
      )}
      {...props}
    />
  )
}

export { CardFace, CardGroup }
