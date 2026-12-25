<script setup lang="ts">
import { ref } from "vue"
import SchedulesGrid from "./grid-all-features/SchedulesGrid.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so "Reset" starts everything over. -->
  <SchedulesGrid :key="version" @reset="version++" />
</template>
