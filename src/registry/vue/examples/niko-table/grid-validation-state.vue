<script setup lang="ts">
import { ref } from "vue"
import GridValidation from "./grid-validation.vue"
import GridStateCard from "./grid-basic-state/GridStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so everything starts over. -->
  <GridValidation :key="version" v-slot="{ grid, invalidCount }">
    <GridStateCard
      :grid="grid"
      :more="{ 'Invalid Rows': invalidCount }"
      @reset="version++"
    />
  </GridValidation>
</template>
