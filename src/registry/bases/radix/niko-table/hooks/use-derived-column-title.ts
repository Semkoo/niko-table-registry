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

"use no memo"

import type { RowData } from "@tanstack/react-table"
import * as React from "react"
import { formatLabel } from "../lib/format"

import type { DataTableColumn } from "../types"
/**
 * A hook that derives the title for a column filter component.
 * It follows this priority order:
 * 1. Provided title prop
 * 2. Column metadata label (column.columnDef.meta?.label)
 * 3. Formatted accessor key
 *
 * @param column - The table column
 * @param accessorKey - The accessor key of the column
 * @param title - Optional title override
 * @returns The derived title string
 *
 * @example
 * const derivedTitle = useDerivedColumnTitle(column, "firstName", "First Name")
 * Returns "First Name"
 *
 * @example - With column.meta.label = "First Name"
 * const derivedTitle = useDerivedColumnTitle(column, "firstName")
 *   Returns "First Name" from metadata
 *
 * @example - Without title or metadata
 * const derivedTitle = useDerivedColumnTitle(column, "first_name")
 * Returns "First Name" (formatted from accessorKey)
 */
export function useDerivedColumnTitle<TData extends RowData, TValue = unknown>(
  column: DataTableColumn<TData, TValue> | undefined,
  accessorKey: string,
  title?: string,
): string {
  return React.useMemo(() => {
    if (title) return title
    if (!column) return formatLabel(accessorKey)
    const label = column.columnDef.meta?.label
    return label ?? formatLabel(accessorKey)
  }, [title, column, accessorKey])
}
