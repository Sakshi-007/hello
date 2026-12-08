import * as React from "react"
import { cn } from "cn"
import { Accordion as AccordionPrimitive } from "radix-ui"

import { ChevronDown, ChevronUp } from "@/tool/icons"
import { MiddleCut } from "@/tool/MiddleCut"

/*
  shadcn's Accordion as the panel's groups ("Final final handoff"): one open at a time, a 1 px #ebebeb line
  between groups, edge to edge, and 16 in at the sides.
  - The header row is 48: the group's name (Semibold 13, ink), then, while shut, its value (Regular 13, grey) on
    one 160 column, 8 before the chevron, cut in the middle when it's longer (188:2047). While open, the value goes
    and any actions (Reset) sit 12 before it.
  - The whole row opens and shuts the group; the actions sit on top of it and stay their own buttons.
  - Open: 8 from the header to the first control, 24 under the last.
  - The body clips while it opens, so it reaches out to the panel's edges (-mx-4, px-4): a focus ring 2 out (the
    Logo tile, 280:1164) shows whole instead of being cut at the sides.
  The opening's motion isn't in the Figma: shadcn's own for now, options for her later (plan, T14).
*/

function Accordion({
  className,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("flex w-full flex-col", className)}
      {...props}
    />
  )
}

function AccordionItem({
  className,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("px-4 not-last:border-b", className)}
      {...props}
    />
  )
}

function AccordionTrigger({
  className,
  children,
  value,
  cut = "middle",
  actions,
  ...props
}: Omit<React.ComponentProps<typeof AccordionPrimitive.Trigger>, "value"> & {
  /** What the group is set to, shown while it's shut, cut in the middle to fit ("deutsche-t…o-mono.svg"). */
  value?: string
  /**
   * Where `value` is cut: in the middle for a file name, whose end is its type; at the end for a list, so it reads
   * from its start ("Aleksandra Kowalczyk, Maxi…"; cut in the middle, a name in it vanished: C2 break-ui, finding 4).
   */
  cut?: "middle" | "end"
  /** Buttons shown while it's open, before the chevron (Reset). */
  actions?: React.ReactNode
}) {
  return (
    <AccordionPrimitive.Header className="group/accordion-header relative flex h-12 items-center gap-2">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 self-stretch text-left text-sm font-semibold text-foreground focus-visible:outline-hidden after:absolute after:inset-0 after:rounded focus-visible:after:ring-2 focus-visible:after:ring-ring disabled:pointer-events-none disabled:opacity-50",
          className
        )}
        {...props}
      >
        <span className="min-w-0 flex-1 truncate">{children}</span>
        {value != null &&
          (cut === "end" ? (
            <span className="w-40 shrink-0 truncate font-normal text-muted-foreground group-data-[state=open]/accordion-header:hidden">
              {value}
            </span>
          ) : (
            <MiddleCut
              text={value}
              className="w-40 shrink-0 font-normal text-muted-foreground group-data-[state=open]/accordion-header:hidden"
            />
          ))}
      </AccordionPrimitive.Trigger>
      {actions != null && (
        <div className="relative z-10 mr-1 hidden items-center group-data-[state=open]/accordion-header:flex">
          {actions}
        </div>
      )}
      <ChevronDown className="pointer-events-none shrink-0 text-muted-foreground group-data-[state=open]/accordion-header:hidden" />
      <ChevronUp className="pointer-events-none hidden shrink-0 text-muted-foreground group-data-[state=open]/accordion-header:block" />
    </AccordionPrimitive.Header>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="-mx-4 overflow-hidden px-4 data-open:animate-accordion-down data-closed:animate-accordion-up motion-reduce:animate-none!"
      {...props}
    >
      <div className={cn("flex flex-col gap-6 pt-2 pb-6", className)}>
        {children}
      </div>
    </AccordionPrimitive.Content>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
