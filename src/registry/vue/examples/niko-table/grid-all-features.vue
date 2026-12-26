<script setup lang="ts">
import { ref } from "vue"
import SchedulesGrid from "./grid-all-features/SchedulesGrid.vue"
import TableStateCard from "./grid-all-features/TableStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so "Reset" starts everything over. -->
  <SchedulesGrid :key="version" v-slot="{ grid, columnCount }">
    <!-- Only to look at: what the grid holds. Not needed. -->
    <TableStateCard
      :grid="grid"
      :column-count="columnCount"
      @reset="version++"
    />
  </SchedulesGrid>
</template>
