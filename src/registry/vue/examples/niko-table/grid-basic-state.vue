<script setup lang="ts">
import { ref } from "vue"
import GridBasic from "./grid-basic.vue"
import GridStateCard from "./grid-basic-state/GridStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so everything starts over. -->
  <GridBasic :key="version" v-slot="{ grid }">
    <GridStateCard :grid="grid" @reset="version++" />
  </GridBasic>
</template>
