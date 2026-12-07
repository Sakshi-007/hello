import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

/*
  shadcn's Alert as the Figma's one warning ("We removed the background…", 188:1509): an amber fill (#fdf1dc), no
  stroke, corners 4, 12 above and below, 10 at the sides; its 16 px icon (#c96a00) 8 before the words, Regular 12
  on 16 in #6b3f00.
*/
const alertVariants = cva(
  "group/alert relative grid w-full rounded px-2.5 py-3 text-left text-xs has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2",
  {
    variants: {
      variant: {
        warning: "bg-warning text-warning-foreground *:[svg]:text-warning-icon",
      },
    },
    defaultVariants: {
      variant: "warning",
    },
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-medium group-has-[>svg]/alert:col-start-2", className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn("group-has-[>svg]/alert:col-start-2", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription }
