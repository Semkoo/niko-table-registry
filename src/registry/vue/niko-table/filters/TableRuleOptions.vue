<script setup lang="ts" generic="TData extends RowData">
/** The value of a filter rule on a select column, picked from its options. */
import { computed, ref, type HTMLAttributes } from "vue"
import { ChevronsUpDown } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { FILTER_VARIANTS } from "../lib/constants"
import { useRuleEditor } from "../lib/use-rule-editor"
import type { ExtendedColumnFilter } from "../types"
import TableFacetedFilterContent from "./TableFacetedFilterContent.vue"

const props = defineProps<{
  rule: ExtendedColumnFilter<TData>
  /** The column's title. */
  title: string
  placeholder?: string
  class?: HTMLAttributes["class"]
}>()
const { update, optionsFor, optionOf } = useRuleEditor<TData>()
const open = ref(false)

const multiple = computed(
  () => props.rule.variant === FILTER_VARIANTS.MULTI_SELECT,
)
const values = computed(() => [props.rule.value].flat().filter(Boolean))
const picked = computed(() =>
  values.value.map(value => optionOf(props.rule.id, value)),
)
// Options with no rows left are hidden, but never a picked one.
const options = computed(() =>
  open.value
    ? optionsFor(props.rule.id).filter(
        ({ count, value }) => count !== 0 || values.value.includes(value),
      )
    : [],
)

function pick(value: string) {
  const isOn = values.value.includes(value)
  if (multiple.value) {
    update(props.rule, {
      value: isOn
        ? values.value.filter(other => other !== value)
        : [...values.value, value],
    })
    return
  }
  update(props.rule, { value: isOn ? "" : value })
  open.value = false
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        type="button"
        :aria-label="`${title} filter value${multiple ? 's' : ''}`"
        variant="outline"
        size="sm"
        :class="props.class"
      >
        <span v-if="picked.length === 0" class="truncate text-muted-foreground">
          {{ placeholder ?? `Select option${multiple ? "s" : ""}...` }}
        </span>
        <Badge
          v-else-if="picked.length > 2"
          variant="secondary"
          class="rounded-sm px-1 font-normal"
        >
          {{ picked.length }} selected
        </Badge>
        <template v-else>
          <Badge
            v-for="option in picked"
            :key="option.value"
            variant="secondary"
            class="min-w-0 rounded-sm px-1 font-normal"
          >
            <component :is="option.icon" v-if="option.icon" />
            <span class="truncate">{{ option.label }}</span>
          </Badge>
        </template>
        <ChevronsUpDown class="ml-auto opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" class="w-52 p-0">
      <TableFacetedFilterContent
        :title="`Search ${title} options`"
        :options="options"
        :selected-values="new Set(values)"
        :multiple="multiple"
        @select="pick($event.value)"
      />
    </PopoverContent>
  </Popover>
</template>
