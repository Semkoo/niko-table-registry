<script lang="ts" generics="TData extends RowData">
  /**
   * Lets people drag the rows of the table in it into another order, by the
   * `DataTableRowDragHandle` in each row. For every kind of body.
   *
   * Not together with sorting: the table would put the rows back.
   *
   * @example
   * <DataTableRoot data={tasks} {columns}>
   *   {#snippet dragCell()}<DataTableRowDragHandle />{/snippet}
   *   <DataTableRowDndProvider bind:data={tasks}>
   *     <DataTable><DataTableHeader /><DataTableBody /></DataTable>
   *   </DataTableRowDndProvider>
   * </DataTableRoot>
   */
  import { onDestroy, setContext, type Snippet } from "svelte"
  import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers"
  import {
    DragDropManager,
    type DragDropManagerInput,
    type DragEndEvent,
    type DragOverEvent,
  } from "@dnd-kit/dom"
  import { DragDropProvider } from "@dnd-kit/svelte"
  import type { RowData } from "@tanstack/svelte-table"
  import DataTableDraggableRow from "../core/data-table-draggable-row.svelte"
  import { dndListPlugins } from "../lib/dnd-list.js"
  import {
    moveItem,
    rowDragKey,
    withDragged,
    type DraggedRow,
    type RowDrag,
  } from "../lib/drag.js"
  import {
    cancelDrag,
    focusHandle,
    letGo,
    lookAgain,
    sensorsWithKeys,
  } from "../lib/drag-sensors.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    data = $bindable(),
    modifiers = [RestrictToVerticalAxis],
    onReorder,
    children,
  }: {
    /** The same array as the root's `data`. */
    data: TData[]
    /** dnd-kit modifiers. Left out, a row moves up and down only. */
    modifiers?: DragDropManagerInput["modifiers"]
    /** After a drop: the new order, and which row took the place of which. */
    onReorder?: (
      data: TData[],
      move: { activeId: string; overId: string },
    ) => void
    children?: Snippet
  } = $props()

  const context = useDataTable<TData>()
  const { table } = context

  let dragged = $state.raw<DraggedRow>()
  setContext<RowDrag<TData>>(rowDragKey, {
    Row: DataTableDraggableRow,
    get dragged() {
      return dragged
    },
  })

  const rows = () => table.getRowModel().rows

  function onDragOver({ operation: { source, target } }: DragOverEvent) {
    if (!source || !target || source.id === target.id) return
    const index = withDragged(rows(), dragged).findIndex(
      row => row.id === target.id,
    )
    if (index !== -1) dragged = { id: String(source.id), index }
  }

  const sensors = sensorsWithKeys({
    steps: { up: -1, down: 1 },
    onStep(id, by) {
      const shown = withDragged(rows(), dragged)
      let index = shown.findIndex(row => row.id === id)
      if (index === -1) return
      do index += by
      while (shown[index]?.getIsGrouped?.())
      if (shown[index]) dragged = { id, index }
    },
    getMargins: () =>
      `${context.scrollContainer?.querySelector("thead")?.offsetHeight ?? 0}px 0 0`,
  })

  function onDragEnd(event: DragEndEvent) {
    focusHandle(event)
    const move = dragged
    dragged = undefined
    if (event.canceled || !move) return
    const shown = rows()
    const active = shown.find(row => row.id === move.id)
    // There can be fewer rows by now.
    const over = shown[Math.min(move.index, shown.length - 1)]
    if (!active || !over || active === over) return
    // Their places in `data`: on screen they differ, once filtered or paged.
    const from = data.indexOf(active.original)
    const to = data.indexOf(over.original)
    if (from === -1 || to === -1) return
    const next = moveItem(data, from, to)
    data = next
    onReorder?.(next, { activeId: active.id, overId: over.id })
  }

  // Made here and not by the provider, which gives the plugins and
  // sensors when it is too late for the rows and what is read out.
  const manager = new DragDropManager({ plugins: dndListPlugins, sensors })
  onDestroy(() => manager.destroy())
</script>

<svelte:document
  onkeydowncapture={event => cancelDrag(event, manager)}
  onpointerupcapture={() => letGo(manager, context.scrollContainer)}
  onscrollcapture={() => lookAgain(manager, context.scrollContainer)}
/>

<DragDropProvider
  {manager}
  plugins={dndListPlugins}
  {modifiers}
  {sensors}
  {onDragOver}
  {onDragEnd}
>
  {@render children?.()}
</DragDropProvider>
