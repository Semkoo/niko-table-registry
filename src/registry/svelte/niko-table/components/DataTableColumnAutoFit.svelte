<script lang="ts">
  /**
   * Shares the width that is left over between all columns that can be resized,
   * instead of giving it to one. Put it next to `DataTableColumnResize`; it draws
   * nothing itself. It stops once someone resizes a column, and leaves saved
   * widths alone.
   */
  import { useColumnAutoFit } from "../hooks/use-column-auto-fit.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  const context = useDataTable()
  useColumnAutoFit(context.table, () => context.scrollContainer)
</script>
