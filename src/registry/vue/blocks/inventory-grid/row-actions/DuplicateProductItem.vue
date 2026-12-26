<script setup lang="ts">
import { Copy } from "@lucide/vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataGridContext } from "@/components/niko-table/grid/lib/use-data-grid-context"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"

const emit = defineEmits<{ select: [product: GridRow] }>()
const product = useDataTableRow<GridRow>()
const { grid } = useDataGridContext()
</script>

<template>
  <RowMenuItem
    :disabled="grid.rows.length >= grid.maxRows"
    @select="emit('select', product)"
  >
    <Copy class="size-4" />
    Duplicate
  </RowMenuItem>
</template>
