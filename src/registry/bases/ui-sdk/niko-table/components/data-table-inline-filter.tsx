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
import { useDataTable } from "../core/data-table-context"
import {
  TableInline,
  type TableInlineProps,
} from "../filters/table-inline-filter"
import { useGeneratedOptions } from "../hooks/use-generated-options"

type BaseInlineProps<TData extends RowData> = Omit<
  TableInlineProps<TData>,
  "table"
>

interface AutoOptionProps {
  autoOptions?: boolean
  showCounts?: boolean
  dynamicCounts?: boolean
  /**
   * If true, only generate options from filtered rows. If false, generate from all rows.
   * This controls which rows are used to generate the option list itself.
   * Note: This is separate from dynamicCounts which controls count calculation.
   * @default true
   */
  limitToFilteredRows?: boolean
  includeColumns?: string[]
  excludeColumns?: string[]
  limitPerColumn?: number
  mergeStrategy?: "preserve" | "augment" | "replace"
}

type DataTableInlineFilterProps<TData extends RowData> =
  BaseInlineProps<TData> & AutoOptionProps

export function DataTableInlineFilter<TData extends RowData>({
  autoOptions = true,
  showCounts = true,
  dynamicCounts = true,
  limitToFilteredRows = true,
  includeColumns,
  excludeColumns,
  limitPerColumn,
  mergeStrategy = "preserve",
  ...props
}: DataTableInlineFilterProps<TData>) {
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
  const localGeneratedOptions = useGeneratedOptions(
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
  const generatedOptions = needsLocalGeneration
    ? localGeneratedOptions
    : providerGeneratedOptionsMap

  return (
    <TableInline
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

DataTableInlineFilter.displayName = "DataTableInlineFilter"
