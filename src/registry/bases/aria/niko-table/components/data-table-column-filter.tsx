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
import { Header } from "react-aria-components"

import { cn } from "@/lib/utils"

/** Keeps typing and arrows in the filter's own controls; Escape still closes. */
function stopMenuKeys(event: React.KeyboardEvent) {
  if (event.key !== "Escape") event.stopPropagation()
}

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
    // Plain content, not an item: it sits in DataTableColumnActions' menu,
    // where React Aria renders only menu nodes, so it rides in a Header.
    return (
      <Header
        role="presentation"
        onKeyDown={stopMenuKeys}
        onKeyUp={stopMenuKeys}
        // The menu moves focus to its first item when focus enters it.
        onFocus={event => event.stopPropagation()}
      >
        <div className={cn("flex items-center", className)}>{children}</div>
      </Header>
    )
  }
  return null
}

DataTableColumnFilter.displayName = "DataTableColumnFilter"
