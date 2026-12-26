<script lang="ts">
  /**
   * Highlights the headers of the selected columns, and marks the selected rows
   * with `data-active-row` for your own row numbers:
   * `group-data-[active-row=true]:font-semibold`. Put it inside `DataGrid`; it
   * draws nothing itself.
   */
  import { useDataTable } from "../../hooks/use-data-table.svelte.js"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"

  const context = useDataGridContext()
  const table = useDataTable()

  $effect(() => {
    const bounds = context.selectionBounds
    table.activeCell = bounds && {
      columnIds: new Set(
        context.columnIds.slice(bounds.minColIndex, bounds.maxColIndex + 1),
      ),
      rowRange: { min: bounds.minRow, max: bounds.maxRow },
    }
  })
  $effect(() => () => {
    table.activeCell = null
  })
</script>
