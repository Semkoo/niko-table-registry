<script setup lang="ts">
import { Trash2 } from "@lucide/vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataGridContext } from "@/components/niko-table/grid/lib/use-data-grid-context"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"

const emit = defineEmits<{ select: [product: GridRow] }>()
const product = useDataTableRow<GridRow>()
const { grid } = useDataGridContext()
</script>

<template>
  <!-- A grid always keeps one row. -->
  <RowMenuItem
    variant="destructive"
    :disabled="grid.rows.length <= 1"
    @select="emit('select', product)"
  >
    <Trash2 class="size-4" />
    Delete product
  </RowMenuItem>
</template>
