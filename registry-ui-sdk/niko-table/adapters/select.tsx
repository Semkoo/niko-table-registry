"use client"

/**
 * Internal to Niko Table (this base only). In your own code import from
 * `@/components/ui/`. Code copied from a Niko Table example keeps its imports.
 *
 * Niko Table's select adapter, UI SDK build. UI SDK's `Select` reads
 * `items` as a list (`ListData`); Niko Table passes Base UI's shapes, a
 * `{ value: label }` record or a readonly `{ value, label }` list, so `items`
 * becomes a mutable `{ value, label }` list here. `onValueChange` receives
 * `string | null`, as on Base UI. Everything else is UI SDK's shadcn select.
 */
import * as React from "react"
import type { SelectProps as SelectRootProps } from "@ui-sdk/react/select"

import {
  Select as SelectRoot,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type Item = { value: string; label: string }

// UI SDK's Select is generic, so ComponentProps<typeof SelectRoot> is `{}`;
// Omit flattens its single / multiple union, so the single-select fields are
// declared again.
type SelectProps = Omit<
  SelectRootProps<string, false>,
  "items" | "multiple" | "value" | "defaultValue" | "onValueChange"
> & {
  items?: Record<string, string> | readonly Item[]
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

/** Base UI's `items` (record or readonly list) as UI SDK's list. */
function toItems(items: SelectProps["items"]): Item[] | undefined {
  if (!items) return undefined
  if (Array.isArray(items)) return [...(items as readonly Item[])]
  return Object.entries(items).map(([value, label]) => ({ value, label }))
}

function Select({ items, onValueChange, ...props }: SelectProps) {
  const list = React.useMemo(() => toItems(items), [items])
  return (
    <SelectRoot
      {...props}
      items={list}
      onValueChange={value => onValueChange?.(value)}
    />
  )
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
