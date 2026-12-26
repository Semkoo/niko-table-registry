<script lang="ts">
  /** A grip for `DataGridRowReorder`. */
  import { useDataGridRowReorder } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import { useGridCell } from "#lib/components/niko-table/grid/hooks/use-grid-cell.js"

  const cell = useGridCell()
  const reorder = useDataGridRowReorder()
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<i
  data-grip={cell.rowId}
  data-dragging={reorder.current?.draggingRowId === cell.rowId || undefined}
  onmousedown={event => reorder.current?.startRowReorder(event, cell.rowId)}
></i>
