<script setup lang="ts">
/** One action. It finds its row by itself, and fits whichever menu it is in. */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Player } from "./players"

const emit = defineEmits<{ select: [player: Player] }>()
const player = useDataTableRow<Player>()
</script>

<template>
  <RowMenuItem @select="emit('select', player)"> View profile </RowMenuItem>
</template>
