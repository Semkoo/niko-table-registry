<script lang="ts">
  /**
   * A menu to show and hide columns.
   *
   * @example
   * <DataTableViewMenu>
   *   {#snippet trigger({ props })}
   *     <Button {...props} type="button" size="icon">…</Button>
   *   {/snippet}
   * </DataTableViewMenu>
   */
  import type { ClassValue } from "svelte/elements"
  import TableViewMenu from "../filters/table-view-menu.svelte"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { TableViewMenuProps } from "../types.js"

  let props: TableViewMenuProps & { class?: ClassValue } = $props()

  const { table } = useDataTable()
</script>

<TableViewMenu {...props} {table} />
