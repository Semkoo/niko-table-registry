"use client"
"use no memo"

/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */
import * as React from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { LoaderCircle, Search, X } from "lucide-react"

import { getSearchText, withSearchText } from "../lib/data-table"
import type { DataTableInstance } from "../types"
import type { RowData } from "@tanstack/react-table"
export interface TableSearchFilterProps<TData extends RowData> {
  table: DataTableInstance<TData>
  className?: string
  placeholder?: string
  showClearButton?: boolean
  onChange?: (value: string) => void
  value?: string
  /**
   * How long to wait after the last letter before searching, in ms. The letter
   * itself always shows at once. `0` searches right after it is on screen; try
   * 200 for a client-side table of more than about 200,000 rows.
   *
   * Uncontrolled mode only: with `value`, debounce in your own `onChange`.
   *
   * @default 0
   */
  debounceMs?: number
  /**
   * Shows a spinner in place of the magnifier while results load, such as
   * TanStack Query's `isFetching` for a server-side search.
   */
  isSearching?: boolean
}

export function TableSearchFilter<TData extends RowData>({
  table,
  className,
  placeholder = "Search...",
  showClearButton = true,
  onChange,
  value,
  debounceMs = 0,
  isSearching,
}: TableSearchFilterProps<TData>) {
  const isControlled = value !== undefined
  const { globalFilter } = table.state
  const tableValue = getSearchText(globalFilter)

  // What was typed, until the table has it: searching many rows takes a
  // moment, and the letter should not wait for that.
  const [typed, setTyped] = React.useState<string | null>(null)
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const sentRef = React.useRef("")
  const currentValue = isControlled ? value : (typed ?? tableValue)

  const stopWaiting = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }
  React.useEffect(() => stopWaiting, [])

  // The table has a new search: show it, also when it was set elsewhere (the
  // URL, a reset button). Not when it is our last one and a letter came since,
  // unless the owner now controls the box: what waits is no longer ours to send.
  React.useEffect(() => {
    if (!isControlled && timerRef.current && tableValue === sentRef.current)
      return
    stopWaiting()
    setTyped(null)
  }, [tableValue, isControlled])

  const search = (text: string) => {
    stopWaiting()
    sentRef.current = text
    // The filter now, not when the letter was typed: its rules may be new.
    const filter = table.atoms.globalFilter?.get()
    table.setGlobalFilter(withSearchText(filter, text))
    onChange?.(text)
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value
    if (isControlled) return search(text)
    setTyped(text)
    stopWaiting()
    timerRef.current = setTimeout(() => search(text), debounceMs)
  }

  const handleClear = () => {
    setTyped("")
    search("")
  }

  const hasValue = currentValue.length > 0

  return (
    <div
      className={cn("relative flex flex-1 items-center", className)}
      role="search"
    >
      {isSearching ? (
        <LoaderCircle
          className="absolute left-3 h-4 w-4 text-muted-foreground motion-safe:animate-spin"
          aria-hidden="true"
        />
      ) : (
        <Search
          className="absolute left-3 h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      {isSearching !== undefined && (
        <span role="status" className="sr-only">
          {isSearching ? "Searching" : ""}
        </span>
      )}
      <Input
        placeholder={placeholder}
        value={currentValue}
        onChange={handleChange}
        className="pr-9 pl-9"
        aria-label="Search table"
      />
      {hasValue && showClearButton && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClear}
          className="absolute right-1 h-7 w-7 p-0 hover:bg-muted"
          type="button"
          aria-label="Clear search"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          <span className="sr-only">Clear search</span>
        </Button>
      )}
    </div>
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see src/components/niko-table/config/feature-detection.ts
 */
TableSearchFilter.displayName = "TableSearchFilter"
