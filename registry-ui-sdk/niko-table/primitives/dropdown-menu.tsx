"use client"

/**
 * Niko Table's dropdown-menu primitive, UI SDK build: shadcn's UI SDK
 * dropdown menu, plus:
 *
 * - `DropdownMenuGroup`, `DropdownMenuLabel` and `DropdownMenuSeparator`
 *   render plain markup outside a `DropdownMenu`. UI SDK's menu parts throw
 *   there, and a column's standalone date and range filters show the menu's
 *   own options in a popover.
 * - `DropdownMenuPanel` is a passthrough: UI SDK menus render any content.
 */
import * as React from "react"

import {
  DropdownMenu as DropdownMenuRoot,
  DropdownMenuContent,
  DropdownMenuGroup as DropdownMenuGroupPrimitive,
  DropdownMenuItem,
  DropdownMenuLabel as DropdownMenuLabelPrimitive,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator as DropdownMenuSeparatorPrimitive,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const InMenu = React.createContext(false)

function DropdownMenu(props: React.ComponentProps<typeof DropdownMenuRoot>) {
  return (
    <InMenu.Provider value={true}>
      <DropdownMenuRoot {...props} />
    </InMenu.Provider>
  )
}

/** The class and content a UI SDK part was given, for plain markup. */
function plain(props: { className?: unknown; children?: unknown }) {
  return {
    className: typeof props.className === "string" ? props.className : "",
    children:
      typeof props.children === "function"
        ? null
        : (props.children as React.ReactNode),
  }
}

function DropdownMenuGroup(
  props: React.ComponentProps<typeof DropdownMenuGroupPrimitive>,
) {
  const inMenu = React.useContext(InMenu)
  if (inMenu) return <DropdownMenuGroupPrimitive {...props} />
  const { className, children } = plain(props)
  return (
    <div role="group" className={className}>
      {children}
    </div>
  )
}

function DropdownMenuLabel(
  props: React.ComponentProps<typeof DropdownMenuLabelPrimitive>,
) {
  const inMenu = React.useContext(InMenu)
  if (inMenu) return <DropdownMenuLabelPrimitive {...props} />
  const { className, children } = plain(props)
  return (
    <div
      className={cn(
        "px-1.5 py-1 text-xs font-medium text-muted-foreground",
        className,
      )}
    >
      {children}
    </div>
  )
}

function DropdownMenuSeparator(
  props: React.ComponentProps<typeof DropdownMenuSeparatorPrimitive>,
) {
  const inMenu = React.useContext(InMenu)
  if (inMenu) return <DropdownMenuSeparatorPrimitive {...props} />
  const { className } = plain(props)
  return (
    <div
      role="separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
    />
  )
}

/**
 * Free-form content (inputs, a command list, a date picker) placed in a menu
 * between its items. UI SDK renders menu children as-is, so this is a
 * passthrough.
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
