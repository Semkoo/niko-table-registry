<script setup lang="ts" generic="TData extends RowData">
/**
 * Main wrapper: holds the table state every `DataTable*` piece inside it reads.
 *
 * niko-table, created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
 * Changelog: https://niko-table.com/changelog
 * Found a bug? https://github.com/Semkoo/niko-table-registry
 */
import {
  computed,
  getCurrentInstance,
  provide,
  shallowReactive,
  shallowRef,
  watch,
  type HTMLAttributes,
} from "vue"
import {
  useTable,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type ExpandedState,
  type GroupingState,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
} from "@tanstack/vue-table"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useColumnLayout } from "../lib/use-column-layout"
import { dataTableKey, type DataTableContext } from "../lib/use-data-table"
import { useFlashAndScroll } from "../lib/use-flash-and-scroll"
import { requireFeaturesKey } from "../lib/use-table-feature"
import { useTableState } from "../lib/use-table-state"
import {
  detectFeatures,
  type FeatureRequirements,
} from "../config/feature-detection"
import { withColumnSlots, type DataTableColumnSlots } from "../lib/column-slots"
import {
  DEFAULT_MIN_COLUMN_SIZE,
  FILTER_VARIANTS,
  SYSTEM_COLUMN_ID_LIST,
  SYSTEM_COLUMN_IDS,
} from "../lib/constants"
import { features, type DataTableFeatures } from "../lib/data-table-features"
import {
  canSearchColumn,
  globalFilter as searchAllColumns,
} from "../lib/filter-functions"
import type {
  DataTableColumnDef,
  DataTableColumns,
  DataTableConfig,
  DataTableFilterFn,
  DataTableInitialState,
  DataTableInstance,
  DataTableRow,
  GlobalFilter,
} from "../types"

/** Header tooltips open only on a considered hover, not while scanning. */
const TABLE_TOOLTIP_DELAY_MS = 1000

const props = withDefaults(
  defineProps<{
    columns?: DataTableColumns<TData>
    data?: readonly TData[]
    /** A table you made yourself, instead of `columns` and `data`. */
    table?: DataTableInstance<TData>
    config?: DataTableConfig
    getRowId?: (
      row: TData,
      index: number,
      parent?: DataTableRow<TData>,
    ) => string
    /** The rows inside a row, for a tree. */
    getSubRows?: (row: TData, index: number) => TData[] | undefined
    /** Left out: every row with `#expanded`, else the rows with sub-rows. */
    getRowCanExpand?: (row: DataTableRow<TData>) => boolean
    isLoading?: boolean
    /** `false` turns selection off; a function decides per row. */
    enableRowSelection?: boolean | ((row: DataTableRow<TData>) => boolean)
    /** Where the state starts. Bind a `v-model` to follow and change it. */
    initialState?: DataTableInitialState
    globalFilterFn?: DataTableFilterFn<TData>
    /** Any other TanStack Table option. The props above win over it. */
    options?: Partial<TableOptions<DataTableFeatures, TData>>
    class?: HTMLAttributes["class"]

    sorting?: SortingState
    pagination?: PaginationState
    columnFilters?: ColumnFiltersState
    globalFilter?: GlobalFilter
    rowSelection?: RowSelectionState
    columnVisibility?: ColumnVisibilityState
    columnOrder?: ColumnOrderState
    columnPinning?: ColumnPinningState
    columnSizing?: ColumnSizingState
    /** Open rows by id, or `true` for all. */
    expanded?: ExpandedState
    grouping?: GroupingState
  }>(),
  // Vue turns an absent boolean prop into `false`, which means "off" here.
  { enableRowSelection: undefined, expanded: undefined },
)

const emit = defineEmits<{
  "update:sorting": [value: SortingState]
  "update:pagination": [value: PaginationState]
  "update:columnFilters": [value: ColumnFiltersState]
  "update:globalFilter": [value: GlobalFilter]
  "update:rowSelection": [value: RowSelectionState]
  "update:columnVisibility": [value: ColumnVisibilityState]
  "update:columnOrder": [value: ColumnOrderState]
  "update:columnPinning": [value: ColumnPinningState]
  "update:columnSizing": [value: ColumnSizingState]
  "update:expanded": [value: ExpandedState]
  "update:grouping": [value: GroupingState]
  /** The selected rows, each time the selection changes. */
  "row-selection": [rows: TData[]]
}>()

const slots = defineSlots<
  {
    default?: () => unknown
    /** What an open row shows under itself. Turns row expansion on. */
    expanded?: (props: { row: DataTableRow<TData> }) => unknown
  } & DataTableColumnSlots<TData>
>()

const found = shallowReactive<FeatureRequirements>({})
provide(requireFeaturesKey, requirements => {
  Object.assign(found, requirements)
})

/** The column order while one is dragged. The parent hears of the drop only. */
const columnDrag = shallowRef<ColumnOrderState>()

const table = props.table ?? createTable()
// Everything inside keeps the table it started with.
watch(
  () => props.table,
  () => console.warn("DataTableRoot: to show another table, give it a `:key`."),
)

function createTable(): DataTableInstance<TData> {
  if (!props.columns || !props.data) {
    throw new Error(
      "DataTableRoot: Either provide a 'table' prop or both 'columns' and 'data' props",
    )
  }

  // The raw slot: `useSlots()` wraps a hand-written one with a warning that it
  // is called outside render. This one read is meant to be.
  const rawSlots = (getCurrentInstance()?.vnode.children ?? {}) as typeof slots
  Object.assign(
    found,
    detectFeatures(
      rawSlots.default?.(),
      props.columns.map(column => prepareColumn(column, rawSlots)),
    ),
  )

  // ---- State ----
  const start = props.initialState ?? props.options?.initialState ?? {}
  const [sorting, setSorting] = useTableState<SortingState>(
    () => props.sorting,
    value => emit("update:sorting", value),
    start.sorting ?? [],
  )
  const [pagination, setPagination] = useTableState<PaginationState>(
    () => props.pagination,
    value => emit("update:pagination", value),
    {
      pageIndex:
        props.config?.initialPageIndex ?? start.pagination?.pageIndex ?? 0,
      pageSize:
        props.config?.initialPageSize ?? start.pagination?.pageSize ?? 10,
    },
  )
  const [columnFilters, setColumnFilters] = useTableState<ColumnFiltersState>(
    () => props.columnFilters,
    value => emit("update:columnFilters", value),
    start.columnFilters ?? [],
  )
  const [globalFilter, setGlobalFilter] = useTableState<GlobalFilter>(
    () => props.globalFilter,
    value => emit("update:globalFilter", value),
    start.globalFilter ?? "",
  )
  const [rowSelection, setRowSelection] = useTableState<RowSelectionState>(
    () => props.rowSelection,
    value => emit("update:rowSelection", value),
    start.rowSelection ?? {},
  )
  const [columnVisibility, setColumnVisibility] =
    useTableState<ColumnVisibilityState>(
      () => props.columnVisibility,
      value => emit("update:columnVisibility", value),
      start.columnVisibility ?? {},
    )
  const [columnOrder, setColumnOrder] = useTableState<ColumnOrderState>(
    () => props.columnOrder,
    value => emit("update:columnOrder", value),
    start.columnOrder ?? [],
  )
  const [columnPinning, setColumnPinning] = useTableState<ColumnPinningState>(
    () => props.columnPinning,
    value => emit("update:columnPinning", value),
    { start: [], end: [], ...start.columnPinning },
  )
  const [columnSizing, setColumnSizing] = useTableState<ColumnSizingState>(
    () => props.columnSizing,
    value => emit("update:columnSizing", value),
    start.columnSizing ?? {},
  )
  const [expanded, setExpanded] = useTableState<ExpandedState>(
    () => props.expanded,
    value => emit("update:expanded", value),
    start.expanded ?? {},
  )
  const [grouping, setGrouping] = useTableState<GroupingState>(
    () => props.grouping,
    value => emit("update:grouping", value),
    start.grouping ?? [],
  )

  const systemColumnIds = computed(() =>
    SYSTEM_COLUMN_ID_LIST.filter(id =>
      props.columns?.some(column => column.id === id),
    ),
  )
  const canRowsOpen = computed(
    () =>
      !!slots.expanded ||
      props.columns?.some(({ id }) => id === SYSTEM_COLUMN_IDS.EXPAND),
  )
  // The checkbox and the open button are the start of the row: they go where
  // the first column with data is pinned.
  const pinned = computed<ColumnPinningState>(() => {
    const { start = [], end = [] } = columnPinning.value
    const system = systemColumnIds.value
    const first = props.columns
      ?.map(columnId)
      .find(id => id && !SYSTEM_COLUMN_ID_LIST.includes(id))
    const others = (ids: string[]) => ids.filter(id => !system.includes(id))
    if (first && start.includes(first)) {
      return { start: [...system, ...others(start)], end: others(end) }
    }
    if (first && end.includes(first)) {
      return { start: others(start), end: [...system, ...others(end)] }
    }
    return { start, end }
  })

  // Getters, so the table reads the live refs: a change shows at once.
  const state = {
    get sorting() {
      return sorting.value
    },
    get pagination() {
      return pagination.value
    },
    get columnFilters() {
      return columnFilters.value
    },
    get globalFilter() {
      return globalFilter.value
    },
    get rowSelection() {
      return rowSelection.value
    },
    get columnVisibility() {
      return columnVisibility.value
    },
    get columnOrder() {
      return columnDrag.value ?? columnOrder.value
    },
    get columnPinning() {
      return pinned.value
    },
    get columnSizing() {
      return columnSizing.value
    },
    get expanded() {
      return expanded.value
    },
    get grouping() {
      return grouping.value
    },
  }

  // ---- Options ----
  // A copy, so `push` or `splice` on a reactive array is a new array for the
  // table, which caches by identity.
  const data = computed(() => [...(props.data ?? [])])
  const columns = computed(() =>
    (props.columns ?? []).map(column => prepareColumn(column, slots)),
  )

  const options = computed<TableOptions<DataTableFeatures, TData>>(() => {
    // `config` wins over the same option in `options`.
    const own = props.options ?? {}
    const config = props.config ?? {}
    const rule = props.enableRowSelection ?? own.enableRowSelection
    const enableRowSelection =
      config.enableRowSelection ??
      (typeof rule === "function" ||
        props.columns?.some(column => column.id === SYSTEM_COLUMN_IDS.SELECT) ||
        found.enableRowSelection ||
        false)
    const enableFilters =
      config.enableFilters ?? own.enableFilters ?? found.enableFilters ?? false
    const enableSorting =
      config.enableSorting ?? own.enableSorting ?? found.enableSorting ?? false
    const enablePagination =
      config.enablePagination ?? found.enablePagination ?? false
    const enableGrouping =
      config.enableGrouping ??
      own.enableGrouping ??
      found.enableGrouping ??
      false
    // Groups open too.
    const enableExpanding =
      enableGrouping ||
      (config.enableExpanding ??
        own.enableExpanding ??
        (canRowsOpen.value || (found.enableExpanding ?? false)))
    const enableColumnResizing =
      config.enableColumnResizing ??
      own.enableColumnResizing ??
      found.enableColumnResizing ??
      false

    const manualPagination = config.manualPagination ?? own.manualPagination
    // -1: unknown. With a `rowCount`, the table works it out.
    const unknownPages = own.rowCount === undefined ? -1 : undefined

    return {
      getColumnCanGlobalFilter: canSearchColumn,
      ...props.options,
      features,
      data: data.value,
      columns: columns.value,
      state: props.options?.state
        ? Object.defineProperties(
            { ...props.options.state },
            Object.getOwnPropertyDescriptors(state),
          )
        : state,
      initialState: start,
      defaultColumn: {
        // Follow the table: no sort chrome on a table that does not sort.
        enableSorting,
        filterFn: "extended",
        // As wide as its content, not TanStack's 150px.
        size: undefined,
        ...(enableColumnResizing && { minSize: DEFAULT_MIN_COLUMN_SIZE }),
        ...props.options?.defaultColumn,
      },
      enableRowSelection:
        enableRowSelection &&
        (typeof rule === "function" ? canSelectRow : (rule ?? true)),
      enableFilters,
      enableSorting,
      enableMultiSort: config.enableMultiSort ?? own.enableMultiSort ?? true,
      enableGrouping,
      enableExpanding,
      enableColumnResizing,
      // The columns move when the drag ends, not on every step of it: a guide
      // line shows where the edge will go.
      columnResizeMode: "onEnd",
      groupedColumnMode:
        config.groupedColumnMode ?? own.groupedColumnMode ?? "reorder",
      // A feature that is off skips its row model.
      manualSorting:
        (config.manualSorting ?? own.manualSorting) || !enableSorting,
      manualPagination: manualPagination || !enablePagination,
      manualFiltering:
        (config.manualFiltering ?? own.manualFiltering) || !enableFilters,
      manualGrouping: own.manualGrouping ?? !enableGrouping,
      manualExpanding: own.manualExpanding ?? !enableExpanding,
      // Keeps the page when a filter changes (better for server data).
      autoResetPageIndex:
        config.autoResetPageIndex ?? own.autoResetPageIndex ?? false,
      autoResetExpanded:
        config.autoResetExpanded ?? own.autoResetExpanded ?? false,
      pageCount: manualPagination
        ? (config.pageCount ?? own.pageCount ?? unknownPages)
        : undefined,
      globalFilterFn:
        props.globalFilterFn ?? own.globalFilterFn ?? searchAllColumns,
      getRowId: idOfRow,
      getSubRows: props.getSubRows || own.getSubRows ? subRowsOf : undefined,
      getRowCanExpand:
        props.getRowCanExpand || own.getRowCanExpand || slots.expanded
          ? canExpandRow
          : undefined,
      onSortingChange: setSorting,
      onPaginationChange: setPagination,
      onColumnFiltersChange: setColumnFilters,
      onGlobalFilterChange: setGlobalFilter,
      onRowSelectionChange: setRowSelection,
      onColumnVisibilityChange: setColumnVisibility,
      onColumnOrderChange: setColumnOrder,
      onColumnPinningChange: setColumnPinning,
      onColumnSizingChange: setColumnSizing,
      onExpandedChange: setExpanded,
      onGroupingChange: setGrouping,
    } as TableOptions<DataTableFeatures, TData>
  })

  // `state` goes in after: given to `useTable`, each change to it would replace
  // all the options, and every cell that reads one would redraw.
  const created = useTable<DataTableFeatures, TData>({
    ...options.value,
    state: undefined,
  })
  const apply = (next: TableOptions<DataTableFeatures, TData>) =>
    created.setOptions(old => ({ ...old, ...next }))
  apply(options.value)
  // An inline `:config="{ … }"` is a new object each time the parent renders,
  // also after a click on one row. New options redraw every cell.
  watch(options, (next, last) => {
    if (!isSameValue(next, last, 2)) apply(next)
  })

  watch(rowSelection, (selected, previous) => {
    // The parent handing back the same rows in a new object is no change.
    if (hasSameSelectedIds(selected, previous)) return
    // Not `getRow`, which throws for an id that is no longer in `data`.
    const { rowsById } = created.getCoreRowModel()
    emit(
      "row-selection",
      Object.keys(selected).flatMap(id => {
        const row = selected[id] ? rowsById[id] : undefined
        return row ? [row.original] : []
      }),
    )
  })

  return created
}

// The latest of the functions given, under a name that stays the same: an inline
// one is new on every render of the parent.
function canSelectRow(row: DataTableRow<TData>) {
  const rule = props.enableRowSelection ?? props.options?.enableRowSelection
  return typeof rule === "function" ? rule(row) : (rule ?? true)
}
function idOfRow(row: TData, index: number, parent?: DataTableRow<TData>) {
  return (props.getRowId ?? props.options?.getRowId ?? rowId)(
    row,
    index,
    parent,
  )
}

function subRowsOf(row: TData, index: number) {
  return (props.getSubRows ?? props.options?.getSubRows)?.(row, index)
}
function canExpandRow(row: DataTableRow<TData>) {
  const rule = props.getRowCanExpand ?? props.options?.getRowCanExpand
  return rule?.(row) ?? (!!slots.expanded || !!row.subRows.length)
}

/** The same, or plain objects with the same in them, `depth` levels down. */
function isSameValue(a: unknown, b: unknown, depth: number): boolean {
  if (Object.is(a, b)) return true
  if (!depth || !isPlainObject(a) || !isPlainObject(b)) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every(key => key in b && isSameValue(a[key], b[key], depth - 1))
  )
}
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}

/** The `id` of the item, else its place (`0.2` for a sub-row). */
function rowId(row: TData, index: number, parent?: DataTableRow<TData>) {
  const { id } = row as { id?: string | number | null }
  if (id !== undefined && id !== null) return String(id)
  return parent ? `${parent.id}.${index}` : String(index)
}

/** The id the table gives a column. */
function columnId(column: DataTableColumnDef<TData>) {
  if (column.id) return column.id
  return "accessorKey" in column ? String(column.accessorKey) : undefined
}

/** The column with its slots, and with a range filter for numbers and dates. */
function prepareColumn(
  given: DataTableColumnDef<TData>,
  from: DataTableColumnSlots<TData>,
): DataTableColumnDef<TData> {
  const column = withColumnSlots(given, from)
  if ("columns" in column && column.columns?.length) {
    return {
      ...column,
      columns: column.columns.map(child => prepareColumn(child, from)),
    }
  }
  if (column.filterFn) return column
  switch (column.meta?.variant) {
    case FILTER_VARIANTS.RANGE:
    case FILTER_VARIANTS.NUMBER:
      return { ...column, filterFn: "numberRange" }
    case FILTER_VARIANTS.DATE:
    case FILTER_VARIANTS.DATE_RANGE:
      return { ...column, filterFn: "dateRange" }
    default:
      return column
  }
}

/** Whether both hold the same selected ids. One pass each, no arrays. */
function hasSameSelectedIds(a: RowSelectionState, b: RowSelectionState) {
  let count = 0
  for (const id in a) {
    if (!a[id]) continue
    if (!b[id]) return false
    count++
  }
  for (const id in b) if (b[id]) count--
  return count === 0
}

/** Where a Shift-click range starts. */
let anchorId: string | undefined

function toggleRowSelection(id: string, shiftKey: boolean) {
  const model = table.getRowModel()
  const row = model.rowsById[id]
  if (!row) return
  if (shiftKey && anchorId !== undefined && model.rowsById[anchorId]) {
    // Places in `model.rows`: `row.index` is the place in the source data.
    const from = model.rows.findIndex(r => r.id === anchorId)
    const to = model.rows.findIndex(r => r.id === id)
    if (from === -1 || to === -1) return
    const next = { ...table.atoms.rowSelection.get() }
    for (const r of model.rows.slice(
      Math.min(from, to),
      Math.max(from, to) + 1,
    )) {
      if (r.getCanSelect()) next[r.id] = true
    }
    table.setRowSelection(next)
    return
  }
  row.toggleSelected()
  anchorId = id
}

const flashAndScroll = useFlashAndScroll(table)

const context: DataTableContext<TData> = {
  ...flashAndScroll,
  table,
  columns: computed(
    () => (props.columns ?? table.options.columns) as DataTableColumns<TData>,
  ),
  isLoading: computed(() => props.isLoading),
  slots,
  ...useColumnLayout(table, flashAndScroll.scrollContainer),
  flexResize: shallowRef(),
  activeCell: shallowRef(null),
  columnDrag,
  toggleRowSelection,
}
provide(dataTableKey, context)
</script>

<template>
  <TooltipProvider :delay-duration="TABLE_TOOLTIP_DELAY_MS">
    <div :class="cn('w-full min-w-0 space-y-4', props.class)">
      <slot />
    </div>
  </TooltipProvider>
</template>
