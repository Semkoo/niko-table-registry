/**
 * Markers for free-form content (inputs, a calendar, a drag-and-drop list)
 * placed between the items of a menu or a command list. Base UI and Radix
 * render such children as-is, so these pass them through, and their builds
 * drop the markers and never ship this file. React Aria's collection-based
 * menus drop anything that is not a menu node, so the React Aria and UI SDK
 * builds import `DropdownMenuPanel` / `CommandPanel` from their own
 * adapters instead (scripts/rewrite-for-base.mjs).
 */
import type * as React from "react"

/** Wraps free-form content inside a `DropdownMenuContent`. */
function DropdownMenuPanel({ children }: { children: React.ReactNode }) {
  return children
}

/** Wraps free-form content inside a `CommandList`. */
function CommandPanel({ children }: { children: React.ReactNode }) {
  return children
}

export { CommandPanel, DropdownMenuPanel }
