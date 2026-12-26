<script setup lang="ts">
import { ref } from "vue"
import GridSave from "./grid-save.vue"
import GridStateCard from "./grid-basic-state/GridStateCard.vue"

const version = ref(0)
</script>

<template>
  <!-- With another key it is another grid, so everything starts over. -->
  <GridSave :key="version" v-slot="{ grid, changes }">
    <GridStateCard
      :grid="grid"
      :more="{
        'Is Dirty': changes.isDirty,
        'Dirty Row Ids': [...changes.dirtyRowIds],
        'Failed Row Ids': [...changes.failedRowIds],
      }"
      @reset="version++"
    />
  </GridSave>
</template>
