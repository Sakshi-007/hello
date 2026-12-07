import { useState } from 'react'
import { cn } from 'cn'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Scene } from '../lib/render'
import { SegmentedControl } from '../tool/designme'
import { FilmLoop } from '../tool/FilmLoop'
import { Star } from '../tool/icons'
import { RAIL, type Card, type Tab } from './cards'
import { TABS } from './words'

/** A card's picture: the Figma's 280 × 158. */
const PIC_W = 280
const PIC_H = 158

/**
 * The rail (V3; rails of 216:1165, 216:1206, 216:1268, 228:1213): 320 wide, docked on the right. The two tabs, a
 * hairline, then the tab's cards, the body scrolling under the tabs.
 *
 * The cards are the editor's Style cards (Panel.tsx StyleGroup), stacked and bigger: shadcn's ToggleGroup items on
 * the grey track, the picked one white with its name Medium ink, a picture over a 32 px name row. A film's picture is
 * its loop (FilmLoop), resting on a still and playing only under the pointer (her note on the Style cards, 7 Dec).
 * Selected has one group with no header (16 above it); Behind the scenes has three, each under a 48 px header, a
 * hairline between them.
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
      <div className="shrink-0 px-4 py-3">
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
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <ToggleGroup
          // The tab's cards as one group, so the arrows move through every card. Its own track is off: each group of
          // cards below sits on a track of its own.
          key={tab}
          type="single"
          size="card"
          orientation="vertical"
          value={picked}
          onValueChange={(v) => v && onPick(v)}
          aria-label={TABS[tab]}
          className="w-full flex-col items-stretch gap-0 rounded-none bg-transparent p-0"
        >
          {RAIL[tab].map((group, i) => (
            <div
              key={group.id}
              role={group.header ? 'group' : undefined}
              aria-label={group.header}
              className={cn('px-4 pb-6', i > 0 && 'border-t', !group.header && 'pt-4')}
            >
              {group.header && <div className="flex h-12 items-center text-sm font-semibold">{group.header}</div>}
              <div className="flex flex-col gap-1 rounded bg-field p-1">
                {group.cards.map((card) => (
                  <ToggleGroupItem
                    key={card.id}
                    value={card.id}
                    aria-label={card.name}
                    className="w-[280px]"
                    // A hover: a touch has none, so a tap only picks.
                    onPointerEnter={(e) => e.pointerType !== 'touch' && setHovered(card.id)}
                    onPointerLeave={() => setHovered((h) => (h === card.id ? null : h))}
                  >
                    <Picture card={card} sceneOf={sceneOf} playing={hovered === card.id} />
                    <span className="flex h-8 items-center gap-2">
                      {card.name}
                      {card.kind === 'film' && card.badge && (
                        <span className="grid size-4 place-items-center rounded bg-primary text-primary-foreground">
                          <Star />
                        </span>
                      )}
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
        className="block rounded-[3px] object-cover"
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
