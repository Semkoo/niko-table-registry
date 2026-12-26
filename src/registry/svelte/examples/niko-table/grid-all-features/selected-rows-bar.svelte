<script lang="ts">
  /** Shows when rows are ticked, and deletes them. */
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"

  const { table } = useDataTable()
  const { grid } = useDataGridContext()

  // A deleted row stays in the selection: count only the ones there are.
  const selectedIds = $derived.by(() => {
    const { rowsById } = table.getCoreRowModel()
    return Object.keys(table.atoms.rowSelection.get()).filter(
      id => rowsById[id],
    )
  })

  function deleteRows() {
    grid.removeRows(selectedIds)
    table.resetRowSelection()
  }
</script>

<DataTableSelectionBar
  selectedCount={selectedIds.length}
  onClear={() => table.resetRowSelection()}
>
  <Button type="button" variant="destructive" size="sm" onclick={deleteRows}>
    <Trash2 />
    Delete rows
  </Button>
</DataTableSelectionBar>
