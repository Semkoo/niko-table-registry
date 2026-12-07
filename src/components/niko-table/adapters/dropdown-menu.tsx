/**
 * Adapter for shadcn's `dropdown-menu`: Niko Table's files import it from here, never
 * from `@/components/ui/dropdown-menu`. No install gets this file: the Base UI and
 * Radix builds write it into the call sites, React Aria and UI SDK swap it or
 * import shadcn's directly.
 */
import type * as React from "react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/**
 * Marks free-form content (inputs, a command list, a date picker) placed in a
 * menu between its items. Base UI renders menu children as-is, so this is a
 * passthrough here; collection-based menus (React Aria) need the marker to
 * render the content instead of dropping it.
 */
function DropdownMenuPanel({ children }: { children: React.ReactNode }) {
  return children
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
