<script setup lang="ts" generic="TData extends RowData">
/** "and" or "or", between a filter rule and the one before it. */
import type { HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { dataTableConfig } from "../config/data-table"
import { JOIN_OPERATORS } from "../lib/constants"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  class?: HTMLAttributes["class"]
}>()
const { update } = useRuleEditor<TData>()

function pick(value: unknown) {
  const joinOperator = dataTableConfig.joinOperators.find(o => o === value)
  if (joinOperator) update(props.rule, { joinOperator })
}
</script>

<template>
  <Select
    :model-value="rule.joinOperator ?? JOIN_OPERATORS.AND"
    @update:model-value="pick"
  >
    <SelectTrigger
      aria-label="Select join operator"
      size="sm"
      :class="props.class"
    >
      <SelectValue />
    </SelectTrigger>
    <SelectContent aria-label="Select join operator">
      <SelectItem
        v-for="operator in dataTableConfig.joinOperators"
        :key="operator"
        :value="operator"
      >
        {{ operator }}
      </SelectItem>
    </SelectContent>
  </Select>
</template>
