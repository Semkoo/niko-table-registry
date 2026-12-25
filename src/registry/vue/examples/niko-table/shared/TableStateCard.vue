<script setup lang="ts">
/**
 * What the table holds right now, and a button to put it back as it started.
 * For looking at only: leave it out of your copy. The slot adds lines of your
 * own, as `<dt>` and `<dd>`.
 */
import { computed } from "vue"
import { ChevronRight } from "@lucide/vue"
import { getSearchText } from "@/components/niko-table/lib/data-table"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

const emit = defineEmits<{
  /** The table is back as it started. Put back what you keep yourself. */
  reset: []
}>()

const { table } = useDataTable()

const state = computed(() => ({
  globalFilter: table.atoms.globalFilter.get(),
  columnFilters: table.atoms.columnFilters.get(),
  sorting: table.atoms.sorting.get(),
  pagination: table.atoms.pagination.get(),
  columnVisibility: table.atoms.columnVisibility.get(),
  columnPinning: table.atoms.columnPinning.get(),
  columnSizing: table.atoms.columnSizing.get(),
  rowSelection: table.atoms.rowSelection.get(),
  expanded: table.atoms.expanded.get(),
  grouping: table.atoms.grouping.get(),
}))

const start = state.value
function reset() {
  table.setGlobalFilter(start.globalFilter)
  table.setColumnFilters(start.columnFilters)
  table.setSorting(start.sorting)
  table.setPagination(start.pagination)
  table.setColumnVisibility(start.columnVisibility)
  table.setColumnPinning(start.columnPinning)
  table.setColumnSizing(start.columnSizing)
  table.setRowSelection(start.rowSelection)
  table.setExpanded(start.expanded)
  table.setGrouping(start.grouping)
  emit("reset")
}

const lines = computed(() => {
  const now = state.value
  const rules = (now.globalFilter as { filters?: { joinOperator?: string }[] })
    .filters
  const pinned = [
    ...(now.columnPinning.start ?? []),
    ...(now.columnPinning.end ?? []),
  ]
  const count = (record: object) => Object.values(record).filter(Boolean).length
  const all: Record<string, string | number | false> = {
    Search: getSearchText(now.globalFilter) || "None",
    Rows: `${table.getFilteredRowModel().rows.length} of ${table.getCoreRowModel().rows.length}`,
    Filters: rules?.length ?? now.columnFilters.length,
    "Filters joined by":
      !!rules &&
      (rules.slice(1).every(rule => rule.joinOperator === "or")
        ? "or"
        : "and, or"),
    Sorting:
      now.sorting
        .map(({ id, desc }) => `${id} ${desc ? "desc" : "asc"}`)
        .join(", ") || "None",
    Page:
      !table.options.manualPagination &&
      `${now.pagination.pageIndex + 1} (size ${now.pagination.pageSize})`,
    "Hidden columns": Object.values(now.columnVisibility).filter(
      isVisible => !isVisible,
    ).length,
    "Pinned columns": pinned.join(", ") || false,
    "Resized columns": count(now.columnSizing) || false,
    "Selected rows": count(now.rowSelection) || false,
    "Open rows": now.expanded === true ? "All" : count(now.expanded) || false,
    "Grouped by": now.grouping.join(", ") || false,
  }
  return Object.entries(all).filter(([, value]) => value !== false)
})
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Table State</CardTitle>
      <CardDescription>What the table holds right now</CardDescription>
      <CardAction>
        <Button variant="outline" size="sm" @click="reset">
          Reset All State
        </Button>
      </CardAction>
    </CardHeader>
    <CardContent class="space-y-4 text-xs">
      <dl
        class="grid grid-cols-[auto_1fr] gap-2 text-muted-foreground [&>dd]:text-right [&>dd]:wrap-anywhere [&>dd]:text-foreground [&>dt]:font-medium"
      >
        <slot />
        <template v-for="[name, value] in lines" :key="name">
          <dt>{{ name }}:</dt>
          <dd>{{ value }}</dd>
        </template>
      </dl>
      <Collapsible class="border-t pt-4">
        <CollapsibleTrigger
          class="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90"
        >
          <ChevronRight class="size-3.5 transition-transform" />
          View Full State Object
        </CollapsibleTrigger>
        <CollapsibleContent>
          <pre class="mt-4 overflow-auto rounded bg-muted p-2">{{
            JSON.stringify(state, null, 2)
          }}</pre>
        </CollapsibleContent>
      </Collapsible>
    </CardContent>
  </Card>
</template>
