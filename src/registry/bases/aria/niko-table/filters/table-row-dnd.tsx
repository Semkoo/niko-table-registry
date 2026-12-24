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
import type { RowData } from "@tanstack/react-table"
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical } from "lucide-react"

import { TableRow } from "@/components/ui/table"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { DataTableInstance, DataTableRow } from "../types"
// ============================================================================
// TableRowDndProvider
// ============================================================================

export interface TableRowDndProviderProps<TData extends RowData> {
  children: React.ReactNode
  /** The table instance */
  table: DataTableInstance<TData>
  /** The data array (needed for arrayMove reordering) */
  data: TData[]
  /**
   * Callback when rows are reordered. Receives the new data array and which
   * row id moved onto which.
   */
  onReorder: (
    data: TData[],
    move: { activeId: UniqueIdentifier; overId: UniqueIdentifier },
  ) => void
  /** DnD modifiers. Defaults to [restrictToVerticalAxis]. */
  modifiers?: Modifier[]
}

export function TableRowDndProvider<TData extends RowData>({
  children,
  table,
  data,
  onReorder,
  modifiers = [restrictToVerticalAxis],
}: TableRowDndProviderProps<TData>) {
  // Stable across SSR + hydration — see TableColumnDndProvider.
  const dndContextId = React.useId()

  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {}),
  )

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (active && over && active.id !== over.id) {
        // Look the rows up in `data` itself: their position on screen differs
        // from their position in `data` once rows are filtered, sorted or paged.
        const indexInData = (id: UniqueIdentifier) => {
          const original =
            table.getCoreRowModel().rowsById[String(id)]?.original
          return original === undefined ? -1 : data.indexOf(original)
        }
        const oldIndex = indexInData(active.id)
        const newIndex = indexInData(over.id)
        if (oldIndex < 0 || newIndex < 0) return
        onReorder(arrayMove(data, oldIndex, newIndex), {
          activeId: active.id,
          overId: over.id,
        })
      }
    },
    [table, data, onReorder],
  )

  return (
    <DndContext
      id={dndContextId}
      collisionDetection={closestCenter}
      modifiers={modifiers}
      onDragEnd={handleDragEnd}
      sensors={sensors}
    >
      {children}
    </DndContext>
  )
}

TableRowDndProvider.displayName = "TableRowDndProvider"

// ============================================================================
// TableDraggableRow
// ============================================================================

export interface TableDraggableRowProps<TData extends RowData> extends Omit<
  React.ComponentProps<typeof TableRow>,
  "children" | "ref"
> {
  /** The row instance from TanStack Table */
  row: DataTableRow<TData>
  /**
   * Position in the current display model (post sort/filter). Used for
   * `scrollRowIntoView` / `flashRows`. Defaults to TanStack source `row.index`
   * only when the caller omits it — prefer passing the map index.
   */
  displayIndex?: number
  children: React.ReactNode
  className?: string
  /** Merged with the sortable ref (a context-menu trigger passes one). */
  ref?: React.Ref<HTMLTableRowElement>
}

type TableRowDragHandleContextValue = Pick<
  ReturnType<typeof useSortable>,
  "attributes" | "listeners" | "setActivatorNodeRef"
> & {
  rowId: string
}

const missingTableRowDragHandleContext = Symbol(
  "missingTableRowDragHandleContext",
)
const TableRowDragHandleContext = React.createContext<
  TableRowDragHandleContextValue | typeof missingTableRowDragHandleContext
>(missingTableRowDragHandleContext)

export interface TableRowDragHandleContextProviderProps extends TableRowDragHandleContextValue {
  children: React.ReactNode
}

export function TableRowDragHandleContextProvider({
  rowId,
  attributes,
  listeners,
  setActivatorNodeRef,
  children,
}: TableRowDragHandleContextProviderProps) {
  return (
    <TableRowDragHandleContext.Provider
      value={{ rowId, attributes, listeners, setActivatorNodeRef }}
    >
      {children}
    </TableRowDragHandleContext.Provider>
  )
}

export function TableDraggableRow<TData extends RowData>({
  row,
  displayIndex = row.index,
  children,
  className,
  ref,
  // Props the context-menu trigger merges into the row (onContextMenu, style, ...).
  style: styleProp,
  ...rest
}: TableDraggableRowProps<TData>) {
  const {
    transform,
    transition,
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    isDragging,
  } = useSortable({
    id: row.id,
  })

  const setRefs = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      setNodeRef(node)
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [setNodeRef, ref],
  )

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition,
    opacity: isDragging ? 0.8 : 1,
    zIndex: isDragging ? 1 : 0,
    position: "relative",
  }

  return (
    <TableRowDragHandleContext.Provider
      value={{ rowId: row.id, attributes, listeners, setActivatorNodeRef }}
    >
      <TableRow
        {...rest}
        ref={setRefs}
        style={{ ...styleProp, ...style }}
        data-row-index={displayIndex}
        data-row-id={row.id}
        data-state={row.getIsSelected?.() && "selected"}
        className={cn(isDragging && "bg-muted/50", className)}
      >
        {children}
      </TableRow>
    </TableRowDragHandleContext.Provider>
  )
}

TableDraggableRow.displayName = "TableDraggableRow"

// ============================================================================
// TableRowDragHandle
// ============================================================================

export interface TableRowDragHandleProps {
  /** The row ID used for sortable identification */
  rowId: string
  className?: string
}

export function TableRowDragHandle({
  rowId,
  className,
}: TableRowDragHandleProps) {
  const dragContext = React.useContext(TableRowDragHandleContext)
  if (dragContext === missingTableRowDragHandleContext) {
    throw new Error(
      "TableRowDragHandle must be rendered inside TableDraggableRow or a virtualized draggable row.",
    )
  }
  if (dragContext.rowId !== rowId) {
    throw new Error(
      `TableRowDragHandle rowId "${rowId}" does not match the draggable row "${dragContext.rowId}".`,
    )
  }

  return (
    <button
      type="button"
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "size-8 cursor-grab active:cursor-grabbing",
        className,
      )}
      ref={dragContext.setActivatorNodeRef}
      {...dragContext.attributes}
      {...dragContext.listeners}
    >
      <GripVertical className="size-4 text-muted-foreground" />
      <span className="sr-only">Drag to reorder</span>
    </button>
  )
}

TableRowDragHandle.displayName = "TableRowDragHandle"

// Re-export for use in DataTableDndBody
export { SortableContext, verticalListSortingStrategy }
export type { UniqueIdentifier }
