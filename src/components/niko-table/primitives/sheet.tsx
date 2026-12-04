/**
 * Niko Table's sheet primitive: the members of the shadcn `sheet` Niko Table
 * uses, re-exported under the same names. Niko Table imports them from
 * here, never from `@/components/ui/sheet` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  Sheet,
  SheetClose as RadixSheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 */
function SheetClose({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixSheetClose>, "asChild"> & {
  render?: React.ReactElement
}) {
  if (!render) return <RadixSheetClose {...props}>{children}</RadixSheetClose>
  return (
    <RadixSheetClose asChild {...props}>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixSheetClose>
  )
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
}
