import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Scene } from '../lib/render'
import { SegmentedControl } from '../tool/designme'
import { FilmLoop } from '../tool/FilmLoop'
import { Star } from '../tool/icons'
import { RAIL, type Card, type Tab } from './cards'
import { TABS } from './words'

/** A card's picture: rail A's 288 × 162 (280:1477). */
const PIC_W = 288
const PIC_H = 162

/**
 * A card in rail A's look (280:1476, 280:1483), over the Toggle's `card` size: 288 wide, corners 4, no track. The name
 * is 14 on 20: Regular grey, ink on hover, Medium ink once picked (the Toggle's own). The film's canvas loses its own
 * 3 px corners, so the picture meets the bar square and only the card's corners round.
 *
 * The button itself stays put and unclipped: what rises on hover is its face (Face), clipped to the corners, so the
 * pointer never slips off a card as it lifts and the lift's shadow is never cut.
 */
const CARD =
  'w-[288px] overflow-visible rounded text-[14px]/5 [&_canvas]:rounded-none data-[state=on]:bg-transparent'

/**
 * The picked card's sheet (her idea, 7 Dec): a blue sheet behind the picked card, 6 wider than it all round, corners
 * 10 (the card's 4, plus the 6), in tldraw's own selection blue (the lab's kit, `selected`). Blue, not ink: ink is
 * everywhere on the page, the blue only here. When another card is picked, the sheet slides to it, behind the cards
 * in between; when the picked card is on this tab but the sheet isn't (the pick was on the other tab), it slides in
 * from the rail's right edge. Opening a tab, it's already in place.
 */
const SHEET_INSET = 6
const SHEET_BLUE = 'hsl(214, 84%, 56%)'

/**
 * The hover's lift (her idea, 7 Dec): the face rises 4 and takes tldraw's shadow-2 (the lab's kit, `shadow`), in
 * 200 ms on a strong ease-out. With reduced motion, the shadow without the rise.
 */
const FACE =
  'flex flex-col overflow-hidden rounded transition-[translate,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/toggle:-translate-y-1 group-hover/toggle:shadow-[0_0_2px_hsl(0_0%_0%/16%),0_2px_3px_hsl(0_0%_0%/24%),0_2px_6px_hsl(0_0%_0%/10%)] motion-reduce:group-hover/toggle:translate-y-0'

/**
 * The rail (V3, restyled as rail A: 280:1441 in the design session's final handoff, 280:1164): 320 wide, docked on the
 * right. The two tabs (an ink switch, 76 tall with its 16 around), a hairline, then the tab's cards, the body
 * scrolling under the tabs.
 *
 * The cards are the editor's Style cards (Panel.tsx StyleGroup), stacked and bigger, in the picked look main's Style
 * cards get next (handoff 1): no grey track, cards 16 apart, a 288 × 162 picture over a 44 px grey name bar. The
 * picked one sits on a blue sheet (Sheet), and a card under the pointer rises (FACE), both her idea (7 Dec), in place
 * of the ink bar the picked card had. A film's picture is its loop (FilmLoop), resting on a still
 * and playing only under the pointer (her note on the Style cards, 7 Dec). Selected has one group with no header (24
 * above it); Behind the scenes has three, each under V3's 48 px header, a hairline between them.
 *
 * Each tab's cards are one ToggleGroup, so the arrow keys move through all of them, group to group, and Tab leaves
 * the list. One card is picked across both tabs (`picked`): on the other tab, none shows as picked.
 */
export function Rail({
  tab,
  onTab,
  picked,
  onPick,
  sceneOf,
}: {
  tab: Tab
  onTab: (tab: Tab) => void
  picked: string
  onPick: (id: string) => void
  /** What each film card draws (the page's logo and name), or null while the logo is still being prepared. */
  sceneOf: ((filmId: string) => Scene) | null
}) {
  // Kept here, not on the page, so a pointer moving over the cards never re-renders the stage.
  const [hovered, setHovered] = useState<string | null>(null)
  const sheet = useSheet(tab, picked)

  return (
    <aside className="flex w-80 shrink-0 flex-col bg-background" aria-label="Videos">
      <div className="shrink-0 p-4">
        <SegmentedControl
          id="vid-rail"
          className="vid-tabs"
          label="Videos"
          options={[
            { value: 'selected' as const, label: TABS.selected },
            { value: 'behind' as const, label: TABS.behind },
          ]}
          value={tab}
          onValueChange={onTab}
        />
      </div>
      <div className="h-px shrink-0 bg-border" />
      <div
        id="vid-rail-panel"
        role="tabpanel"
        aria-labelledby={`vid-rail-${tab}`}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      >
        <ToggleGroup
          // The tab's cards as one group, so the arrows move through every card. Its own track is off: rail A's cards
          // sit on none.
          key={tab}
          type="single"
          size="card"
          orientation="vertical"
          value={picked}
          onValueChange={(v) => v && onPick(v)}
          aria-label={TABS[tab]}
          ref={sheet.group}
          // isolate: the sheet sits under the cards, but over nothing outside the list.
          className="relative isolate w-full flex-col items-stretch gap-0 rounded-none bg-transparent p-0"
        >
          <span
            ref={sheet.sheet}
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 -z-10 opacity-0 motion-safe:transition-transform motion-safe:duration-[450ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ borderRadius: 4 + SHEET_INSET, background: SHEET_BLUE }}
          />
          {RAIL[tab].map((group, i) => (
            <div
              key={group.id}
              role={group.header ? 'group' : undefined}
              aria-label={group.header}
              className={cn('px-4 pb-6', i > 0 && 'border-t', !group.header && 'pt-6')}
            >
              {group.header && <div className="flex h-12 items-center text-sm font-semibold">{group.header}</div>}
              <div className="flex flex-col gap-4">
                {group.cards.map((card) => (
                  <ToggleGroupItem
                    key={card.id}
                    value={card.id}
                    aria-label={card.name}
                    data-card={card.id}
                    className={CARD}
                    // A hover: a touch has none, so a tap only picks.
                    onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(card.id)}
                    onPointerLeave={() => setHovered((h) => (h === card.id ? null : h))}
                  >
                    <span className={FACE}>
                      <Picture card={card} sceneOf={sceneOf} playing={hovered === card.id} />
                      <NameBar card={card} />
                    </span>
                  </ToggleGroupItem>
                ))}
              </div>
            </div>
          ))}
        </ToggleGroup>
      </div>
    </aside>
  )
}

/**
 * The name under the picture, on a 44 px bar (280:1478, 280:1485), #f2f2f2, picked or not: the blue sheet says which
 * is picked now. Recommended's star badge (16 square, corners 4) is ink with a white star.
 */
function NameBar({ card }: { card: Card }) {
  return (
    <span className="flex h-11 w-full items-center justify-center gap-1.5 bg-field">
      {card.name}
      {card.kind === 'film' && card.badge && (
        <span className="grid size-4 place-items-center rounded bg-primary text-primary-foreground">
          <Star />
        </span>
      )}
    </span>
  )
}

function Picture({
  card,
  sceneOf,
  playing,
}: {
  card: Card
  sceneOf: ((filmId: string) => Scene) | null
  playing: boolean
}) {
  if (card.kind === 'sheet') {
    return (
      <img
        src={card.picture}
        alt=""
        width={PIC_W}
        height={PIC_H}
        draggable={false}
        decoding="async"
        className="block object-cover"
        style={{ width: PIC_W, height: PIC_H }}
      />
    )
  }
  if (!sceneOf) return <span className="block" style={{ width: PIC_W, height: PIC_H }} />
  return (
    <FilmLoop
      scene={sceneOf(card.film.id)}
      film={card.film}
      from={card.from}
      crop={card.crop}
      width={PIC_W}
      height={PIC_H}
      playing={playing}
    />
  )
}

/**
 * Puts the sheet (SHEET_INSET, SHEET_BLUE) behind the picked card, measured from the list, so it scrolls with the
 * cards. A new pick on the same tab moves it with the sheet's CSS transition (interruptible: a quick second pick
 * turns it mid-way); a pick from the other tab brings it in from the right; opening a tab, or the list changing size,
 * puts it in place with no motion. No card picked on this tab: no sheet.
 */
function useSheet(tab: Tab, picked: string) {
  const group = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLSpanElement>(null)
  // What the sheet was last placed for: a new tab means the list just opened, so no motion.
  const last = useRef<{ tab: Tab; shown: boolean } | null>(null)

  useLayoutEffect(() => {
    const list = group.current
    const el = sheet.current
    if (!list || !el) return

    const jump = (transform: string) => {
      el.style.transition = 'none'
      el.style.transform = transform
      void el.offsetWidth // commit it before the transition comes back
      el.style.transition = ''
    }
    const place = (moving: boolean) => {
      const card = list.querySelector<HTMLElement>(`[data-card="${CSS.escape(picked)}"]`)
      if (!card) {
        el.style.opacity = '0'
        return false
      }
      const l = list.getBoundingClientRect()
      const c = card.getBoundingClientRect()
      const x = c.left - l.left - SHEET_INSET
      const y = c.top - l.top - SHEET_INSET
      el.style.width = `${c.width + 2 * SHEET_INSET}px`
      el.style.height = `${c.height + 2 * SHEET_INSET}px`
      const to = `translate(${x}px, ${y}px)`
      if (!moving) jump(to)
      else {
        // In from the right, past the rail's edge (the panel clips it), unless it's already on a card here.
        if (!last.current?.shown) jump(`translate(${l.width}px, ${y}px)`)
        el.style.transform = to
      }
      el.style.opacity = '1'
      return true
    }

    const moving = last.current?.tab === tab
    last.current = { tab, shown: place(moving) }

    // The list's size changing (the fonts arriving) moves the cards: follow them, with no motion. The observer's
    // first call, on observing, is the size it already has, and mustn't stop a slide just begun.
    let size = `${list.offsetWidth} ${list.offsetHeight}`
    const ro = new ResizeObserver(() => {
      const now = `${list.offsetWidth} ${list.offsetHeight}`
      if (now === size || !last.current) return
      size = now
      last.current.shown = place(false)
    })
    ro.observe(list)
    return () => ro.disconnect()
  }, [tab, picked])

  return { group, sheet }
}
