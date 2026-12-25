<script setup lang="ts">
/**
 * A panel beside the table, for filters or a row's details. It draws nothing
 * itself. A button far from its panel gets its own `DataTableAside`: give both
 * the same `v-model:open`.
 *
 * @example
 * <DataTableAside v-model:open="open" side="left">
 *   <DataTableAsideContent width="w-80">
 *     <DataTableAsideHeader>
 *       <DataTableAsideTitle>Filters</DataTableAsideTitle>
 *       <DataTableAsideClose />
 *     </DataTableAsideHeader>
 *   </DataTableAsideContent>
 * </DataTableAside>
 */
import { provide, toRef } from "vue"
import { dataTableAsideKey } from "../lib/use-data-table-aside"

const props = withDefaults(
  defineProps<{
    /** The side it slides in from. */
    side?: "left" | "right"
  }>(),
  { side: "right" },
)
/** Without `v-model`, the panel starts as `open` says and keeps it itself. */
const open = defineModel<boolean>("open", { default: false })

provide(dataTableAsideKey, { open, side: toRef(() => props.side) })
</script>

<template>
  <slot />
</template>
