<script setup lang="ts" generic="TData extends RowData">
/** The column of a filter rule. Another one starts the rule over. */
import { ref, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { columnTitle } from "../lib/column-title"
import { emptyRule, useRuleEditor } from "../lib/use-rule-editor"
import type { DataTableColumn, ExtendedColumnFilter } from "../types"
import TableFieldList from "./TableFieldList.vue"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  class?: HTMLAttributes["class"]
}>()
const { table, columns, update } = useRuleEditor<TData>()
const open = ref(false)

function pick(column: DataTableColumn<TData>) {
  update(props.rule, emptyRule(column))
  open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        title="Select field to filter"
        variant="outline"
        size="sm"
        :class="props.class"
      >
        <slot name="icon" />
        <span class="truncate">
          {{ columnTitle(table().getColumn(rule.id), rule.id) }}
        </span>
        <slot />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-48 p-0">
      <TableFieldList
        :columns="columns"
        :selected-id="rule.id"
        @select="pick"
      />
    </PopoverContent>
  </Popover>
</template>
