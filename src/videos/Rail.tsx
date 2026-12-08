import { useState } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { CardFace, CardGroup } from '@/components/ui/card-pick'
import { ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Scene } from '../lib/render'
import { SegmentedControl } from '../tool/designme'
import { FilmLoop } from '../tool/FilmLoop'
import { Star } from '../tool/icons'
import { groupOf, RAIL, tabOf, type Card, type Tab } from './cards'
import { TABS } from './words'

/** A card's picture: rail A's 288 × 162 (280:1477). */
const PIC_W = 288
const PIC_H = 162

/**
 * A card in rail A's look (280:1476, 280:1483), over the Toggle's `card` size: 288 wide, corners 4, no track. The name
 * is 14 on 20: Regular grey, ink on hover, Medium ink once picked (the Toggle's own). The film's canvas loses its own
 * 3 px corners, so the picture meets the bar square and only the card's corners round.
 *
 * The picked card's blue sheet and the lift under the pointer (her idea, 7 Dec; her values from the card lab, 7 Dec
 * night, the lab was 5c20245) are card-pick.tsx's, CardGroup and CardFace, shared with the tool's Style cards, so
 * the values live there only. The rail's own part: when the pick was on the other tab, the sheet comes in from that
 * tab's side (on Selected from the right, Behind the scenes' side; on Behind the scenes from the left); when it was in
 * another group of Behind the scenes, from that group's side, above or below (her note, 8 Dec: "it should slide from
 * the direction that it's coming from"). Opening a tab, it's already in place.
 */
const CARD = 'w-[288px] text-[14px]/5'

/**
 * The rail (V3, restyled as rail A: 280:1441 in the design session's final handoff, 280:1164): 320 wide, docked on the
 * right. The two tabs (an ink switch, 76 tall with its 16 around), a hairline, then the tab's cards, the body
 * scrolling under the tabs.
 *
 * The cards are the editor's Style cards (Panel.tsx StyleGroup), stacked and bigger, in the picked look main's Style
 * cards get next (handoff 1): no grey track, cards 16 apart, a 288 × 162 picture over a 44 px grey name bar. The
 * picked one sits on a blue sheet (CardGroup), and a card under the pointer rises (CardFace), both her idea (7 Dec), in place
 * of the ink bar the picked card had. A film's picture is its loop (FilmLoop), resting on a still
 * and playing only under the pointer (her note on the Style cards, 7 Dec). Selected has one group with no header (24
 * above it).
 *
 * Behind the scenes' three groups are an accordion (her call, 8 Dec: they have headings, and on a laptop the list ran
 * past the window's edge, hiding the Art direction card), in her order: What's next, Not chosen, Made on the way. It's
 * the editor's own (the panel's groups, components/ui/accordion.tsx): 48 px headers with their chevrons, a hairline
 * between, one open at a time, shadcn's opening; 8 from a header to its first card, 24 under the last. Each time the tab
 * opens, What's next is open (her call, 8 Dec), whatever was open before or wherever the pick is.
 *
 * Each group's cards are a ToggleGroup, so the arrow keys move through them and Tab goes on to the next header. One
 * card is picked across both tabs (`picked`): where it isn't shown (the other tab, or a shut group), none is. A pick
 * arriving from the other tab brings the sheet in from that tab's side; from another group, from above or below.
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
  // Behind the scenes' open group: What's next, each time the tab opens.
  const WHATS_NEXT = RAIL.behind[0].id
  const [open, setOpen] = useState(() => (tabOf(picked) === 'behind' ? groupOf(picked) : WHATS_NEXT))
  const [shownTab, setShownTab] = useState(tab)
  if (shownTab !== tab) {
    setShownTab(tab)
    if (tab === 'behind') setOpen(WHATS_NEXT)
  }
  // The pick before this one, for the sheet's way in: from the other tab, it slides in from that side.
  const [pick, setPick] = useState({ now: picked, before: picked })
  if (pick.now !== picked) setPick({ now: picked, before: pick.now })
  // Behind the scenes' groups, top to bottom, for a pick arriving from another group's side.
  const order = RAIL.behind.map((g) => g.id)
  const enterFrom = (side: Tab, group?: string) => {
    if (tabOf(pick.before) !== side) return side === 'selected' ? ('right' as const) : ('left' as const)
    const from = groupOf(pick.before)
    if (!group || !from || from === group) return undefined
    return order.indexOf(from) < order.indexOf(group) ? ('top' as const) : ('bottom' as const)
  }

  const cards = (list: Card[], label?: string, group?: string) => (
    <CardGroup
      orientation="vertical"
      value={picked}
      onValueChange={(v) => v && onPick(v)}
      aria-label={label}
      enterFrom={enterFrom(tab, group)}
      // Its own track is off: rail A's cards sit on none.
      className="w-full flex-col items-stretch gap-4 rounded-none bg-transparent p-0"
    >
      {list.map((card) => (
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
          <CardFace>
            <Picture card={card} sceneOf={sceneOf} playing={hovered === card.id} />
            <NameBar card={card} />
          </CardFace>
        </ToggleGroupItem>
      ))}
    </CardGroup>
  )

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
        // contain: scrolling past the list's end stops there, and doesn't bounce the page.
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain"
      >
        {tab === 'selected' ? (
          // A new tab is a new list (each remounts): the sheet starts in place.
          <div className="px-4 py-6">{cards(RAIL.selected[0].cards, TABS.selected)}</div>
        ) : (
          <Accordion type="single" collapsible value={open} onValueChange={setOpen}>
            {RAIL.behind.map((group) => (
              <AccordionItem key={group.id} value={group.id}>
                <AccordionTrigger>{group.header}</AccordionTrigger>
                {/* The group is named by its header (the content is a region labelled by it). */}
                <AccordionContent>{cards(group.cards, undefined, group.id)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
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
