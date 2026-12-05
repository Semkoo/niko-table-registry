/**
 * Niko Table's dialog primitive: the members of the shadcn `dialog` Niko Table
 * uses, re-exported under the same names. Niko Table imports overlays from
 * here, never from `@/components/ui/dialog` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  Dialog,
  DialogClose as RadixDialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger as RadixDialogTrigger,
} from "@/components/ui/dialog"

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 * `asChild` (the old spelling) still passes straight through to Radix.
 */
function DialogTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixDialogTrigger>, "asChild"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  if (!render)
    return <RadixDialogTrigger {...props}>{children}</RadixDialogTrigger>
  return (
    <RadixDialogTrigger {...props} asChild>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixDialogTrigger>
  )
}

function DialogClose({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixDialogClose>, "asChild"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  if (!render) return <RadixDialogClose {...props}>{children}</RadixDialogClose>
  return (
    <RadixDialogClose {...props} asChild>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixDialogClose>
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
