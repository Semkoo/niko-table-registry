<script setup lang="ts" generic="TData extends RowData">
/**
 * A menu of filter rules ("Name contains a, or Price is over 10"): add,
 * change, remove, and drag to reorder. F opens it, Shift+F removes the last.
 */
import { computed, useId, useTemplateRef, type HTMLAttributes } from "vue"
import { ChevronsUpDown, ListFilter, Trash2 } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { columnTitle } from "../lib/column-title"
import {
  provideRuleEditor,
  reorderRules,
  withNewRule,
} from "../lib/use-rule-editor"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableInstance,
  ExtendedColumnFilter,
  RuleEditorProps,
} from "../types"
import TableDndList from "./TableDndList.vue"
import TableDndListHandle from "./TableDndListHandle.vue"
import TableDndListItem from "./TableDndListItem.vue"
import TableRuleField from "./TableRuleField.vue"
import TableRuleJoin from "./TableRuleJoin.vue"
import TableRuleOperator from "./TableRuleOperator.vue"
import TableRuleValue from "./TableRuleValue.vue"

defineOptions({ tableFeatures: { enableFilters: true } })

const props = withDefaults(
  defineProps<
    RuleEditorProps<TData> & {
      class?: HTMLAttributes["class"]
      table: DataTableInstance<TData>
    }
  >(),
  {
    autoOptions: undefined,
    showCounts: undefined,
    dynamicCounts: undefined,
    limitToFilteredRows: undefined,
  },
)
const emit = defineEmits<{
  "update:filters": [filters: ExtendedColumnFilter<TData>[]]
}>()

useTableFeature()

const id = useId()
const addButton = useTemplateRef<{ $el: HTMLElement }>("addButton")
const { rules, columns, open, remove, reset } = provideRuleEditor(
  props,
  filters => emit("update:filters", filters),
  {
    addButton,
    splitPicks: true,
  },
)
const ordered = computed({
  get: () => rules.value,
  set: next => {
    rules.value = reorderRules(rules.value, next)
  },
})
const titleOf = (columnId: string) =>
  columnTitle(props.table.getColumn(columnId), columnId)

function add() {
  const [column] = columns.value
  if (column) rules.value = withNewRule(rules.value, column)
}
function removeByKey(event: KeyboardEvent, rule: ExtendedColumnFilter<TData>) {
  if (event.target instanceof HTMLInputElement) return
  event.preventDefault()
  void remove(rule)
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        title="Open filter menu (F)"
        variant="outline"
        size="sm"
        :class="props.class"
      >
        <ListFilter />
        Filter
        <Badge
          v-if="rules.length > 0"
          variant="secondary"
          class="h-[18.24px] rounded-[3.2px] px-[5.12px] font-mono text-[10.4px] font-normal"
        >
          {{ rules.length }}
        </Badge>
      </Button>
    </PopoverTrigger>
    <PopoverContent
      :aria-describedby="`${id}-description`"
      :collision-padding="5"
      class="flex w-fit max-w-(--reka-popover-content-available-width) flex-col gap-3.5 p-4 sm:min-w-[380px]"
    >
      <div class="flex flex-col gap-1">
        <h4 class="leading-none font-medium">
          {{ rules.length > 0 ? "Filters" : "No filters applied" }}
        </h4>
        <p
          :id="`${id}-description`"
          class="text-sm text-muted-foreground"
          :class="rules.length > 0 && 'sr-only'"
        >
          {{
            rules.length > 0
              ? "Modify filters to refine your rows."
              : columns.length === 0
                ? "No columns can be filtered. Check enableColumnFilter on your columns."
                : "Add filters to refine your rows."
          }}
        </p>
      </div>
      <TableDndList
        v-if="rules.length > 0"
        v-model="ordered"
        class="flex max-h-[300px] flex-col gap-4 overflow-y-auto p-1 sm:gap-2"
      >
        <!-- On a phone a rule takes two lines. -->
        <TableDndListItem
          v-for="(rule, index) in rules"
          :key="rule.filterId"
          :row-id="rule.filterId"
          :index="index"
          class="flex flex-wrap items-center gap-2 sm:flex-nowrap"
          @keydown.delete="removeByKey($event, rule)"
        >
          <span
            v-if="index === 0"
            class="w-[72px] shrink-0 text-center text-sm text-muted-foreground"
          >
            Where
          </span>
          <TableRuleJoin
            v-else
            :rule="rule"
            class="w-[72px] shrink-0 rounded lowercase"
          />
          <TableRuleField
            :rule="rule"
            class="w-28 justify-between rounded font-normal sm:w-32"
          >
            <ChevronsUpDown class="opacity-50" />
          </TableRuleField>
          <TableRuleOperator :rule="rule" class="w-28 rounded sm:w-32" />
          <TableRuleValue
            :rule="rule"
            class="min-w-36 flex-1 rounded sm:w-44"
          />
          <Button
            type="button"
            :aria-label="`Remove ${titleOf(rule.id)} filter`"
            title="Remove filter"
            variant="outline"
            size="icon"
            class="size-8 shrink-0 rounded"
            @click="remove(rule)"
          >
            <Trash2 />
          </Button>
          <TableDndListHandle
            :aria-label="`Reorder ${titleOf(rule.id)} filter`"
            title="Drag to reorder filters"
          />
        </TableDndListItem>
      </TableDndList>
      <div class="flex w-full items-center gap-2">
        <Button
          ref="addButton"
          type="button"
          title="Add a new filter"
          size="sm"
          class="rounded"
          :disabled="columns.length === 0"
          @click="add"
        >
          Add filter
        </Button>
        <Button
          v-if="rules.length > 0"
          type="button"
          title="Clear all filters"
          variant="outline"
          size="sm"
          class="rounded"
          @click="reset"
        >
          Reset filters
        </Button>
      </div>
    </PopoverContent>
  </Popover>
</template>
