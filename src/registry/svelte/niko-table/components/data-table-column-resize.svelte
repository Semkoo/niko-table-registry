<script lang="ts">
  /**
   * Lets people resize the columns: a grip on each header's edge. Put it anywhere
   * in `DataTableRoot`; it draws nothing itself. A column opts out with
   * `enableResizing: false`.
   *
   * One column takes the width the others leave: the first that can, or the one
   * with `meta: { flex: true }`.
   *
   * @example
   * <DataTableRoot {data} {columns}>
   *   <DataTableColumnResize />
   *   <DataTable><DataTableHeader /><DataTableBody /></DataTable>
   * </DataTableRoot>
   */
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"

  useTableFeature({ enableColumnResizing: true })
</script>
