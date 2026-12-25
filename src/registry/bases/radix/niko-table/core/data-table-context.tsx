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
import React, {
  createContext,
  useCallback,
  useContext,
  useReducer,
  useSyncExternalStore,
} from "react"
import { useGeneratedOptions } from "../hooks/use-generated-options"
import { useHeaderMinWidths } from "../lib/use-header-min-widths"
import type { DataTableColumnDef, DataTableInstance, Option } from "../types"
import type { RowData } from "@tanstack/react-table"

export type DataTableContextState = {
  isLoading: boolean
}

/** Alignment for `scrollRowIntoView`, mirroring TanStack Virtual's `align`. */
export type ScrollAlign = "auto" | "start" | "center" | "end"

/** Scroll a row into view by its position in the current row model. */
export type ScrollRowIntoView = (
  index: number,
  opts?: { align?: ScrollAlign },
) => void

/**
 * The active-selection SPAN for a grid-style cross-highlight — EVERY column
 * and row in the current selection lights up (header + gutter), not just the
 * focused cell. Grid-agnostic: the editable grid sets it from its selection
 * rectangle. `null` disables the highlight (the default for read-only tables).
 *
 * Columns are addressed by id (there are few and all render, so a Set is
 * cheap); rows by an inclusive row-model index range (rows are virtualized, so
 * a Set of ids would be unbounded for a large selection — the body tests each
 * visible row's `index` against the range in O(1)).
 */
export interface ActiveSelection {
  /** Ids of columns whose header should highlight. */
  columnIds: ReadonlySet<string>
  /** Inclusive row-model index range whose rows/gutter should highlight. */
  rowRange: { min: number; max: number }
}
export type ActiveCell = ActiveSelection | null

export interface FlashRowsOptions {
  /** How long the highlight lasts, ms. Default 1400. */
  durationMs?: number
  /** Scroll the first flashed row into view first. Default true. */
  scrollIntoView?: boolean
}

/**
 * Briefly highlight rows (by id) so users see what just changed — e.g. after a
 * mutation ("which row did adding a member update?"). Scrolls the row into view
 * (reusing the virtualizer bridge) then plays a soft fade pulse. A row flash
 * lights every cell in the row (works even under pinned columns).
 */
export type FlashRows = (ids: string[], opts?: FlashRowsOptions) => void

/** A single cell target for `flashCells`. */
export interface FlashCellRef {
  rowId: string
  columnId: string
}

/**
 * Briefly highlight individual cells (cell-level, for value-level changes —
 * e.g. an inline edit or paste). Same fade pulse as `flashRows`, scoped to cells.
 */
export type FlashCells = (
  cells: FlashCellRef[],
  opts?: FlashRowsOptions,
) => void

/** Internal key for a flashing cell (row id + column id). */
export function flashCellKey(rowId: string, columnId: string): string {
  return `${rowId}:${columnId}`
}

type DataTableContextProps<TData extends RowData> = DataTableContextState & {
  table: DataTableInstance<TData>
  columns: DataTableColumnDef<TData>[]
  generatedOptionsMap: Record<string, Option[]>
  setIsLoading: (isLoading: boolean) => void
  /** Ids of rows currently flashing (used by the body to animate them). */
  flashingRowIds: ReadonlySet<string>
  /** Keys (`flashCellKey`) of cells currently flashing. */
  flashingCellKeys: ReadonlySet<string>
  /** Flash rows by id — scroll into view + soft fade pulse. */
  flashRows: FlashRows
  /** Flash individual cells (value-level changes). */
  flashCells: FlashCells
  /**
   * Scroll a row into view. Works on virtualized bodies (via the virtualizer,
   * which registers itself) and plain bodies (DOM `scrollIntoView` fallback).
   * A stable, virtualizer-agnostic handle so consumers never touch the
   * virtualizer directly — the registry owner can change virtualization
   * internals without breaking consumers.
   */
  scrollRowIntoView: ScrollRowIntoView
  /**
   * Internal: the virtualized body registers its scroll function here on mount
   * and clears it (null) on unmount. Non-virtualized bodies never register, so
   * `scrollRowIntoView` falls back to a DOM query.
   */
  registerRowScroller: (fn: ScrollRowIntoView | null) => void
  /**
   * The table's scroll container (`<DataTable>`'s `[data-slot="table-container"]`
   * viewport). `<DataTable>` registers it on mount; opt-in features like
   * `<DataTableColumnAutoFit />` read it to measure/observe available width.
   * `null` until the container mounts (or when no `<DataTable>` is used).
   */
  scrollContainer: HTMLElement | null
  /** Internal: `<DataTable>` registers its scroll container element here. */
  registerScrollContainer: (el: HTMLElement | null) => void
  /**
   * Header-fit floors: `columnId -> minimum width` so an un-resized column is
   * never rendered narrower than its own header label (measured, never written
   * to `columnSizing`). Empty when resizing is off. Read by the header, body,
   * and the min-width lock so they agree on widths.
   */
  headerMinWidths: ReadonlyMap<string, number>
  /**
   * Drive the resize preview line for a flex-column drag (which resizes outside
   * TanStack). Pass `{ resizingColumnId, deltaOffset }` while dragging and
   * `null` on release. Normal (TanStack) resizes ignore this.
   */
  setColumnResizePreview: (info: ColumnResizeInfo | null) => void
  /**
   * Toggle a row's selection with standard Shift-range support: a plain
   * click toggles one row and sets the anchor; a Shift+click selects every row
   * between the anchor and this one (in current display order). Wire a select
   * checkbox to this instead of `row.toggleSelected()` to get range selection.
   */
  toggleRowSelection: (rowId: string, shiftKey: boolean) => void
}

// ---------------------------------------------------------------------------
// Active-cell cross-highlight — its OWN context pair, deliberately outside the
// main context value. The active cell changes on every keystroke in an
// editable grid; if it lived in the main value, every `useDataTable` consumer
// (toolbar, filters, header, body, empty states) would re-render per arrow
// key. Split out, only the header + body — the two subscribers — re-render,
// and read-only tables (where it stays `null`) never re-render at all.
// ---------------------------------------------------------------------------

const ActiveCellValueContext = createContext<ActiveCell>(null)
const ActiveCellSetterContext = createContext<
  ((cell: ActiveCell) => void) | null
>(null)

/**
 * The active-selection span for the grid-style cross-highlight (`null` when
 * inactive). In a header, `activeCell.columnIds.has(column.id)` lights the
 * active columns; in a body/gutter, the row's **display** index (position in
 * `getRowModel().rows` / the virtualizer index) within `activeCell.rowRange`
 * lights the active rows — not TanStack's source-data `row.index`.
 */
export function useDataTableActiveCell(): ActiveCell {
  return useContext(ActiveCellValueContext)
}

/**
 * Set (or clear, with `null`) the active-cell cross-highlight. The setter is
 * stable, so subscribing to it never causes re-renders. Used by the grid's
 * `<DataGridCrossHighlight>` opt-in.
 */
export function useDataTableActiveCellSetter(): (cell: ActiveCell) => void {
  const setter = useContext(ActiveCellSetterContext)
  if (setter === null) {
    throw new Error(
      "useDataTableActiveCellSetter must be used within DataTableRoot",
    )
  }
  return setter
}

// ---------------------------------------------------------------------------
// Column-resize preview context
// ---------------------------------------------------------------------------
// Resizing runs in `onEnd` mode: columns don't change width until the drag
// ends, so the memoized header/body never re-render mid-drag — that's what
// keeps resizing smooth on heavy (avatar/badge) tables. To still show a live
// guide line that follows the cursor, the provider publishes the in-flight
// resize offset here. Only `<ColumnResizePreviewLine>` subscribes, so nothing
// else in the table re-renders per pointer move.
// ---------------------------------------------------------------------------

export interface ColumnResizeInfo {
  /** Id of the column being dragged, or `null` when no resize is active. */
  resizingColumnId: string | null
  /** Pixel delta from the drag start (add to the column's right edge). */
  deltaOffset: number
}

const ColumnResizeInfoContext = createContext<ColumnResizeInfo>({
  resizingColumnId: null,
  deltaOffset: 0,
})

/**
 * Live column-resize offset for the preview guide line. Returns the idle value
 * (`{ resizingColumnId: null, deltaOffset: 0 }`) when no drag is in flight (or
 * outside a provider), so it's safe to call unconditionally.
 */
export function useColumnResizeInfo(): ColumnResizeInfo {
  return useContext(ColumnResizeInfoContext)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DataTableContext = createContext<DataTableContextProps<any> | undefined>(
  undefined,
)

export function useDataTable<
  TData extends RowData,
>(): DataTableContextProps<TData> {
  const context = useContext(DataTableContext)
  if (context === undefined) {
    throw new Error("useDataTable must be used within DataTableRoot")
  }
  return context as DataTableContextProps<TData>
}

type TableStore = {
  subscribe: (onChange: () => void) => { unsubscribe: () => void }
}

/**
 * Reads a value that changes off a `column`, `row`, `cell` or `header`, and
 * draws again when it does:
 *
 *   const isSelected = useTableValue(row, r => r.getIsSelected())
 *
 * TanStack changes these objects in place, so the React Compiler reuses what it
 * read from them before. Return a plain value, or one the table keeps, not a new
 * array or object.
 */
export function useTableValue<
  TSource extends { table: { store: TableStore } } | undefined,
  TValue,
>(source: TSource, read: (source: TSource) => TValue): TValue {
  // New data is not table state, so the store does not report it.
  useContext(DataTableContext)
  const store = source?.table.store
  const subscribe = useCallback(
    (onChange: () => void) => {
      const subscription = store?.subscribe(onChange)
      return () => subscription?.unsubscribe()
    },
    [store],
  )
  const getValue = () => read(source)
  return useSyncExternalStore(subscribe, getValue, getValue)
}

// A const object, not an enum: Vite's default tsconfig sets erasableSyntaxOnly, which rejects enums.
const DataTableActions = {
  SET: 0,
  SET_IS_LOADING: 1,
} as const

type DataTableAction = {
  type: typeof DataTableActions.SET_IS_LOADING
  value: boolean
}

function dataTableReducer(
  state: DataTableContextState,
  action: DataTableAction,
): DataTableContextState {
  switch (action.type) {
    case DataTableActions.SET_IS_LOADING:
      return { ...state, isLoading: action.value }
    default:
      return state
  }
}

function deriveInitialState(isLoading?: boolean): DataTableContextState {
  return {
    isLoading: isLoading ?? false,
  }
}

interface DataTableProviderProps<TData extends RowData> {
  children: React.ReactNode
  table: DataTableInstance<TData>
  columns?: DataTableColumnDef<TData>[]
  isLoading?: boolean
}

/**
 * A set of currently-"flashing" string keys that expire after a duration.
 * `flash(keys, durationMs)` adds them and removes them after the duration.
 * Shared by row flash (keys = row ids) and cell flash (keys = `flashCellKey`).
 *
 * One timer per `flash()` call, removing its keys in one update: a timer per
 * key copied the whole set on each expiry, which froze the tab after a big
 * paste or fill. Each key remembers its latest batch, so a newer flash of the
 * same key keeps its full duration.
 */
function useFlashSet(): [
  ReadonlySet<string>,
  (keys: string[], durationMs: number) => void,
] {
  const [set, setSet] = React.useState<Set<string>>(() => new Set())
  const latestBatch = React.useRef(new Map<string, number>())
  const batchCount = React.useRef(0)
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>())
  React.useEffect(() => {
    const t = timers.current
    return () => {
      t.forEach(timer => clearTimeout(timer))
      t.clear()
    }
  }, [])
  const flash = useCallback((callerKeys: string[], durationMs: number) => {
    if (callerKeys.length === 0) return
    // Own copy: the expiry reads it later, and the caller may reuse its array.
    const keys = [...callerKeys]
    const batch = ++batchCount.current
    for (const k of keys) latestBatch.current.set(k, batch)
    setSet(prev => {
      const next = new Set(prev)
      for (const k of keys) next.add(k)
      return next
    })
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      const expired = keys.filter(k => latestBatch.current.get(k) === batch)
      if (expired.length === 0) return
      for (const k of expired) latestBatch.current.delete(k)
      setSet(prev => {
        const next = new Set(prev)
        for (const k of expired) next.delete(k)
        return next
      })
    }, durationMs)
    timers.current.add(timer)
  }, [])
  return [set, flash]
}

export function DataTableProvider<TData extends RowData>({
  children,
  table,
  columns,
  isLoading: externalIsLoading,
}: DataTableProviderProps<TData>) {
  const [state, dispatch] = useReducer(
    dataTableReducer,
    deriveInitialState(externalIsLoading),
  )

  const setIsLoading = useCallback((value: boolean) => {
    dispatch({
      type: DataTableActions.SET_IS_LOADING,
      value,
    })
  }, [])

  // Narrow, virtualizer-agnostic scroll bridge. The virtualized body registers
  // its `scrollToIndex` here; `scrollRowIntoView` calls through it, or falls
  // back to a DOM query for non-virtualized bodies. Both callbacks are stable.
  const rowScrollerRef = React.useRef<ScrollRowIntoView | null>(null)
  const registerRowScroller = useCallback((fn: ScrollRowIntoView | null) => {
    rowScrollerRef.current = fn
  }, [])

  // The scroll container is state (not a ref) so opt-in consumers like
  // `<DataTableColumnAutoFit />` re-run once it mounts. Set once on mount and
  // cleared on unmount by `<DataTable>`'s ref callback.
  const [scrollContainer, setScrollContainer] =
    React.useState<HTMLElement | null>(null)
  const registerScrollContainer = useCallback(
    (el: HTMLElement | null) => setScrollContainer(el),
    [],
  )
  // Read by `scrollRowIntoView` (stable) so it searches this table only.
  const scrollContainerRef = React.useRef(scrollContainer)
  scrollContainerRef.current = scrollContainer
  const scrollRowIntoView = useCallback<ScrollRowIntoView>((index, opts) => {
    if (rowScrollerRef.current) {
      rowScrollerRef.current(index, opts)
      return
    }
    // Search this table's own container: a page-wide query would scroll the
    // first table on the page that has a row at this index.
    const root = scrollContainerRef.current
    if (root) {
      // Virtualized rows carry `data-index`; plain body rows carry
      // `data-row-index` — match either so the DOM fallback works for both.
      // Map the virtualizer-style `align` onto scrollIntoView's `block`.
      const block: ScrollLogicalPosition =
        opts?.align === undefined || opts.align === "auto"
          ? "nearest"
          : opts.align
      root
        .querySelector(`[data-index="${index}"], [data-row-index="${index}"]`)
        ?.scrollIntoView({ block })
    }
  }, [])

  // Row / cell flash — highlight-what-changed. Two identity sets (rows by id,
  // cells by `flashCellKey`), one timer per flash call; overlapping flashes each
  // get their full duration. The body plays a fade pulse on matching cells.
  const [flashingRowIds, flashRowKeys] = useFlashSet()
  const [flashingCellKeys, flashCellKeys] = useFlashSet()

  // Active-cell cross-highlight (grid-style) — provided through its own
  // context pair (see above) so per-keystroke updates in an editable grid
  // don't churn the main context value. `setActiveCell` is stable.
  const [activeCell, setActiveCell] = React.useState<ActiveCell>(null)

  // Anchor for Shift-range row selection. Ref, not state — it's
  // read/written only inside the click handler, never rendered.
  const rowSelectionAnchorRef = React.useRef<string | null>(null)
  const toggleRowSelection = useCallback(
    (rowId: string, shiftKey: boolean) => {
      const model = table.getRowModel()
      const row = model.rowsById[rowId]
      if (!row) return
      const anchorId = rowSelectionAnchorRef.current
      if (shiftKey && anchorId != null && model.rowsById[anchorId]) {
        // Select every row between the anchor and this one in DISPLAY order.
        // Use positions in `model.rows` — TanStack's `row.index` is the
        // source-data index and diverges after sort/filter.
        const a = model.rows.findIndex(r => r.id === anchorId)
        const b = model.rows.findIndex(r => r.id === rowId)
        if (a === -1 || b === -1) return
        const next = { ...table.state.rowSelection }
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
          const r = model.rows[i]
          if (r?.getCanSelect()) next[r.id] = true
        }
        table.setRowSelection(next)
        return
      }
      row.toggleSelected()
      rowSelectionAnchorRef.current = rowId
    },
    [table],
  )

  const scrollFirstIdIntoView = useCallback(
    (ids: string[]) => {
      const model = table.getRowModel()
      for (const id of ids) {
        // Display index — `scrollRowIntoView` / the virtualizer speak display
        // space, not TanStack's source-data `row.index`.
        const idx = model.rows.findIndex(r => r.id === id)
        if (idx !== -1) {
          scrollRowIntoView(idx, { align: "center" })
          return
        }
      }
    },
    [table, scrollRowIntoView],
  )

  const flashRows = useCallback<FlashRows>(
    (ids, opts) => {
      if (ids.length === 0) return
      if (opts?.scrollIntoView ?? true) scrollFirstIdIntoView(ids)
      flashRowKeys(ids, opts?.durationMs ?? 1400)
    },
    [flashRowKeys, scrollFirstIdIntoView],
  )

  const flashCells = useCallback<FlashCells>(
    (cells, opts) => {
      if (cells.length === 0) return
      if (opts?.scrollIntoView ?? true)
        scrollFirstIdIntoView(cells.map(c => c.rowId))
      flashCellKeys(
        cells.map(c => flashCellKey(c.rowId, c.columnId)),
        opts?.durationMs ?? 1400,
      )
    },
    [flashCellKeys, scrollFirstIdIntoView],
  )

  /**
   * Derive `isLoading` at READ time, not via a sync useEffect.
   *
   * WHY: The previous pattern — `useEffect(() => setIsLoading(externalIsLoading))`
   * — is a "copy prop into state" anti-pattern. Under React 19 + Next.js 16
   * (Turbopack), it can schedule a reducer dispatch that lands on an unmounted
   * component instance during HMR or Strict Mode double-mount, producing:
   *
   *   "Can't perform a React state update on a component that hasn't mounted
   *   yet. This indicates that you have a side-effect in your render function
   *   that asynchronously tries to update the component."
   *
   * FIX: When `externalIsLoading` is provided it wins (matches the original
   * effect's intent); otherwise fall back to the reducer-managed state.
   * No cross-commit dispatch, no race, no unmount-target warning.
   *
   * BEHAVIOR NOTE: If a caller both passes `isLoading` as a prop AND calls
   * `setIsLoading()` from inside the tree, the prop wins and the internal
   * call becomes a no-op. This matches the documented contract of a
   * controlled prop and was already the intended behavior of the effect.
   */
  const effectiveIsLoading = externalIsLoading ?? state.isLoading

  // Table instance ref is stable across state changes — extract individual
  // state slices so context consumers re-render on filter/sort/select.
  const tableState = table.state

  const globalFilter = tableState.globalFilter
  const sorting = tableState.sorting
  const columnFilters = tableState.columnFilters
  const columnVisibility = tableState.columnVisibility
  const expanded = tableState.expanded
  const rowSelection = tableState.rowSelection
  const pagination = tableState.pagination
  const columnPinning = tableState.columnPinning
  const columnOrder = tableState.columnOrder
  const columnSizing = tableState.columnSizing

  // Generate options for all select/multiSelect columns in a single pass.
  // This replaces N separate per-column scans in faceted filter consumers.
  const generatedOptionsMap = useGeneratedOptions(table)

  // Header-fit: measure each header's natural width (once, off-DOM canvas) so
  // un-resized columns are floored at their header width and never truncate
  // their label on load. Only meaningful when resizing is on.
  const headerMinWidths = useHeaderMinWidths(
    table,
    scrollContainer,
    table.options.enableColumnResizing ?? false,
  )

  // Publish the in-flight resize offset for the preview guide line (see
  // ColumnResizeInfoContext). Normal columns resize through TanStack, so the
  // offset comes from `columnResizing` (mutates every pointer move; this
  // provider re-renders with it). Flex columns resize through a custom drag
  // (TanStack can't size a width-less column) that publishes its offset via
  // `setColumnResizePreview` — that manual value wins while a flex drag is live.
  const [manualResizePreview, setManualResizePreview] =
    React.useState<ColumnResizeInfo | null>(null)
  const columnResizing = table.state.columnResizing
  const resizingColumnId = columnResizing.isResizingColumn || null
  const resizeDeltaOffset = columnResizing.deltaOffset ?? 0
  const columnResizeInfo = React.useMemo<ColumnResizeInfo>(
    () =>
      manualResizePreview ?? {
        resizingColumnId,
        deltaOffset: resizeDeltaOffset,
      },
    [manualResizePreview, resizingColumnId, resizeDeltaOffset],
  )

  // Memoize so context consumers (10+ filter/action components) only re-render
  // when table, columns, loading, or actual table state changes.
  const value = React.useMemo(
    () =>
      ({
        table,
        columns:
          columns || (table.options.columns as DataTableColumnDef<TData>[]),
        isLoading: effectiveIsLoading,
        generatedOptionsMap,
        setIsLoading,
        scrollRowIntoView,
        registerRowScroller,
        scrollContainer,
        registerScrollContainer,
        headerMinWidths,
        setColumnResizePreview: setManualResizePreview,
        flashingRowIds,
        flashingCellKeys,
        flashRows,
        flashCells,
        toggleRowSelection,
      }) as DataTableContextProps<TData>,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the state slices are load-bearing for reactivity: `table` alone is not (see above)
    [
      table,
      columns,
      effectiveIsLoading,
      generatedOptionsMap,
      setIsLoading,
      scrollRowIntoView,
      registerRowScroller,
      scrollContainer,
      registerScrollContainer,
      headerMinWidths,
      setManualResizePreview,
      flashingRowIds,
      flashingCellKeys,
      flashRows,
      flashCells,
      toggleRowSelection,
      // Each slice by identity. These were hashed (keys sorted and joined)
      // into a key object that was rebuilt whenever a slice changed anyway,
      // so the hash bought nothing and cost ~60ms per select-all at 500k rows.
      globalFilter,
      sorting,
      columnFilters,
      columnVisibility,
      expanded,
      rowSelection,
      pagination,
      columnPinning,
      columnOrder,
      columnSizing,
    ],
  )

  return (
    <DataTableContext.Provider
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic table context is invariant under ReactTable options
      value={value as DataTableContextProps<any>}
    >
      <ActiveCellSetterContext.Provider value={setActiveCell}>
        <ActiveCellValueContext.Provider value={activeCell}>
          <ColumnResizeInfoContext.Provider value={columnResizeInfo}>
            <style href="niko-row-flash" precedence="default">
              {ROW_FLASH_KEYFRAMES}
            </style>
            {children}
          </ColumnResizeInfoContext.Provider>
        </ActiveCellValueContext.Provider>
      </ActiveCellSetterContext.Provider>
    </DataTableContext.Provider>
  )
}

/**
 * Self-contained flash animation (no dependency on app globals). Soft fade
 * pulse: a primary-tinted background fades to transparent once, ~1.2s.
 */
const ROW_FLASH_KEYFRAMES = `@keyframes niko-row-flash {
  0% { background-color: color-mix(in oklab, var(--primary) 24%, transparent); }
  100% { background-color: transparent; }
}`

export { DataTableContext }
