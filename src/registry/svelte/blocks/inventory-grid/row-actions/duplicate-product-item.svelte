<script lang="ts">
  import Copy from "@lucide/svelte/icons/copy"
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"

  let { onSelect }: { onSelect?: (product: GridRow) => void } = $props()

  const product = useDataTableRow<GridRow>()
  const { grid } = useDataGridContext()
</script>

<RowMenuItem
  disabled={grid.rows.length >= grid.maxRows}
  onSelect={() => onSelect?.(product.current)}
>
  <Copy class="size-4" />
  Duplicate
</RowMenuItem>
