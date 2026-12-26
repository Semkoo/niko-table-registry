<script lang="ts" module>
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"

  /** A record of a page, with the rows it holds itself. */
  export interface PageRecord {
    id: string
    rows: GridRow[]
  }
</script>

<script lang="ts">
  /** A grid with a page's own rows. The view is drawn anew for another record. */
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import { piece } from "../grid/grid-helpers"
  import { resolveCell } from "../grid/values"
  import Grid from "./Grid.svelte"

  let { page }: { page: { value: PageRecord } } = $props()
  const ids = ["a", "b"]
  const grid = useDataGrid<GridRow>({
    columnIds: ids,
    createEmptyRow: id => ({ id }),
    rows: () => page.value.rows,
    onRowsChange: rows => (page.value = { ...page.value, rows }),
  })
</script>

{#key page.value.id}
  <Grid {grid} {ids} cell={piece(GridTextCell, { resolveCell })} />
{/key}
