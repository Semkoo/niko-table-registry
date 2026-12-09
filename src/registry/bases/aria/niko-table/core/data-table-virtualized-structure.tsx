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
import { flexRender } from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { Skeleton } from "@/components/ui/skeleton"
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"
import React from "react"
import { flushSync } from "react-dom"
import { DataTableColumnHeaderRoot } from "../components/data-table-column-header"
import { DataTableEmptyState } from "../components/data-table-empty-state"
import { DataTableRowContextMenu } from "../components/data-table-row-context-menu"
import { useResolvedRowContextMenuRenderer } from "../components/data-table-row-context-menu-slot"
import { resolveGroupedRowsSlot } from "../components/data-table-grouped-rows"
import { GroupedBodyRow } from "./data-table-grouped-row"
import { DataTableColumnResizeHandle } from "../lib/column-resize-handle"
import { isGlobalFilterActive } from "../lib/filter-functions"
import {
  createScrollHandler,
  type ScrollEvent,
} from "../lib/create-scroll-handler"
import { measureRowWithExpansion } from "../lib/measure-row-with-expansion"
import { MAX_SCROLL_HEIGHT, useScaledScroll } from "../lib/scaled-scroll"
import { renderCellContent } from "../lib/render-cell-content"
import { resolveColumnWidth, resolveFlexColumnIds } from "../lib/flex-columns"
import { isInteractiveClickTarget } from "../lib/row-click"
import { getCommonPinningStyles } from "../lib/styles"
import {
  flashCellKey,
  useDataTable,
  useDataTableActiveCell,
} from "./data-table-context"

import type { DataTableRow } from "../types"
import type { RowData } from "@tanstack/react-table"
export type { ScrollEvent }

// ============================================================================
// DataTableVirtualizedHeader
// ============================================================================

export interface DataTableVirtualizedHeaderProps {
  className?: string
  /**
   * Makes the header sticky at the top when scrolling.
   * @default true
   */
  sticky?: boolean
}

export const DataTableVirtualizedHeader = React.memo(
  function DataTableVirtualizedHeader({
    className,
    sticky = true,
  }: DataTableVirtualizedHeaderProps) {
    const { table, headerMinWidths, setColumnResizePreview } = useDataTable()
    // Dedicated context — only this header (and the body) re-render when the
    // grid's focused cell moves; other table consumers are untouched.
    const activeCell = useDataTableActiveCell()
    const resizing = table?.options.enableColumnResizing ?? false

    const headerGroups = table?.getHeaderGroups() ?? []

    if (headerGroups.length === 0) {
      return null
    }

    // Flex fill is on by default: which column soaks up the leftover width.
    const flexColumnIds = resolveFlexColumnIds(table)
    const columnSizing = table.state.columnSizing
    // More than one header row: `table-layout: fixed` takes widths from the
    // first row, a group row, so size the columns from the leaf row (#394).
    const leafHeaders =
      headerGroups.length > 1 ? (headerGroups.at(-1)?.headers ?? []) : []

    return (
      <>
        {leafHeaders.length > 0 && (
          <colgroup>
            {leafHeaders.map(header => (
              <col
                key={header.id}
                style={{
                  width: resolveColumnWidth(header.column, {
                    resizing,
                    isFlex: flexColumnIds.has(header.column.id),
                    columnSizing,
                    headerMinWidths,
                  }),
                }}
              />
            ))}
          </colgroup>
        )}
        <TableHeader
          className={cn(
            sticky && "sticky top-0 z-30 bg-background",
            // Sticky elements don't paint the row's own border-b reliably — draw
            // the bottom rule as a pseudo-element so it stays crisp while scrolling.
            sticky &&
              "after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:bg-border",
            className,
          )}
        >
          {headerGroups.map(headerGroup => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map(header => {
                // A flex column has no explicit width — under `table-layout: fixed`
                // it soaks up the leftover row width. Not drag-resizable.
                const isFlex = flexColumnIds.has(header.column.id)
                const isActiveColumn =
                  activeCell?.columnIds.has(header.column.id) ?? false
                return (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                    data-active-column={isActiveColumn ? "true" : undefined}
                    data-col-id={header.column.id}
                    // Pinned header cells stick with the body (same
                    // `getCommonPinningStyles`) and paint an opaque bg + right rule
                    // so scrolled columns pass cleanly underneath. Set an explicit
                    // width (mirroring the non-virtualized header) so the sticky
                    // offset math lines up with the body's pinned columns. The
                    // active column (focused cell) lights up grid-style.
                    className={cn(
                      header.column.getIsPinned() && "bg-background",
                      // Trailing `!` so the active tint wins over the base
                      // `bg-accent/30` / `text-accent-foreground` (equal-specificity
                      // utilities are otherwise source-order dependent in Tailwind).
                      isActiveColumn &&
                        "bg-primary/15! font-semibold! text-foreground!",
                      // Anchor the absolute resize handle to the cell's right edge.
                      resizing && "relative overflow-hidden",
                    )}
                    style={{
                      // Group headers take their width from the <col>s they span.
                      width: header.subHeaders.length
                        ? undefined
                        : resolveColumnWidth(header.column, {
                            resizing,
                            isFlex,
                            columnSizing,
                            headerMinWidths,
                          }),
                      // A group header spans pinned and unpinned leaves: it never sticks.
                      ...(header.subHeaders.length && !header.isPlaceholder
                        ? {}
                        : getCommonPinningStyles(header.column, true)),
                    }}
                  >
                    {header.isPlaceholder ? null : (
                      <DataTableColumnHeaderRoot column={header.column}>
                        {resizing &&
                        typeof header.column.columnDef.header === "string" ? (
                          <span className="inline-block max-w-full truncate">
                            {header.column.columnDef.header}
                          </span>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )
                        )}
                      </DataTableColumnHeaderRoot>
                    )}
                    {resizing &&
                      !header.isPlaceholder &&
                      header.column.getCanResize() && (
                        <DataTableColumnResizeHandle
                          header={header}
                          isFlex={isFlex}
                          setResizePreview={setColumnResizePreview}
                        />
                      )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
      </>
    )
  },
)

DataTableVirtualizedHeader.displayName = "DataTableVirtualizedHeader"

// ============================================================================
// DataTableVirtualizedFlexHeader
// ============================================================================

export interface DataTableVirtualizedFlexHeaderProps {
  className?: string
  /**
   * Makes the header sticky at the top when scrolling.
   * @default true
   */
  sticky?: boolean
}

/**
 * Flex-layout header — pairs with `DataTableVirtualizedDndBody` (row-DnD).
 * Mirrors the body's cell sizing so columns stay aligned.
 *
 * Use `DataTableVirtualizedHeader` for plain tables and
 * `DataTableVirtualizedDndHeader` for column-DnD tables.
 *
 * @example
 * <DataTableRowDndProvider data={data} onReorder={setData}>
 *   <DataTable height={500}>
 *     <DataTableVirtualizedFlexHeader />
 *     <DataTableVirtualizedDndBody />
 *   </DataTable>
 * </DataTableRowDndProvider>
 */
export const DataTableVirtualizedFlexHeader = React.memo(
  function DataTableVirtualizedFlexHeader({
    className,
    sticky = true,
  }: DataTableVirtualizedFlexHeaderProps) {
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
          // Sticky elements don't paint the row's own border-b reliably — draw
          // the bottom rule as a pseudo-element so it stays crisp while scrolling.
          sticky &&
            "after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:bg-border",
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
              // A group header (no resizing) is as wide as its leaves: their
              // sizes, plus one share of the leftover per unsized leaf (#394).
              const leaves = header.subHeaders.length
                ? header.getLeafHeaders().filter(h => !h.subHeaders.length)
                : []
              const groupFlex =
                !resizing && leaves.length > 0
                  ? `${leaves.filter(h => !h.column.columnDef.size).length} 0 ${leaves.reduce((sum, h) => sum + (h.column.columnDef.size ?? 0), 0)}px`
                  : undefined
              return (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                  data-col-id={header.column.id}
                  className={cn(
                    fixedWidth != null ? "shrink-0" : "min-w-0 flex-1",
                    "flex items-center",
                    header.column.getIsPinned() && "bg-background",
                    // Anchor the absolute resize handle to the cell's right edge.
                    resizing && "relative overflow-hidden",
                  )}
                  style={{
                    width: fixedWidth,
                    flex: groupFlex,
                    // A group header spans pinned and unpinned leaves: it never sticks.
                    ...(header.subHeaders.length && !header.isPlaceholder
                      ? {}
                      : getCommonPinningStyles(header.column, true)),
                  }}
                >
                  {header.isPlaceholder ? null : (
                    <DataTableColumnHeaderRoot column={header.column}>
                      {resizing &&
                      typeof header.column.columnDef.header === "string" ? (
                        <span className="inline-block max-w-full truncate">
                          {header.column.columnDef.header}
                        </span>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </DataTableColumnHeaderRoot>
                  )}
                  {resizing &&
                    !header.isPlaceholder &&
                    header.column.getCanResize() && (
                      <DataTableColumnResizeHandle header={header} />
                    )}
                </TableHead>
              )
            })}
          </TableRow>
        ))}
      </TableHeader>
    )
  },
)

DataTableVirtualizedFlexHeader.displayName = "DataTableVirtualizedFlexHeader"

// ============================================================================
// VirtualizedBodyRow — memoized to keep selection / expansion / column-vis
// changes from cascading into all visible rows
// ============================================================================

/**
 * Per-row component for `DataTableVirtualizedBody`. Wrapped with
 * `React.memo` so single-row state changes (selection, expansion) don't
 * reconcile every other visible row.
 *
 * The measure ref is wrapped in a stable callback by the parent so it
 * doesn't invalidate the memo on every parent render. `getRowClassName`
 * and `getCellClassName` are expected to be stable refs from the
 * consumer — pass them through `useCallback` to preserve memoization
 * across parent renders.
 *
 * Composite key (`${row.id}-${isExpanded}`) stays on the parent so the
 * row remounts on expansion toggle and `ResizeObserver` re-attaches.
 */
interface VirtualizedBodyRowProps<TData extends RowData> {
  row: DataTableRow<TData>
  virtualIndex: number
  expandColumnId: string | undefined
  isExpanded: boolean
  isSelected: boolean
  /** This row holds the active cell — exposed as `data-active-row` for the gutter cross-highlight. */
  isActiveRow: boolean
  /**
   * Precomputed `columnId -> width` for every visible column (flex → undefined,
   * header-fit floor applied). Built once per body render so cells do an O(1)
   * lookup; stable identity so `React.memo` holds, the signature invalidates it.
   */
  columnWidths: ReadonlyMap<string, number | string | undefined>
  isClickable: boolean
  measureRef: ((node: HTMLTableRowElement | null) => void) | undefined
  onClick: (event: React.MouseEvent<HTMLElement>) => void
  getRowClassName?: (row: TData) => string | undefined
  getCellClassName?: (row: TData, columnId: string) => string | undefined
  /** Column layout signature — invalidates React.memo on visibility/order/pinning change. */
  columnLayoutSignature: string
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
  /**
   * Render a cheap stand-in (row borders and one grey bar, no cell
   * components) at this height: the body does it for rows that scroll in
   * faster than real rows can render. `undefined` renders the real row.
   */
  placeholderHeight: number | undefined
  /** Visible column count, for the stand-in's one cell. */
  columnCount: number
}

/** Fade-pulse animation applied to a flashing cell (keyframe in the provider). */
const FLASH_ANIMATION = "niko-row-flash 1.2s ease-out"

const VirtualizedBodyRowInner = function VirtualizedBodyRow<
  TData extends RowData,
>({
  row,
  virtualIndex,
  expandColumnId,
  isExpanded,
  isSelected,
  isActiveRow,
  columnWidths,
  isClickable,
  measureRef,
  onClick,
  getRowClassName,
  getCellClassName,
  columnLayoutSignature,
  rowMemoKey,
  isRowFlashing,
  flashingCellKeys,
  renderRowContextMenu,
  placeholderHeight,
  columnCount,
}: VirtualizedBodyRowProps<TData>) {
  // Cache the base-row DOM node so we can re-trigger measureRef when column
  // layout changes while the row is expanded (no remount = no automatic re-measure).
  const elementRef = React.useRef<HTMLTableRowElement | null>(null)
  const setRef = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      elementRef.current = node
      if (measureRef) measureRef(node)
    },
    [measureRef],
  )

  // Re-measure when column layout changes while expanded so the virtualizer
  // picks up the updated combined base + expanded-pane height.
  React.useEffect(() => {
    if (isExpanded && measureRef && elementRef.current) {
      measureRef(elementRef.current)
    }
  }, [isExpanded, rowMemoKey, columnLayoutSignature, measureRef])

  // The body reuses this row's <tr> for another row as it scrolls: measure
  // it again for its new index (its size may not change, so the
  // ResizeObserver would not fire).
  React.useLayoutEffect(() => {
    if (measureRef && elementRef.current) measureRef(elementRef.current)
  }, [virtualIndex, measureRef])

  // A right-click menu open on the row that had this <tr> must not stay open
  // for the next row (its items would act on that row): remount the menu,
  // closed, before the browser paints.
  const [menuKey, setMenuKey] = React.useState(0)
  const menuRowIdRef = React.useRef(row.id)
  React.useLayoutEffect(() => {
    if (menuRowIdRef.current === row.id) return
    menuRowIdRef.current = row.id
    if (elementRef.current?.hasAttribute("data-context-menu-open"))
      setMenuKey(key => key + 1)
  }, [row.id])

  const isPlaceholder = placeholderHeight !== undefined
  const expandCell =
    isExpanded && expandColumnId && !isPlaceholder
      ? row.getAllCells().find(c => c.column.id === expandColumnId)
      : undefined

  // Same <tr>, inside the same wrappers, as the real row (the slot keeps it),
  // so turning real later only swaps its cells. Hidden from screen readers:
  // it holds no data.
  const visibleCells = isPlaceholder ? [] : row.getVisibleCells()
  const rowElement = isPlaceholder ? (
    <TableRow
      ref={setRef}
      aria-hidden
      data-index={virtualIndex}
      data-placeholder=""
      data-state={isSelected ? "selected" : undefined}
      style={{ height: placeholderHeight }}
    >
      {/* One cell, not one per column: each new element costs style work,
          and the stand-in exists to be cheap. */}
      {/* No padding: the row's own height is the measured one, even for
          compact rows. */}
      <TableCell colSpan={columnCount} className="py-0">
        <Skeleton className="h-3 w-1/2 max-w-md animate-none" />
      </TableCell>
    </TableRow>
  ) : (
    <TableRow
      ref={setRef}
      data-index={virtualIndex}
      data-row-id={row.id}
      data-state={isSelected ? "selected" : undefined}
      data-active-row={isActiveRow ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "group data-[context-menu-open]:bg-muted/50",
        isClickable && "cursor-pointer",
        getRowClassName?.(row.original as TData),
      )}
    >
      {visibleCells.map(cell => {
        const flashing =
          isRowFlashing ||
          flashingCellKeys.has(flashCellKey(row.id, cell.column.id))
        const cellStyle = {
          // Precomputed by the body: flex → undefined (fills), otherwise the
          // header-fit-floored width (or the declared size when resizing off).
          width: columnWidths.get(cell.column.id),
          ...getCommonPinningStyles(cell.column, false),
          ...(flashing ? { animation: FLASH_ANIMATION } : {}),
        }

        return (
          <TableCell
            key={cell.id}
            data-flash={flashing ? "true" : undefined}
            data-col-id={cell.column.id}
            className={cn(
              // Ellipsis on shrink (same as regular body / grid display cells).
              !cell.getIsGrouped() && "truncate",
              cell.column.getIsPinned() &&
                "bg-background group-hover:bg-muted/50 group-has-aria-expanded:bg-muted/50 group-data-[context-menu-open]:bg-muted/50 group-data-[state=selected]:bg-muted",
              getCellClassName?.(row.original as TData, cell.column.id),
            )}
            style={cellStyle}
          >
            {renderCellContent(cell)}
          </TableCell>
        )
      })}
    </TableRow>
  )

  // Stand up the context-menu shell only when the consumer returns items
  // for this row. Base UI merges its anchor ref with the virtualizer's
  // `measureRef` via the `render` prop, so row measurement is unaffected.
  const menuItems = renderRowContextMenu?.(row.original as TData)

  return (
    <>
      {menuItems ? (
        <DataTableRowContextMenu
          key={menuKey}
          row={row.original as TData}
          trigger={rowElement}
          disabled={isPlaceholder}
        >
          {menuItems}
        </DataTableRowContextMenu>
      ) : (
        rowElement
      )}

      {isExpanded && expandCell && (
        <TableRow data-slot="datatable-expanded-row">
          <TableCell colSpan={visibleCells.length} className="p-0">
            {expandCell.column.columnDef.meta?.expandedContent?.(row.original)}
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

// React.memo strips generics; cast back so call sites stay typed.
const VirtualizedBodyRow = React.memo(
  VirtualizedBodyRowInner,
) as typeof VirtualizedBodyRowInner

/** Stand-in rows turned real per frame once scrolling slows, nearest the viewport first. */
const PLACEHOLDER_UPGRADES_PER_FRAME = 8
/** How long a fast scroll must pause before stand-in rows start turning real. */
const PLACEHOLDER_SETTLE_MS = 80
/** After a row scroll (`scrollRowIntoView`), how long its renders show only real rows. */
const ROW_SCROLL_REAL_MS = 500

/**
 * Runs `effect` as a layout effect in its place among its siblings: React
 * runs layout effects in tree order, so placed before the rows it runs
 * before theirs.
 */
function RowLayoutEffect({ effect }: { effect: () => void }) {
  React.useLayoutEffect(effect)
  return null
}

// ============================================================================
// DataTableVirtualizedBody
// ============================================================================

export interface DataTableVirtualizedBodyProps<TData extends RowData> {
  children?: React.ReactNode
  estimateSize?: number
  overscan?: number
  /**
   * All rows are EXACTLY `estimateSize` tall — skip per-row `ResizeObserver`
   * measurement entirely. Every row is positioned at `index * estimateSize` with
   * zero measure/correct cycles, so scrolling is perfectly smooth (no vertical
   * jitter, and no re-layout that would jitter column widths). Use for uniform
   * fixed-height grids (single-line clamped cells). Incompatible with row
   * expansion / variable-height rows — leave `false` (default) for those.
   */
  fixedRowHeight?: boolean
  className?: string
  onScroll?: (event: ScrollEvent) => void
  onScrolledTop?: () => void
  onScrolledBottom?: () => void
  scrollThreshold?: number
  /**
   * Click is dispatched per-row from each row's `onClick`. Typed as
   * `React.MouseEvent<HTMLElement>` to match the other body
   * variants (`DataTableBody`, `DataTableDndBody`,
   * `DataTableVirtualizedDndBody`, etc.) so a single handler can be
   * passed through wrappers that switch between bodies. Consumers
   * needing the row element can `event.target.closest("tr[data-row-id]")`.
   */
  onRowClick?: (row: TData, event: React.MouseEvent<HTMLElement>) => void
  /**
   * Fires when the last rendered virtual row is within
   * `prefetchThreshold` rows of the end of the dataset. Intended
   * as a prefetch trigger for infinite-scroll — pair it with tRPC's
   * `useInfiniteQuery.fetchNextPage()` so the next page is loaded
   * *before* the user reaches the bottom. Called at most once per
   * transition into the near-end zone (not every frame) so
   * consumers can wire it directly without worrying about
   * double-fires.
   *
   * Strictly better than `onScrolledBottom` for virtualized infinite
   * scroll because it's virtualizer-index-driven (not scroll-event-
   * driven), so it also catches: fast scrolls via scrollbar drag,
   * programmatic `scrollToIndex()` jumps, and initial renders where
   * the table isn't tall enough to require scrolling.
   */
  onNearEnd?: () => void
  /**
   * How many rows from the end of the dataset to trigger
   * `onNearEnd`. Default `10` — fires when the user is rendering
   * the last 10 loaded rows. Tune higher for more aggressive
   * prefetching (pre-fetch earlier), lower for more conservative.
   */
  prefetchThreshold?: number
  /** Return extra className(s) for a specific row. Called per-row during render. */
  getRowClassName?: (row: TData) => string | undefined
  /** Return extra className(s) for a specific cell. Called per-cell during render. */
  getCellClassName?: (row: TData, columnId: string) => string | undefined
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
   * items for the given row, or `null` to give that row no menu. The popup
   * shell and portalling are handled internally. Wrap the callback in
   * `useCallback` so memoized rows don't re-render.
   */
  renderRowContextMenu?: (row: TData) => React.ReactNode
  /**
   * While a fling or a scrollbar drag brings in rows faster than they can
   * render, show them as stand-ins (row borders and one grey bar, hidden
   * from screen readers) so the body never paints empty, then turn them
   * real a few per frame once scrolling slows. Default `true`; `false`
   * always renders real rows.
   */
  placeholderRows?: boolean
}

export function DataTableVirtualizedBody<TData extends RowData>({
  children,
  estimateSize = 34,
  overscan = 20,
  fixedRowHeight = false,
  className,
  onScroll,
  onRowClick,
  onScrolledTop,
  onScrolledBottom,
  scrollThreshold = 50,
  onNearEnd,
  prefetchThreshold = 10,
  renderRowContextMenu,
  getRowClassName,
  getCellClassName,
  getRowMemoKey,
  placeholderRows = true,
}: DataTableVirtualizedBodyProps<TData>) {
  const {
    table,
    columns,
    registerRowScroller,
    isLoading,
    flashingRowIds,
    flashingCellKeys,
    headerMinWidths,
  } = useDataTable()
  // Dedicated context — see the header note; memoized rows keep the actual
  // re-render cost to just the rows whose active state changed.
  const activeCell = useDataTableActiveCell()
  const { rows } = table.getRowModel()
  const activeRowRange = activeCell?.rowRange ?? null
  const resizing = table.options.enableColumnResizing ?? false

  // Hoist expand-column lookup above the virtualizer loop (was O(virtual_rows × cols) per frame).
  const expandColumnId = React.useMemo(
    () =>
      table.getAllLeafColumns().find(col => col.columnDef.meta?.expandedContent)
        ?.id,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `columns` is an intentional invalidation key; the TanStack table instance is stable across column swaps
    [table, columns],
  )

  const { columnVisibility, columnOrder, columnPinning, columnSizing } =
    table.state

  // Flex fill is on by default: which column soaks up the leftover row width.
  // `columnSizing` is a dep — resizing a flex column pins it and shifts the
  // fill to the next column.
  const flexColumnIds = React.useMemo(
    () => resolveFlexColumnIds(table),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      table,
      columnVisibility,
      columnOrder,
      columnPinning,
      columnSizing,
      resizing,
    ],
  )

  // Precompute every column's rendered width once (flex + header-fit rules),
  // so each virtual cell is an O(1) lookup and header/body/lock all agree.
  const columnWidths = React.useMemo(() => {
    const widths = new Map<string, number | string | undefined>()
    for (const col of table.getVisibleLeafColumns()) {
      widths.set(
        col.id,
        resolveColumnWidth(col, {
          resizing,
          isFlex: flexColumnIds.has(col.id),
          columnSizing,
          headerMinWidths,
        }),
      )
    }
    return widths
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    table,
    flexColumnIds,
    columnSizing,
    columnVisibility,
    columnOrder,
    headerMinWidths,
    resizing,
  ])

  // String signature of the visible column layout. Memoized rows compare it
  // to invalidate on column add/remove / toggle / reorder / pin / width change
  // (resize OR header-fit/flex). `columns` must be included — add/remove does
  // not change visibility/order/pinning. A width change also drives
  // expanded-row re-measure. For external row state (inline edits, optimistic
  // overlays), pass `getRowMemoKey`.
  const columnLayoutSignature = React.useMemo(
    () =>
      table
        .getVisibleLeafColumns()
        .map(c => {
          const pinned = c.getIsPinned()
          const base = pinned ? `${c.id}:${pinned}` : c.id
          return resizing ? `${base}:${columnWidths.get(c.id) ?? "flex"}` : base
        })
        .join(","),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, columns, columnWidths, resizing],
  )
  const [scrollElement, setScrollElement] =
    React.useState<HTMLDivElement | null>(null)
  const tbodyRef = React.useRef<HTMLTableSectionElement | null>(null)

  const parentRef = React.useCallback(
    (node: HTMLTableSectionElement | null) => {
      tbodyRef.current = node
      if (node !== null) {
        const container = node.closest(
          '[data-slot="table-container"]',
        ) as HTMLDivElement | null
        setScrollElement(container)
      }
    },
    [],
  )

  // Lock column widths post auto-size: measure each <th>, enforce explicit
  // `size` as a minimum, scale to container, then switch to `table-layout: fixed`.
  // Without this, auto-layout shifts headers during virtual scroll as visible
  // content changes. useLayoutEffect avoids the auto→fixed flash.
  const columnLockRef = React.useRef(false)
  const lockedColumnCountRef = React.useRef(0)
  // Tracks the previous resize mode so a true→false transition can undo the
  // fixed-width lock even when the column count is unchanged.
  const prevResizingRef = React.useRef(false)
  // Mirrored as state so row-render can gate `measureElement` on it. Attaching
  // the ResizeObserver before the lock would read inflated wrapped-text heights
  // and bake huge spacer gaps into the virtualizer.
  const [columnsLocked, setColumnsLocked] = React.useState(false)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally runs every render; guarded by refs
  React.useLayoutEffect(() => {
    const leafColumns = table.getVisibleLeafColumns()
    const currentColCount = leafColumns.length

    // Column resizing on: widths come from `column.getSize()` (React-controlled)
    // + `table-layout: fixed`, so the content-measure lock is neither needed nor
    // wanted (it would fight user resizes). Pinning uses those same sizes for
    // sticky `left`/`width` — if the table still collapses under Tailwind's
    // `w-full`, layout columns shrink while sticky cells stay at `getSize()`,
    // and the left pin overlays the first data column. Keep an explicit pixel
    // width (= sum of sizes) in sync with columnSizing so sticky and flow match.
    if (resizing) {
      const tableEl = tbodyRef.current?.closest<HTMLTableElement>(
        '[data-slot="table"]',
      )
      if (tableEl) {
        // Min-width = sum of rendered widths (header-fit floors included; a
        // flex column contributes its natural `getSize()` as its floor).
        const totalDesiredWidth = leafColumns.reduce((sum, col) => {
          const width = columnWidths.get(col.id)
          return sum + (typeof width === "number" ? width : col.getSize())
        }, 0)
        // A flex column (no explicit width) absorbs the leftover row width:
        // let the table be full-width and only enforce `min-width` so columns
        // don't shrink below their sizes. Without one, pin the table to the
        // exact sum so sticky offsets and column flow stay in lockstep.
        const hasFlex = flexColumnIds.size > 0
        tableEl.style.tableLayout = "fixed"
        tableEl.style.width = hasFlex ? "100%" : `${totalDesiredWidth}px`
        tableEl.style.minWidth = `${totalDesiredWidth}px`
      }
      if (!columnLockRef.current) {
        columnLockRef.current = true
        lockedColumnCountRef.current = currentColCount
        setColumnsLocked(true)
      }
      prevResizingRef.current = true
      return
    }

    // Resizing just turned off. The branches below only handle a column-count
    // change and then the fast path returns early — neither clears the
    // fixed-width lock applied while resizing was on. Undo it here (and unlock)
    // so the table falls back to the normal content-measured layout.
    if (prevResizingRef.current) {
      prevResizingRef.current = false
      const tableEl = tbodyRef.current?.closest<HTMLTableElement>(
        '[data-slot="table"]',
      )
      if (tableEl) {
        tableEl.style.tableLayout = ""
        tableEl.style.width = ""
        tableEl.style.minWidth = ""
      }
      if (columnLockRef.current) {
        columnLockRef.current = false
        setColumnsLocked(false)
      }
      // Fall through to re-measure + re-lock via the normal content path.
    }

    // Reset lock when column visibility changes (toggle columns on/off)
    if (
      columnLockRef.current &&
      lockedColumnCountRef.current !== currentColCount
    ) {
      columnLockRef.current = false
      setColumnsLocked(false)
      const tbody = tbodyRef.current
      const tableEl = tbody?.closest<HTMLTableElement>('[data-slot="table"]')
      if (tableEl) {
        tableEl.style.tableLayout = ""
        tableEl.style.width = ""
        tableEl.style.minWidth = ""
        tableEl
          .querySelectorAll<HTMLElement>(
            "thead [data-slot='table-head'], colgroup > col",
          )
          .forEach(cell => {
            cell.style.width = ""
          })
      }
      // Bail so React commits the unlocked render before re-locking —
      // batching both updates would let `ResizeObserver` capture
      // inflated heights during the auto-layout pass.
      return
    }

    // Fast path — already locked, skip all DOM queries
    if (columnLockRef.current) return

    const tbody = tbodyRef.current
    if (!tbody || rows.length === 0 || !scrollElement) return

    // Verify data cells are rendered — the virtualizer may need an
    // extra render cycle after observing the scroll container before
    // it produces virtual items. Without this check we'd measure
    // header-only widths which are far too narrow.
    if (!tbody.querySelector("[data-slot='table-cell']")) return

    const tableEl = tbody.closest<HTMLTableElement>('[data-slot="table"]')
    if (!tableEl) return

    // Leaf row only: with column groups the rows above span several columns (#394).
    const ths = tableEl.querySelectorAll<HTMLTableCellElement>(
      "thead tr:last-child [data-slot='table-head']",
    )
    if (ths.length === 0) return
    const cols = tableEl.querySelectorAll<HTMLElement>("colgroup > col")

    // Force the table to be at least as wide as the sum of all column
    // sizes before measuring. Without this, `w-full` on <TableComponent>
    // constrains the table to the scroll container's width and the
    // auto-layout distributes compressed widths that then get locked in.
    const totalDesiredWidth = leafColumns.reduce(
      (sum, col) => sum + col.getSize(),
      0,
    )
    tableEl.style.minWidth = `${totalDesiredWidth}px`

    // Measure auto-computed widths. Auto-layout naturally gives content-heavy
    // columns (e.g. Name with chevron + icon + badge) more space than narrow
    // columns (e.g. Games showing "0"). We keep that behavior but enforce
    // each column's explicit `size` as a minimum — so a column with
    // `size: 180` is never locked narrower than 180px even if its visible
    // content happens to be short.
    const rawWidths: number[] = []
    ths.forEach(th => rawWidths.push(th.getBoundingClientRect().width))

    const effectiveWidths = rawWidths.map((raw, i) => {
      const explicitSize = leafColumns[i]?.columnDef.size
      return explicitSize !== undefined ? Math.max(raw, explicitSize) : raw
    })

    // Scale proportionally so widths sum to exactly the container width —
    // eliminates the subpixel rounding gap that `table-layout: fixed` +
    // raw pixel widths leaves.
    const effectiveSum = effectiveWidths.reduce((a, b) => a + b, 0)
    const containerWidth = tableEl.getBoundingClientRect().width
    const scale =
      containerWidth > 0 && effectiveSum > 0 ? containerWidth / effectiveSum : 1

    ths.forEach((th, i) => {
      th.style.width = `${(effectiveWidths[i] ?? 0) * scale}px`
      // A grouped header sizes columns through its <col>s.
      if (cols[i]) cols[i].style.width = th.style.width
    })
    tableEl.style.tableLayout = "fixed"

    columnLockRef.current = true
    lockedColumnCountRef.current = currentColCount
    setColumnsLocked(true)
  })

  // Past MAX_SCROLL_HEIGHT the browser clamps the spacer, so the list is
  // rendered capped and scrolled through a shift (see `useScaledScroll`).
  const scaled = rows.length * estimateSize > MAX_SCROLL_HEIGHT
  const scaledScroll = useScaledScroll(scrollElement, scaled, rows.length)

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => estimateSize,
    overscan,
    // Before the scroll box is known (server render, first client render),
    // lay out the first rows anyway, so the table doesn't paint empty and
    // then jump taller when the rows arrive.
    initialRect: { width: 0, height: estimateSize },
    // Fixed-height mode: no measurement — every row is exactly `estimateSize`,
    // so the virtualizer never measures/corrects and scroll stays jitter-free.
    measureElement: fixedRowHeight ? undefined : measureRowWithExpansion,
    ...(scaled && { scrollMargin: -scaledScroll.shift }),
  })
  scaledScroll.virtualizerRef.current = rowVirtualizer

  // Register this body's scroll capability with the table context so consumers
  // (e.g. an editable grid's keyboard engine) can scroll a row into view via the
  // stable `scrollRowIntoView` handle without touching the virtualizer directly.
  const scaledScrollToIndex = scaledScroll.scrollToIndex
  // When a row scroll lands (keyboard moves, Ctrl+End): rows shown then are
  // real, so the row about to take focus or an edit is never a stand-in.
  const rowScrollAtRef = React.useRef(-Infinity)
  React.useEffect(() => {
    registerRowScroller((index, opts) => {
      rowScrollAtRef.current = performance.now()
      scaledScrollToIndex(index, opts?.align ?? "auto")
    })
    return () => registerRowScroller(null)
  }, [registerRowScroller, scaledScrollToIndex])

  // Passive scroll listener — shared `createScrollHandler` across all body variants.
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

  // Rows keep their <tr> while the wheel scrolls. Inserting or removing a
  // row restyles every row in the <tbody> when the page has a `~` or `+`
  // selector (shadcn's button group, `space-y-*`, prose styles): 15-25ms a
  // scroll step, long enough for the browser to scroll past the rendered
  // rows and paint them blank. So rows sit in a fixed set of slots
  // (index % pool): a row leaving one end hands its <tr> to the row entering
  // the other, and only its cells change. During a wheel or touch scroll the
  // slots keep their DOM order and a transform moves each row into place;
  // when it stops they go back in row order, for Tab and screen readers.
  const range = rowVirtualizer.range
  const poolRef = React.useRef(0)
  const pool = Math.min(
    rows.length,
    Math.max(
      poolRef.current,
      virtualItems.length,
      // Room for overscan on both sides from the start, so the slots are not
      // reshuffled on the first scroll away from the top.
      scrollElement && range
        ? range.endIndex - range.startIndex + 1 + 2 * overscan
        : 0,
    ),
  )
  poolRef.current = pool
  const measurements = rowVirtualizer.measurementsCache
  let windowStart = hasVirtualItems
    ? Math.max(0, Math.min(virtualItems[0]!.index, rows.length - pool))
    : 0
  let windowEnd = hasVirtualItems ? windowStart + pool : 0
  // Scaled: keep the window inside the capped content, as `virtualItems` is.
  while (scaled && windowStart < windowEnd) {
    if (measurements[windowStart]!.start < 0) windowStart++
    else if (measurements[windowEnd - 1]!.end > renderedHeight) windowEnd--
    else break
  }
  // Row index i sits in slot (i + slotOffset) % pool. When live data moves
  // rows (one removed above), the offset moves with them, so the focused row
  // (or else the first row still on the page) keeps its <tr>, and a focused
  // input and its draft with it. Rows that leave the window are recycled.
  const slotsRef = React.useRef<{
    rows: unknown
    offset: number
    pool: number
    windowStart: number
    ids: string[]
  } | null>(null)
  const lastSlots = slotsRef.current
  let slotOffset = lastSlots?.offset ?? 0
  if (lastSlots && lastSlots.rows !== rows && pool > 0 && lastSlots.pool > 0) {
    const focusedId = (
      document.activeElement?.closest<HTMLElement>("tr[data-row-id]") ?? null
    )?.dataset.rowId
    const anchors =
      focusedId !== undefined && lastSlots.ids.includes(focusedId)
        ? [focusedId]
        : lastSlots.ids
    for (const id of anchors) {
      const oldIndex = lastSlots.windowStart + lastSlots.ids.indexOf(id)
      let newIndex = -1
      for (let d = 0; d <= pool && newIndex < 0; d++) {
        if (rows[oldIndex - d]?.id === id) newIndex = oldIndex - d
        else if (rows[oldIndex + d]?.id === id) newIndex = oldIndex + d
      }
      if (newIndex < 0) continue
      const oldSlot = (oldIndex + lastSlots.offset) % lastSlots.pool
      slotOffset = (((oldSlot - newIndex) % pool) + pool) % pool
      break
    }
  }
  const rotation = pool > 0 ? (windowStart + slotOffset) % pool : 0
  // The slot first in the DOM, held while the wheel scrolls.
  const [frozenFirstSlot, setFrozenFirstSlot] = React.useState<number | null>(
    null,
  )
  const firstSlot = (frozenFirstSlot ?? rotation) % (pool || 1)
  const windowRows: { index: number; slot: number }[] = []
  for (let position = 0; position < pool; position++) {
    const slot = (firstSlot + position) % pool
    const index = windowStart + ((slot - rotation + pool) % pool)
    if (index < windowEnd) windowRows.push({ index, slot })
  }
  React.useLayoutEffect(() => {
    const ids: string[] = []
    for (let index = windowStart; index < windowEnd; index++)
      ids.push(rows[index]!.id)
    slotsRef.current = { rows, offset: slotOffset, pool, windowStart, ids }
  })

  // A fling or a scrollbar drag can bring in more rows a frame than real rows
  // render in one (cell components, then style and layout for each): the
  // browser scrolls on past the rendered rows and paints the body empty. A
  // render that moves the window more than half the overscan is such a
  // scroll: the rows it brings in show as stand-ins, which cost little.
  // Rows already real stay real. Once the window moves slowly again or the
  // scroll pauses, stand-ins turn real a few per frame, nearest the viewport
  // first. The active row, and the rows a row scroll (keyboard moves,
  // Ctrl+End) lands on, are always real.
  const committedRef = React.useRef<{
    windowStart: number
    real: ReadonlySet<number>
    placeholders: ReadonlySet<number>
  } | null>(null)
  const [, bumpPlaceholders] = React.useReducer((n: number) => n + 1, 0)
  const committed = committedRef.current
  const fastScroll =
    committed !== null &&
    Math.abs(windowStart - committed.windowStart) >
      Math.max(4, Math.floor(overscan / 2))
  const realRows = new Set<number>()
  const placeholderIndexes = new Set<number>()
  if (
    placeholderRows &&
    committed !== null &&
    performance.now() - rowScrollAtRef.current > ROW_SCROLL_REAL_MS
  ) {
    // Waiting: rows a fast render brings in, and stand-ins not yet real.
    const waiting: number[] = []
    for (const { index } of windowRows) {
      const row = rows[index]
      const mustBeReal =
        committed.real.has(index) ||
        !row ||
        row.getIsExpanded() ||
        row.getIsGrouped() ||
        (activeRowRange !== null &&
          index >= activeRowRange.min &&
          index <= activeRowRange.max)
      if (mustBeReal) realRows.add(index)
      else if (fastScroll || committed.placeholders.has(index))
        waiting.push(index)
      else realRows.add(index)
    }
    if (!fastScroll) {
      const first = range?.startIndex ?? windowStart
      const last = range?.endIndex ?? windowEnd - 1
      const distance = (index: number) =>
        index < first ? first - index : index > last ? index - last : 0
      waiting.sort((a, b) => distance(a) - distance(b))
      for (const index of waiting.splice(0, PLACEHOLDER_UPGRADES_PER_FRAME))
        realRows.add(index)
    }
    for (const index of waiting) placeholderIndexes.add(index)
  } else {
    for (const { index } of windowRows) realRows.add(index)
  }
  const hasPlaceholders = placeholderIndexes.size > 0
  React.useLayoutEffect(() => {
    committedRef.current = {
      windowStart,
      real: realRows,
      placeholders: placeholderIndexes,
    }
  })
  // Turn the next stand-ins real: on the next frame after a slow render, a
  // little later after a fast one (a fling still going renders again first).
  React.useEffect(() => {
    if (!hasPlaceholders) return
    let frame = 0
    const timer = setTimeout(
      () => {
        frame = requestAnimationFrame(bumpPlaceholders)
      },
      fastScroll ? PLACEHOLDER_SETTLE_MS : 0,
    )
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  })

  const rotationRef = React.useRef(rotation)
  React.useLayoutEffect(() => {
    rotationRef.current = rotation
  })
  React.useEffect(() => {
    if (!scrollElement) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        setFrozenFirstSlot(null)
      }, 150)
    }
    const onWheel = () => {
      // Freeze before this gesture's first scroll renders: that render runs
      // synchronously (the virtualizer flushes it), and in index order it
      // would move <tr>s, the 30ms restyle the slots exist to avoid.
      if (timer === undefined)
        flushSync(() => setFrozenFirstSlot(slot => slot ?? rotationRef.current))
      settle()
    }
    // A smooth wheel step keeps scrolling after its last wheel event.
    const onScroll = () => {
      if (timer !== undefined) settle()
    }
    scrollElement.addEventListener("wheel", onWheel, { passive: true })
    scrollElement.addEventListener("touchmove", onWheel, { passive: true })
    scrollElement.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      scrollElement.removeEventListener("wheel", onWheel)
      scrollElement.removeEventListener("touchmove", onWheel)
      scrollElement.removeEventListener("scroll", onScroll)
    }
  }, [scrollElement])

  // While the wheel scrolls, move each row from where it falls in the DOM to
  // where it would sit in index order; otherwise the rows are in index order
  // and this only clears old transforms. Runs from `RowLayoutEffect` ahead of
  // the rows, before anything in a row focuses itself (an open cell editor)
  // and scrolls to it.
  const windowTop =
    windowEnd > windowStart ? measurements[windowStart]!.start : 0
  const isFrozen = frozenFirstSlot !== null
  const placeRows = () => {
    const tbody = tbodyRef.current
    if (!tbody) return
    // Each row, its expanded pane if open, and the index they show.
    const els: { el: HTMLElement; index: number }[] = []
    for (const el of tbody.children as HTMLCollectionOf<HTMLElement>) {
      if (el.dataset.index !== undefined)
        els.push({ el, index: Number(el.dataset.index) })
      else if (el.dataset.slot === "datatable-expanded-row" && els.length > 0)
        els.push({ el, index: els[els.length - 1]!.index })
    }
    // Rendered heights, not the measurements: those are rounded, and in
    // Firefox and Safari (fractional row heights) the rounding adds up to a
    // gap where the slots wrap and a jump when index order comes back.
    const heights = isFrozen
      ? els.map(({ el }) => el.getBoundingClientRect().height)
      : []
    const tops = new Map<number, number>()
    if (isFrozen) {
      const byIndex = new Map<number, number>()
      els.forEach(({ index }, k) =>
        byIndex.set(index, (byIndex.get(index) ?? 0) + heights[k]!),
      )
      let top = 0
      for (const [index, height] of [...byIndex].sort(([a], [b]) => a - b)) {
        tops.set(index, top)
        top += height
      }
    }
    let flow = 0
    let transform = ""
    els.forEach(({ el, index }, k) => {
      // An expanded pane keeps its row's transform.
      if (el.dataset.index !== undefined) {
        const offset = isFrozen ? tops.get(index)! - flow : 0
        transform = offset ? `translateY(${offset}px)` : ""
      }
      if (isFrozen) flow += heights[k]!
      if (el.style.transform !== transform) el.style.transform = transform
    })
  }

  // Calculate spacer heights for virtual scrolling
  const topSpacerHeight = windowTop
  const lastItem = hasVirtualItems
    ? virtualItems[virtualItems.length - 1]!
    : null
  const windowBottom =
    windowEnd > windowStart ? measurements[windowEnd - 1]!.end : null
  const bottomSpacerHeight =
    windowBottom !== null
      ? (scaled ? renderedHeight : totalSize) - windowBottom
      : renderedHeight // keep the scaled content tall, so scrollTop can't clamp

  // Virtualizer-index-driven prefetch: fires once on false→true transition,
  // catching fast scrolls, scrollbar drags, and short initial pages that
  // scroll-event-based triggers miss.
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

  // One stable handler vs N inline closures — at 20 rows × 60fps that's
  // hundreds of allocations/sec saved during scroll.
  const handleRowClick = React.useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (!onRowClick) return
      if (isInteractiveClickTarget(event.target as HTMLElement)) return

      // Resolve via stable `row.id` rather than a positional index —
      // sort/filter/reorder leave indices unstable but ids are
      // canonical. `table.getRow` is a Map lookup internally so this
      // stays O(1).
      const rowId = event.currentTarget.dataset.rowId
      if (rowId == null) return
      const row = table.getRow(rowId)
      if (!row) return
      onRowClick(row.original as TData, event)
    },
    [onRowClick, table],
  )

  // Stable wrapper around the virtualizer's measure callback. The
  // virtualizer recreates its `measureElement` on every render, which
  // would invalidate `React.memo` on the row component if passed
  // directly. The latest-ref pattern keeps the prop reference stable
  // while still calling through to the current measurer.
  const measureElementRef = React.useRef(rowVirtualizer.measureElement)
  measureElementRef.current = rowVirtualizer.measureElement
  // The index each reused <tr> was last measured under.
  const measuredKeysRef = React.useRef(new WeakMap<Element, React.Key>())
  const stableMeasureElement = React.useCallback(
    (node: HTMLTableRowElement | null) => {
      if (node) {
        // The virtualizer drops a cache entry only once its node leaves the
        // page, which a reused <tr> never does: drop its old index's entry,
        // or the cache grows with every row scrolled past.
        const key = rowVirtualizer.options.getItemKey(
          Number(node.dataset.index),
        )
        const previous = measuredKeysRef.current.get(node)
        if (
          previous !== undefined &&
          previous !== key &&
          rowVirtualizer.elementsCache.get(previous) === node
        )
          rowVirtualizer.elementsCache.delete(previous)
        measuredKeysRef.current.set(node, key)
      }
      measureElementRef.current(node)
      // A reused <tr> often keeps its height, so its ResizeObserver stays
      // quiet, and the virtualizer skips direct measures while scrolling:
      // its new index would keep the estimate. Record the height directly.
      if (node)
        rowVirtualizer.resizeItem(
          Number(node.dataset.index),
          measureRowWithExpansion(node),
        )
    },
    [rowVirtualizer],
  )

  const isClickable = !!onRowClick
  const visibleColumnCount = table.getVisibleLeafColumns().length

  // Composable path: the per-row menu may come from the `renderRowContextMenu`
  // prop OR a nested `<DataTableRowContextMenuSlot>` child (prop wins).
  const resolvedRenderRowContextMenu = useResolvedRowContextMenuRenderer(
    renderRowContextMenu,
    children,
  )

  // Composable path: same marker as the standard body. A band is taller than a
  // leaf row, so it relies on the virtualizer's dynamic measurement — which is
  // why `fixedRowHeight` and grouping do not mix (see the grouping docs).
  const groupedRowsSlot = React.useMemo(
    () => resolveGroupedRowsSlot(children),
    [children],
  )
  return (
    <TableBody
      ref={parentRef}
      className={cn(className)}
      // Out of row order, a row's layout position is not where it shows:
      // browser scroll anchoring would follow it and undo wheel steps.
      style={frozenFirstSlot !== null ? { overflowAnchor: "none" } : undefined}
    >
      <RowLayoutEffect effect={placeRows} />
      {/* Top spacer — colSpan keeps it within native table layout */}
      {topSpacerHeight > 0 && (
        <tr aria-hidden>
          <td
            colSpan={visibleColumnCount}
            style={{
              height: `${topSpacerHeight}px`,
              padding: 0,
              border: "none",
            }}
          />
        </tr>
      )}

      {/* Render visible rows */}
      {windowRows.map(({ index, slot }) => {
        const row = rows[index]
        if (!row) return null
        const isExpanded = row.getIsExpanded()

        // A collapsed leaf row takes its slot's key, so its <tr> is reused
        // (see the slot note above). Group bands and open rows keep their
        // own key, so nothing in them is handed to another row; the
        // expansion in the key remounts the row on toggle so
        // `ResizeObserver` re-attaches and re-reads the combined height.
        // DnD bodies use a stable key (preserving `useSortable`) and
        // re-measure imperatively instead.
        const key = isExpanded ? `${row.id}-expanded` : `slot-${slot}`
        const measure = fixedRowHeight
          ? undefined
          : columnsLocked
            ? stableMeasureElement
            : undefined

        if (groupedRowsSlot && row.getIsGrouped()) {
          return (
            <GroupedBodyRow
              key={`${row.id}-${isExpanded}`}
              row={row as unknown as DataTableRow<RowData>}
              displayIndex={index}
              isExpanded={isExpanded}
              columnWidths={columnWidths}
              columnLayoutSignature={columnLayoutSignature}
              slot={groupedRowsSlot}
              measureRef={measure}
              virtualIndex={index}
            />
          )
        }

        return (
          <VirtualizedBodyRow
            key={key}
            row={row as DataTableRow<TData>}
            virtualIndex={index}
            expandColumnId={expandColumnId}
            isExpanded={isExpanded}
            isSelected={row.getIsSelected()}
            isActiveRow={
              activeRowRange !== null &&
              index >= activeRowRange.min &&
              index <= activeRowRange.max
            }
            columnWidths={columnWidths}
            isClickable={isClickable}
            measureRef={
              fixedRowHeight || placeholderIndexes.has(index)
                ? undefined
                : columnsLocked
                  ? stableMeasureElement
                  : undefined
            }
            onClick={handleRowClick}
            getRowClassName={getRowClassName}
            getCellClassName={getCellClassName}
            columnLayoutSignature={columnLayoutSignature}
            rowMemoKey={`${getRowMemoKey ? getRowMemoKey(row.original as TData) : ""}|menu:${resolvedRenderRowContextMenu?.(row.original as TData) != null}`}
            isRowFlashing={flashingRowIds.has(row.id)}
            flashingCellKeys={flashingCellKeys}
            renderRowContextMenu={resolvedRenderRowContextMenu}
            placeholderHeight={
              placeholderIndexes.has(index)
                ? measurements[index]!.size
                : undefined
            }
            columnCount={visibleColumnCount}
          />
        )
      })}

      {/* Bottom spacer */}
      {bottomSpacerHeight > 0 && (
        <tr aria-hidden>
          <td
            colSpan={visibleColumnCount}
            style={{
              height: `${bottomSpacerHeight}px`,
              padding: 0,
              border: "none",
            }}
          />
        </tr>
      )}

      {/*
        Composable children — Skeleton, EmptyBody, LoadingMore, and
        any other data-table body states are rendered here. Each
        self-gates on its own visibility, so the consumer just drops
        them in without needing conditional JSX.
      */}
      {children}
    </TableBody>
  )
}

DataTableVirtualizedBody.displayName = "DataTableVirtualizedBody"

// ============================================================================
// DataTableVirtualizedEmptyBody
// ============================================================================

export interface DataTableVirtualizedEmptyBodyProps {
  children?: React.ReactNode
  colSpan?: number
  className?: string
}

/**
 * Empty state component specifically for virtualized tables.
 * Uses flex layout to properly center content in virtualized table bodies.
 * Use composition pattern with DataTableEmpty* components for full customization.
 *
 * @example
 * <DataTableVirtualizedEmptyBody>
 *   <DataTableEmptyIcon>
 *     <PackageOpen className="size-12" />
 *   </DataTableEmptyIcon>
 *   <DataTableEmptyMessage>
 *     <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
 *     <DataTableEmptyDescription>
 *       Get started by adding your first product
 *     </DataTableEmptyDescription>
 *   </DataTableEmptyMessage>
 *   <DataTableEmptyFilteredMessage>
 *     No matches found
 *   </DataTableEmptyFilteredMessage>
 *   <DataTableEmptyActions>
 *     <Button onPress={handleAdd}>Add Product</Button>
 *   </DataTableEmptyActions>
 * </DataTableVirtualizedEmptyBody>
 */
export function DataTableVirtualizedEmptyBody({
  children,
  colSpan,
  className,
}: DataTableVirtualizedEmptyBodyProps) {
  const { table, columns, isLoading } = useDataTable()

  // Hooks first (rules-of-hooks), then early-return below skips work when
  // the table has rows.
  const tableState = table.state
  const isFiltered = React.useMemo(
    () =>
      isGlobalFilterActive(tableState.globalFilter) ||
      (tableState.columnFilters && tableState.columnFilters.length > 0),
    [tableState.globalFilter, tableState.columnFilters],
  )

  // Early return after hooks - this prevents rendering when not needed
  const rowCount = table.getRowModel().rows.length
  if (isLoading || rowCount > 0) return null

  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <TableRow>
      <TableCell
        colSpan={colSpan ?? (visibleCount || columns.length)}
        className={cn("text-center", className)}
      >
        <DataTableEmptyState isFiltered={isFiltered}>
          {children}
        </DataTableEmptyState>
      </TableCell>
    </TableRow>
  )
}

DataTableVirtualizedEmptyBody.displayName = "DataTableVirtualizedEmptyBody"

// ============================================================================
// DataTableVirtualizedSkeleton
// ============================================================================

export interface DataTableVirtualizedSkeletonProps {
  children?: React.ReactNode
  /**
   * Number of skeleton rows to display.
   * @default 5
   * @recommendation Set this to match your visible viewport for better UX
   */
  rows?: number
  /**
   * Estimated row height (should match estimateSize prop of DataTableVirtualizedBody).
   * @default 34
   */
  estimateSize?: number
  className?: string
  cellClassName?: string
  skeletonClassName?: string
}

export function DataTableVirtualizedSkeleton({
  children,
  rows = 5,
  estimateSize = 34,
  className,
  cellClassName,
  skeletonClassName,
}: DataTableVirtualizedSkeletonProps) {
  const { table, isLoading } = useDataTable()

  // Show skeleton only when loading
  if (!isLoading) return null

  // Get visible columns from table
  const visibleColumns = table.getVisibleLeafColumns()

  // If custom children provided, show single row with custom content
  if (children) {
    return (
      <TableRow>
        <TableCell
          colSpan={visibleColumns.length}
          className={cn("h-24 text-center", className)}
        >
          {children}
        </TableCell>
      </TableRow>
    )
  }

  // Show skeleton rows that mimic the virtualized table structure
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex} style={{ height: `${estimateSize}px` }}>
          {visibleColumns.map((column, colIndex) => {
            const size = column.columnDef.size
            const cellStyle = size ? { width: `${size}px` } : undefined

            return (
              <TableCell
                key={colIndex}
                className={cn(cellClassName)}
                style={cellStyle}
              >
                <Skeleton className={cn("h-4 w-full", skeletonClassName)} />
              </TableCell>
            )
          })}
        </TableRow>
      ))}
    </>
  )
}

DataTableVirtualizedSkeleton.displayName = "DataTableVirtualizedSkeleton"

// ============================================================================
// DataTableVirtualizedLoading
// ============================================================================

export interface DataTableVirtualizedLoadingProps {
  children?: React.ReactNode
  colSpan?: number
  className?: string
}

/**
 * Loading state component specifically for virtualized tables.
 * Uses flex layout to properly center content in virtualized table bodies.
 */
export function DataTableVirtualizedLoading({
  children,
  colSpan,
  className,
}: DataTableVirtualizedLoadingProps) {
  const { table, columns, isLoading } = useDataTable()

  // Show loading only when loading
  if (!isLoading) return null

  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <TableRow>
      <TableCell
        colSpan={colSpan ?? (visibleCount || columns.length)}
        className={className ?? "h-24 text-center"}
      >
        {children ?? (
          <div className="flex items-center justify-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}

DataTableVirtualizedLoading.displayName = "DataTableVirtualizedLoading"

// ============================================================================
// DataTableVirtualizedLoadingMore
// ============================================================================

export interface DataTableVirtualizedLoadingMoreProps {
  /**
   * Whether a next-page fetch is currently in flight. Typically
   * wired to tRPC's `useInfiniteQuery.isFetchingNextPage`. When
   * false, this component renders nothing.
   */
  isFetching: boolean
  /**
   * Optional custom content inside the loading-more row. Defaults
   * to a spinner + "Loading more…" label. Pass children to
   * customize the label per-table (e.g. "Loading more venues…").
   */
  children?: React.ReactNode
  colSpan?: number
  className?: string
}

/**
 * Composable "loading more" row for infinite-scroll virtualized
 * tables. Renders at the end of the body when `isFetching` is true,
 * and nothing when false — designed to be dropped as a child of
 * `DataTableVirtualizedBody` alongside `DataTableVirtualizedSkeleton`
 * and `DataTableVirtualizedEmptyBody`.
 *
 * Sits outside the virtualizer row count (it's just appended to the
 * `TableBody` children), so it doesn't affect `estimateSize` math.
 *
 * @example
 * const query = api.thing.list.useInfiniteQuery(...);
 * <DataTableVirtualizedBody
 *   onScrolledBottom={() => {
 *     if (query.hasNextPage && !query.isFetchingNextPage) {
 *       void query.fetchNextPage();
 *     }
 *   }}
 * >
 *   <DataTableVirtualizedSkeleton rows={5} />
 *   <DataTableVirtualizedEmptyBody>No results</DataTableVirtualizedEmptyBody>
 *   <DataTableVirtualizedLoadingMore isFetching={query.isFetchingNextPage}>
 *     Loading more things…
 *   </DataTableVirtualizedLoadingMore>
 * </DataTableVirtualizedBody>
 */
export function DataTableVirtualizedLoadingMore({
  isFetching,
  children,
  colSpan,
  className,
}: DataTableVirtualizedLoadingMoreProps) {
  const { table, columns } = useDataTable()

  // Self-gating — nothing to render when no fetch is in flight.
  if (!isFetching) return null

  const visibleCount = table.getVisibleLeafColumns().length

  return (
    <TableRow data-slot="datatable-loading-more-row">
      <TableCell
        colSpan={colSpan ?? (visibleCount || columns.length)}
        className={cn(
          "py-3 text-center text-xs text-muted-foreground",
          className,
        )}
      >
        <span className="inline-flex items-center justify-center gap-2">
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          <span>{children ?? "Loading more…"}</span>
        </span>
      </TableCell>
    </TableRow>
  )
}

DataTableVirtualizedLoadingMore.displayName = "DataTableVirtualizedLoadingMore"
