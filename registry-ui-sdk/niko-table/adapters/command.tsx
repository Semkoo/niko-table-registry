"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's command adapter, UI SDK build: UI SDK's shadcn `command`
 * under the cmdk-shaped API Niko Table calls.
 *
 * - `CommandInput` `value` / `onValueChange` become `Command`'s `query` /
 *   `onQueryChange` (UI SDK keeps the search text on the root). The input
 *   must be a child of `Command` (directly or inside a fragment).
 * - `shouldFilter={false}` becomes `filter={false}` (the caller filters).
 * - `CommandItem` `onSelect` receives the item's value (or its text, as cmdk
 *   does), not UI SDK's event. Its `value` also goes in the search keywords,
 *   since cmdk matches on it.
 * - `CommandEmpty` takes no room while items match.
 * - `CommandPanel` is a passthrough: UI SDK lists render any content.
 */
import * as React from "react"

import {
  Command as CommandRoot,
  CommandEmpty as CommandEmptyPrimitive,
  CommandGroup,
  CommandInput as CommandInputPrimitive,
  CommandItem as CommandItemPrimitive,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"

type CommandInputProps = Omit<
  React.ComponentProps<typeof CommandInputPrimitive>,
  "value"
> & {
  value?: string
  onValueChange?: (value: string) => void
}

/** Elements of `type` among `children`, looking inside fragments. */
function findAll(
  children: React.ReactNode,
  type: React.ElementType,
): React.ReactElement[] {
  return React.Children.toArray(children).flatMap(child => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) return []
    if (child.type === type) return [child]
    return child.type === React.Fragment
      ? findAll(child.props.children, type)
      : []
  })
}

/** The text a node renders, as cmdk reads an item's value from its content. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (React.isValidElement<{ children?: React.ReactNode }>(node))
    return textOf(node.props.children)
  return ""
}

function Command({
  shouldFilter = true,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandRoot>,
  "query" | "onQueryChange" | "filter" | "children"
> & {
  shouldFilter?: boolean
  children?: React.ReactNode
}) {
  const input = findAll(children, CommandInput)[0]?.props as
    CommandInputProps | undefined
  return (
    <CommandRoot
      {...props}
      {...(input?.value === undefined ? {} : { query: input.value })}
      onQueryChange={query => input?.onValueChange?.(query)}
      {...(shouldFilter ? {} : { filter: false })}
    >
      {children}
    </CommandRoot>
  )
}

function CommandInput({
  value: _value,
  onValueChange: _onValueChange,
  ...props
}: CommandInputProps) {
  // `value` / `onValueChange` are read by `Command`, which owns the query.
  return <CommandInputPrimitive {...props} />
}

function CommandItem({
  value,
  keywords,
  onSelect,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof CommandItemPrimitive>, "onSelect"> & {
  onSelect?: (value: string) => void
}) {
  const itemValue = (value ?? textOf(children)).trim()
  return (
    <CommandItemPrimitive
      {...props}
      value={value}
      keywords={value ? [value, ...(keywords ?? [])] : keywords}
      onSelect={() => onSelect?.(itemValue)}
      className={className}
    >
      {children}
      {/* shadcn's item appends its own check (for `data-checked`, unused here);
          this empty shortcut slot triggers shadcn's own rule that hides it. */}
      <span data-slot="command-shortcut" hidden />
    </CommandItemPrimitive>
  )
}

function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandEmptyPrimitive>) {
  // UI SDK keeps the empty message mounted (a live region) and only drops its
  // text while items match; without this its padding leaves a gap.
  return (
    <CommandEmptyPrimitive {...props} className={cn("empty:py-0", className)} />
  )
}

/**
 * Free-form content inside a `CommandList` (a calendar, a drag-and-drop
 * list). UI SDK renders list children as-is, so this is a passthrough.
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
