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
  watch,
  type HTMLAttributes,
} from "vue"
import {
  useTable,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnVisibilityState,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type TableOptions,
} from "@tanstack/vue-table"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  dataTableKey,
  type DataTableContext,
} from "../composables/use-data-table"
import { requireFeaturesKey } from "../composables/use-table-feature"
import { useTableState } from "../composables/use-table-state"
import {
  detectFeatures,
  type FeatureRequirements,
} from "../config/feature-detection"
import { FILTER_VARIANTS, SYSTEM_COLUMN_IDS } from "../lib/constants"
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
  }>(),
  // Vue turns an absent boolean prop into `false`, which means "off" here.
  { enableRowSelection: undefined },
)

const emit = defineEmits<{
  "update:sorting": [value: SortingState]
  "update:pagination": [value: PaginationState]
  "update:columnFilters": [value: ColumnFiltersState]
  "update:globalFilter": [value: GlobalFilter]
  "update:rowSelection": [value: RowSelectionState]
  "update:columnVisibility": [value: ColumnVisibilityState]
  "update:columnOrder": [value: ColumnOrderState]
  /** The selected rows, each time the selection changes. */
  "row-selection": [rows: TData[]]
}>()

defineSlots<{ default?: () => unknown }>()

const found = shallowReactive<FeatureRequirements>({})
provide(requireFeaturesKey, requirements => {
  Object.assign(found, requirements)
})

const table = props.table ?? createTable()

function createTable(): DataTableInstance<TData> {
  if (!props.columns || !props.data) {
    throw new Error(
      "DataTableRoot: Either provide a 'table' prop or both 'columns' and 'data' props",
    )
  }

  // The raw slot: `useSlots()` wraps a hand-written one with a warning that it
  // is called outside render. This one read is meant to be.
  const slots = getCurrentInstance()?.vnode.children as {
    default?: () => unknown
  } | null
  Object.assign(found, detectFeatures(slots?.default?.(), props.columns))

  // ---- State ----
  const start = props.initialState ?? {}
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
      return columnOrder.value
    },
  }

  // ---- Options ----
  // A copy, so `push` or `splice` on a reactive array is a new array for the
  // table, which caches by identity.
  const data = computed(() => [...(props.data ?? [])])
  const columns = computed(() => (props.columns ?? []).map(withAutoFilterFn))

  const options = computed<TableOptions<DataTableFeatures, TData>>(() => {
    const config = props.config ?? {}
    const rule = props.enableRowSelection
    const enableRowSelection =
      config.enableRowSelection ??
      (typeof rule === "function" ||
        props.columns?.some(column => column.id === SYSTEM_COLUMN_IDS.SELECT) ||
        found.enableRowSelection ||
        false)
    const enableFilters = config.enableFilters ?? found.enableFilters ?? false
    const enableSorting = config.enableSorting ?? found.enableSorting ?? false
    const enablePagination =
      config.enablePagination ?? found.enablePagination ?? false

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
      initialState: props.initialState,
      defaultColumn: {
        // Follow the table: no sort chrome on a table that does not sort.
        enableSorting,
        filterFn: "extended",
        ...props.options?.defaultColumn,
      },
      enableRowSelection: enableRowSelection && (rule ?? true),
      enableFilters,
      enableSorting,
      enableMultiSort: config.enableMultiSort ?? true,
      // A feature that is off skips its row model.
      manualSorting: config.manualSorting || !enableSorting,
      manualPagination: config.manualPagination || !enablePagination,
      manualFiltering: config.manualFiltering || !enableFilters,
      // Keeps the page when a filter changes (better for server data).
      autoResetPageIndex: config.autoResetPageIndex ?? false,
      pageCount: config.manualPagination ? (config.pageCount ?? -1) : undefined,
      globalFilterFn: props.globalFilterFn ?? searchAllColumns,
      getRowId: props.getRowId ?? rowId,
      onSortingChange: setSorting,
      onPaginationChange: setPagination,
      onColumnFiltersChange: setColumnFilters,
      onGlobalFilterChange: setGlobalFilter,
      onRowSelectionChange: setRowSelection,
      onColumnVisibilityChange: setColumnVisibility,
      onColumnOrderChange: setColumnOrder,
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
  watch(options, apply)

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

/** The `id` of the item, else its place (`0.2` for a sub-row). */
function rowId(row: TData, index: number, parent?: DataTableRow<TData>) {
  const { id } = row as { id?: string | number | null }
  if (id !== undefined && id !== null) return String(id)
  return parent ? `${parent.id}.${index}` : String(index)
}

/** Number and date variants get their range filter, unless a column sets one. */
function withAutoFilterFn(
  column: DataTableColumnDef<TData>,
): DataTableColumnDef<TData> {
  if ("columns" in column && column.columns?.length) {
    return { ...column, columns: column.columns.map(withAutoFilterFn) }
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

const context: DataTableContext<TData> = {
  table,
  columns: computed(
    () => (props.columns ?? table.options.columns) as DataTableColumns<TData>,
  ),
  isLoading: computed(() => props.isLoading),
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
