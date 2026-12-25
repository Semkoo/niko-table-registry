import type { Snippet } from "svelte"
import { renderSnippet, type RowData } from "@tanstack/svelte-table"
import type {
  DataTableCellContext,
  DataTableColumnDef,
  DataTableHeaderContext,
} from "../types.js"

/** The snippets of `DataTableRoot` that draw columns, by column id. */
export interface DataTableColumnSnippets<TData extends RowData> {
  /** Every header that is plain text. */
  header?: Snippet<[DataTableHeaderContext<TData>]>
  [cell: `${string}Cell`]: Snippet<[DataTableCellContext<TData>]> | undefined
  /** A group row's own cell, such as the sum of its rows. */
  [aggregated: `${string}Aggregated`]:
    Snippet<[DataTableCellContext<TData>]> | undefined
  [header: `${string}Header`]:
    Snippet<[DataTableHeaderContext<TData>]> | undefined
}

/** The id the table gives a column: `user_city` for the key `user.city`. */
export const idOf = <TData extends RowData>(
  column: DataTableColumnDef<TData>,
) =>
  column.id ??
  (column as { accessorKey?: string }).accessorKey?.replaceAll(".", "_")

/**
 * The column with its snippets as `cell` and `header`, so every body draws them
 * the way it draws any column.
 */
export function withColumnSnippets<TData extends RowData>(
  column: DataTableColumnDef<TData>,
  snippets: DataTableColumnSnippets<TData>,
): DataTableColumnDef<TData> {
  const id = idOf(column)
  const isGroup = "columns" in column && !!column.columns?.length
  const cell = snippets[`${id}Cell`]
  const aggregated = snippets[`${id}Aggregated`]
  const header =
    snippets[`${id}Header`] ??
    (isGroup || typeof column.header === "function"
      ? undefined
      : snippets.header)

  return {
    ...column,
    ...(cell && {
      cell: (context: DataTableCellContext<TData>) =>
        renderSnippet(cell, context),
    }),
    ...(aggregated && {
      aggregatedCell: (context: DataTableCellContext<TData>) =>
        renderSnippet(aggregated, context),
    }),
    ...(header && {
      header: (context: DataTableHeaderContext<TData>) =>
        renderSnippet(header, context),
    }),
  } as DataTableColumnDef<TData>
}

/** The snippets whose name fits no column, such as `prizeCell` for `price`. */
export function unusedSnippets<TData extends RowData>(
  columns: readonly DataTableColumnDef<TData>[],
  names: readonly string[],
): string[] {
  const idsOf = (column: DataTableColumnDef<TData>): (string | undefined)[] => [
    idOf(column),
    ...("columns" in column ? (column.columns ?? []).flatMap(idsOf) : []),
  ]
  const ids = new Set(columns.flatMap(idsOf))
  return names.filter(name => {
    const id = /^(.+)(?:Cell|Header|Aggregated)$/.exec(name)?.[1]
    return id !== undefined && !ids.has(id)
  })
}
