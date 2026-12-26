<script setup lang="ts" generic="TData extends RowData">
/**
 * A menu of the table's sorts: add, change, remove, and drag to change which
 * one comes first. S opens it, Shift+S resets the sorting.
 */
import {
  computed,
  nextTick,
  ref,
  useId,
  useTemplateRef,
  type HTMLAttributes,
} from "vue"
import { ArrowDownUp, CircleHelp } from "@lucide/vue"
import type { ColumnSort, RowData } from "@tanstack/vue-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useKeyboardShortcuts } from "../lib/use-keyboard-shortcuts"
import { useTableFeature } from "../lib/use-table-feature"
import type { DataTableInstance } from "../types"
import TableDndList from "./TableDndList.vue"
import TableDndListItem from "./TableDndListItem.vue"
import TableSortMenuItem from "./TableSortMenuItem.vue"

defineOptions({ tableFeatures: { enableSorting: true } })

const props = defineProps<{
  class?: HTMLAttributes["class"]
  table: DataTableInstance<TData>
}>()
const emit = defineEmits<{ sortingChange: [sorting: ColumnSort[]] }>()

useTableFeature()

const id = useId()
const open = ref(false)
const addButton = useTemplateRef("addButton")
const list = useTemplateRef<{ $el: HTMLElement }>("list")

const sorting = computed({
  get: () => props.table.atoms.sorting?.get() ?? [],
  set: next => {
    props.table.setSorting(next)
    emit("sortingChange", next)
  },
})
const columns = computed(() => {
  const used = new Set(sorting.value.map(sort => sort.id))
  return props.table
    .getAllLeafColumns()
    .filter(column => column.getCanSort() && !used.has(column.id))
})
// Without multi-sort, a second sort would only replace the first.
const canAdd = computed(
  () =>
    props.table.options.enableMultiSort !== false || sorting.value.length === 0,
)

function add() {
  const [column] = columns.value
  if (column) sorting.value = [...sorting.value, { id: column.id, desc: false }]
}
async function change(index: number, next: ColumnSort) {
  const isNewField = sorting.value[index]?.id !== next.id
  sorting.value = sorting.value.map((sort, i) => (i === index ? next : sort))
  if (!isNewField) return
  // The row is keyed by its field, so it is a new one: focus goes along. Not
  // before the old row's list has closed, which moves focus too.
  await nextTick()
  requestAnimationFrame(() =>
    list.value?.$el
      .querySelectorAll<HTMLElement>('[data-slot="sort-field"]')
      [index]?.focus(),
  )
}
async function remove(index: number) {
  sorting.value = sorting.value.filter((_, i) => i !== index)
  await nextTick()
  addButton.value?.$el.focus()
}
const reset = () => {
  sorting.value = props.table.initialState.sorting ?? []
}

useKeyboardShortcuts(() => [
  { key: "s", onTrigger: () => (open.value = !open.value) },
  {
    key: "s",
    requireShift: true,
    onTrigger: reset,
    condition: () => sorting.value.length > 0,
  },
])
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="outline"
        size="sm"
        :class="props.class"
        @keydown.delete.prevent="sorting.length > 0 && reset()"
      >
        <ArrowDownUp />
        Sort
        <Badge
          v-if="sorting.length > 0"
          variant="secondary"
          class="h-[18.24px] rounded-[3.2px] px-[5.12px] font-mono text-[10.4px] font-normal"
        >
          {{ sorting.length }}
        </Badge>
      </Button>
    </PopoverTrigger>
    <PopoverContent
      :aria-describedby="`${id}-description`"
      :collision-padding="5"
      class="flex w-fit max-w-(--reka-popover-content-available-width) flex-col gap-3.5 p-4 sm:min-w-[380px]"
    >
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <h4 :id="`${id}-title`" class="leading-none font-medium">
            {{ sorting.length > 0 ? "Sort by" : "No sorting applied" }}
          </h4>
          <Tooltip v-if="sorting.length > 1">
            <TooltipTrigger as-child>
              <CircleHelp
                :tabindex="-1"
                class="size-3.5 cursor-help text-muted-foreground"
              />
            </TooltipTrigger>
            <TooltipContent side="right">
              The order of fields determines sort priority
            </TooltipContent>
          </Tooltip>
        </div>
        <p
          :id="`${id}-description`"
          class="text-sm text-muted-foreground"
          :class="sorting.length > 0 && 'sr-only'"
        >
          <template v-if="sorting.length > 0">
            Modify sorting to organize your rows. The order of fields determines
            sort priority.
          </template>
          <template v-else>Add sorting to organize your rows.</template>
        </p>
      </div>
      <TableDndList
        v-if="sorting.length > 0"
        ref="list"
        v-model="sorting"
        class="flex max-h-[300px] flex-col gap-2 overflow-y-auto p-1"
      >
        <TableDndListItem
          v-for="(sort, index) in sorting"
          :key="sort.id"
          :row-id="sort.id"
          :index="index"
          class="flex items-center gap-2"
          @keydown.delete.prevent="remove(index)"
        >
          <TableSortMenuItem
            :table="table"
            :sort="sort"
            :columns="columns"
            @change="change(index, $event)"
            @remove="remove(index)"
          />
        </TableDndListItem>
      </TableDndList>
      <div class="flex w-full items-center gap-2">
        <Button
          v-if="canAdd"
          ref="addButton"
          type="button"
          size="sm"
          class="rounded"
          :disabled="columns.length === 0"
          @click="add"
        >
          Add sort
        </Button>
        <Button
          v-if="sorting.length > 0"
          type="button"
          variant="outline"
          size="sm"
          class="rounded"
          @click="reset"
        >
          Reset sorting
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
