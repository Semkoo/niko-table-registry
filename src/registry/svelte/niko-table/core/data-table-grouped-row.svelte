<script lang="ts" generics="TData extends RowData">
  /** A group's row, for every kind of body. */
  import { tick, untrack } from "svelte"
  import type { HTMLAttributes } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { TableRow } from "#lib/components/ui/table/index.js"
  import {
    countGroupRows,
    setGroupRow,
    type DataTableGroupRow,
  } from "../hooks/grouped-rows.svelte.js"
  import { isInteractiveClickTarget } from "../lib/row-click.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import type { DataTableRow } from "../types.js"
  import DataTableGroupedRowCells from "./data-table-grouped-row-cells.svelte"

  let {
    row,
    displayIndex,
    ...rest
  }: HTMLAttributes<HTMLTableRowElement> & {
    row: DataTableRow<TData>
    /** Its place among the rows shown. */
    displayIndex: number
  } = $props()

  const context = useDataTable<TData>()

  const isExpanded = $derived(row.getIsExpanded())
  const groupValue = $derived(
    row.groupingColumnId && row.getGroupingValue(row.groupingColumnId),
  )
  const groupLabel = $derived(String(groupValue ?? ""))
  const count = $derived(countGroupRows(row))
  const group: DataTableGroupRow<TData> = {
    get row() {
      return row
    },
    get groupValue() {
      return groupValue
    },
    get groupLabel() {
      return groupLabel
    },
    get count() {
      return count
    },
    get isExpanded() {
      return isExpanded
    },
    get displayIndex() {
      return displayIndex
    },
    toggle: () => row.toggleExpanded(),
  }
  setGroupRow(group)

  const own = $derived.by(() => {
    const { children, enabledFor } = context.groupedRows ?? {}
    return (enabledFor?.(row) ?? true) ? children : undefined
  })

  // Cells of your own replace the server's when they are known, and would drop
  // the focus of someone who was faster than the page.
  if (typeof document !== "undefined") untrack(keepFocus)
  async function keepFocus() {
    const focused = document.activeElement
    const element = focused?.closest<HTMLElement>("tr[data-row-type=grouped]")
    if (element?.dataset.rowId !== row.id) return
    const controls = () =>
      element.querySelectorAll<HTMLElement>("a, button, input, [tabindex]")
    const place = [...controls()].findIndex(control => control === focused)
    await tick()
    if (!focused?.isConnected) controls()[place]?.focus({ preventScroll: true })
  }

  function handleClick(event: MouseEvent) {
    if (isInteractiveClickTarget(event.target as HTMLElement)) return
    // Not one of the records: the body's `onRowClick` never hears of it.
    event.stopPropagation()
    row.toggleExpanded()
  }
</script>

<TableRow
  {...rest}
  data-row-index={displayIndex}
  data-row-id={row.id}
  data-row-type="grouped"
  data-expanded={isExpanded ? "true" : undefined}
  class="group cursor-pointer bg-muted/40"
  onclick={handleClick}
>
  {#if own}{@render own(group)}{:else}<DataTableGroupedRowCells />{/if}
</TableRow>
