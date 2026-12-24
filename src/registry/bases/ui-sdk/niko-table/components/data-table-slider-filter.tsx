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
import * as React from "react"
import { useDataTable } from "../core/data-table-context"
import {
  TableSliderFilter,
  type TableSliderFilterProps,
} from "../filters/table-slider-filter"
import { useDerivedColumnTitle } from "../hooks/use-derived-column-title"
import { FILTER_VARIANTS } from "../lib/constants"

type DataTableSliderFilterProps<TData extends RowData> = Omit<
  TableSliderFilterProps<TData>,
  "column" | "title"
> & {
  /**
   * The accessor key of the column to filter (matches column definition)
   */
  accessorKey: keyof TData & string
  /**
   * Optional title override (if not provided, will use column.meta.label)
   */
  title?: string
}

/**
 * A slider filter component that automatically connects to the DataTable context
 * and derives the title from column metadata.
 *
 * @example -  Auto-detect everything from column metadata and data
 * const columns: DataTableColumnDef[] = [{ accessorKey: "price",..., meta: { label: "Price", unit: "$", range: [0, 1000] } },...]
 * <DataTableSliderFilter accessorKey="price" />
 *
 * @example - Custom range shorthand with unit
 * <DataTableSliderFilter
 *   accessorKey="price"
 *   range={[0, 1000]}
 *   unit="$"
 * />
 *
 * @example - Individual min/max control
 * <DataTableSliderFilter
 *   accessorKey="rating"
 *   min={1}
 *   max={5}
 *   step={0.5}
 * />
 *
 * @example - Full manual control with custom title
 * <DataTableSliderFilter
 *   accessorKey="distance"
 *   title="Distance Range"
 *   range={[0, 100]}
 *   step={5}
 *   unit="km"
 * />
 */

export function DataTableSliderFilter<TData extends RowData>({
  accessorKey,
  title,
  ...props
}: DataTableSliderFilterProps<TData>) {
  const { table } = useDataTable<TData>()
  const column = table.getColumn(accessorKey as string)

  const derivedTitle = useDerivedColumnTitle(column, String(accessorKey), title)

  // Auto-set variant in column meta if not already set
  // This allows the auto-filterFn to be applied based on variant
  React.useMemo(() => {
    if (!column) return
    const meta = (column.columnDef.meta ||= {})
    // Only set variant if not already set (respects manual configuration)
    if (!meta.variant) {
      meta.variant = FILTER_VARIANTS.RANGE
    }
  }, [column])

  // Early return if column not found
  if (!column) {
    console.warn(
      `Column with accessorKey "${accessorKey}" not found in table columns`,
    )
    return null
  }

  return <TableSliderFilter column={column} title={derivedTitle} {...props} />
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

DataTableSliderFilter.displayName = "DataTableSliderFilter"
