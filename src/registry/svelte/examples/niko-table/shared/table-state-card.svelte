<script lang="ts">
  /**
   * What the table holds right now, and a button to put it back as it started.
   * For looking at only: leave it out of your copy. The children add lines of
   * your own, as `<dt>` and `<dd>`.
   */
  import type { Snippet } from "svelte"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import { getSearchText } from "#lib/components/niko-table/lib/data-table.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "#lib/components/ui/card/index.js"
  import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
  } from "#lib/components/ui/collapsible/index.js"

  let {
    onReset,
    children,
  }: {
    /** The table is back as it started. Put back what you keep yourself. */
    onReset?: () => void
    children?: Snippet
  } = $props()

  const { table } = useDataTable()

  const read = () => ({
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
  })
  const start = read()
  const now = $derived(read())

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
    onReset?.()
  }

  const count = (record: object) => Object.values(record).filter(Boolean).length
  const lines = $derived.by(() => {
    const rules = (
      now.globalFilter as { filters?: { joinOperator?: string }[] }
    ).filters
    const pinned = [
      ...(now.columnPinning.start ?? []),
      ...(now.columnPinning.end ?? []),
    ]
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

<Card>
  <CardHeader>
    <CardTitle>Table State</CardTitle>
    <CardDescription>What the table holds right now</CardDescription>
    <CardAction>
      <Button type="button" variant="outline" size="sm" onclick={reset}>
        Reset All State
      </Button>
    </CardAction>
  </CardHeader>
  <CardContent class="space-y-4 text-xs">
    <dl
      class="grid grid-cols-[auto_1fr] gap-2 text-muted-foreground [&>dd]:text-right [&>dd]:wrap-anywhere [&>dd]:text-foreground [&>dt]:font-medium"
    >
      {@render children?.()}
      {#each lines as [name, value] (name)}
        <dt>{name}:</dt>
        <dd>{value}</dd>
      {/each}
    </dl>
    <Collapsible class="border-t pt-4">
      <CollapsibleTrigger
        class="flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90"
      >
        <ChevronRight class="size-3.5 transition-transform" />
        View Full State Object
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre class="mt-4 overflow-auto rounded bg-muted p-2">{JSON.stringify(
            now,
            null,
            2,
          )}</pre>
      </CollapsibleContent>
    </Collapsible>
  </CardContent>
</Card>
