<script setup lang="ts" generic="TData extends RowData">
/** One sort in the sort menu: its column, its direction and a remove button. */
import { computed, ref } from "vue"
import { ChevronsUpDown, Trash2 } from "@lucide/vue"
import type { ColumnSort, RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SORT_LABELS } from "../config/data-table"
import { columnTitle } from "../lib/column-title"
import { FILTER_VARIANTS } from "../lib/constants"
import type { DataTableColumn, DataTableInstance } from "../types"
import TableDndListHandle from "./TableDndListHandle.vue"
import TableFieldList from "./TableFieldList.vue"

const props = defineProps<{
  table: DataTableInstance<TData>
  sort: ColumnSort
  /** The columns this sort can move to. */
  columns: DataTableColumn<TData>[]
}>()
const emit = defineEmits<{ change: [sort: ColumnSort]; remove: [] }>()

const isPicking = ref(false)
const column = computed(() => props.table.getColumn(props.sort.id))
const title = computed(() => columnTitle(column.value, props.sort.id))
const labels = computed(
  () =>
    SORT_LABELS[column.value?.columnDef.meta?.variant ?? FILTER_VARIANTS.TEXT],
)
</script>

<template>
  <Popover v-model:open="isPicking">
    <PopoverTrigger as-child>
      <Button
        type="button"
        data-slot="sort-field"
        title="Select field to sort"
        variant="outline"
        size="sm"
        class="w-44 min-w-0 shrink justify-between rounded font-normal"
      >
        <span class="truncate">{{ title }}</span>
        <ChevronsUpDown class="opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-44 p-0">
      <TableFieldList
        :columns="columns"
        @select="emit('change', { ...sort, id: $event.id })"
      />
    </PopoverContent>
  </Popover>
  <Select
    :model-value="sort.desc ? 'desc' : 'asc'"
    @update:model-value="emit('change', { ...sort, desc: $event === 'desc' })"
  >
    <SelectTrigger
      :aria-label="`${title} direction`"
      size="sm"
      class="w-24 shrink-0 rounded"
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent :aria-label="`${title} direction`">
      <SelectItem value="asc">{{ labels.asc }}</SelectItem>
      <SelectItem value="desc">{{ labels.desc }}</SelectItem>
    </SelectContent>
  </Select>
  <Button
    type="button"
    :aria-label="`Remove ${title} sort`"
    variant="outline"
    size="icon"
    class="size-8 shrink-0 rounded"
    @click="emit('remove')"
  >
    <Trash2 />
  </Button>
  <TableDndListHandle :aria-label="`Reorder ${title} sort`" />
</template>
