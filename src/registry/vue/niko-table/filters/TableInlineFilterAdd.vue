<script setup lang="ts" generic="TData extends RowData">
/** The list behind "Add filter": pick a column, then a value for it. */
import { computed, nextTick, shallowRef, useTemplateRef } from "vue"
import { BadgeCheck } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { dataTableConfig } from "../config/data-table"
import { columnTitle } from "../lib/column-title"
import { FILTER_VARIANTS } from "../lib/constants"
import { useRuleEditor, withNewRule } from "../lib/use-rule-editor"
import type { DataTableColumn } from "../types"
import TableDateCalendar from "./TableDateCalendar.vue"
import TableFacetedFilterContent from "./TableFacetedFilterContent.vue"
import TableFieldList from "./TableFieldList.vue"

const emit = defineEmits<{ add: [] }>()
const { columns, rules, setRules, optionsFor } = useRuleEditor<TData>()

const column = shallowRef<DataTableColumn<TData>>()
const text = shallowRef<string | number>("")
const box = useTemplateRef("box")

const title = computed(() =>
  column.value ? columnTitle(column.value, column.value.id) : "",
)
const variant = computed(() => column.value?.columnDef.meta?.variant)
const isDate = computed(
  () =>
    variant.value === FILTER_VARIANTS.DATE ||
    variant.value === FILTER_VARIANTS.DATE_RANGE,
)
/** What there is to pick from, for a column that has a list. */
const options = computed(() => {
  if (!column.value) return undefined
  if (variant.value === FILTER_VARIANTS.BOOLEAN) {
    return [...dataTableConfig.booleanValues]
  }
  return variant.value === FILTER_VARIANTS.SELECT ||
    variant.value === FILTER_VARIANTS.MULTI_SELECT
    ? optionsFor(column.value.id).filter(({ count }) => count !== 0)
    : undefined
})
const isNumber = computed(
  () =>
    variant.value === FILTER_VARIANTS.NUMBER ||
    variant.value === FILTER_VARIANTS.RANGE,
)

async function show(next: DataTableColumn<TData> | undefined) {
  column.value = next
  text.value = ""
  await nextTick()
  box.value?.querySelector<HTMLElement>("input, button")?.focus()
}
/** Backspace in an empty field goes back to the columns. */
function goBack(event: KeyboardEvent) {
  const { target } = event
  if (!column.value) return
  if (target instanceof HTMLInputElement && target.value !== "") return
  event.preventDefault()
  void show(undefined)
}
function add(value: unknown) {
  const picked = String(value ?? "")
  if (!column.value || picked.trim() === "") return
  setRules(withNewRule(rules.value, column.value, picked))
  emit("add")
}
</script>

<template>
  <div ref="box" @keydown.delete="goBack">
    <TableFieldList v-if="!column" :columns="columns" @select="show" />
    <TableFacetedFilterContent
      v-else-if="options"
      :title="title"
      :options="options"
      :selected-values="new Set()"
      @select="add($event.value)"
    />
    <TableDateCalendar
      v-else-if="isDate"
      :dates="[]"
      :label="title"
      @select="add($event[0])"
    />
    <form v-else class="flex flex-col gap-2 p-2" @submit.prevent="add(text)">
      <Input
        v-model="text"
        :type="isNumber ? 'number' : 'text'"
        :step="isNumber ? 'any' : undefined"
        :aria-label="title"
        :placeholder="title"
        class="h-8"
      />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        class="w-full min-w-0 justify-start font-normal"
        :disabled="String(text).trim() === ''"
      >
        <BadgeCheck />
        <span class="truncate">
          {{
            String(text).trim() === ""
              ? "Type to add filter..."
              : `Filter by "${text}"`
          }}
        </span>
      </Button>
    </form>
  </div>
</template>
