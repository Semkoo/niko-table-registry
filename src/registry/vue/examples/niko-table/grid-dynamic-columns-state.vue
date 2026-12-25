<script setup lang="ts">
import { ref } from "vue"
import GridDynamicColumns from "./grid-dynamic-columns.vue"
import GridStateCard from "./grid-basic-state/GridStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so everything starts over. -->
  <GridDynamicColumns :key="version" v-slot="{ grid, columns }">
    <GridStateCard
      :grid="grid"
      :more="{
        'Column Count': columns.columnIds.length,
        'Column Ids': columns.columnIds,
        Columns: columns.columns,
      }"
      @reset="version++"
    />
  </GridDynamicColumns>
</template>
