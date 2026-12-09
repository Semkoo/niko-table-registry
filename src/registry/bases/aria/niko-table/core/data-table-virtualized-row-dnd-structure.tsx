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
 * @internal Deep-import only.
 * Intentionally not re-exported from the package barrel — the DnD
 * virtualized variants are an opt-in advanced surface; the deep
 * path keeps consumers explicit about pulling them in and avoids
 * bloating the barrel for the common (non-DnD) case.
 */

import React from "react"
import {
  defaultRangeExtractor,
  useVirtualizer,
  type Range,
} from "@tanstack/react-virtual"
import { cn } from "@/lib/utils"
import { flashCellKey, useDataTable } from "./data-table-context"
import { TableRow, TableBody, TableCell } from "@/components/ui/table"
import { DataTableRowContextMenu } from "../components/data-table-row-context-menu"
import { useResolvedRowContextMenuRenderer } from "../components/data-table-row-context-menu-slot"
import { createScrollHandler } from "../lib/create-scroll-handler"
import { resolveRowFromClick } from "../lib/row-click"
import { renderCellContent } from "../lib/render-cell-content"
import { getCommonPinningStyles } from "../lib/styles"
import {
  SortableContext,
  TableRowDragHandleContextProvider,
  verticalListSortingStrategy,
  type UniqueIdentifier,
} from "../filters/table-row-dnd"
import { useDndMonitor } from "@dnd-kit/core"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { measureRowWithExpansion } from "../lib/measure-row-with-expansion"
import { MAX_SCROLL_HEIGHT, useScaledScroll } from "../lib/scaled-scroll"
import type { ScrollEvent } from "./data-table-virtualized-structure"

import type { DataTableRow } from "../types"
import type { RowData } from "@tanstack/react-table"
// ============================================================================
// VirtualizedDraggableRow — internal row component for virtualized row DnD
// ============================================================================

interface VirtualizedDraggableRowProps extends Omit<
  React.ComponentProps<typeof TableRow>,
  "children" | "ref"
> {
  children: React.ReactNode
  /**
   * Stable row identity from `row.id`. Used by event delegation to
   * resolve which row was clicked via `table.getRow(rowId)` —
   * survives sort/filter/reorder, unlike `row.index`.
   */
  rowId: string
  /**
   * Virtualizer slot index (`virtualRow.index`). Forwarded to
   * `data-index`, which TanStack Virtual's `measureElement` reads to
   * map a measured DOM node back to its virtualizer slot. Must be
   * the virtualizer's index, not the source-data `row.index` —
   * under sort/filter those drift apart.
   */
  virtualIndex: number
  /**
   * Whether this row is currently selected. Used to set `data-state`
   * + a `group` class on the row so the existing
   * `data-[state=selected]` and `group-data-[state=selected]`
   * selectors (on the row itself and on pinned-column cells)
   * actually fire.
   */
  isSelected?: boolean
  /**
   * Whether the row is currently expanded. Used to imperatively
   * re-trigger `measureRef` (the virtualizer's `measureElement`)
   * when expansion toggles — the DnD body intentionally uses a
   * stable `key={row.id}` so `useSortable`'s registration is
   * preserved across expand/collapse, but that means `setRefs`
   * doesn't re-run on toggle and the virtualizer would otherwise
   * keep the stale collapsed-height measurement.
   */
  isExpanded?: boolean
  className?: string
  measureRef?: (node: HTMLTableRowElement | null) => void
  columnLayoutSignature?: string
  rowMemoKey?: string
  /** Merged with the sortable and measure refs (a context-menu trigger passes one). */
  ref?: React.Ref<HTMLTableRowElement>
}

function VirtualizedDraggableRow({
  children,
  rowId,
  virtualIndex,
  isSelected,
  isExpanded,
  className,
  measureRef,
  columnLayoutSignature,
  rowMemoKey,
  ref,
  // Props the context-menu trigger merges into the row (onContextMenu, style, ...).
  style: styleProp,
  ...rest
}: VirtualizedDraggableRowProps) {
  const {
    transform,
    transition,
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    isDragging,
  } = useSortable({
    id: rowId,
  })

  // Cache the row DOM node so the `isExpanded` effect can pass it
  // back to `measureRef` (the virtualizer's `measureElement`) on
  // demand — without unmounting the row.
  const elementRef = React.useRef<HTMLTableRowElement | null>(null)

  const setRefs = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      setNodeRef(node)
      elementRef.current = node
      if (measureRef) measureRef(node)
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [setNodeRef, measureRef, ref],
  )

  // Re-measure on expansion toggle — `measureRef` is idempotent and
  // re-walks `nextElementSibling` to include the expanded pane.
  // Keeps `key={row.id}` stable so `useSortable` registration survives.
  React.useEffect(() => {
    if (measureRef && elementRef.current) {
      measureRef(elementRef.current)
    }
  }, [isExpanded, columnLayoutSignature, rowMemoKey, measureRef])

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition,
    opacity: isDragging ? 0.8 : 1,
    zIndex: isDragging ? 1 : 0,
    position: "relative",
  }

  return (
    <TableRowDragHandleContextProvider
      rowId={rowId}
      attributes={attributes}
      listeners={listeners}
      setActivatorNodeRef={setActivatorNodeRef}
    >
      <TableRow
        {...rest}
        ref={setRefs}
        style={{ ...styleProp, ...style }}
        className={cn(
          "group flex w-full",
          isDragging && "bg-muted/50",
          className,
        )}
        data-index={virtualIndex}
        data-row-id={rowId}
        data-state={isSelected ? "selected" : undefined}
      >
        {children}
      </TableRow>
    </TableRowDragHandleContextProvider>
  )
}

// ============================================================================
// VirtualizedDndBodyRow — memoized row
// ============================================================================

/**
 * Per-row component for `DataTableVirtualizedDndBody` (row-DnD +
 * virtualization). Wraps the existing `VirtualizedDraggableRow` (which
 * owns the `useSortable` registration) and renders cells inside it.
 * Memoized so a single-row state change (selection, expansion) doesn't
 * reconcile every other visible row.
 */
interface VirtualizedDndBodyRowProps<TData extends RowData> {
  row: DataTableRow<TData>
  virtualIndex: number
  expandColumnId: string | undefined
  isExpanded: boolean
  isSelected: boolean
  isClickable: boolean
  estimateSize: number
  measureRef: ((node: HTMLTableRowElement | null) => void) | undefined
  /** Column resizing is on — cells size from `column.getSize()` instead of `columnDef.size`. */
  columnSizingEnabled: boolean
  /** Column layout signature — invalidates React.memo on visibility/order/pinning change. */
  columnLayoutSignature: string
  /** Column definitions reference — invalidates React.memo when same-id columns are rebuilt. */
  columns: unknown[]
  /**
   * Per-row memo key. Change this string to force React.memo to re-render a
   * specific row when row-level state changes outside of TanStack Table's
   * tracked props (e.g. inline edit mode, optimistic state).
   */
  rowMemoKey: string
  /** Whole row is flashing (highlight-what-changed). */
  isRowFlashing: boolean
  /** Keys of individual flashing cells (`flashCellKey`). */
  flashingCellKeys: ReadonlySet<string>
  /**
   * Right-click menu items for this row. Must be a stable callback so
   * `React.memo` keeps holding. Return `null` to opt a specific row out.
   */
  renderRowContextMenu?: (row: TData) => React.ReactNode
}

/** Fade-pulse animation applied to a flashing cell (keyframe in the provider). */
const FLASH_ANIMATION = "niko-row-flash 1.2s ease-out"

const VirtualizedDndBodyRowInner = function VirtualizedDndBodyRow<
  TData extends RowData,
>({
  row,
  virtualIndex,
  expandColumnId,
  isExpanded,
  isSelected,
  isClickable,
  estimateSize,
  measureRef,
  columnSizingEnabled,
  columnLayoutSignature,
  rowMemoKey,
  isRowFlashing,
  flashingCellKeys,
  renderRowContextMenu,
}: VirtualizedDndBodyRowProps<TData>) {
  const expandCell =
    isExpanded && expandColumnId
      ? row.getAllCells().find(c => c.column.id === expandColumnId)
      : undefined

  const visibleCells = row.getVisibleCells()

  const rowElement = (
    <VirtualizedDraggableRow
      rowId={row.id}
      virtualIndex={virtualIndex}
      isSelected={isSelected}
      isExpanded={isExpanded}
      measureRef={measureRef}
      columnLayoutSignature={columnLayoutSignature}
      rowMemoKey={rowMemoKey}
      className="data-[context-menu-open]:bg-muted/50"
    >
      {visibleCells.map(cell => {
        const size = cell.column.columnDef.size
        const fixedWidth = columnSizingEnabled
          ? cell.column.getSize()
          : size
            ? `${size}px`
            : undefined
        const flashing =
          isRowFlashing ||
          flashingCellKeys.has(flashCellKey(row.id, cell.column.id))
        const cellStyle = {
          width: fixedWidth,
          minHeight: `${estimateSize}px`,
          ...getCommonPinningStyles(cell.column, false),
          ...(flashing ? { animation: FLASH_ANIMATION } : {}),
        }

        return (
          <TableCell
            key={cell.id}
            data-flash={flashing ? "true" : undefined}
            data-col-id={cell.column.id}
            className={cn(
              fixedWidth != null ? "shrink-0" : "min-w-0 flex-1",
              "flex items-center truncate",
              isClickable && "cursor-pointer",
              cell.column.getIsPinned() &&
                "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted",
            )}
            style={cellStyle}
          >
            {renderCellContent(cell)}
          </TableCell>
        )
      })}
    </VirtualizedDraggableRow>
  )

  // Only stand up the context-menu shell when the consumer returns items
  // for this row. `useSortable`'s ref merges through the trigger the same
  // as any other className/prop pass-through, so row measurement/drag is
  // unaffected by the extra wrapper.
  const menuItems = renderRowContextMenu?.(row.original as TData)

  return (
    <>
      {menuItems ? (
        <DataTableRowContextMenu
          row={row.original as TData}
          trigger={rowElement}
        >
          {menuItems}
        </DataTableRowContextMenu>
      ) : (
        rowElement
      )}

      {isExpanded && expandCell && (
        <TableRow data-slot="datatable-expanded-row" className="flex w-full">
          <TableCell colSpan={visibleCells.length} className="w-full p-0">
            {expandCell.column.columnDef.meta?.expandedContent?.(row.original)}
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

const VirtualizedDndBodyRow = React.memo(
  VirtualizedDndBodyRowInner,
) as typeof VirtualizedDndBodyRowInner

// ============================================================================
// DataTableVirtualizedDndBody (Row DnD + Virtualization)
// ============================================================================

export interface DataTableVirtualizedDndBodyProps<TData extends RowData> {
  children?: React.ReactNode
  estimateSize?: number
  overscan?: number
  className?: string
  onScroll?: (event: ScrollEvent) => void
  onScrolledTop?: () => void
  onScrolledBottom?: () => void
  scrollThreshold?: number
  /**
   * Click is delegated on `<tbody>` (so a single listener serves all
   * virtual rows). The event therefore arrives with `currentTarget`
   * = the `<tbody>`. If you need the row element, query
   * `event.target.closest("tr[data-row-id]")` — typed as
   * `HTMLElement` to reflect that runtime shape rather than lying
   * with `HTMLTableRowElement`.
   */
  onRowClick?: (row: TData, event: React.MouseEvent<HTMLElement>) => void
  /**
   * Virtualizer-index-driven prefetch trigger — fires when the
   * last rendered virtual row is within `prefetchThreshold` rows
   * of the end. See `DataTableVirtualizedBody.onNearEnd` for the
   * full rationale (strictly better than `onScrolledBottom` for
   * infinite scroll: catches scrollbar drags, programmatic
   * `scrollToIndex` jumps, and short initial renders).
   */
  onNearEnd?: () => void
  /** Default `10`. See `DataTableVirtualizedBody.prefetchThreshold`. */
  prefetchThreshold?: number
  /**
   * Return a per-row memo invalidation key. When the returned string changes
   * for a specific row, React.memo re-renders that row even if TanStack Table
   * props (selection, expansion, column layout) are unchanged. Use this for
   * row-level external state that cell renderers depend on — e.g. inline edit
   * mode, optimistic overlays, or any closure-captured state in column
   * definitions that changes independently of the table's own state.
   *
   * @example
   * // Trigger re-render on inline edit toggle (only the edited row re-renders)
   * getRowMemoKey={(row) => (isEditing(row.id) ? "editing" : "")}
   */
  getRowMemoKey?: (row: TData) => string
  /**
   * Attach a native right-click context menu to each row. Return the menu
   * items (`ContextMenuItem`, `ContextMenuSeparator`, `ContextMenuSub`, …)
   * for the given row, or `null` to give that row no menu. The popup shell
   * and portalling are handled internally.
   *
   * Wrap the callback in `useCallback` so memoized rows don't re-render.
   */
  renderRowContextMenu?: (row: TData) => React.ReactNode
}

/**
 * Virtualized DnD-aware table body that combines row virtualization with
 * drag-and-drop reordering. Uses @tanstack/react-virtual for performance
 * and @dnd-kit/sortable for drag interactions.
 *
 * Must be wrapped in a DataTableRowDndProvider (or TableRowDndProvider).
 *
 * @example
 * <DataTableRowDndProvider data={data} onReorder={setData}>
 *   <DataTable height={400}>
 *     <DataTableVirtualizedHeader />
 *     <DataTableVirtualizedDndBody estimateSize={34} overscan={10} />
 *   </DataTable>
 * </DataTableRowDndProvider>
 */
export function DataTableVirtualizedDndBody<TData extends RowData>({
  children,
  estimateSize = 34,
  overscan = 20,
  className,
  onScroll,
  onRowClick,
  onScrolledTop,
  onScrolledBottom,
  scrollThreshold = 50,
  onNearEnd,
  prefetchThreshold = 10,
  getRowMemoKey,
  renderRowContextMenu,
}: DataTableVirtualizedDndBodyProps<TData>) {
  const {
    table,
    columns,
    registerRowScroller,
    isLoading,
    flashingRowIds,
    flashingCellKeys,
  } = useDataTable()
  const { rows } = table.getRowModel()

  // The row being dragged stays mounted (see `rangeExtractor`): once
  // auto-scroll carries it out of the window it would unmount, and nothing
  // would be drawn under the pointer.
  const [activeId, setActiveId] = React.useState<UniqueIdentifier | null>(null)
  useDndMonitor({
    onDragStart: ({ active }) => setActiveId(active.id),
    onDragEnd: () => setActiveId(null),
    onDragCancel: () => setActiveId(null),
  })
  const activeIndex = React.useMemo(
    () => (activeId == null ? -1 : rows.findIndex(r => r.id === activeId)),
    [activeId, rows],
  )
  const rangeExtractor = React.useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range)
      return activeIndex === -1 || indexes.includes(activeIndex)
        ? indexes
        : [...indexes, activeIndex].sort((a, b) => a - b)
    },
    [activeIndex],
  )

  // Hoist expand-column lookup above the virtualizer loop. See `DataTableVirtualizedBody`.
  const expandColumnId = React.useMemo(
    () =>
      table.getAllLeafColumns().find(col => col.columnDef.meta?.expandedContent)
        ?.id,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `columns` is an intentional invalidation key; the TanStack table instance is stable across column swaps
    [table, columns],
  )

  // String signature of the visible column layout. Memoized rows compare it
  // to invalidate on column toggle / reorder / pin / resize. For external row
  // state (inline edits, optimistic overlays), pass `getRowMemoKey`.
  const { columnVisibility, columnOrder, columnPinning, columnSizing } =
    table.state
  const resizing = table.options.enableColumnResizing ?? false
  const columnLayoutSignature = React.useMemo(
    () =>
      table
        .getVisibleLeafColumns()
        .map(c => {
          const pinned = c.getIsPinned()
          const base = pinned ? `${c.id}:${pinned}` : c.id
          return resizing ? `${base}:${c.getSize()}` : base
        })
        .join(","),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      table,
      columns,
      columnVisibility,
      columnOrder,
      columnPinning,
      columnSizing,
      resizing,
    ],
  )

  const [scrollElement, setScrollElement] =
    React.useState<HTMLDivElement | null>(null)

  const parentRef = React.useCallback(
    (node: HTMLTableSectionElement | null) => {
      if (node !== null) {
        const container = node.closest(
          '[data-slot="table-container"]',
        ) as HTMLDivElement | null
        setScrollElement(container)
      }
    },
    [],
  )

  // Past MAX_SCROLL_HEIGHT the browser clamps the spacer, so the list is
  // rendered capped and scrolled through a shift (see `useScaledScroll`).
  const scaled = rows.length * estimateSize > MAX_SCROLL_HEIGHT
  const scaledScroll = useScaledScroll(scrollElement, scaled, rows.length)

  // No `columnsLocked` gate — DnD bodies use flex layout (no auto-layout
  // pass to mismeasure during), so `ResizeObserver` can attach immediately.
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => estimateSize,
    overscan,
    rangeExtractor,
    // Before the scroll box is known (server render, first client render),
    // lay out the first rows anyway, so the table doesn't paint empty and
    // then jump taller when the rows arrive.
    initialRect: { width: 0, height: estimateSize },
    measureElement: measureRowWithExpansion,
    ...(scaled && { scrollMargin: -scaledScroll.shift }),
  })
  scaledScroll.virtualizerRef.current = rowVirtualizer

  // `scrollRowIntoView` reaches rows that are not rendered yet through here.
  const scaledScrollToIndex = scaledScroll.scrollToIndex
  React.useEffect(() => {
    registerRowScroller((index, opts) =>
      scaledScrollToIndex(index, opts?.align ?? "auto"),
    )
    return () => registerRowScroller(null)
  }, [registerRowScroller, scaledScrollToIndex])

  /** Single row-click handler with event delegation (useCallback). */
  const handleRowClick = React.useCallback(
    (event: React.MouseEvent<HTMLTableSectionElement>) => {
      if (!onRowClick) return
      const row = resolveRowFromClick(event.target as HTMLElement, table)
      if (!row) return
      onRowClick(row.original as TData, event)
    },
    [onRowClick, table],
  )

  React.useEffect(() => {
    if (!scrollElement) return
    if (!onScroll && !onScrolledTop && !onScrolledBottom) return

    const handleScroll = createScrollHandler({
      onScroll,
      onScrolledTop,
      onScrolledBottom,
      scrollThreshold,
    })
    scrollElement.addEventListener("scroll", handleScroll, { passive: true })
    return () => scrollElement.removeEventListener("scroll", handleScroll)
  }, [
    scrollElement,
    onScroll,
    onScrolledTop,
    onScrolledBottom,
    scrollThreshold,
  ])

  const dataIds = React.useMemo<UniqueIdentifier[]>(
    () => rows.map(row => row.id),
    [rows],
  )

  // Loading: no rows or spacers, so the skeleton shows in view (as DataTableBody)
  const allVirtualItems = isLoading ? [] : rowVirtualizer.getVirtualItems()
  const totalSize = rowVirtualizer.getTotalSize()
  // Scaled: the content is capped, and overscan rows shifted past either end
  // of it are off screen anyway.
  const renderedHeight =
    scaled && !isLoading ? Math.min(totalSize, MAX_SCROLL_HEIGHT) : 0
  const virtualItems = scaled
    ? allVirtualItems.filter(
        item => item.start >= 0 && item.end <= renderedHeight,
      )
    : allVirtualItems
  const hasVirtualItems = virtualItems.length > 0

  const topSpacerHeight = virtualItems[0]?.start ?? 0
  const lastItem = hasVirtualItems
    ? (virtualItems[virtualItems.length - 1] ?? null)
    : null
  const bottomSpacerHeight = lastItem
    ? (scaled ? renderedHeight : totalSize) - lastItem.end
    : renderedHeight // keep the scaled content tall, so scrollTop can't clamp

  // The dragged row kept mounted outside the window (see `rangeExtractor`) is
  // only drawn; near-end reads the window itself, so a dragged last row does
  // not make the top of the list look like its end.
  const range = rowVirtualizer.range
  const activeIsExtra =
    activeIndex !== -1 &&
    (range === null ||
      activeIndex < range.startIndex - overscan ||
      activeIndex > range.endIndex + overscan)
  const windowItems = activeIsExtra
    ? virtualItems.filter(item => item.index !== activeIndex)
    : virtualItems
  const lastWindowItem = windowItems[windowItems.length - 1] ?? null

  const isNearEnd =
    onNearEnd !== undefined &&
    rows.length > 0 &&
    lastWindowItem !== null &&
    lastWindowItem.index >= rows.length - 1 - prefetchThreshold

  const lastFiredCountRef = React.useRef<number | null>(null)
  React.useEffect(() => {
    if (!isNearEnd) {
      lastFiredCountRef.current = null
      return
    }
    // Rows laid out before the box is measured are a guess.
    if (!scrollElement || rowVirtualizer.getVirtualItems().length === 0) return
    if (rows.length !== lastFiredCountRef.current) {
      lastFiredCountRef.current = rows.length
      onNearEnd()
    }
  }, [isNearEnd, rows.length, onNearEnd, scrollElement, rowVirtualizer])

  const isClickable = !!onRowClick

  // Composable path: the per-row menu may come from the `renderRowContextMenu`
  // prop OR a nested `<DataTableRowContextMenuSlot>` child (prop wins).
  const resolvedRenderRowContextMenu = useResolvedRowContextMenuRenderer(
    renderRowContextMenu,
    children,
  )

  // Stable wrapper around the virtualizer's measure callback (see
  // `DataTableVirtualizedBody` for full rationale — `measureElement`
  // is recreated on every render and would invalidate `React.memo`
  // on the row component if forwarded directly).
  const measureElementRef = React.useRef(rowVirtualizer.measureElement)
  measureElementRef.current = rowVirtualizer.measureElement
  const stableMeasureElement = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      measureElementRef.current(node)
    },
    [],
  )

  return (
    <TableBody
      ref={parentRef}
      className={cn("block", className)}
      onClick={onRowClick ? handleRowClick : undefined}
    >
      <SortableContext items={dataIds} strategy={verticalListSortingStrategy}>
        {/* Top spacer for virtual scrolling offset */}
        {topSpacerHeight > 0 && (
          <TableRow
            style={{ height: `${topSpacerHeight}px`, display: "block" }}
          />
        )}

        {/* Render visible rows as draggable */}
        {virtualItems.map((virtualRow, i) => {
          const row = rows[virtualRow.index]
          if (!row) return null
          // Only the kept dragged row leaves a gap: fill it so every row keeps
          // its true offset.
          const gap = i > 0 ? virtualRow.start - virtualItems[i - 1]!.end : 0

          return (
            <React.Fragment key={row.id}>
              {gap > 0 && (
                <TableRow style={{ height: `${gap}px`, display: "block" }} />
              )}
              <VirtualizedDndBodyRow
                row={row as DataTableRow<TData>}
                virtualIndex={virtualRow.index}
                isRowFlashing={flashingRowIds.has(row.id)}
                flashingCellKeys={flashingCellKeys}
                expandColumnId={expandColumnId}
                isExpanded={row.getIsExpanded()}
                isSelected={row.getIsSelected()}
                isClickable={isClickable}
                estimateSize={estimateSize}
                measureRef={stableMeasureElement}
                columnSizingEnabled={resizing}
                columnLayoutSignature={columnLayoutSignature}
                columns={columns}
                rowMemoKey={`${getRowMemoKey ? getRowMemoKey(row.original as TData) : ""}|menu:${resolvedRenderRowContextMenu?.(row.original as TData) != null}`}
                renderRowContextMenu={resolvedRenderRowContextMenu}
              />
            </React.Fragment>
          )
        })}

        {/* Bottom spacer for remaining virtual height */}
        {bottomSpacerHeight > 0 && (
          <TableRow
            style={{ height: `${bottomSpacerHeight}px`, display: "block" }}
          />
        )}
      </SortableContext>

      {/* Empty state and other children */}
      {children}
    </TableBody>
  )
}

DataTableVirtualizedDndBody.displayName = "DataTableVirtualizedDndBody"
