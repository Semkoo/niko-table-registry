<script lang="ts">
  /**
   * The first cell of a row: its number. Click it to select the row's cells, tick
   * the box to select the row, drag the grip to move it.
   */
  import GripVertical from "@lucide/svelte/icons/grip-vertical"
  import {
    useDataGridContext,
    useDataGridRowReorder,
  } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"

  let { rowId, isSelected }: { rowId: string; isSelected: boolean } = $props()

  const { selectRow, displayIndexOf } = useDataGridContext()
  const { toggleRowSelection } = useDataTable()
  const reorder = useDataGridRowReorder()

  // The place on screen. TanStack's `row.index` is the one before sorting.
  const number = $derived((displayIndexOf(rowId) ?? 0) + 1)
  let hasShift = false
</script>

<div
  class={[
    "h-9 group-data-[active-row=true]:bg-primary/15",
    reorder.current?.draggingRowId === rowId && "opacity-50",
  ]}
>
  <button
    type="button"
    class="absolute inset-0 flex items-center justify-center ps-4 text-xs text-muted-foreground tabular-nums outline-none group-data-[active-row=true]:font-semibold group-data-[active-row=true]:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    aria-label={`Select row ${number}`}
    onclick={() => selectRow(rowId)}
  >
    <span
      class="group-hover:invisible group-has-[[role=checkbox]:focus-visible]:invisible group-data-[state=selected]:invisible"
    >
      {number}
    </span>
  </button>
  {#if reorder.current}
    <button
      type="button"
      title="Drag to reorder"
      aria-label={`Drag to reorder row ${number}`}
      class="absolute inset-y-0 left-1 flex cursor-grab items-center text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 active:cursor-grabbing"
      onmousedown={event => reorder.current?.startRowReorder(event, rowId)}
    >
      <GripVertical class="size-3.5" />
    </button>
  {/if}
  <!-- `after:inset-0`: only the box itself takes clicks, not the number. -->
  <Checkbox
    class="absolute top-1/2 left-1/2 ms-2 -translate-1/2 opacity-0 group-hover:opacity-100 after:inset-0 focus-visible:opacity-100 data-[state=checked]:opacity-100"
    bind:checked={() => isSelected, () => toggleRowSelection(rowId, hasShift)}
    aria-label={`Toggle row ${number}`}
    onpointerdown={event => (hasShift = event.shiftKey)}
  />
</div>
