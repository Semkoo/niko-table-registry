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
import { useTableState } from "../lib/use-table-state"

const props = withDefaults(
  defineProps<{
    /** `v-model:open`. Left out, the panel keeps it itself. */
    open?: boolean
    defaultOpen?: boolean
    /** The side it slides in from. */
    side?: "left" | "right"
  }>(),
  { open: undefined, side: "right" },
)
const emit = defineEmits<{ "update:open": [open: boolean] }>()

const [open, setOpen] = useTableState(
  () => props.open,
  value => emit("update:open", value),
  props.defaultOpen,
)
provide(dataTableAsideKey, { open, setOpen, side: toRef(() => props.side) })
</script>

<template>
  <slot />
</template>
