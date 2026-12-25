<script setup lang="ts">
/** What you can do with a product: behind the "…" button and on right-click. */
import { Copy, Trash2 } from "@lucide/vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataGridContext } from "@/components/niko-table/grid/lib/use-data-grid-context"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"

const emit = defineEmits<{
  duplicate: [product: GridRow]
  remove: [product: GridRow]
}>()
const product = useDataTableRow<GridRow>()
const { grid } = useDataGridContext()
</script>

<template>
  <RowMenuItem
    :disabled="grid.rows.length >= grid.maxRows"
    @select="emit('duplicate', product)"
  >
    <Copy class="size-4" />
    Duplicate
  </RowMenuItem>
  <!-- A grid always keeps one row. -->
  <RowMenuItem
    variant="destructive"
    :disabled="grid.rows.length <= 1"
    @select="emit('remove', product)"
  >
    <Trash2 class="size-4" />
    Delete product
  </RowMenuItem>
</template>
