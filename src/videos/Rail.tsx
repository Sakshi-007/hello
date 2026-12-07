import { useState } from 'react'
import { cn } from 'cn'
import { CardFace, CardGroup } from '@/components/ui/card-pick'
import { ToggleGroupItem } from '@/components/ui/toggle-group'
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
 * The picked card's blue sheet and the lift under the pointer (her idea, 7 Dec; her values from the card lab, 7 Dec
 * night, the lab was 5c20245) are card-pick.tsx's, CardGroup and CardFace, shared with the tool's Style cards, so
 * the values live there only. The rail's own part: when the pick was on the other tab, the sheet comes in from that
 * tab's side (on Selected from the right, Behind the scenes' side; on Behind the scenes from the left). Opening a
 * tab, it's already in place.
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
        <CardGroup
          // The tab's cards as one group, so the arrows move through every card. Its own track is off: rail A's cards
          // sit on none. A new tab is a new list: the sheet starts in place.
          key={tab}
          orientation="vertical"
          value={picked}
          onValueChange={(v) => v && onPick(v)}
          aria-label={TABS[tab]}
          enterFrom={tab === 'selected' ? 'right' : 'left'}
          className="w-full flex-col items-stretch gap-0 rounded-none bg-transparent p-0"
        >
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
                    <CardFace>
                      <Picture card={card} sceneOf={sceneOf} playing={hovered === card.id} />
                      <NameBar card={card} />
                    </CardFace>
                  </ToggleGroupItem>
                ))}
              </div>
            </div>
          ))}
        </CardGroup>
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
