<script lang="ts">
  /**
   * Downloads the table as a CSV file: every filtered row on every page, in
   * sort order, with the visible columns as on screen.
   *
   * @example
   * <DataTableExportButton filename="users" onlySelected>
   *   Export Selected
   * </DataTableExportButton>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import TableExportButton from "../filters/table-export-button.svelte"
  import type { TableExportButtonProps } from "../lib/export-csv.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let props: TableExportButtonProps & {
    class?: ClassValue
    children?: Snippet
  } = $props()

  const { table } = useDataTable()
</script>

<TableExportButton {...props} {table} />
