/**
 * Niko Table's popover primitive: the members of the shadcn `popover` Niko Table
 * uses, re-exported under the same names. Niko Table imports overlays from
 * here, never from `@/components/ui/popover` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  Popover,
  PopoverContent as RadixPopoverContent,
  PopoverTrigger as RadixPopoverTrigger,
} from "@/components/ui/popover"

/**
 * Keeps the popup this far from the screen edge, as Base UI does by default.
 * Radix's default is 0: the popup sits flush against the edge, and one with a
 * fractional width spills a fraction of a pixel past it on a phone.
 */
const EDGE_MARGIN = 5

function PopoverContent({
  collisionPadding = EDGE_MARGIN,
  ...props
}: React.ComponentProps<typeof RadixPopoverContent>) {
  return <RadixPopoverContent collisionPadding={collisionPadding} {...props} />
}

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 * `asChild` (the old spelling) still passes straight through to Radix.
 */
function PopoverTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixPopoverTrigger>, "asChild"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  if (!render)
    return <RadixPopoverTrigger {...props}>{children}</RadixPopoverTrigger>
  return (
    <RadixPopoverTrigger {...props} asChild>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixPopoverTrigger>
  )
}

export { Popover, PopoverContent, PopoverTrigger }
