/**
 * Niko Table's command primitive: the members of the shadcn `command` Niko Table
 * uses, re-exported under the same names. Niko Table imports them from
 * here, never from `@/components/ui/command` directly, so a base whose
 * component has a different shape (React Aria) swaps only this file.
 */
import type * as React from "react"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput as UiCommandInput,
  CommandItem as UiCommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"

/**
 * shadcn's input, named by its placeholder unless given a name. cmdk's
 * input is a combobox whose only label is an empty `<label>`, and a
 * placeholder is no accessible name.
 */
function CommandInput(props: React.ComponentProps<typeof UiCommandInput>) {
  return <UiCommandInput aria-label={props.placeholder} {...props} />
}

/**
 * shadcn's item. Newer shadcn items (every base's vega styles) append their
 * own check, shown for `data-checked`, which Niko Table does not use: its
 * rows draw their own check, count or checkbox. That extra `ml-auto` icon
 * splits the free space with ours, so a trailing check lands mid-row. A
 * `command-shortcut` slot is shadcn's own switch that hides it; this empty
 * one does that and renders nothing on items that have no built-in check.
 */
function CommandItem({
  children,
  ...props
}: React.ComponentProps<typeof UiCommandItem>) {
  return (
    <UiCommandItem {...props}>
      {children}
      <span data-slot="command-shortcut" hidden />
    </UiCommandItem>
  )
}

/**
 * Wraps free-form content inside a `CommandList` (a calendar, a
 * drag-and-drop list). shadcn's command (cmdk, on Radix and Base UI alike)
 * renders list children as-is, so this is a passthrough here;
 * collection-based lists (React Aria) need the marker to render the content
 * instead of dropping it.
 */
function CommandPanel({ children }: { children: React.ReactNode }) {
  return children
}

export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPanel,
  CommandSeparator,
}
