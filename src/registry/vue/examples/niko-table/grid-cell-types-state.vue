<script setup lang="ts">
import { ref } from "vue"
import GridCellTypes from "./grid-cell-types.vue"
import GridStateCard from "./grid-basic-state/GridStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so everything starts over. -->
  <GridCellTypes :key="version" v-slot="{ grid }">
    <GridStateCard :grid="grid" @reset="version++" />
  </GridCellTypes>
</template>
