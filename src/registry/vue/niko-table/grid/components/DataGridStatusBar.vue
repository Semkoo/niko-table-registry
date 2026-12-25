<script setup lang="ts">
/**
 * Count, sum, average, minimum and maximum of the selected cells. Put it inside
 * `DataGrid`, for example under the table.
 */
import { computed, type HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { useDataGridContext } from "../lib/use-data-grid-context"
import type { CellState } from "../types/grid-cell"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    /** It shows from this many selected cells on. */
    minCells?: number
  }>(),
  { minCells: 2 },
)

/** Past this many cells it only counts them: adding up would slow a drag. */
const MAX_CELLS = 20_000
const PLAIN_NUMBER = /^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/

const { selectionBounds, rows, columnIds } = useDataGridContext()

function numberOf(raw: string) {
  const text = raw.trim()
  return PLAIN_NUMBER.test(text) ? Number(text.replaceAll(",", "")) : undefined
}

const format = (value: number) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 2 })

/** The label and the value of each number to show. */
const stats = computed<[label: string, value: string][]>(() => {
  const bounds = selectionBounds.value
  if (!bounds) return []
  const { minRow, maxRow, minColIndex, maxColIndex } = bounds
  const size = (maxRow - minRow + 1) * (maxColIndex - minColIndex + 1)
  if (size < props.minCells) return []
  if (size > MAX_CELLS) return [["Selected", `${size.toLocaleString()} cells`]]

  const columns = columnIds.value.slice(minColIndex, maxColIndex + 1)
  const filled = rows.value
    .slice(minRow, maxRow + 1)
    .flatMap(row =>
      columns.map(
        id => (row.original[id] as CellState<string> | undefined)?.raw ?? "",
      ),
    )
    .filter(raw => raw !== "")
  const numbers = filled.map(numberOf).filter(value => value !== undefined)
  const count: [string, string] = ["Count", filled.length.toLocaleString()]
  if (!numbers.length) return [count]
  const sum = numbers.reduce((total, value) => total + value, 0)
  return [
    count,
    ["Sum", format(sum)],
    ["Avg", format(sum / numbers.length)],
    ["Min", format(Math.min(...numbers))],
    ["Max", format(Math.max(...numbers))],
  ]
})
</script>

<template>
  <div
    v-if="stats.length"
    :class="
      cn(
        'flex flex-wrap items-center justify-end gap-x-4 border-t border-border bg-muted/30 px-3 py-1 text-xs text-muted-foreground tabular-nums',
        props.class,
      )
    "
  >
    <span v-for="[label, value] in stats" :key="label">
      {{ label }}
      <span class="font-medium text-foreground">{{ value }}</span>
    </span>
  </div>
</template>
