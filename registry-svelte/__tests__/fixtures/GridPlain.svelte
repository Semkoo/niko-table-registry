<script lang="ts">
  /** A cell of the page itself, with nothing to focus. */
  import { useGridCell } from "#lib/components/niko-table/grid/hooks/use-grid-cell.js"

  const grid = useGridCell()
</script>

<span>{grid.cell.raw}</span>
