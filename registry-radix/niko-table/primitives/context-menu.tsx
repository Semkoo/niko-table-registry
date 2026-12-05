/**
 * Niko Table's context-menu primitive: the members of the shadcn `context-menu` Niko Table
 * uses, re-exported under the same names. Niko Table imports overlays from
 * here, never from `@/components/ui/context-menu` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import * as React from "react"

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger as RadixContextMenuTrigger,
} from "@/components/ui/context-menu"

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 * `asChild` (the old spelling) still passes straight through to Radix.
 */
function ContextMenuTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixContextMenuTrigger>, "asChild"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  if (!render)
    return (
      <RadixContextMenuTrigger {...props}>{children}</RadixContextMenuTrigger>
    )
  return (
    <RadixContextMenuTrigger {...props} asChild>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixContextMenuTrigger>
  )
}

export {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
}
