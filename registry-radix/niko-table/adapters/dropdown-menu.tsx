/**
 * Niko Table's dropdown-menu primitive: the members of the shadcn
 * `dropdown-menu` Niko Table uses, re-exported under the same names. Niko
 * Table imports them from here, never from `@/components/ui/dropdown-menu`
 * directly, so a base whose component has a different shape (React Aria)
 * swaps only this file.
 */
import * as React from "react"

import {
  DropdownMenu,
  DropdownMenuContent as RadixDropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger as RadixDropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** Keeps the menu this far from the screen edge, as Base UI does by default. */
const EDGE_MARGIN = 5

function DropdownMenuContent({
  collisionPadding = EDGE_MARGIN,
  ...props
}: React.ComponentProps<typeof RadixDropdownMenuContent>) {
  return (
    <RadixDropdownMenuContent collisionPadding={collisionPadding} {...props} />
  )
}

/**
 * Marks free-form content (inputs, a command list, a date picker) placed in a
 * menu between its items. Radix renders menu children as-is, so this is a
 * passthrough here; collection-based menus (React Aria) need the marker to
 * render the content instead of dropping it.
 */
function DropdownMenuPanel({ children }: { children: React.ReactNode }) {
  return children
}

/*
 * Triggers take `render`, the Base UI spelling, so Niko Table writes one
 * source for every base. Radix has no `render`, so it becomes `asChild` on
 * the given element; children passed beside `render` become its children.
 * `asChild` (the old spelling) still passes straight through to Radix.
 */
function DropdownMenuTrigger({
  render,
  children,
  ...props
}: Omit<React.ComponentProps<typeof RadixDropdownMenuTrigger>, "asChild"> & {
  render?: React.ReactElement
  /** @deprecated Pass `render` instead. Still works as before. */
  asChild?: boolean
}) {
  if (!render)
    return (
      <RadixDropdownMenuTrigger {...props}>{children}</RadixDropdownMenuTrigger>
    )
  return (
    <RadixDropdownMenuTrigger {...props} asChild>
      {children === undefined
        ? render
        : React.cloneElement(render, undefined, children)}
    </RadixDropdownMenuTrigger>
  )
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPanel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
}
