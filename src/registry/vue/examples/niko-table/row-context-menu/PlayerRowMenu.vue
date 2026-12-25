<script lang="ts">
export type Player = {
  id: string
  name: string
  team: string
  status: "Active" | "Injured"
}
</script>

<script setup lang="ts">
/**
 * The row's actions, written once. It finds its row by itself, and its pieces
 * become a dropdown or a right-click menu, whichever they are in.
 */
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"

const emit = defineEmits<{ view: [player: Player]; remove: [player: Player] }>()
const player = useDataTableRow<Player>()
</script>

<template>
  <RowMenuItem @select="emit('view', player)">View profile</RowMenuItem>
  <RowMenuSeparator />
  <RowMenuItem variant="destructive" @select="emit('remove', player)">
    Remove player
  </RowMenuItem>
</template>
