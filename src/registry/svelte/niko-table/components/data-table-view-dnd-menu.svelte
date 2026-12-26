<script lang="ts">
  /**
   * `DataTableViewMenu` with a grip on each column, to put the columns in another
   * order. The order is the root's `bind:columnOrder`.
   *
   * @example
   * <DataTableViewDndMenu onReset={() => (columnOrder = [])} />
   */
  import type { ClassValue } from "svelte/elements"
  import TableViewDndMenu from "../filters/table-view-dnd-menu.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TableViewMenuProps } from "../types.js"

  let props: TableViewMenuProps & { class?: ClassValue } = $props()

  const { table } = useDataTable()
</script>

<TableViewDndMenu {...props} {table} />
