<script lang="ts">
  /**
   * Lets people drag the headers of the table in it, to put the columns in
   * another order. For every kind of body. The order is the root's
   * `bind:columnOrder`. Pinned columns stay where they are.
   *
   * @example
   * <DataTableRoot bind:columnOrder {data} {columns}>
   *   <DataTableColumnDndProvider>
   *     <DataTable><DataTableHeader /><DataTableBody /></DataTable>
   *   </DataTableColumnDndProvider>
   * </DataTableRoot>
   */
  import { onDestroy, setContext, type Snippet } from "svelte"
  import { RestrictToHorizontalAxis } from "@dnd-kit/abstract/modifiers"
  import {
    DragDropManager,
    type DragDropManagerInput,
    type DragEndEvent,
    type DragOverEvent,
  } from "@dnd-kit/dom"
  import { DragDropProvider } from "@dnd-kit/svelte"
  import DataTableDraggableHead from "../core/data-table-draggable-head.svelte"
  import { dndListPlugins } from "../lib/dnd-list.js"
  import { dragHeadKey, moveItem, type DragHead } from "../lib/drag.js"
  import {
    cancelDrag,
    focusHandle,
    letGo,
    lookAgain,
    sensorsWithKeys,
  } from "../lib/drag-sensors.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    modifiers = [RestrictToHorizontalAxis],
    children,
  }: {
    /** dnd-kit modifiers. Left out, a header moves sideways only. */
    modifiers?: DragDropManagerInput["modifiers"]
    children?: Snippet
  } = $props()

  const context = useDataTable()
  const { table } = context
  setContext<DragHead>(dragHeadKey, DataTableDraggableHead)

  /** The order when the drag began. */
  let before: string[] | undefined

  function moveTo(id: string, overId: string) {
    // Every column, in the order now: also those `columnOrder` leaves out.
    const columns = table.getAllLeafColumns()
    const from = columns.findIndex(column => column.id === id)
    const to = columns.findIndex(column => column.id === overId)
    // Pinned columns stay where they are pinned.
    if (from === -1 || to === -1 || columns[to]?.getIsPinned?.()) return
    const ids = columns.map(({ id }) => id)
    before ??= ids
    context.columnDrag = moveItem(ids, from, to)
  }

  function onDragOver({ operation: { source, target } }: DragOverEvent) {
    if (source && target && source.id !== target.id)
      moveTo(String(source.id), String(target.id))
  }

  const sensors = sensorsWithKeys({
    steps: { left: -1, right: 1 },
    onStep(id, by) {
      const ids = [...context.layout.columns.keys()]
      const next = ids[ids.indexOf(id) + by]
      if (next) moveTo(id, next)
    },
    // The pinned columns.
    getMargins() {
      const { columns } = context.layout
      const heads = [
        ...(context.scrollContainer?.querySelectorAll<HTMLElement>("th") ?? []),
      ]
      const widthOf = (side: "start" | "end") =>
        heads
          .filter(
            ({ dataset }) =>
              columns.has(dataset.colId ?? "") &&
              table.getColumn(dataset.colId ?? "")?.getIsPinned?.() === side,
          )
          .reduce((sum, head) => sum + head.offsetWidth, 0)
      return `0 ${widthOf("end")}px 0 ${widthOf("start")}px`
    },
  })

  function onDragEnd(event: DragEndEvent) {
    focusHandle(event)
    const order = context.columnDrag
    const isMoved = order?.some((id, i) => id !== before?.[i])
    context.columnDrag = before = undefined
    if (!event.canceled && order && isMoved) table.setColumnOrder(order)
  }

  // Made here and not by the provider, which gives the plugins and
  // sensors when it is too late for the rows and what is read out.
  const manager = new DragDropManager({ plugins: dndListPlugins, sensors })
  onDestroy(() => {
    manager.destroy()
    context.columnDrag = undefined
  })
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
