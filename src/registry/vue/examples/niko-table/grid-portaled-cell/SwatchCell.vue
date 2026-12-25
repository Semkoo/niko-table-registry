<script setup lang="ts">
/** A cell of your own: a colour, picked from a palette. */
import { computed } from "vue"
import GridCellDisplay from "@/components/niko-table/grid/cells/GridCellDisplay.vue"
import { useGridCell } from "@/components/niko-table/grid/lib/use-grid-cell"
import SwatchEditor from "./SwatchEditor.vue"

export type Swatch = { name: string; hex: string }

const props = defineProps<{ palette: Swatch[] }>()

const { cell, isEditing } = useGridCell()
const picked = computed(() =>
  props.palette.find(({ name }) => name === cell.value.value),
)
</script>

<template>
  <!-- The popover is only there while this one cell is open. -->
  <SwatchEditor v-if="isEditing" :palette="palette" :picked="picked" />
  <GridCellDisplay v-else>
    <span v-if="picked" class="flex items-center gap-2">
      <span
        class="size-3 shrink-0 rounded-full border"
        :style="{ backgroundColor: picked.hex }"
      />
      {{ picked.name }}
    </span>
    <span v-else class="text-muted-foreground">
      {{ cell.raw || "Pick a color" }}
    </span>
  </GridCellDisplay>
</template>
