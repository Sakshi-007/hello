import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Toggle as TogglePrimitive } from "radix-ui"

/*
  shadcn's Toggle, as the Figma's choices on a grey track (Style cards, Sticker style, and later the extra
  stickers and cursor colours): no fill until it's picked, then white with corners 3 (the track's 4, less its
  padding's worth), its name Medium ink; not picked, the name is Regular grey. No shadow, unlike the size switch.
  Sizes:
  - tile: the Sticker style tiles (188:1906), 76 tall, a 40 px picture over a 12 px name, 4 apart.
  - card: the Style cards (188:1474), 138 wide, a 138 × 78 picture over a 32 name row.
  Hover isn't in the Figma: the name darkens to ink, as on the size switch.
*/
const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center rounded-[3px] whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-background data-[state=on]:font-medium data-[state=on]:text-foreground [&_img]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      size: {
        default: "h-7 px-3 text-sm",
        tile: "h-[76px] min-w-0 flex-1 flex-col gap-1 px-1 py-2 text-xs",
        card: "w-[138px] flex-col overflow-hidden text-sm",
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

export { Toggle, toggleVariants }
