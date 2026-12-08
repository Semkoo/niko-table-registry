"use client"

/*
 * Shared by the home page showcases (table-showcase, grid-showcase). It sits
 * in a subfolder because the preview loader renders the first exported
 * function of every examples/niko-table/*.tsx file.
 */

import * as React from "react"

/** The three filter styles, named after the components that draw them. */
export type FilterMode = "faceted" | "menu" | "inline"

const SegmentedContext = React.createContext<{
  value: string
  onChange: (value: string) => void
} | null>(null)

/**
 * A labelled pill switch in the site's own look (`.nt-switch`, the same as
 * Table | Grid and the base picker); nest one `SegmentedItem` per choice.
 */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  children: React.ReactNode
}) {
  const ctx = React.useMemo(
    () => ({ value, onChange: (v: string) => onChange(v as T) }),
    [value, onChange],
  )
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 text-sm text-muted-foreground">{label}</span>
      <div className="nt-switch" role="group" aria-label={label}>
        <SegmentedContext.Provider value={ctx}>
          {children}
        </SegmentedContext.Provider>
      </div>
    </div>
  )
}

export function SegmentedItem({
  value,
  children,
}: {
  value: string
  children: React.ReactNode
}) {
  const ctx = React.useContext(SegmentedContext)
  if (!ctx) throw new Error("SegmentedItem must be used inside <Segmented>")
  return (
    <button
      type="button"
      aria-pressed={ctx.value === value}
      onClick={() => ctx.onChange(value)}
    >
      {children}
    </button>
  )
}
