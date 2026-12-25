<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { Player } from "./players"

const emit = defineEmits<{ select: [player: Player] }>()
const player = useDataTableRow<Player>()
</script>

<template>
  <RowMenuItem variant="destructive" @select="emit('select', player)">
    Remove player
  </RowMenuItem>
</template>
