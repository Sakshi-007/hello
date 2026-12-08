import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/*
  shadcn's Button, in the Figma's two kinds ("Final final handoff"):
  - default: the main button. Ink, white Semibold 13, 36 tall, corners 4, its icon 6 before the words (Export).
  - quiet: a header action. No fill, Medium 12 in #404040, its 14 px icon 4 before the words (Reset, Replace).
  And icon, a 24 square for a lone icon (the top bar's back, a sheet's close).
  Hover and press aren't drawn in the Figma: the main button dims a little (shadcn's own), the quiet one darkens
  to ink.
*/
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded whitespace-nowrap transition-colors focus-visible:outline-hidden select-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "h-9 gap-1.5 bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/85",
        quiet:
          "h-6 gap-1 text-xs font-medium text-quiet hover:text-foreground",
        icon: "size-6 text-muted-foreground hover:text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
