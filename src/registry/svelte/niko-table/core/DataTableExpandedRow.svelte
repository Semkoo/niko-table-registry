<script lang="ts" generics="TData extends RowData">
  /**
   * What the root's `expandedRow` snippet draws under an open row. Nothing
   * without the snippet: the rows of a tree open too.
   */
  import type { RowData } from "@tanstack/svelte-table"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { DataTableRow } from "../types.js"

  let { row }: { row: DataTableRow<TData> } = $props()

  const context = useDataTable<TData>()
</script>

{#if context.expandedRow}
  <TableRow data-slot="datatable-expanded-row">
    <TableCell
      colspan={context.table.getVisibleLeafColumns().length}
      class="p-0"
    >
      {@render context.expandedRow({ row })}
    </TableCell>
  </TableRow>
{/if}
