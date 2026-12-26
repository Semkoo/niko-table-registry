<script lang="ts">
  /** Page size, page number and next/previous. Turns pagination on. */
  import TablePagination from "../filters/table-pagination.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TablePaginationProps } from "../types.js"

  let { isLoading, ...props }: TablePaginationProps = $props()

  const context = useDataTable()
</script>

<TablePagination
  {...props}
  table={context.table}
  isLoading={isLoading ?? context.isLoading}
/>
