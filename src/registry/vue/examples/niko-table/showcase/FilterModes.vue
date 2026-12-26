<script setup lang="ts">
/** The switch between the three filter styles, for both demos. */
import Segmented from "./Segmented.vue"
import SegmentedItem from "./SegmentedItem.vue"
import type { FilterMode } from "./segmented"

const mode = defineModel<FilterMode>({ required: true })
</script>

<template>
  <Segmented v-model="mode" label="Filters">
    <SegmentedItem value="faceted">Faceted</SegmentedItem>
    <SegmentedItem value="menu">Menu</SegmentedItem>
    <SegmentedItem value="inline">Inline</SegmentedItem>
  </Segmented>
</template>
