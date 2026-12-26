<script lang="ts">
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"

  let { onSelect }: { onSelect?: (product: GridRow) => void } = $props()

  const product = useDataTableRow<GridRow>()
  const { grid } = useDataGridContext()
</script>

<!-- A grid always keeps one row. -->
<RowMenuItem
  variant="destructive"
  disabled={grid.rows.length <= 1}
  onSelect={() => onSelect?.(product.current)}
>
  <Trash2 class="size-4" />
  Delete product
</RowMenuItem>
