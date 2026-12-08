import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui'
import { cn } from 'cn'
import type { Material } from '../stickers/designs'
import { pickOf, type StickerPicks, type StickerSlot } from '../lib/sticker-slots'
import { ShelfSticker } from './Panel'
import { Swap } from './icons'

/*
 * Stickers on the film (N9c; the sticker handoff §3 and §5, Figma 347:1363 and 353:1169): Recommended's three stickers
 * that can change answer on the film itself, as tldraw's shapes answer on its canvas.
 *
 * - A **spot** over each sticker, its cut plus 6 all round, with the pointing hand. Paused on the grid (from the
 *   stickers' moment, 2.0 s, until the zoom), it's there; a click opens the sticker's shelf on the film (docked) and
 *   its row in the panel. The stage places the spots every frame where the film drew the stickers (option-d.ts
 *   takeSlotsDrawn), so they're out of React: it shows and hides them, and their badges, itself.
 * - A **badge** on each: 20, white, the swap mark, its centre 3 in from the cut's right and 4 down from its top. In
 *   over 200 ms from 0.6× (tool.css). Gone while the film plays, while any shelf is open, and while a sticker arrives.
 * - The **dock**: the open sticker's shelf, centred 8 above the film's bottom, in tldraw's toolbar look. A pick swaps
 *   the sticker with Pop + Press and the shelf stays (C2). It shuts on a click on the film, Esc, another sticker, or
 *   Play (the stage and the editor see to those).
 *
 * The sizes are the handoff's, on a 960 film; they stay the same on any film, as tldraw's toolbar does.
 */

/** How far round a sticker's cut its spot answers, px. */
export const SPOT_PAD = 6

/** The spots, one per slot, for the stage to place. Each starts hidden; `onSpot` hands the stage its element. */
export function StickerSpots({
  slots,
  picks,
  open,
  docked,
  dockId,
  onOpen,
  onSpot,
}: {
  slots: StickerSlot[]
  picks: StickerPicks | undefined
  /** The slot whose row is open (in the panel, or docked here), or null. */
  open: string | null
  /** Its shelf is docked on the film (opened from it), not only open in the panel. */
  docked: boolean
  dockId: string
  /** A spot was clicked: its slot, or null when it's the one already docked (a second click shuts it). */
  onOpen: (slot: string | null) => void
  onSpot: (slot: string, el: HTMLButtonElement | null) => void
}) {
  return slots.map((slot) => {
    const on = docked && open === slot.id
    return (
      <button
        key={slot.id}
        ref={(el) => onSpot(slot.id, el)}
        type="button"
        // Shown, placed and its badge shown by the stage, every frame (never re-set by React: it stays true here).
        hidden
        data-sticker-spot={slot.id}
        aria-label={`${slot.place}: ${pickOf(slot, picks)?.name ?? 'None'}`}
        aria-expanded={on}
        aria-controls={on ? dockId : undefined}
        className="absolute cursor-pointer rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        // Not the film's own click (play and pause) underneath.
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => onOpen(on ? null : slot.id)}
      >
        {/* Its centre 3 in from the cut's right and 4 down from its top: the spot is the cut plus 6 all round. */}
        <span
          data-badge
          hidden
          className="sticker-badge pointer-events-none absolute top-0 -right-px grid size-5 place-items-center rounded-full bg-white text-foreground shadow-[0_1px_4px_rgb(0_0_0/0.3)]"
        >
          <Swap />
        </span>
      </button>
    )
  })
}

/** The open sticker's shelf, docked at the film's bottom (F3e): 40 tall items on the tile's colour, pictures 40 wide,
 * word stickers 64; under the pointer a 2 px ring, ink at 20%; the pick, 2 px of ink. One pick, so a radio group. */
export function StickerDock({
  id,
  slot,
  picks,
  material,
  onPick,
}: {
  id: string
  slot: StickerSlot
  picks: StickerPicks | undefined
  material: Material
  onPick: (slot: string, item: string) => void
}) {
  const pick = pickOf(slot, picks)
  const word = slot.kind === 'word'
  return (
    <ToggleGroupPrimitive.Root
      id={id}
      type="single"
      value={pick?.id ?? ''}
      onValueChange={(v) => v && onPick(slot.id, v)}
      aria-label={`${slot.place}: ${slot.shelf.length} to pick from`}
      className="sticker-dock absolute bottom-2 left-1/2 flex gap-1 rounded-[11px] bg-white p-1 shadow-[0_1px_3px_rgb(0_0_0/0.12),0_2px_8px_rgb(0_0_0/0.16)]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {slot.shelf.map((it) => (
        <ToggleGroupPrimitive.Item
          key={it.id}
          value={it.id}
          aria-label={it.name}
          className={cn(
            'grid h-10 place-items-center rounded-[9px] transition-shadow duration-150 focus-visible:outline-hidden hover:shadow-[inset_0_0_0_2px_rgb(10_10_10/0.2)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=on]:shadow-[inset_0_0_0_2px_var(--foreground)]',
            word ? 'w-16' : 'w-10',
          )}
          style={{ background: slot.tile }}
        >
          {/* The Figma's pictures are 26.4 square in the 40 (347:1384); word stickers fit 56 × 32 (her live page). */}
          <ShelfSticker
            item={it}
            material={material}
            w={word ? 62 : 38}
            h={38}
            fitW={word ? 56 : 26.4}
            fitH={word ? 32 : 26.4}
          />
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  )
}
