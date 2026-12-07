"use client"

import * as React from "react"
import { cn } from "cn"
import { Slider as SliderPrimitive } from "radix-ui"

/*
  shadcn's Slider as the Figma's Size slider (188:1517): 32 tall, a 4 px #e5e5e5 track with round ends, the filled
  part ink, a 16 px ink knob. While it's dragged the knob grows a halo (28 across, ink at 10%); the same halo shows
  when it has the keyboard's focus. No hover in the Figma, so none here.
  `held` (T8): the owner says when it's being dragged, so the halo can go while the pointer is still down (play
  pressed mid-drag hides it); without it, the halo shows while the knob is pressed.
  Its name and spoken value (aria-label, aria-valuetext) go on the knob, the part a screen reader lands on (T7).
*/
function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  "aria-label": label,
  "aria-valuetext": valueText,
  held,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & { held?: boolean }) {
  const _values = React.useMemo(
    () =>
      Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max],
    [value, defaultValue, min, max]
  )

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      data-held={held ? "" : undefined}
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "group/slider relative flex h-8 w-full touch-none items-center select-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1 w-full grow overflow-hidden rounded-full bg-check-off"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="absolute h-full bg-primary select-none"
        />
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          aria-label={label}
          aria-valuetext={valueText}
          className={cn(
            "block size-4 shrink-0 rounded-full bg-primary ring-foreground/10 transition-[box-shadow] select-none focus-visible:ring-[6px] focus-visible:outline-hidden group-data-held/slider:ring-[6px] disabled:pointer-events-none",
            held === undefined && "active:ring-[6px]"
          )}
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
