<script lang="ts">
  /** Sort choices, for `DataTableColumnActions`. */
  import type { ClassValue } from "svelte/elements"
  import type { SortIconVariant } from "../config/data-table.js"
  import TableColumnSortOptions from "../filters/table-column-sort-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let props: {
    class?: ClassValue
    variant?: SortIconVariant
    withSeparator?: boolean
  } = $props()

  const header = useColumnHeader()
  const { table } = useDataTable()
</script>

<TableColumnSortOptions {...props} column={header.column} {table} />
