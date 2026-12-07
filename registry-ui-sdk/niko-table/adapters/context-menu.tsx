"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's context-menu adapter, UI SDK build: shadcn's UI SDK context
 * menu, with the content rendered into `document.body`.
 */
import * as React from "react"

import {
  ContextMenu,
  ContextMenuContent as ContextMenuContentPrimitive,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"

function ContextMenuContent({
  container,
  ...props
}: React.ComponentProps<typeof ContextMenuContentPrimitive>) {
  // UI SDK renders popups in place. A row's menu would sit inside <tbody>,
  // which is invalid HTML, so it goes to the body (submenus follow).
  return (
    <ContextMenuContentPrimitive
      {...props}
      container={
        container ?? (typeof document === "undefined" ? null : document.body)
      }
    />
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
