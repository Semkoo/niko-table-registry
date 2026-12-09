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
import { useVirtualizer } from "@tanstack/react-virtual"
import { flexRender } from "@tanstack/react-table"
import { cn } from "@/lib/utils"
import { flashCellKey, useDataTable } from "./data-table-context"
import {
  TableHeader,
  TableRow,
  TableBody,
  TableCell,
} from "@/components/ui/table"
import { DataTableColumnHeaderRoot } from "../components/data-table-column-header"
import { DataTableColumnResizeHandle } from "../lib/column-resize-handle"
import { DataTableRowContextMenu } from "../components/data-table-row-context-menu"
import { useResolvedRowContextMenuRenderer } from "../components/data-table-row-context-menu-slot"
import { createScrollHandler } from "../lib/create-scroll-handler"
import { resolveRowFromClick } from "../lib/row-click"
import { renderCellContent } from "../lib/render-cell-content"
import { getCommonPinningStyles } from "../lib/styles"
import {
  TableDraggableHeader,
  TableDragAlongCell,
} from "../filters/table-column-dnd"
import { measureRowWithExpansion } from "../lib/measure-row-with-expansion"
import { MAX_SCROLL_HEIGHT, useScaledScroll } from "../lib/scaled-scroll"
import type { ScrollEvent } from "./data-table-virtualized-structure"

import type { DataTableRow } from "../types"
import type { RowData } from "@tanstack/react-table"
// ============================================================================
// VirtualizedDndColumnBodyRow — memoized row
// ============================================================================

/**
 * Per-row component for `DataTableVirtualizedDndColumnBody`
 * (column-DnD + virtualization). Memoized to keep selection /
 * expansion changes local to one row instead of cascading across the
 * viewport. `TableDragAlongCell` manages per-cell drag state internally.
 */
interface VirtualizedDndColumnBodyRowProps<TData extends RowData> {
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

const VirtualizedDndColumnBodyRowInner = function VirtualizedDndColumnBodyRow<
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
}: VirtualizedDndColumnBodyRowProps<TData>) {
  const expandCell =
    isExpanded && expandColumnId
      ? row.getAllCells().find(c => c.column.id === expandColumnId)
      : undefined

  const visibleCells = row.getVisibleCells()

  // Cache the row DOM node so the isExpanded effect can re-trigger measureRef
  // without unmounting. Same pattern as VirtualizedDraggableRow (row-dnd file).
  const elementRef = React.useRef<HTMLTableRowElement | null>(null)
  const setRef = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      elementRef.current = node
      if (measureRef) measureRef(node)
    },
    [measureRef],
  )

  // Re-measure on expansion toggle so the virtualizer picks up the combined
  // base + expanded-pane height without remounting the row (stable key = no
  // useSortable re-registration). Column-DnD rows don't have useSortable on
  // the row itself but we keep key stable for consistency.
  React.useEffect(() => {
    if (measureRef && elementRef.current) measureRef(elementRef.current)
  }, [isExpanded, rowMemoKey, columnLayoutSignature, measureRef])

  const rowElement = (
    <TableRow
      ref={setRef}
      data-index={virtualIndex}
      data-row-id={row.id}
      data-state={isSelected ? "selected" : undefined}
      className={cn(
        "group flex w-full data-[context-menu-open]:bg-muted/50",
        isClickable && "cursor-pointer",
      )}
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
        return (
          <TableDragAlongCell
            key={cell.id}
            cell={cell}
            data-flash={flashing ? "true" : undefined}
            className={cn(
              fixedWidth != null ? "shrink-0" : "min-w-0 flex-1",
              "flex items-center truncate",
              cell.column.getIsPinned() &&
                "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted",
            )}
            style={{
              width: fixedWidth,
              minHeight: `${estimateSize}px`,
              ...getCommonPinningStyles(cell.column, false),
              ...(flashing ? { animation: FLASH_ANIMATION } : {}),
            }}
          >
            {renderCellContent(cell)}
          </TableDragAlongCell>
        )
      })}
    </TableRow>
  )

  // Only stand up the context-menu shell when the consumer returns items
  // for this row — a `null` return keeps the plain row (and zero portal cost).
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

const VirtualizedDndColumnBodyRow = React.memo(
  VirtualizedDndColumnBodyRowInner,
) as typeof VirtualizedDndColumnBodyRowInner

// ============================================================================
// DataTableVirtualizedDndHeader (Column DnD + Virtualization)
// ============================================================================

export interface DataTableVirtualizedDndHeaderProps {
  className?: string
  /**
   * Makes the header sticky at the top when scrolling.
   * @default true
   */
  sticky?: boolean
}

/**
 * Virtualized DnD-aware table header for column drag-and-drop.
 * Uses flex layout matching the virtualized table structure.
 *
 * Must be wrapped in a DataTableColumnDndProvider (or TableColumnDndProvider).
 *
 * @example
 * <DataTableColumnDndProvider columnOrder={columnOrder} onColumnOrderChange={setColumnOrder}>
 *   <DataTable height={400}>
 *     <DataTableVirtualizedDndHeader />
 *     <DataTableVirtualizedDndColumnBody estimateSize={34} />
 *   </DataTable>
 * </DataTableColumnDndProvider>
 */
export const DataTableVirtualizedDndHeader = React.memo(
  function DataTableVirtualizedDndHeader({
    className,
    sticky = true,
  }: DataTableVirtualizedDndHeaderProps) {
    const { table } = useDataTable()
    const resizing = table?.options.enableColumnResizing ?? false

    const headerGroups = table?.getHeaderGroups() ?? []

    if (headerGroups.length === 0) {
      return null
    }

    return (
      <TableHeader
        className={cn(
          "block",
          sticky && "sticky top-0 z-30 bg-background",
          className,
        )}
      >
        {headerGroups.map(headerGroup => (
          <TableRow key={headerGroup.id} className="flex w-full border-b">
            {headerGroup.headers.map(header => {
              const size = header.column.columnDef.size
              const fixedWidth = resizing
                ? header.getSize()
                : size
                  ? `${size}px`
                  : undefined

              return (
                <TableDraggableHeader
                  key={header.id}
                  header={header}
                  className={cn(
                    fixedWidth != null ? "shrink-0" : "min-w-0 flex-1",
                    "flex items-center",
                    header.column.getIsPinned() && "bg-background",
                  )}
                  style={{
                    width: fixedWidth,
                    // A group header spans pinned and unpinned leaves: it never sticks.
                    ...(header.subHeaders.length && !header.isPlaceholder
                      ? {}
                      : getCommonPinningStyles(header.column, true)),
                  }}
                >
                  {header.isPlaceholder ? null : (
                    <DataTableColumnHeaderRoot column={header.column}>
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </DataTableColumnHeaderRoot>
                  )}
                  {resizing &&
                    !header.isPlaceholder &&
                    header.column.getCanResize() && (
                      <DataTableColumnResizeHandle header={header} />
                    )}
                </TableDraggableHeader>
              )
            })}
          </TableRow>
        ))}
      </TableHeader>
    )
  },
)

DataTableVirtualizedDndHeader.displayName = "DataTableVirtualizedDndHeader"

// ============================================================================
// DataTableVirtualizedDndColumnBody (Column DnD + Virtualization)
// ============================================================================

export interface DataTableVirtualizedDndColumnBodyProps<TData extends RowData> {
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
   * full rationale.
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
 * Virtualized DnD-aware table body for column drag-and-drop.
 * Each cell follows column drag position using useSortable.
 *
 * Must be wrapped in a DataTableColumnDndProvider (or TableColumnDndProvider).
 *
 * @example
 * <DataTableColumnDndProvider columnOrder={columnOrder} onColumnOrderChange={setColumnOrder}>
 *   <DataTable height={400}>
 *     <DataTableVirtualizedDndHeader />
 *     <DataTableVirtualizedDndColumnBody estimateSize={34} />
 *   </DataTable>
 * </DataTableColumnDndProvider>
 */
export function DataTableVirtualizedDndColumnBody<TData extends RowData>({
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
}: DataTableVirtualizedDndColumnBodyProps<TData>) {
  const {
    table,
    columns,
    registerRowScroller,
    isLoading,
    flashingRowIds,
    flashingCellKeys,
  } = useDataTable()
  const { rows } = table.getRowModel()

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

  const isNearEnd =
    onNearEnd !== undefined &&
    rows.length > 0 &&
    lastItem !== null &&
    lastItem.index >= rows.length - 1 - prefetchThreshold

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

  // Stable wrapper for the virtualizer's measure ref so it doesn't
  // invalidate the memoized row on every parent render. See
  // `DataTableVirtualizedBody` for the full latest-ref-pattern rationale.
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
      {/* Top spacer for virtual scrolling offset */}
      {topSpacerHeight > 0 && (
        <TableRow
          style={{ height: `${topSpacerHeight}px`, display: "block" }}
        />
      )}

      {/* Render visible rows with drag-along cells */}
      {virtualItems.map(virtualRow => {
        const row = rows[virtualRow.index]
        if (!row) return null

        return (
          <VirtualizedDndColumnBodyRow
            key={row.id}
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
        )
      })}

      {/* Bottom spacer for remaining virtual height */}
      {bottomSpacerHeight > 0 && (
        <TableRow
          style={{ height: `${bottomSpacerHeight}px`, display: "block" }}
        />
      )}

      {/* Empty state and other children */}
      {children}
    </TableBody>
  )
}

DataTableVirtualizedDndColumnBody.displayName =
  "DataTableVirtualizedDndColumnBody"
