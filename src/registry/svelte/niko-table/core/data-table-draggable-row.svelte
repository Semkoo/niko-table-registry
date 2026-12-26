<script lang="ts" generics="TData extends RowData">
  /** A `DataTableBodyRow` to drag by the `DataTableRowDragHandle` in it. */
  import { setContext, type ComponentProps } from "svelte"
  import { createSortable } from "@dnd-kit/svelte/sortable"
  import type { RowData } from "@tanstack/svelte-table"
  import { BROWSER } from "esm-env"
  import { cn } from "#lib/utils.js"
  import { pastTheMiddle } from "../lib/dnd-collision.js"
  import { dndHandleKey, type DndHandle } from "../lib/dnd-list.js"
  import { cancelWhenGone, keepRaised } from "../lib/keep-raised.svelte.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableBodyRow from "./data-table-body-row.svelte"

  let {
    row,
    displayIndex,
    class: className,
    ...props
  }: ComponentProps<typeof DataTableBodyRow<TData>> = $props()

  const context = useDataTable<TData>()

  /**
   * Stands in while the row has no handle, on no page. With none at all, dnd-kit
   * makes a button of the whole row.
   */
  const noHandle = BROWSER ? document.createElement("span") : undefined
  let hasHandle = $state(false)
  setContext<DndHandle>(dndHandleKey, element => {
    sortable.sortable.handle = element
    hasHandle = true
    return () => {
      sortable.sortable.handle = noHandle
      hasHandle = false
    }
  })

  cancelWhenGone(() => row.id)
  const sortable = createSortable({
    get id() {
      return row.id
    },
    get index() {
      return displayIndex
    },
    get disabled() {
      return { draggable: !hasHandle, droppable: false }
    },
    collisionDetector: pastTheMiddle("y"),
    // Not the one that moves the elements by itself: the body draws the new
    // order.
    plugins: [],
  })
  sortable.sortable.handle = noHandle
  keepRaised(sortable.sortable, () => displayIndex)

  // dnd-kit takes the dragged row out of the table, so it draws over everything.
  // Cut off what the table's box would hide, and hold the pinned cells in place.
  // By hand: a new `style` attribute would wipe out what dnd-kit puts in it.
  $effect(() => {
    if (!sortable.isDragSource) return
    const { source } = sortable.sortable
    const box = context.scrollContainer?.getBoundingClientRect()
    if (!(source instanceof HTMLElement) || !box) return
    const own = source.getBoundingClientRect()
    const [start, end] = [box.left - own.left, box.right - own.right]
    const styles = {
      "clip-path": `inset(0 ${-end}px 0 ${start}px)`,
      "--pin-start": `${start}px`,
      "--pin-end": `${end}px`,
    }
    for (const [name, value] of Object.entries(styles))
      source.style.setProperty(name, value)
    return () =>
      Object.keys(styles).forEach(name => source.style.removeProperty(name))
  })
</script>

<DataTableBodyRow
  {...props}
  {row}
  {displayIndex}
  class={cn(
    "data-dnd-dragging:bg-muted data-dnd-dragging:opacity-80",
    className,
  )}
  {@attach sortable.attach}
/>

<style>
  :global(tr[data-row-id][data-dnd-dragging]) {
    display: table;
    table-layout: fixed;
  }
  :global(tr[data-row-id][data-dnd-dragging] > td[style*="sticky"]) {
    position: relative !important;
  }
  :global(
    tr[data-row-id][data-dnd-dragging] > td[style*="sticky"][style*="left:"]
  ) {
    left: var(--pin-start) !important;
  }
  :global(
    tr[data-row-id][data-dnd-dragging] > td[style*="sticky"][style*="right:"]
  ) {
    right: auto !important;
    left: var(--pin-end) !important;
  }
</style>
