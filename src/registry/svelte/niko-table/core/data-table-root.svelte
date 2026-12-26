<script lang="ts" module>
  /**
   * The tables that got their message about `await`: one each, not one for every
   * visitor.
   * shortcut: the first 100 tables, more when an app has that many with `await`.
   */
  const warnedTables = new Set<string>()

  /** Header tooltips open only on a considered hover, not while scanning. */
  const TABLE_TOOLTIP_DELAY_MS = 1000

  const TABLE = "[data-niko-table]"
  /** What opens over the page, and is not in the table that it belongs to. */
  const LAYER =
    ":is([role=menu], [role=dialog], [role=alertdialog], [data-slot=popover-content])"
  const CLOSED_LAYER = `${LAYER}[data-state=closed]`
  /** What had the focus before such a layer took it. */
  let lastInPage: Element | null = null
</script>

<script lang="ts" generics="TData extends RowData">
  /**
   * Main wrapper: holds the table state every `DataTable*` piece inside it reads.
   *
   * On the server it draws its children twice: once to learn which features the
   * pieces need, and once for real. Set `config` to say it yourself.
   *
   * niko-table, created by Semir N. (Semkoo, https://github.com/Semkoo) with AI assistance.
   * Changelog: https://niko-table.com/changelog
   * Found a bug? https://github.com/Semkoo/niko-table-registry
   */
  import {
    getAllContexts,
    onMount,
    setContext,
    tick,
    untrack,
    type Snippet,
  } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { render } from "svelte/server"
  import {
    createTable,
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
    type TableFeature,
    type TableOptions,
  } from "@tanstack/svelte-table"
  import { BROWSER, DEV } from "esm-env"
  import { TooltipProvider } from "#lib/components/ui/tooltip/index.js"
  import { cn } from "#lib/utils.js"
  import {
    featuresOfColumns,
    fromAttribute,
    toAttribute,
    type FeatureRequirements,
  } from "../config/feature-detection.js"
  import {
    idOf,
    unusedSnippets,
    withColumnSnippets,
    type DataTableColumnSnippets,
  } from "../lib/column-snippets.js"
  import {
    DEFAULT_MIN_COLUMN_SIZE,
    FILTER_VARIANTS,
    SYSTEM_COLUMN_ID_LIST,
    SYSTEM_COLUMN_IDS,
  } from "../lib/constants.js"
  import {
    features,
    type DataTableFeatures,
  } from "../lib/data-table-features.js"
  import {
    canSearchColumn,
    globalFilter as searchAllColumns,
    isGlobalFilterActive,
  } from "../lib/filter-functions.js"
  import type { GroupedRowsSetup } from "../hooks/grouped-rows.svelte.js"
  import { useColumnLayout } from "../hooks/use-column-layout.svelte.js"
  import {
    dataTableKey,
    type ActiveCell,
    type DataTableContext,
  } from "../hooks/use-data-table.svelte.js"
  import { useFlashAndScroll } from "../hooks/use-flash-and-scroll.svelte.js"
  import {
    requireFeaturesKey,
    type RequireFeatures,
  } from "../hooks/use-table-feature.svelte.js"
  import { useTableState } from "../hooks/use-table-state.svelte.js"
  import type {
    DataTableColumnDef,
    DataTableColumns,
    DataTableConfig,
    DataTableFilterFn,
    DataTableInitialState,
    DataTableInstance,
    DataTableRow,
    GlobalFilter,
  } from "../types.js"
  import DataTableReady from "./data-table-ready.svelte"

  type Props = {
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
    /** Left out: every row with `expandedRow`, else the rows with sub-rows. */
    getRowCanExpand?: (row: DataTableRow<TData>) => boolean
    isLoading?: boolean
    /** `false` turns selection off; a function decides per row. */
    enableRowSelection?: boolean | ((row: DataTableRow<TData>) => boolean)
    /** Where the state starts. Use `bind:` to follow and change it. */
    initialState?: DataTableInitialState
    globalFilterFn?: DataTableFilterFn<TData>
    /** Any other TanStack Table option. The props above win over it. */
    options?: Partial<TableOptions<DataTableFeatures, TData>>
    class?: ClassValue

    // State. The table keeps what it sets, so a callback cannot refuse it: to
    // refuse or change an update, use `bind:sorting={get, set}`.
    // To clear a bound one, give it an empty value (`[]`, `{}`). `undefined`
    // goes back to `initialState`, but not right after the table itself set it.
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

    onSortingChange?: (value: SortingState) => void
    onPaginationChange?: (value: PaginationState) => void
    onColumnFiltersChange?: (value: ColumnFiltersState) => void
    onGlobalFilterChange?: (value: GlobalFilter) => void
    onRowSelectionChange?: (value: RowSelectionState) => void
    onColumnVisibilityChange?: (value: ColumnVisibilityState) => void
    onColumnOrderChange?: (value: ColumnOrderState) => void
    onColumnPinningChange?: (value: ColumnPinningState) => void
    onColumnSizingChange?: (value: ColumnSizingState) => void
    onExpandedChange?: (value: ExpandedState) => void
    onGroupingChange?: (value: GroupingState) => void
    /** The selected rows, each time the selection changes. */
    onRowSelection?: (rows: TData[]) => void

    children?: Snippet
    /** What an open row shows under itself. Turns row expansion on. */
    expandedRow?: Snippet<[{ row: DataTableRow<TData> }]>
  } & DataTableColumnSnippets<TData>

  let {
    columns,
    data,
    table: given,
    config,
    getRowId,
    getSubRows,
    getRowCanExpand,
    isLoading = false,
    enableRowSelection,
    initialState,
    globalFilterFn,
    options,
    class: className,
    sorting = $bindable(),
    pagination = $bindable(),
    columnFilters = $bindable(),
    globalFilter = $bindable(),
    rowSelection = $bindable(),
    columnVisibility = $bindable(),
    columnOrder = $bindable(),
    columnPinning = $bindable(),
    columnSizing = $bindable(),
    expanded = $bindable(),
    grouping = $bindable(),
    onSortingChange,
    onPaginationChange,
    onColumnFiltersChange,
    onGlobalFilterChange,
    onRowSelectionChange,
    onColumnVisibilityChange,
    onColumnOrderChange,
    onColumnPinningChange,
    onColumnSizingChange,
    onExpandedChange,
    onGroupingChange,
    onRowSelection,
    children,
    expandedRow,
    ...snippets
  }: Props = $props()

  // ---- Which features are on ----
  // The server writes what it found in its HTML. A table without that HTML
  // draws no rows until every piece in it has been set up.
  const uid = $props.id()
  const html = BROWSER
    ? document.querySelector<HTMLElement>(`[data-niko-table="${uid}"]`)?.dataset
    : undefined
  const sent = html?.features
  const found = $state<FeatureRequirements>({
    ...untrack(() => featuresOfColumns(columns ?? [])),
    ...fromAttribute(sent ?? ""),
  })
  let isReady = $state(!BROWSER || typeof sent === "string")

  const turnOn: RequireFeatures = requirements => {
    for (const name of Object.keys(requirements) as (keyof typeof found)[]) {
      if (requirements[name] && !found[name]) found[name] = true
    }
  }

  function handleReady() {
    isReady = true
    // The browser has no `DataTableGroupedRows` after all.
    if (groupedRows === sentGroupedRows) groupedRows = undefined
  }

  // What the pieces tell each other. Above the table: on the server they are
  // drawn once while it is made.
  let scrollContainer = $state.raw<HTMLElement | null>(null)
  // The server drew group rows: keep them until `DataTableGroupedRows`, which
  // is set up after the rows, says how to draw them.
  const sentGroupedRows =
    html?.groupedRows === undefined
      ? undefined
      : { enabledFor: undefined, children: undefined }
  let groupedRows = $state.raw<GroupedRowsSetup<TData> | undefined>(
    sentGroupedRows,
  )
  let activeCell = $state.raw<ActiveCell>(null)
  let flexResize = $state.raw<DataTableContext<TData>["flexResize"]>()
  let columnDrag = $state.raw<ColumnOrderState>()
  /** The order that a table of the page's own had before the drag. */
  let givenOrder: ColumnOrderState | undefined
  const flashAndScroll = useFlashAndScroll(
    () => table,
    () => scrollContainer,
  )

  // Everything inside keeps the table it started with.
  const table: DataTableInstance<TData> = untrack(
    () => given ?? createOwnTable(),
  )
  if (untrack(() => given)) {
    $effect(() => {
      if (given === table) return
      console.warn(
        "DataTableRoot: to show another table, put it in a `{#key table}` block.",
      )
    })
  }

  /**
   * Where the focus can go when its control goes away, nearest first: the layer
   * the control is in, what opened that layer, and the tables around it. None
   * when it is in no table.
   */
  function focusHomes(): Element[] {
    const homes: Element[] = []
    let element: Element | null | undefined = document.activeElement
    let owner: Element | null | undefined
    while (element) {
      homes.push(element)
      const near: Element | null = element.closest(`${LAYER}, ${TABLE}`)
      if (!near?.matches(LAYER)) {
        owner = near
        break
      }
      homes.push(near)
      const openers: (Element | null)[] = [
        ...document.querySelectorAll(
          `[aria-controls="${CSS.escape(near.id)}"]:not([aria-controls=""])`,
        ),
        // The right-click menu has no button. It marks its row.
        near.matches("[role=menu]")
          ? document.querySelector("tr[data-context-menu-open]")
          : lastInPage,
      ]
      // Not one inside a layer already passed, such as its own close button:
      // the walk would never end.
      element = openers.find(
        opener => opener && !homes.some(home => home.contains(opener)),
      )
    }
    if (!owner) return []
    for (; owner; owner = owner.parentElement?.closest(TABLE)) homes.push(owner)
    return homes
  }

  // A change can take away the control that made it: a row's button, "Reset",
  // the actions for the selected rows. The focus would go to the top of the
  // page: keep it at the table. A row that only moves loses it too: give it back.
  // Here, and not in a piece: it must run before any of them redraws.
  $effect.pre(() => {
    const { atoms } = table
    for (const atom of [
      atoms.rowSelection,
      atoms.columnFilters,
      atoms.globalFilter,
      atoms.sorting,
      atoms.columnVisibility,
      atoms.columnPinning,
      atoms.grouping,
    ])
      atom?.get()
    void table.getRowModel().rows
    void keepFocus(focusHomes())
  })
  // shortcut: a dialog that stays open after its opener's row went away leaves
  // the focus on the page when it closes. Until bits-ui tells the page of that.
  async function keepFocus(homes: Element[]) {
    const [control] = homes
    if (!control) return
    await tick()
    const isLost = () => document.activeElement === document.body
    // Not when the page itself let go of a control that is still there.
    const isStill =
      control.isConnected &&
      !control.closest(`${CLOSED_LAYER}, [data-slot=table-container]`)
    if (!isLost() || isStill) return
    for (const home of homes) {
      if (!home.isConnected || home.closest(CLOSED_LAYER)) continue
      const target = home.matches(TABLE)
        ? home.querySelector<HTMLElement>("[data-slot=table-container]")
        : (home as HTMLElement)
      target?.focus({ preventScroll: true })
      if (!isLost()) return
    }
  }
  function rememberFocus({ target }: FocusEvent) {
    if (!(target instanceof Element)) return
    const near = target.closest(`${LAYER}, ${TABLE}`)
    if (!near?.matches(LAYER)) lastInPage = target
  }

  // bits-ui moves the focus to the menu item under the mouse, also in a menu
  // that is fading out: the focus is gone with it.
  // shortcut: until bits-ui looks at the menu's state itself.
  function ignoreClosing(event: PointerEvent) {
    const { target } = event
    if (
      target instanceof Element &&
      target.closest("[role=menu][data-state=closed]")
    )
      event.stopPropagation()
  }

  setContext(requireFeaturesKey, turnOn)
  setContext(
    dataTableKey,
    createContext(table, () => isReady),
  )

  function createContext(
    from: DataTableInstance<TData>,
    isContextReady: () => boolean,
  ): DataTableContext<TData> {
    return {
      ...flashAndScroll,
      toggleRowSelection,
      table: from,
      get columns() {
        return (columns ?? from.options.columns) as DataTableColumns<TData>
      },
      get isLoading() {
        return isLoading
      },
      get isReady() {
        return isContextReady()
      },
      get expandedRow() {
        return expandedRow
      },
      ...useColumnLayout(from, () => scrollContainer),
      get activeCell() {
        return activeCell
      },
      set activeCell(cell) {
        activeCell = cell
      },
      get scrollContainer() {
        return scrollContainer
      },
      set scrollContainer(element) {
        scrollContainer = element
      },
      get flexResize() {
        return flexResize
      },
      set flexResize(drag) {
        flexResize = drag
      },
      get columnDrag() {
        return columnDrag
      },
      set columnDrag(order) {
        columnDrag = order
        // Our own table gets it in `sync`.
        const atom = given && from.baseAtoms.columnOrder
        if (!atom) return
        const before = (givenOrder ??= atom.get())
        if (!order) givenOrder = undefined
        atom.set(() => order ?? before)
      },
      get groupedRows() {
        return groupedRows
      },
      set groupedRows(setup) {
        groupedRows = setup
      },
    }
  }

  /** Where a Shift-click range starts. */
  let anchorId: string | undefined

  function toggleRowSelection(id: string, shiftKey: boolean) {
    const { rows, rowsById } = table.getRowModel()
    const row = rowsById[id]
    if (!row) return
    if (!shiftKey || anchorId === undefined || !rowsById[anchorId]) {
      row.toggleSelected()
      anchorId = id
      return
    }
    // Places in `rows`: `row.index` is the place in the source data.
    const from = rows.findIndex(row => row.id === anchorId)
    const to = rows.findIndex(row => row.id === id)
    if (from === -1 || to === -1) return
    const next = { ...table.atoms.rowSelection.get() }
    for (const row of rows.slice(Math.min(from, to), Math.max(from, to) + 1)) {
      if (row.getCanSelect()) next[row.id] = true
    }
    table.setRowSelection(next)
  }

  function createOwnTable(): DataTableInstance<TData> {
    if (!columns || !data) {
      throw new Error(
        "DataTableRoot: Either provide a 'table' prop or both 'columns' and 'data' props",
      )
    }
    if (BROWSER) {
      if (DEV) warnAboutSnippets(columns)
      return buildTable()
    }
    findFeatures(buildTable())
    // A new one: a server never works anything out twice, so the first keeps
    // what it knew before the features were found.
    return buildTable()
  }

  function warnAboutSnippets(from: DataTableColumns<TData>) {
    for (const name of unusedSnippets(from, Object.keys(snippets))) {
      console.warn(`DataTableRoot: no column has the id of "${name}".`)
    }
  }

  /** Draws the children, for the pieces in them to say what they need. */
  function findFeatures(from: DataTableInstance<TData>) {
    const context = new Map<unknown, unknown>(getAllContexts())
    context.set(requireFeaturesKey, turnOn)
    context.set(
      dataTableKey,
      createContext(from, () => false),
    )
    try {
      void render(TooltipProvider, { props: { children }, context }).body
    } catch (error) {
      if (!String(error).includes("await_invalid")) {
        // Most throw again when the children are drawn for real, not all.
        if (DEV)
          console.warn(
            "DataTableRoot: a component failed while the server looked for the " +
              "features the table needs.",
            error,
          )
        return
      }
      const ids = (columns ?? []).map(idOf).join(", ")
      const name = `${uid} ${ids}`
      if (warnedTables.has(name) || warnedTables.size >= 100) return
      warnedTables.add(name)
      console.warn(
        `DataTableRoot (columns: ${ids}): a component in the table uses ` +
          "`await`, so the server " +
          "cannot see which features the pieces after it need. Say it in " +
          "`config`, such as `config={{ enablePagination: true }}`.",
      )
    }
  }

  // ---- The table ----
  function buildTable(): DataTableInstance<TData> {
    const start = initialState ?? options?.initialState ?? {}
    /** Tells who listens, then gives the table what the page made of it. */
    const tell =
      <T,>(listener: () => ((value: T) => void) | undefined) =>
      (value: T) => {
        listener()?.(value)
        sync()
      }

    const slices = {
      sorting: useTableState<SortingState>(
        () => sorting,
        value => (sorting = value),
        start.sorting ?? [],
        tell(() => onSortingChange),
      ),
      pagination: useTableState<PaginationState>(
        () => pagination,
        value => (pagination = value),
        {
          pageIndex:
            config?.initialPageIndex ?? start.pagination?.pageIndex ?? 0,
          pageSize: config?.initialPageSize ?? start.pagination?.pageSize ?? 10,
        },
        tell(() => onPaginationChange),
      ),
      columnFilters: useTableState<ColumnFiltersState>(
        () => columnFilters,
        value => (columnFilters = value),
        start.columnFilters ?? [],
        tell(() => onColumnFiltersChange),
      ),
      globalFilter: useTableState<GlobalFilter>(
        () => globalFilter,
        value => (globalFilter = value),
        start.globalFilter ?? "",
        tell(() => onGlobalFilterChange),
      ),
      rowSelection: useTableState<RowSelectionState>(
        () => rowSelection,
        value => (rowSelection = value),
        start.rowSelection ?? {},
        tell(() => onRowSelectionChange),
      ),
      columnVisibility: useTableState<ColumnVisibilityState>(
        () => columnVisibility,
        value => (columnVisibility = value),
        start.columnVisibility ?? {},
        tell(() => onColumnVisibilityChange),
      ),
      columnOrder: useTableState<ColumnOrderState>(
        () => columnOrder,
        value => (columnOrder = value),
        start.columnOrder ?? [],
        tell(() => onColumnOrderChange),
      ),
      columnPinning: useTableState<ColumnPinningState>(
        () => columnPinning,
        value => (columnPinning = value),
        { start: [], end: [], ...start.columnPinning },
        tell(() => onColumnPinningChange),
      ),
      columnSizing: useTableState<ColumnSizingState>(
        () => columnSizing,
        value => (columnSizing = value),
        start.columnSizing ?? {},
        tell(() => onColumnSizingChange),
      ),
      expanded: useTableState<ExpandedState>(
        () => expanded,
        value => (expanded = value),
        start.expanded ?? {},
        tell(() => onExpandedChange),
      ),
      grouping: useTableState<GroupingState>(
        () => grouping,
        value => (grouping = value),
        start.grouping ?? [],
        tell(() => onGroupingChange),
      ),
    }

    // The checkbox and the open button are the start of the row: they go where
    // the first column with data is pinned.
    const pinned = $derived.by((): ColumnPinningState => {
      const { current } = slices.columnPinning
      // Each column in one place, whatever a saved state says.
      const start = [...new Set(current.start)]
      const end = [...new Set(current.end)].filter(id => !start.includes(id))
      const ids = (columns ?? []).map(idOf)
      const system = SYSTEM_COLUMN_ID_LIST.filter(id => ids.includes(id))
      const first = ids.find(id => id && !SYSTEM_COLUMN_ID_LIST.includes(id))
      const others = (list: string[]) => list.filter(id => !system.includes(id))
      if (first && start.includes(first)) {
        return { start: [...system, ...others(start)], end: others(end) }
      }
      if (first && end.includes(first)) {
        return { start: others(start), end: [...system, ...others(end)] }
      }
      return { start, end }
    })

    // A copy, so `push` or `splice` on a `$state` array is a new array for the
    // table, which caches by identity.
    const rows = $derived([...(data ?? [])])
    const enableColumnResizing = $derived(
      config?.enableColumnResizing ??
        options?.enableColumnResizing ??
        found.enableColumnResizing ??
        false,
    )
    // In the columns and not in `defaultColumn`: those are made once, with the
    // default they had then.
    const minSize = $derived(
      enableColumnResizing
        ? (options?.defaultColumn?.minSize ?? DEFAULT_MIN_COLUMN_SIZE)
        : undefined,
    )
    const preparedColumns = $derived(
      (columns ?? []).map(column => prepareColumn(column, minSize)),
    )

    const tableOptions = $derived.by(() => {
      // `config` wins over the same option in `options`.
      const own = options ?? {}
      const set = config ?? {}
      const rule = enableRowSelection ?? own.enableRowSelection
      const hasColumn = (id: string) =>
        !!columns?.some(column => column.id === id)
      const canSelect =
        set.enableRowSelection ??
        (typeof rule === "function" ||
          hasColumn(SYSTEM_COLUMN_IDS.SELECT) ||
          found.enableRowSelection ||
          false)
      // Sorted or filtered already counts too: the piece that says so may be in
      // a menu that nobody has opened yet.
      const enableFilters =
        set.enableFilters ??
        own.enableFilters ??
        (found.enableFilters ||
          slices.columnFilters.current.length > 0 ||
          isGlobalFilterActive(slices.globalFilter.current))
      const enableSorting =
        set.enableSorting ??
        own.enableSorting ??
        (found.enableSorting || slices.sorting.current.length > 0)
      const enablePagination =
        set.enablePagination ?? found.enablePagination ?? false
      const enableGrouping =
        set.enableGrouping ??
        own.enableGrouping ??
        found.enableGrouping ??
        false
      // Groups open too.
      const enableExpanding =
        enableGrouping ||
        (set.enableExpanding ??
          own.enableExpanding ??
          (!!expandedRow ||
            hasColumn(SYSTEM_COLUMN_IDS.EXPAND) ||
            (found.enableExpanding ?? false)))
      const manualPagination = set.manualPagination ?? own.manualPagination
      // -1: unknown. With a `rowCount`, the table works it out.
      const unknownPages = own.rowCount === undefined ? -1 : undefined

      return {
        getColumnCanGlobalFilter: canSearchColumn,
        ...own,
        data: rows,
        columns: preparedColumns,
        // Ours go in through `sync`: from here, each change to one would
        // replace all the options, and redraw whatever reads any of them.
        state: own.state && withoutSlices(own.state),
        initialState: start,
        defaultColumn: {
          filterFn: "extended",
          // As wide as its content, not TanStack's 150px.
          size: undefined,
          ...own.defaultColumn,
        },
        enableRowSelection:
          canSelect &&
          (typeof rule === "function" ? canSelectRow : (rule ?? true)),
        enableFilters,
        enableSorting,
        enableMultiSort: set.enableMultiSort ?? own.enableMultiSort ?? true,
        enableGrouping,
        enableExpanding,
        enableColumnResizing,
        // The columns move when the drag ends, not on every step of it.
        columnResizeMode: "onEnd",
        groupedColumnMode:
          set.groupedColumnMode ?? own.groupedColumnMode ?? "reorder",
        // A feature that is off skips its row model.
        manualSorting:
          (set.manualSorting ?? own.manualSorting) || !enableSorting,
        manualPagination: manualPagination || !enablePagination,
        manualFiltering:
          (set.manualFiltering ?? own.manualFiltering) || !enableFilters,
        manualGrouping: own.manualGrouping ?? !enableGrouping,
        manualExpanding: own.manualExpanding ?? !enableExpanding,
        // Keeps the page when a filter changes (better for server data).
        autoResetPageIndex:
          set.autoResetPageIndex ?? own.autoResetPageIndex ?? false,
        autoResetExpanded:
          set.autoResetExpanded ?? own.autoResetExpanded ?? false,
        pageCount: manualPagination
          ? (set.pageCount ?? own.pageCount ?? unknownPages)
          : undefined,
        globalFilterFn:
          globalFilterFn ?? own.globalFilterFn ?? searchAllColumns,
        getRowId: idOfRow,
        getSubRows: getSubRows || own.getSubRows ? subRowsOf : undefined,
        getRowCanExpand:
          getRowCanExpand || own.getRowCanExpand || expandedRow
            ? canExpandRow
            : undefined,
        onSortingChange: slices.sorting.set,
        onPaginationChange: slices.pagination.set,
        onColumnFiltersChange: slices.columnFilters.set,
        onGlobalFilterChange: slices.globalFilter.set,
        onRowSelectionChange: slices.rowSelection.set,
        onColumnVisibilityChange: slices.columnVisibility.set,
        onColumnOrderChange: slices.columnOrder.set,
        onColumnPinningChange: slices.columnPinning.set,
        onColumnSizingChange: slices.columnSizing.set,
        onExpandedChange: slices.expanded.set,
        onGroupingChange: slices.grouping.set,
      } as Partial<TableOptions<DataTableFeatures, TData>>
    })

    let last = untrack(() => tableOptions)
    const created = createTable<DataTableFeatures, TData>({
      ...last,
      features,
      // No prototype: TanStack keeps the options in `$state`, which would wrap
      // a plain object, and every row in it, in proxies.
      mergeOptions: (old, next) =>
        Object.assign(Object.create(null), old, next),
    } as TableOptions<DataTableFeatures, TData>)

    const defaults: Record<string, unknown> = Object.assign(
      {},
      ...(Object.values(created._features) as TableFeature[]).map(feature =>
        feature.getDefaultTableOptions?.(created),
      ),
    )
    $effect.pre(() => {
      const next = tableOptions
      untrack(() => {
        // An inline `config={{ … }}` may be a new object for no reason.
        if (isSameValue(next, last, 2)) return
        // An option that is gone goes back to TanStack's own default.
        const gone = Object.keys(last)
          .filter(key => !(key in next))
          .map(key => [key, defaults[key]])
        last = next
        created.setOptions(old => ({
          ...old,
          ...Object.fromEntries(gone),
          ...next,
        }))
      })
    })

    function withoutSlices(state: object) {
      const rest = Object.entries(state).filter(([name]) => !(name in slices))
      return rest.length ? Object.fromEntries(rest) : undefined
    }

    type SliceName = keyof typeof slices
    const names = Object.keys(slices) as SliceName[]
    // A group left out of `data-table-features.ts` has no atom.
    const atoms = created.baseAtoms as Partial<
      Record<SliceName, { get: () => unknown; set: (value: unknown) => void }>
    >
    /** What changed before mount, with the value before it: see `onMount`. */
    const early = new Map<SliceName, unknown>()
    let isMounted = false

    /** Gives the table the state, one part at a time. */
    function sync() {
      for (const name of names) {
        const value =
          name === "columnPinning"
            ? pinned
            : (name === "columnOrder" && columnDrag) || slices[name].current
        untrack(() => {
          const atom = atoms[name]
          const before = atom?.get()
          if (!atom || before === value) return
          atom.set(() => value)
          if (!isMounted) early.set(name, before)
        })
      }
    }
    sync()
    early.clear()
    $effect.pre(sync)

    // @tanstack/svelte-table 9.3.7 starts to listen for changes when the root
    // mounts, after what is in it, so a page size that a pagination bar set by
    // then would not show. Make such a change once more. After an upgrade, see
    // if the `$effect` in its `createReadonlyAtom` still makes this needed.
    onMount(() => {
      isMounted = true
      for (const [name, before] of early) {
        const value = atoms[name]!.get()
        atoms[name]!.set(() => before)
        atoms[name]!.set(() => value)
      }
    })

    let selected = slices.rowSelection.current
    $effect(() => {
      const next = slices.rowSelection.current
      untrack(() => {
        // The page handing back the same rows in a new object is no change.
        const isSame = hasSameSelectedIds(next, selected)
        selected = next
        if (isSame || !onRowSelection) return
        // Not `getRow`, which throws for an id that is no longer in `data`.
        const { rowsById } = created.getCoreRowModel()
        onRowSelection(
          Object.keys(next).flatMap(id => {
            const row = next[id] ? rowsById[id] : undefined
            return row ? [row.original] : []
          }),
        )
      })
    })

    return created
  }

  // The latest of the functions given, under a name that stays the same: an
  // inline one may be new each time.
  function canSelectRow(row: DataTableRow<TData>) {
    const rule = enableRowSelection ?? options?.enableRowSelection
    return typeof rule === "function" ? rule(row) : (rule ?? true)
  }
  function idOfRow(row: TData, index: number, parent?: DataTableRow<TData>) {
    return (getRowId ?? options?.getRowId ?? rowId)(row, index, parent)
  }
  function subRowsOf(row: TData, index: number) {
    return (getSubRows ?? options?.getSubRows)?.(row, index)
  }
  function canExpandRow(row: DataTableRow<TData>) {
    const rule = getRowCanExpand ?? options?.getRowCanExpand
    return rule?.(row) ?? (!!expandedRow || !!row.subRows.length)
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

  /** The column with its snippets, and a range filter for numbers and dates. */
  function prepareColumn(
    from: DataTableColumnDef<TData>,
    minSize: number | undefined,
  ): DataTableColumnDef<TData> {
    const column = withColumnSnippets(from, snippets)
    if (minSize !== undefined) column.minSize ??= minSize
    if ("columns" in column && column.columns?.length) {
      return {
        ...column,
        columns: column.columns.map(child => prepareColumn(child, minSize)),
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
</script>

<svelte:document
  onfocusincapture={rememberFocus}
  onpointermovecapture={ignoreClosing}
  onpointerleavecapture={ignoreClosing}
/>
<TooltipProvider delayDuration={TABLE_TOOLTIP_DELAY_MS}>
  <div
    data-niko-table={uid}
    data-features={toAttribute(found)}
    data-grouped-rows={groupedRows ? "" : undefined}
    class={cn("w-full min-w-0 space-y-4", className)}
  >
    {@render children?.()}
    <DataTableReady onReady={handleReady} />
  </div>
</TooltipProvider>
