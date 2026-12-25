<script setup lang="ts" generic="TData extends RowData">
/** The value of a filter rule, with the control its column needs. */
import { computed, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { dataTableConfig } from "../config/data-table"
import { columnTitle } from "../lib/column-title"
import { FILTER_OPERATORS, FILTER_VARIANTS } from "../lib/constants"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"
import TableRangeFilter from "./TableRangeFilter.vue"
import TableRuleDate from "./TableRuleDate.vue"
import TableRuleOptions from "./TableRuleOptions.vue"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  class?: HTMLAttributes["class"]
}>()
const { table, update } = useRuleEditor<TData>()

const column = computed(() => table().getColumn(props.rule.id))
const title = computed(() => columnTitle(column.value, props.rule.id))
const placeholder = computed(() => column.value?.columnDef.meta?.placeholder)

const kind = computed(() => {
  const { operator, variant } = props.rule
  if (operator === FILTER_OPERATORS.EMPTY) return "empty"
  if (operator === FILTER_OPERATORS.NOT_EMPTY) return "not empty"
  switch (variant) {
    case FILTER_VARIANTS.DATE:
    case FILTER_VARIANTS.DATE_RANGE:
      return "date"
    case FILTER_VARIANTS.SELECT:
    case FILTER_VARIANTS.MULTI_SELECT:
      return "options"
    case FILTER_VARIANTS.BOOLEAN:
      return "boolean"
    default:
      if (operator === FILTER_OPERATORS.BETWEEN) return "between"
      return variant === FILTER_VARIANTS.TEXT ? "text" : "number"
  }
})
const single = computed(() => {
  const { value } = props.rule
  return typeof value === "string" ? value : ""
})
// A number for a number field: given text, it would rewrite "1." to "1".
const typed = computed(() =>
  kind.value === "number" && single.value !== ""
    ? Number(single.value)
    : single.value,
)
</script>

<template>
  <div
    v-if="kind === 'empty' || kind === 'not empty'"
    role="status"
    :aria-label="`${title} filter is ${kind}`"
    :class="cn('h-8 border bg-transparent dark:bg-input/30', props.class)"
  />
  <TableRuleDate
    v-else-if="kind === 'date'"
    :rule="rule"
    :title="title"
    :class="cn('justify-start font-normal', props.class)"
  />
  <TableRuleOptions
    v-else-if="kind === 'options'"
    :rule="rule"
    :title="title"
    :placeholder="placeholder"
    :class="cn('font-normal', props.class)"
  />
  <Select
    v-else-if="kind === 'boolean'"
    :model-value="single"
    @update:model-value="update(rule, { value: String($event) })"
  >
    <SelectTrigger
      :aria-label="`${title} boolean filter`"
      size="sm"
      :class="props.class"
    >
      <SelectValue placeholder="Select a value..." />
    </SelectTrigger>
    <SelectContent :aria-label="`${title} boolean filter`">
      <SelectItem
        v-for="option in dataTableConfig.booleanValues"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </SelectItem>
    </SelectContent>
  </Select>
  <TableRangeFilter
    v-else-if="kind === 'between'"
    :rule="rule"
    :title="title"
    :class="props.class"
  />
  <!-- Keyed: `v-model` reads the field's type once, when it is created. -->
  <Input
    v-else
    :key="kind"
    :type="kind"
    :inputmode="kind === 'number' ? 'decimal' : undefined"
    :step="kind === 'number' ? 'any' : undefined"
    :aria-label="`${title} filter value`"
    :placeholder="placeholder ?? 'Enter a value...'"
    :model-value="typed"
    :class="cn('h-8', props.class)"
    @update:model-value="update(rule, { value: String($event) })"
  />
</template>
