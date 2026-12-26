<script lang="ts">
  /** A button in the header with the column's sort choices. */
  import type { ClassValue } from "svelte/elements"
  import type { SortIconVariant } from "../config/data-table.js"
  import TableColumnSortMenu from "../filters/table-column-sort-menu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let props: { class?: ClassValue; variant?: SortIconVariant } = $props()

  const header = useColumnHeader()
  const { table } = useDataTable()
</script>

<TableColumnSortMenu {...props} column={header.column} {table} />
