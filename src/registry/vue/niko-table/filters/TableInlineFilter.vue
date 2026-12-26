<script setup lang="ts" generic="TData extends RowData">
/**
 * The filter rules as chips in the toolbar, each one edited in place. F opens
 * "Add filter", Shift+F removes the last. The default slot is the right end.
 */
import { useTemplateRef, type HTMLAttributes } from "vue"
import { ListFilter, X } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { columnTitle } from "../lib/column-title"
import { provideRuleEditor } from "../lib/use-rule-editor"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableInstance,
  ExtendedColumnFilter,
  RuleEditorProps,
} from "../types"
import TableInlineFilterAdd from "./TableInlineFilterAdd.vue"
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

const addButton = useTemplateRef<{ $el: HTMLElement }>("addButton")
const { rules, open, remove, reset } = provideRuleEditor(
  props,
  filters => emit("update:filters", filters),
  { addButton },
)
const titleOf = (columnId: string) =>
  columnTitle(props.table.getColumn(columnId), columnId)
const iconOf = (columnId: string) =>
  props.table.getColumn(columnId)?.columnDef.meta?.icon

function removeByKey(event: KeyboardEvent, rule: ExtendedColumnFilter<TData>) {
  if (event.target instanceof HTMLInputElement) return
  event.preventDefault()
  void remove(rule)
}
</script>

<template>
  <div
    role="toolbar"
    aria-label="Filters"
    aria-orientation="horizontal"
    :class="
      cn('flex w-full items-start justify-between gap-2 p-1', props.class)
    "
  >
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <div v-if="rules.length > 0" role="list" class="contents">
        <div
          v-for="(rule, index) in rules"
          :key="rule.filterId"
          role="listitem"
          class="flex max-w-full flex-wrap items-center gap-2"
          @keydown.delete="removeByKey($event, rule)"
        >
          <TableRuleJoin
            v-if="index > 0"
            :rule="rule"
            class="w-20 text-xs font-medium uppercase"
          />
          <!-- One chip: its parts share their borders. -->
          <div
            class="flex h-8 max-w-full items-center rounded-md bg-background *:rounded-none *:shadow-none *:not-first:-ml-px *:first:rounded-l-md *:last:rounded-r-md *:focus-visible:z-10"
          >
            <TableRuleField :rule="rule" class="min-w-0 shrink font-normal">
              <template v-if="iconOf(rule.id)" #icon>
                <component
                  :is="iconOf(rule.id)"
                  class="text-muted-foreground"
                />
              </template>
            </TableRuleField>
            <TableRuleOperator
              :rule="rule"
              class="shrink-0 px-2.5 [&_svg]:hidden"
            />
            <TableRuleValue
              :rule="rule"
              class="min-w-16 shrink px-1.5 data-[slot=input]:w-24 data-[slot=range]:w-32 data-[slot=range]:gap-0 data-[slot=range]:px-0"
            />
            <Button
              type="button"
              :aria-label="`Remove ${titleOf(rule.id)} filter`"
              :title="`Remove ${titleOf(rule.id)} filter`"
              variant="outline"
              size="sm"
              class="px-1.5"
              @click="remove(rule)"
            >
              <X class="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
      <Button
        v-if="rules.length > 0"
        type="button"
        aria-label="Clear all filters"
        title="Clear all filters"
        variant="outline"
        size="icon"
        class="size-8"
        @click="reset"
      >
        <X />
      </Button>
      <Popover v-model:open="open">
        <PopoverTrigger as-child>
          <Button
            ref="addButton"
            type="button"
            aria-label="Open filter command menu"
            title="Add filter (Press F)"
            variant="outline"
            size="sm"
            @keydown.delete.prevent="remove(rules.at(-1))"
          >
            <ListFilter />
            Add filter
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" class="w-auto min-w-56 p-0">
          <TableInlineFilterAdd @add="open = false" />
        </PopoverContent>
      </Popover>
    </div>
    <div v-if="$slots.default" class="flex items-center gap-2"><slot /></div>
  </div>
</template>
