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
import type { RowData } from "@tanstack/react-table"
import React from "react"
import { useDataTable } from "../core/data-table-context"
import { TableFilterMenu } from "../filters/table-filter-menu"
import { useGeneratedOptions } from "../hooks/use-generated-options"
import type { Option } from "../types"

type BaseTableFilterMenuProps<TData extends RowData> = Omit<
  React.ComponentProps<typeof TableFilterMenu<TData>>,
  "table"
>

interface AutoOptionProps {
  /**
   * Automatically generate select/multiSelect options for columns lacking static options
   * @default true
   */
  autoOptions?: boolean
  /** Show counts beside each option (computed from rows) */
  showCounts?: boolean
  /** Recompute counts based on currently filtered rows */
  dynamicCounts?: boolean
  /**
   * If true, only generate options from filtered rows. If false, generate from all rows.
   * This controls which rows are used to generate the option list itself.
   * Note: This is separate from dynamicCounts which controls count calculation.
   * @default true
   */
  limitToFilteredRows?: boolean
  /** Only generate options for these column ids */
  includeColumns?: string[]
  /** Exclude these column ids from generation */
  excludeColumns?: string[]
  /** Limit number of generated options per column */
  limitPerColumn?: number
  /**
   * Merge strategy when static options already exist:
   * - "preserve" keeps user options untouched (default)
   * - "augment" adds counts to matching values
   * - "replace" overrides with generated options
   */
  mergeStrategy?: "preserve" | "augment" | "replace"
}

type DataTableFilterMenuProps<TData extends RowData> =
  BaseTableFilterMenuProps<TData> & AutoOptionProps

/**
 * A filter menu component that automatically connects to the DataTable context.
 * Filters are managed directly by the table state - no internal state needed.
 *
 * @example - Basic usage
 * <DataTableFilterMenu />
 *
 * @example - Custom alignment and positioning
 * <DataTableFilterMenu align="end" side="bottom" />
 *
 * @example - Custom styling
 * <DataTableFilterMenu className="w-[400px]" />
 */
export function DataTableFilterMenu<TData extends RowData>({
  autoOptions = true,
  showCounts = true,
  dynamicCounts = true,
  limitToFilteredRows = true,
  includeColumns,
  excludeColumns,
  limitPerColumn,
  mergeStrategy = "preserve",
  ...props
}: DataTableFilterMenuProps<TData>) {
  const { table, generatedOptionsMap: providerGeneratedOptionsMap } =
    useDataTable<TData>()
  // With `autoOptions` off the options are never shown, so skip the row scan.
  const needsLocalGeneration =
    autoOptions &&
    (showCounts !== true ||
      dynamicCounts !== true ||
      limitToFilteredRows !== true ||
      includeColumns !== undefined ||
      excludeColumns !== undefined ||
      limitPerColumn !== undefined ||
      mergeStrategy !== "preserve")
  const localGeneratedOptionsMap = useGeneratedOptions(
    table,
    needsLocalGeneration
      ? {
          showCounts,
          dynamicCounts,
          limitToFilteredRows,
          includeColumns,
          excludeColumns,
          limitPerColumn,
          mergeStrategy,
        }
      : { includeColumns: [] },
  )
  const generatedOptionsMap = needsLocalGeneration
    ? localGeneratedOptionsMap
    : providerGeneratedOptionsMap

  // Keep a separate render-only list so generated data never enters columnDef.
  const generatedOptions = React.useMemo(() => {
    const includeSet = includeColumns ? new Set(includeColumns) : null
    const excludeSet = excludeColumns ? new Set(excludeColumns) : null

    const entries = Object.entries(generatedOptionsMap)
      .filter(([columnId]) => {
        if (includeSet && !includeSet.has(columnId)) return false
        if (excludeSet && excludeSet.has(columnId)) return false
        return true
      })
      .map(([columnId, options]) => {
        const limited =
          typeof limitPerColumn === "number" && limitPerColumn > 0
            ? options.slice(0, limitPerColumn)
            : options
        const normalized = showCounts
          ? limited
          : limited.map(opt => ({ ...opt, count: undefined }))
        return [columnId, normalized]
      })

    return Object.fromEntries(entries) as Record<string, Option[]>
  }, [
    generatedOptionsMap,
    includeColumns,
    excludeColumns,
    limitPerColumn,
    showCounts,
  ])

  return (
    <TableFilterMenu<TData>
      table={table}
      precomputedOptions={autoOptions ? generatedOptions : undefined}
      mergeStrategy={mergeStrategy}
      {...props}
    />
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */
DataTableFilterMenu.displayName = "DataTableFilterMenu"
