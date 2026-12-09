"use client"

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

/**
 * Drag-to-reorder variant of `TableViewMenu`. Each row gets a `GripVertical`
 * handle and the list becomes vertically sortable via `@dnd-kit`. The same
 * `columnOrder` state the table consumes drives the menu's display order,
 * so dropping a row updates both surfaces in lockstep.
 *
 * Lives in a separate file so consumers who don't need DnD use `TableViewMenu`
 * without pulling in `@dnd-kit/core`, `@dnd-kit/modifiers`, or
 * `@dnd-kit/sortable`. Also supports `lockedColumnIds` + `onReset`/
 * `resetLabel` for parity with the plain variant.
 */

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import type { RowData } from "@tanstack/react-table"
import {
  Check,
  ChevronsUpDown,
  GripVertical,
  RotateCcw,
  Settings2,
} from "lucide-react"
import * as React from "react"
import { Header } from "react-aria-components"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { formatLabel } from "../lib/format"

import type { DataTableColumn, DataTableInstance } from "../types"
function getColumnTitle<TData extends RowData>(
  column: DataTableColumn<TData, unknown>,
): string {
  return column.columnDef.meta?.label ?? formatLabel(column.id)
}

export interface TableViewDndMenuProps<TData extends RowData> {
  table: DataTableInstance<TData>
  className?: string
  onColumnVisibilityChange?: (columnId: string, isVisible: boolean) => void
  /** Controlled column order. The menu displays rows in this order. */
  columnOrder: string[]
  /** Called when the user drops a row in a new position. */
  onColumnOrderChange: (next: string[]) => void
  /**
   * Column ids that should appear in the menu but cannot be toggled off.
   * Useful for columns the table marks `enableHiding: false` but the
   * consumer still wants visible in the column list.
   */
  lockedColumnIds?: string[]
  /**
   * When provided, renders a Reset button at the bottom of the menu.
   * Useful when paired with persisted column preferences so users can
   * revert to defaults.
   */
  onReset?: () => void
  /** Label for the reset button. Defaults to "Reset to defaults". */
  resetLabel?: string
  /**
   * Replaces the default toolbar button.
   *
   * Same `trigger` contract the sibling filters already expose
   * (`TableColumnActions`, `TableDateFilter`, `TableFacetedFilter`), so a
   * consumer that needs a different trigger shape — a header-sized bare icon
   * beside a column title, for instance — composes one instead of waiting for
   * a boolean per shape.
   */
  trigger?: React.ReactNode
}

function SortableMenuRow({
  id,
  disabled = false,
  children,
}: {
  id: string
  disabled?: boolean
  children: React.ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative",
    zIndex: isDragging ? 1 : 0,
  }
  return (
    <div ref={setNodeRef} style={style} className="flex items-center">
      <button
        type="button"
        disabled={disabled}
        aria-label="Reorder column"
        {...attributes}
        {...listeners}
        className="flex cursor-grab touch-none items-center rounded-sm px-2 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        <GripVertical className="size-4" />
      </button>
      <div className="flex-1">{children}</div>
    </div>
  )
}

interface MenuItemProps<TData extends RowData> {
  column: DataTableColumn<TData, unknown>
  isLocked: boolean
  isVisible: boolean
  onToggle: (columnId: string) => void
}

const MenuItem = React.memo(function MenuItem<TData extends RowData>({
  column,
  isLocked,
  isVisible,
  onToggle,
}: MenuItemProps<TData>) {
  const select = () => {
    if (isLocked) return
    onToggle(column.id)
  }
  return (
    // A plain row, not a CommandItem: it sits in the list's free-form panel
    // beside its drag handle, outside the list's arrow-key navigation.
    // Tab, Enter and Space reach it.
    <div
      role="button"
      tabIndex={0}
      data-slot="command-item"
      data-disabled={isLocked ? "" : undefined}
      className="relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none hover:bg-muted focus-visible:bg-muted [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
      onClick={select}
      onKeyDown={event => {
        if (event.key !== "Enter" && event.key !== " ") return
        event.preventDefault()
        select()
      }}
    >
      <span className={cn("truncate", isLocked && "text-muted-foreground")}>
        {getColumnTitle(column)}
      </span>
      <Check
        className={cn(
          "ml-auto size-4 shrink-0",
          isLocked ? "opacity-50" : isVisible ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  )
}) as <TData extends RowData>(props: MenuItemProps<TData>) => React.ReactElement

export function TableViewDndMenu<TData extends RowData>({
  table,
  onColumnVisibilityChange,
  columnOrder,
  onColumnOrderChange,
  lockedColumnIds,
  onReset,

  trigger,
  resetLabel,
}: TableViewDndMenuProps<TData>) {
  // Stable across SSR + hydration — see TableColumnDndProvider.
  const dndContextId = React.useId()

  // Controlled search. cmdk's built-in filter only hides the inner
  // CommandItem, which would leave SortableMenuRow's grip handle visible
  // as an orphan. Filtering at this layer means non-matching rows don't
  // render at all, wrapper and all.
  const [search, setSearch] = React.useState("")
  const [isDragging, setIsDragging] = React.useState(false)

  // O(1) lookups instead of O(m) `.includes()` per row — matters at 200+ columns.
  const lockedSet = React.useMemo(
    () => new Set(lockedColumnIds ?? []),
    [lockedColumnIds],
  )

  const columns = React.useMemo(
    () =>
      table
        .getAllLeafColumns()
        .filter(
          column =>
            typeof column.accessorFn !== "undefined" &&
            (column.getCanHide() || lockedSet.has(column.id)),
        ),
    // Depend on the column set, not just the (stable) table ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, table.options.columns, lockedSet],
  )

  /**
   * Sort the menu rows by the controlled `columnOrder` so drag end
   * yields visually-consistent positions.
   */
  const orderedColumns = React.useMemo(() => {
    const orderIndex = new Map(columnOrder.map((id, i) => [id, i]))
    return [...columns].sort(
      (a, b) =>
        (orderIndex.get(a.id) ?? Infinity) - (orderIndex.get(b.id) ?? Infinity),
    )
  }, [columns, columnOrder])

  // Apply the controlled search filter here so SortableMenuRow wrappers
  // skip entirely for non-matching rows (no orphan handles).
  const visibleColumns = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return orderedColumns
    return orderedColumns.filter(c =>
      getColumnTitle(c).toLowerCase().includes(q),
    )
  }, [orderedColumns, search])

  /**
   * Partial `columnOrder` lists are common — consumers may control sort
   * for only a subset of columns. Restrict drag affordances to ids that
   * actually appear in `columnOrder`; rows omitted from it stay visible
   * but render without a handle so users aren't offered a no-op drag.
   * Returned as a Set so the per-row check in the render loop is O(1).
   */
  const draggableIdSet = React.useMemo(() => {
    const visibleIds = new Set(columns.map(c => c.id))
    return new Set(columnOrder.filter(id => visibleIds.has(id)))
  }, [columns, columnOrder])

  // `SortableContext` needs the ordered id list; derive once from the Set.
  const draggableIds = React.useMemo(
    () => Array.from(draggableIdSet),
    [draggableIdSet],
  )

  // 8px drag threshold so clicks on the row chrome land as clicks, not
  // drag starts. Matches the column-header DnD primitive convention.
  const sensors = useSensors(
    // Pointer, not Mouse + Touch: UI SDK's command list cancels pointerdown
    // to keep focus in the search box, and the browser then never sends the
    // mousedown that MouseSensor waits for.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  const handleDragStart = React.useCallback((_event: DragStartEvent) => {
    setIsDragging(true)
  }, [])

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      setIsDragging(false)
      const { active, over } = event
      if (!over || active.id === over.id) return
      const oldIndex = columnOrder.indexOf(String(active.id))
      const newIndex = columnOrder.indexOf(String(over.id))
      if (oldIndex === -1 || newIndex === -1) return
      onColumnOrderChange(arrayMove(columnOrder, oldIndex, newIndex))
    },
    [columnOrder, onColumnOrderChange],
  )

  const handleDragCancel = React.useCallback(() => {
    setIsDragging(false)
  }, [])

  // Stable callback so memoized rows skip re-render on keystrokes.
  const onToggle = React.useCallback(
    (columnId: string) => {
      const column = table.getColumn(columnId)
      if (!column) return
      const newVisibility = !column.getIsVisible()
      column.toggleVisibility(newVisibility)
      onColumnVisibilityChange?.(columnId, newVisibility)
    },
    [table, onColumnVisibilityChange],
  )

  return (
    <PopoverTrigger
      onOpenChange={open => {
        if (!open) setIsDragging(false)
      }}
    >
      {React.isValidElement(trigger) ? (
        trigger
      ) : (
        <Button
          aria-label="Toggle columns"
          variant="outline"
          size="sm"
          className="ml-auto hidden h-8 lg:flex"
        >
          <Settings2 />
          View
          <ChevronsUpDown className="ml-auto opacity-50" />
        </Button>
      )}
      <Popover placement="bottom end" className="w-fit p-0">
        <Command
          filter={() => true}
          inputValue={search}
          onInputChange={setSearch}
        >
          <CommandInput
            aria-label="Search columns..."
            placeholder="Search columns..."
          />
          <CommandList
            aria-label="Suggestions"
            shouldCloseOnSelect={false}
            // Only when no column matches: the panel is not an item, so the
            // list may count as empty while it shows the panel.
            renderEmptyState={
              visibleColumns.length === 0
                ? () => <CommandEmpty>No columns found.</CommandEmpty>
                : undefined
            }
          >
            {visibleColumns.length === 0 ? null : (
              // Free-form content: React Aria menus drop anything that is not
              // a menu node, so the sortable list sits in a non-focusable
              // Header at the list's top level.
              <Header
                role="presentation"
                className="overflow-hidden p-1 text-foreground"
                // Tab moves between the panel's handles and rows instead of
                // leaving the list.
                onKeyDown={event => {
                  if (event.key === "Tab") event.stopPropagation()
                  if (isDragging) event.preventDefault()
                }}
                // The list moves focus to its first item when focus enters it.
                onFocus={event => event.stopPropagation()}
              >
                <DndContext
                  id={dndContextId}
                  collisionDetection={closestCenter}
                  modifiers={[restrictToVerticalAxis]}
                  sensors={sensors}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragCancel={handleDragCancel}
                >
                  <SortableContext
                    items={draggableIds}
                    strategy={verticalListSortingStrategy}
                  >
                    {visibleColumns.map(column => {
                      const item = (
                        <MenuItem
                          column={column}
                          isLocked={lockedSet.has(column.id)}
                          isVisible={column.getIsVisible()}
                          onToggle={onToggle}
                        />
                      )
                      return draggableIdSet.has(column.id) ? (
                        <SortableMenuRow key={column.id} id={column.id}>
                          {item}
                        </SortableMenuRow>
                      ) : (
                        <React.Fragment key={column.id}>{item}</React.Fragment>
                      )
                    })}
                  </SortableContext>
                </DndContext>
              </Header>
            )}
          </CommandList>
          {onReset ? (
            <>
              <div className="border-t" />
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 rounded-none text-muted-foreground"
                onPress={onReset}
              >
                <RotateCcw className="size-4" />
                {resetLabel ?? "Reset to defaults"}
              </Button>
            </>
          ) : null}
        </Command>
      </Popover>
    </PopoverTrigger>
  )
}

/**
 * @required displayName is required for auto feature detection
 * @see "feature-detection.ts"
 */

TableViewDndMenu.displayName = "TableViewDndMenu"
