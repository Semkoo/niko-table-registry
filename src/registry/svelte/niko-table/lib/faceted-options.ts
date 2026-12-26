import type { RowData } from "@tanstack/svelte-table"
import type {
  DataTableInstance,
  FacetedOptionsProps,
  Option,
} from "../types.js"
import { buildFacetedOptions } from "./build-faceted-options.js"

/**
 * The options a faceted filter offers for a column: the caller's, else the
 * column's `meta.options`, else the values in the rows. Read it in a
 * `$derived`: it walks every row.
 */
export function facetedOptions<TData extends RowData>(
  table: DataTableInstance<TData>,
  columnId: string,
  props: FacetedOptionsProps & {
    /** For a column without its own `meta.mergeStrategy`. */
    mergeStrategy?: "preserve" | "augment" | "replace"
  },
): Option[] {
  const meta = table.getColumn(columnId)?.columnDef.meta
  const mergeStrategy = meta?.mergeStrategy ?? props.mergeStrategy
  const build = (staticOptions?: Option[], showCounts?: boolean) =>
    buildFacetedOptions(
      table,
      table.getCoreRowModel().rows,
      columnId,
      table.atoms.columnFilters?.get() ?? [],
      table.atoms.globalFilter?.get(),
      {
        staticOptions,
        // Several picks: show every choice, also ones without rows now.
        // So does a server's table: its rows are one page of many.
        limitToFilteredRows:
          props.limitToFilteredRows ??
          (!props.multiple && !table.options.manualFiltering),
        showCounts: showCounts ?? props.showCounts ?? meta?.showCounts ?? true,
        dynamicCounts: props.dynamicCounts ?? meta?.dynamicCounts ?? true,
        autoOptionsFormat: meta?.autoOptionsFormat ?? true,
        formatOptionLabel: meta?.formatOptionLabel,
      },
    )

  if (props.options) return build(props.options)
  if (meta?.autoOptions === false) return meta.options ?? []
  if (!meta?.options?.length || mergeStrategy === "replace") return build()
  if (mergeStrategy === "augment") {
    return build(meta.options.map(option => ({ ...option, count: undefined })))
  }
  // "preserve": your options as they are, without the ones no row has.
  const kept = new Set(build(meta.options, false).map(({ value }) => value))
  return meta.options.filter(({ value }) => kept.has(value))
}
