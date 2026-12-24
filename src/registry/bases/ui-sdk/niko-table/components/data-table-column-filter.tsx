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
import React from "react"

import { cn } from "@/lib/utils"

/**
 * Wrapper for groups of column filters.
 */
export function DataTableColumnFilter({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  if (children) {
    // Plain content, not an item: it sits in DataTableColumnActions' menu.
    // UI SDK's menu runs typeahead, Enter and Space on every key pressed
    // inside it: keep those on the triggers. Escape, Tab, arrows, Home and End
    // still reach the menu, so arrows move back to its items.
    return (
      <div
        onKeyDown={event => {
          if (
            !/^(Escape|Tab|Arrow\w+|Home|End|PageUp|PageDown)$/.test(event.key)
          )
            event.stopPropagation()
        }}
        className={cn("flex items-center", className)}
      >
        {children}
      </div>
    )
  }
  return null
}

DataTableColumnFilter.displayName = "DataTableColumnFilter"
