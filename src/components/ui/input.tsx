import * as React from "react"
import { cn } from "cn"

/*
  shadcn's Input as the Figma's field: no stroke, a #f2f2f2 fill, 36 tall, 12 in, Regular 13 ink, corners 4.
  Focused, the fill darkens to #e6e6e6 and the caret shows (ink). That darker fill is its only focus mark.
*/
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded bg-field px-3 text-sm text-foreground caret-foreground transition-colors focus-visible:outline-hidden placeholder:text-field-label focus:bg-field-focus disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
