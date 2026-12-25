<script setup lang="ts" generic="TData extends RowData, TValue">
/** The two number fields, the slider and the Clear button of a slider filter. */
import { computed, ref, useId, watch } from "vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { columnTitle } from "../lib/column-title"
import { useSliderFilter } from "../lib/use-slider-filter"
import type {
  DataTableColumn,
  SliderFilterEmits,
  SliderFilterProps,
} from "../types"

const props = defineProps<
  SliderFilterProps & { column: DataTableColumn<TData, TValue> }
>()
const emit = defineEmits<SliderFilterEmits>()

const { unit, limits, filter, range } = useSliderFilter(props, value =>
  emit("valueChange", value),
)
const title = computed(() =>
  columnTitle(props.column, props.column.id, props.title),
)
const description = computed(() => props.column.columnDef.meta?.description)
const descriptionId = useId()
const ENDS = ["minimum", "maximum"] as const

// What the fields show: the range, or what is being typed until it is one.
const typed = ref<(string | number)[]>([...range.value])
/** Equal, also when both are NaN (a filter value that is no number). */
const isSame = (a: unknown, b: unknown) => [a].includes(b)
watch([range, () => !filter.value], ([next, isOff], [last]) => {
  // An end that changed shows its new value. The other keeps what is typed.
  next.forEach((value, end) => {
    if (isOff || !isSame(value, last[end])) typed.value[end] = value
  })
})

function type(end: number, text: string | number) {
  typed.value[end] = text
  const value = Number(text)
  const next: [number, number] = [...range.value]
  next[end] = value
  const isInRange =
    end === 0
      ? value >= limits.value.min && value <= next[1]
      : value <= limits.value.max && value >= next[0]
  if (text !== "" && isInRange) filter.value = next
}

function slide(value: number[] | undefined) {
  const [min, max] = value ?? []
  if (min !== undefined && max !== undefined) filter.value = [min, max]
}

function clear() {
  typed.value = [limits.value.min, limits.value.max]
  filter.value = undefined
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p
      v-if="description"
      :id="descriptionId"
      class="max-w-64 text-xs text-muted-foreground"
    >
      {{ description }}
    </p>
    <div class="flex items-center gap-2">
      <div v-for="(name, end) in ENDS" :key="name" class="relative flex-1">
        <Input
          type="number"
          inputmode="decimal"
          :aria-label="`${title} ${name} value`"
          :aria-describedby="description ? descriptionId : undefined"
          :min="limits.min"
          :max="limits.max"
          step="any"
          :placeholder="String(end === 0 ? limits.min : limits.max)"
          :model-value="typed[end]"
          :class="cn('h-8 w-full', unit && 'pr-8')"
          @update:model-value="type(end, $event)"
        />
        <span
          v-if="unit"
          class="absolute inset-y-0.5 right-0.5 flex items-center rounded-r-md bg-accent px-2 text-sm text-muted-foreground"
        >
          {{ unit }}
        </span>
      </div>
    </div>
    <Slider
      role="group"
      :aria-label="`${title} slider`"
      :min="limits.min"
      :max="limits.max"
      :step="limits.step"
      :model-value="range"
      class="my-1"
      @update:model-value="slide"
    />
    <Button
      type="button"
      :aria-label="`Clear ${title} filter`"
      variant="outline"
      size="sm"
      @click="clear"
    >
      Clear
    </Button>
  </div>
</template>
