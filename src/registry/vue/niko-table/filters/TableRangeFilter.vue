<script setup lang="ts" generic="TData extends RowData">
/** Two number fields for the value of an "is between" filter rule. */
import { computed, ref, watch, type HTMLAttributes } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  /** The column's title. */
  title: string
  class?: HTMLAttributes["class"]
}>()
const { table, update } = useRuleEditor<TData>()
const ENDS = ["minimum", "maximum"] as const

/** What the fields accept: `meta.range`, else what the rows have. */
const limits = computed(() => {
  const column = table().getColumn(props.rule.id)
  const [min, max] =
    column?.columnDef.meta?.range ?? column?.getFacetedMinMaxValues() ?? []
  return min == null || max == null ? [0, 100] : [Number(min), Number(max)]
})
const stored = computed(() => {
  const [min = "", max = ""] = [props.rule.value].flat()
  return [min, max]
})

// What the fields show. Text that is no valid end yet stays only here.
const typed = ref<(string | number)[]>([...stored.value])
watch(stored, (next, last) =>
  next.forEach((value, end) => {
    if (value !== last[end] && value !== String(typed.value[end])) {
      typed.value[end] = value
    }
  }),
)

function type(end: number, text: string | number) {
  typed.value[end] = text
  const next = stored.value.map((value, i) =>
    i === end ? String(text) : value,
  )
  const [min = 0, max = 0] = next.map((value, i) =>
    value === "" ? limits.value[i] : Number(value),
  )
  const [lowest = 0, highest = 0] = limits.value
  if (text === "" || (min >= lowest && max <= highest && min <= max)) {
    update(props.rule, { value: next })
  }
}
</script>

<template>
  <div data-slot="range" :class="cn('flex items-center gap-2', props.class)">
    <Input
      v-for="(name, end) in ENDS"
      :key="name"
      type="number"
      inputmode="decimal"
      step="any"
      :aria-label="`${title} ${name} value`"
      :placeholder="String(limits[end])"
      :min="limits[0]"
      :max="limits[1]"
      :model-value="typed[end]"
      class="h-8 min-w-0 rounded-[inherit]"
      @update:model-value="type(end, $event)"
    />
  </div>
</template>
