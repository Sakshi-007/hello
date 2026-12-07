import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Toggle as TogglePrimitive } from "radix-ui"

/*
  shadcn's Toggle, as the Figma's choices on a grey track (Sticker style, and later the extra stickers): no fill
  until it's picked, then white with corners 3 (the track's 4, less its padding's worth), its name Medium ink; not
  picked, the name is Regular grey. No shadow, unlike the size switch.
  Sizes:
  - tile: the Sticker style tiles (188:1906), 76 tall, a 40 px picture over a 12 px name, 4 apart.
  - card: the Style cards, with a look of their own (the design polish, 280:1374): no track, 140 × 111, corners 4,
    clipped, a 140 × 79 picture over a 32 name bar (ToggleCardName). The bar says which is picked, not the card.
  Hover isn't in the Figma: the name darkens to ink, as on the size switch.
*/
const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center rounded-[3px] whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-background data-[state=on]:font-medium data-[state=on]:text-foreground [&_img]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      size: {
        default: "h-7 px-3 text-sm",
        tile: "h-[76px] min-w-0 flex-1 flex-col gap-1 px-1 py-2 text-xs",
        card: "w-[140px] flex-col items-stretch overflow-hidden rounded text-sm data-[state=on]:bg-transparent",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

function Toggle({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ size, className }))}
      {...props}
    />
  )
}

/*
  A card's name bar (280:1374): 32 tall, the name centred. Not picked: #f2f2f2, the name Regular 13 #737373, ink on
  hover. Picked: ink, the name white, Medium 13 (the card's own weight). Its colours change in 150 ms, like the
  panel's other hovers.
*/
function ToggleCardName({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="toggle-card-name"
      className={cn(
        "flex h-8 items-center justify-center gap-1.5 bg-field text-muted-foreground transition-colors group-hover/toggle:text-foreground group-data-[state=on]/toggle:bg-primary group-data-[state=on]/toggle:text-primary-foreground",
        className
      )}
      {...props}
    />
  )
}

/*
  A card's badge (Recommended's star): 16 square, corners 4, a 10 star. Ink with a white star on the grey bar; on the
  picked card's ink bar it turns white, the star ink.
*/
function ToggleCardBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="toggle-card-badge"
      className={cn(
        "grid size-4 place-items-center rounded bg-primary text-primary-foreground transition-colors group-data-[state=on]/toggle:bg-primary-foreground group-data-[state=on]/toggle:text-primary",
        className
      )}
      {...props}
    />
  )
}

export { Toggle, ToggleCardBadge, ToggleCardName, toggleVariants }
