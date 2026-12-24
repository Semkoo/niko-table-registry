"use client"
"use no memo"

/**
 * niko-table — created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 *
 * Before reporting anything: please check the changelog first.
 *  - In-repo: ./CHANGELOG.md
 *  - Docs site: https://niko-table.com/changelog
 *
 * Found a bug or have a fix? Open an issue or PR on GitHub so other
 * users (and future LLMs reading this code) benefit:
 * https://github.com/Semkoo/niko-table-registry
 */
import React, { type CSSProperties } from "react"
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  type DragEndEvent,
  type Modifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

import { TableHead, TableCell as TableCellUI } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import type {
  DataTableCell,
  DataTableHeader,
  DataTableInstance,
} from "../types"
import type { RowData } from "@tanstack/react-table"
// ============================================================================
// TableColumnDndProvider
// ============================================================================

export interface TableColumnDndProviderProps<TData extends RowData = RowData> {
  children: React.ReactNode
  /** The table instance. Its leaf columns give the full on-screen order. */
  table: DataTableInstance<TData>
  /**
   * The current column order (array of column IDs). It may list only some
   * columns, or none: the table shows the rest after it, and a drag works on
   * that full order.
   */
  columnOrder: string[]
  /** Callback when columns are reordered. Receives the new column order. */
  onColumnOrderChange: (columnOrder: string[]) => void
  /** DnD modifiers. Defaults to [restrictToHorizontalAxis]. */
  modifiers?: Modifier[]
}

export function TableColumnDndProvider<TData extends RowData>({
  children,
  table,
  columnOrder,
  onColumnOrderChange,
  modifiers = [restrictToHorizontalAxis],
}: TableColumnDndProviderProps<TData>) {
  // Stable across SSR + hydration. Without this, @dnd-kit's module-level
  // `DndDescribedBy-N` counter can diverge (server N=73, client N=1) and
  // React warns on `aria-describedby` mismatches.
  const dndContextId = React.useId()

  // 8px drag threshold so a click on inline header chrome (sort menu,
  // help tooltip trigger) lands as a click, not as a drag start. dnd-kit
  // suppresses the click only after the pointer moves past the threshold.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 8 } }),
    // Arrow keys step one column, not a fixed 25px (less than a column).
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  // The full on-screen order: `columnOrder` first, then every column it leaves
  // out (TanStack's own rule). `columnOrder` alone would miss those columns.
  // Read each render: `table` is stable while its columns change.
  const leafIds = table.getAllLeafColumns().map(column => column.id)
  const order = [
    ...columnOrder.filter(id => leafIds.includes(id)),
    ...leafIds.filter(id => !columnOrder.includes(id)),
  ]
  // As drawn: pinned-start, the rest, pinned-end. Sorting in `order` would
  // slide a pinned column out of its sticky spot while another one is dragged.
  const { start = [], end = [] } = table.state.columnPinning ?? {}
  const fullOrder = [
    ...start.filter(id => order.includes(id)),
    ...order.filter(id => !start.includes(id) && !end.includes(id)),
    ...end.filter(id => order.includes(id)),
  ]
  const segmentOf = (id: string) =>
    start.includes(id) ? "start" : end.includes(id) ? "end" : "center"

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (active && over && active.id !== over.id) {
      const oldIndex = fullOrder.indexOf(String(active.id))
      const newIndex = fullOrder.indexOf(String(over.id))
      if (oldIndex === -1 || newIndex === -1) return
      // A column moves only within its pin segment, so a pinned id never lands
      // among unpinned ones (and back mid-list once it is unpinned).
      if (segmentOf(String(active.id)) !== segmentOf(String(over.id))) return
      onColumnOrderChange(arrayMove(fullOrder, oldIndex, newIndex))
    }
  }

  return (
    <DndContext
      id={dndContextId}
      collisionDetection={closestCenter}
      modifiers={modifiers}
      onDragEnd={handleDragEnd}
      sensors={sensors}
    >
      <SortableContext
        items={fullOrder}
        strategy={horizontalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  )
}

TableColumnDndProvider.displayName = "TableColumnDndProvider"

// ============================================================================
// TableDraggableHeader
// ============================================================================

export interface TableDraggableHeaderProps<TData extends RowData, TValue> {
  /** The header instance from TanStack Table */
  header: DataTableHeader<TData, TValue>
  children: React.ReactNode
  className?: string
  /** Additional styles merged with DnD transform styles */
  style?: CSSProperties
}

export function TableDraggableHeader<TData extends RowData, TValue>({
  header,
  children,
  className,
  style: externalStyle,
}: TableDraggableHeaderProps<TData, TValue>) {
  const isGroup = header.column.columns.length > 0
  const {
    attributes,
    isDragging,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
  } = useSortable({
    id: header.column.id,
    // A group column is not in the sortable order (leaves only), so it cannot
    // move. Placeholder cells carry their leaf column and stay draggable.
    disabled: isGroup,
  })

  const style: CSSProperties = {
    opacity: isDragging ? 0.8 : 1,
    position: "relative",
    transform: CSS.Translate.toString(transform),
    transition: "width transform 0.2s ease-in-out",
    whiteSpace: "nowrap",
    zIndex: isDragging ? 1 : 0,
    cursor: isGroup ? undefined : "grab",
    ...externalStyle,
  }

  return (
    <TableHead
      colSpan={header.colSpan}
      ref={node => {
        setNodeRef(node)
        setActivatorNodeRef(node)
      }}
      style={style}
      className={cn(isDragging && "bg-muted/50", className)}
      // Disabled sortables still hand out `role="button"` and `tabIndex={0}`.
      {...(isGroup ? {} : attributes)}
      {...listeners}
      onKeyDown={event => {
        if (event.target === event.currentTarget) {
          listeners?.onKeyDown?.(event)
        }
      }}
    >
      {children}
    </TableHead>
  )
}

TableDraggableHeader.displayName = "TableDraggableHeader"

// ============================================================================
// TableDragAlongCell
// ============================================================================

export interface TableDragAlongCellProps<
  TData extends RowData,
  TValue,
> extends Omit<React.ComponentProps<typeof TableCellUI>, "children" | "ref"> {
  /** The cell instance from TanStack Table */
  cell: DataTableCell<TData, TValue>
  children: React.ReactNode
  className?: string
  /** Additional styles merged with DnD transform styles */
  style?: CSSProperties
}

export function TableDragAlongCell<TData extends RowData, TValue>({
  cell,
  children,
  className,
  style: externalStyle,
  ...rest
}: TableDragAlongCellProps<TData, TValue>) {
  const { isDragging, setNodeRef, transform } = useSortable({
    id: cell.column.id,
  })

  const style: CSSProperties = {
    opacity: isDragging ? 0.8 : 1,
    position: "relative",
    transform: CSS.Translate.toString(transform),
    transition: "width transform 0.2s ease-in-out",
    zIndex: isDragging ? 1 : 0,
    ...externalStyle,
  }

  return (
    <TableCellUI {...rest} style={style} ref={setNodeRef} className={className}>
      {children}
    </TableCellUI>
  )
}

TableDragAlongCell.displayName = "TableDragAlongCell"
