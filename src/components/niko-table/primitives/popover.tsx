/**
 * Niko Table's popover primitive: the members of the shadcn `popover` Niko Table
 * uses, re-exported under the same names. Niko Table imports overlays from
 * here, never from `@/components/ui/popover` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  Popover,
  PopoverContent,
  PopoverTrigger as RadixPopoverTrigger,
} from "@/components/ui/popover"

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 */
function PopoverTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixPopoverTrigger>, "asChild"> & {
  render?: React.ReactElement
}) {
  if (!render)
    return <RadixPopoverTrigger {...props}>{children}</RadixPopoverTrigger>
  return (
    <RadixPopoverTrigger asChild {...props}>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixPopoverTrigger>
  )
}

export { Popover, PopoverContent, PopoverTrigger }
