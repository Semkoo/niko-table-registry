<script lang="ts">
  /** Hands the test what the grid's own pieces read. */
  import { useDataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { probe } from "../grid/values"

  probe.grid = useDataGridContext()
  probe.table = useDataTable<GridRow>()
</script>
