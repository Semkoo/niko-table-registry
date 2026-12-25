<script setup lang="ts" generic="TData extends RowData">
/** How a filter rule compares: "contains", "is", "is between". */
import { computed, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getCompatibleFilterValueForOperator,
  getFilterOperators,
} from "../lib/data-table"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  class?: HTMLAttributes["class"]
}>()
const { update } = useRuleEditor<TData>()
const operators = computed(() => getFilterOperators(props.rule.variant))

function pick(value: unknown) {
  const operator = operators.value.find(o => o.value === value)?.value
  if (!operator) return
  update(props.rule, {
    operator,
    value: getCompatibleFilterValueForOperator(operator, props.rule.value),
  })
}
</script>

<template>
  <Select :model-value="rule.operator" @update:model-value="pick">
    <SelectTrigger
      aria-label="Select operator"
      title="Change operator"
      size="sm"
      :class="['lowercase', props.class]"
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent aria-label="Select operator">
      <SelectItem
        v-for="operator in operators"
        :key="operator.value"
        :value="operator.value"
        class="lowercase"
      >
        {{ operator.label }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
