<script lang="ts">
  /** Shows what a grid holds. All of it is on what `useDataGrid()` returns. */
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import type { DataGridState } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type {
    CellPosition,
    GridRow,
  } from "#lib/components/niko-table/grid/types/grid-cell.js"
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
    grid,
    more = {},
    onReset,
  }: {
    grid: DataGridState<GridRow>
    /** State of your own to show too, by name. */
    more?: Record<string, unknown>
    onReset: () => void
  } = $props()

  const place = (cell: CellPosition | null) =>
    cell ? `${cell.rowId} / ${cell.columnId}` : "None"
  const yesNo = (value: unknown) => (value ? "Yes" : "No")

  function short(value: unknown) {
    if (typeof value === "boolean") return yesNo(value)
    if (Array.isArray(value)) return value.length
    return value || value === 0 ? value : "None"
  }

  const summary = $derived({
    "Focused Cell": place(grid.focusedCell),
    "Editing Cell": place(grid.editingCell),
    "Selection Anchor": place(grid.selectionAnchor),
    "Total Rows": grid.rows.length,
    ...Object.fromEntries(
      Object.entries(more).map(([name, value]) => [name, short(value)]),
    ),
    "Can Undo / Redo": `${yesNo(grid.canUndo)} / ${yesNo(grid.canRedo)}`,
    "Last Commit": grid.lastCommit
      ? `${grid.lastCommit.kind} (seq ${grid.lastCommit.seq})`
      : "None",
  })

  const all = $derived.by(() => {
    const { focusedCell, editingCell, selectionAnchor } = grid
    const { canUndo, canRedo, lastCommit, rows } = grid
    return {
      focusedCell,
      editingCell,
      selectionAnchor,
      canUndo,
      canRedo,
      lastCommit,
      ...more,
      // Enough to see what a row is, also in a grid of a million.
      rows: rows.slice(0, 20),
    }
  })
</script>

<Card>
  <CardHeader>
    <CardTitle>Current Grid State</CardTitle>
    <CardDescription>What the grid holds, as it changes</CardDescription>
    <CardAction>
      <Button type="button" variant="outline" size="sm" onclick={onReset}>
        Reset All State
      </Button>
    </CardAction>
  </CardHeader>
  <CardContent class="space-y-4 text-xs">
    <dl
      class="grid grid-cols-[1fr_auto] gap-2 [&_dt]:font-medium [&_dt]:text-muted-foreground"
    >
      {#each Object.entries(summary) as [name, value] (name)}
        <dt>{name}:</dt>
        <dd class="text-right">{value}</dd>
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
        <pre
          class="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-[10px] leading-relaxed">{JSON.stringify(
            all,
            null,
            2,
          )}</pre>
      </CollapsibleContent>
    </Collapsible>
  </CardContent>
</Card>
