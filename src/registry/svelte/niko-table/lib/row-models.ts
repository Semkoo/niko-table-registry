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
 * TanStack Table's core, filtered and sorted row models, faster on big tables.
 * They give the same rows in the same order, and hand what they do not cover to
 * TanStack's own. Registered in `data-table-features.ts`; to go back, register
 * TanStack's `createCoreRowModel()`, `createFilteredRowModel()` and
 * `createSortedRowModel()` there.
 */
import {
  constructRow,
  createCoreRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  skipFirstRun,
  tableMemo,
  type ColumnFiltersState,
  type Row,
  type RowData,
  type RowModel,
  type SortingState,
  type Table,
  type TableFeatures,
} from "@tanstack/svelte-table"

/** What TanStack resets when a row model changes, if its feature is registered. */
type AutoResets = Partial<
  Record<
    | "autoResetExpanded"
    | "autoResetPageIndex"
    | "autoResetSorting"
    | "autoResetCellSelection",
    () => void
  >
>

/** A state slice, if its feature is registered. */
const readState = <T>(table: { atoms: object }, slice: string) =>
  (table.atoms as Record<string, { get: () => T } | undefined>)[slice]?.get()

/** The last core rows, and the options they were made with. */
interface Built<TFeatures extends TableFeatures, TData extends RowData> {
  model: RowModel<TFeatures, TData>
  columns: unknown
  getRowId: unknown
}

/**
 * The core row model, making only the rows an edit changed or added at the end.
 * TanStack's makes every row again when `data` changes: at 1,000,000 rows that
 * is most of the time an edit takes.
 *
 * A row is kept, with the values it has read, while its data object is the same
 * one. So replace the row object to change a row, or copy the array after
 * changing one in place.
 */
export function createIncrementalCoreRowModel<
  TFeatures extends TableFeatures,
  TData extends RowData,
>() {
  return (table: Table<TFeatures, TData>) => {
    let last: Built<TFeatures, TData> | undefined
    return tableMemo({
      feature: "coreRowModelsFeature",
      table,
      fnName: "table.getCoreRowModel",
      memoDeps: () => [table.options.data],
      fn: () => {
        const { columns, getRowId } = table.options
        const model =
          (last && updateRows(table, last)) ??
          createCoreRowModel<TFeatures, TData>()(table)()
        last = { model, columns, getRowId }
        return model
      },
      onAfterUpdate: skipFirstRun(() => {
        const resets = table as AutoResets
        resets.autoResetExpanded?.()
        resets.autoResetPageIndex?.()
        resets.autoResetSorting?.()
        resets.autoResetCellSelection?.()
      }),
    })
  }
}

/** The last rows with the changed and added ones made again, or null to rebuild. */
function updateRows<TFeatures extends TableFeatures, TData extends RowData>(
  table: Table<TFeatures, TData>,
  last: Built<TFeatures, TData>,
): RowModel<TFeatures, TData> | null {
  const { data, columns, getRowId, getSubRows } = table.options
  const { rows, rowsById } = last.model
  // Rows cache their values by column id: new columns need new rows.
  if (getSubRows || columns !== last.columns || data.length < rows.length) {
    return null
  }

  const changed: number[] = []
  for (let i = 0; i < data.length; i++) {
    const added = i >= rows.length
    const same = !added && data[i] === rows[i]!.original
    if (same && getRowId === last.getRowId) continue
    if (!added && table.getRowId(data[i]!, i) !== rows[i]!.id) return null
    if (!same) changed.push(i)
  }
  // A new array of the same objects asks for a refresh: some code changes a
  // row in place, then copies the array.
  if (changed.length === 0) return null

  const next = rows.slice()
  for (const i of changed) {
    const row = constructRow(table, table.getRowId(data[i]!, i), data[i]!, i, 0)
    next[i] = row
    // In place: copying a million ids would take longer than the edit.
    rowsById[row.id] = row
  }
  return { rows: next, flatRows: next, rowsById }
}

/** What a filtered row says of each filter. */
interface FilterAnswers {
  columnFilters: object
  columnFiltersMeta: object
}

/**
 * TanStack's filtered row model, left out while nothing is filtered: it makes
 * two empty objects for every row each time `data` changes. At 1,000,000 rows
 * that is over a third of an edit's time, and a fifth of the memory.
 */
export function createLazyFilteredRowModel<
  TFeatures extends TableFeatures,
  TData extends RowData,
>() {
  return (table: Table<TFeatures, TData>) => {
    const buildFiltered = createFilteredRowModel<TFeatures, TData>()
    let getFiltered: ReturnType<typeof buildFiltered> | undefined
    const getFilters = () =>
      readState<ColumnFiltersState>(table, "columnFilters")
    const getSearch = () => readState<unknown>(table, "globalFilter")
    // The same one for every row.
    const none = Object.freeze(Object.create(null) as object)
    return tableMemo({
      feature: "columnFilteringFeature",
      table,
      fnName: "table.getFilteredRowModel",
      memoDeps: () => [
        table.getPreFilteredRowModel(),
        getFilters(),
        getSearch(),
      ],
      fn: () => {
        if (getFilters()?.length || (getSearch() ?? "") !== "")
          return (getFiltered ??= buildFiltered(table))()
        // Its memo would give the same filter its old answer, without writing
        // on the rows what is cleared below and the faceted rows read.
        getFiltered = undefined
        const model = table.getPreFilteredRowModel()
        for (const row of model.flatRows as unknown as FilterAnswers[]) {
          row.columnFilters = none
          row.columnFiltersMeta = none
        }
        return model
      },
      onAfterUpdate: skipFirstRun(() =>
        (table as AutoResets).autoResetPageIndex?.(),
      ),
    })
  }
}

/** One sort of the sorting state, with what its column says about sorting. */
interface Sort {
  id: string
  desc: boolean
  sort: (a: unknown, b: unknown) => number
  resolveDataValue?: (value: unknown) => unknown
  invertSorting?: boolean
  sortUndefined?: false | -1 | 1 | "first" | "last"
}

/** The sorting side of a column. */
interface SortColumn {
  getCanSort: () => boolean
  getSortFn: () => Partial<Pick<Sort, "sort" | "resolveDataValue">>
  columnDef: Pick<Sort, "invertSorting" | "sortUndefined">
}

/** Each row's place in a column's order. */
interface Ranking<TFeatures extends TableFeatures, TData extends RowData> {
  rows: Row<TFeatures, TData>[]
  by: Sort
  /** From 1, the same for equal values; 0 where `sortUndefined` decides. */
  ranks: Uint32Array
  highest: number
}

const getSorting = (table: { atoms: object }) =>
  readState<SortingState>(table, "sorting")

/**
 * The sorted row model, sorting a column's different values once and placing
 * the rows by them. TanStack's compares rows: at 1,000,000 of them it reads and
 * normalizes two values about 20,000,000 times. The places are kept, so
 * changing the direction or editing another column does not sort again.
 *
 * Covers flat rows and sort functions made with `constructSortFn` that compare
 * two values, as all the built-in ones do.
 */
export function createRankedSortedRowModel<
  TFeatures extends TableFeatures,
  TData extends RowData,
>() {
  return (table: Table<TFeatures, TData>) => {
    let rankings: Ranking<TFeatures, TData>[] = []
    return tableMemo({
      feature: "rowSortingFeature",
      table,
      fnName: "table.getSortedRowModel",
      memoDeps: () => [getSorting(table), table.getPreSortedRowModel()],
      fn: () => {
        rankings = rankRows(table, rankings)
        return rankings.length > 0
          ? placeRows(table.getPreSortedRowModel(), rankings)
          : createSortedRowModel<TFeatures, TData>()(table)()
      },
      onAfterUpdate: skipFirstRun(() =>
        (table as AutoResets).autoResetPageIndex?.(),
      ),
    })
  }
}

/** A ranking per sort, or none where TanStack has to sort. */
function rankRows<TFeatures extends TableFeatures, TData extends RowData>(
  table: Table<TFeatures, TData>,
  last: Ranking<TFeatures, TData>[],
): Ranking<TFeatures, TData>[] {
  const sorts: Sort[] = []
  for (const { id, desc } of getSorting(table) ?? []) {
    const column = table.getColumn(id) as unknown as SortColumn | undefined
    if (!column?.getCanSort()) continue
    const { sort, resolveDataValue } = column.getSortFn()
    // One that takes the rows as well can compare more than these two values.
    if (sort?.length !== 2) return []
    const { invertSorting, sortUndefined } = column.columnDef
    sorts.push({
      id,
      desc,
      sort,
      resolveDataValue,
      invertSorting,
      sortUndefined,
    })
  }
  const { rows, flatRows } = table.getPreSortedRowModel()
  // More flat rows than rows: some are sub-rows.
  if (flatRows.length > rows.length) return []

  return sorts.map(by => {
    const known = last.find(ranking => ranking.by.id === by.id)
    return known && hasSameOrder(known, by, rows)
      ? { ...known, by, rows } // These rows, so the last ones can be freed.
      : rankColumn(rows, by)
  })
}

/** Whether every row still has the value it was ranked by. */
function hasSameOrder<TFeatures extends TableFeatures, TData extends RowData>(
  known: Ranking<TFeatures, TData>,
  by: Sort,
  rows: Row<TFeatures, TData>[],
) {
  return (
    known.by.sort === by.sort &&
    known.by.resolveDataValue === by.resolveDataValue &&
    !known.by.sortUndefined === !by.sortUndefined &&
    known.rows.length === rows.length &&
    known.rows.every(
      (row, i) =>
        row === rows[i] ||
        Object.is(row.getValue(by.id), rows[i]!.getValue(by.id)),
    )
  )
}

function rankColumn<TFeatures extends TableFeatures, TData extends RowData>(
  rows: Row<TFeatures, TData>[],
  by: Sort,
): Ranking<TFeatures, TData> {
  const { id, sort, resolveDataValue, sortUndefined } = by

  // The column's different values, as they are compared, and each row's.
  const values: unknown[] = []
  const ranks = new Uint32Array(rows.length)
  const seen = new Map<unknown, number>()
  // Two equal dates are two objects: tell those apart by what they resolve to.
  const seenObjects = new Map<unknown, number>()
  for (let i = 0; i < rows.length; i++) {
    const value = rows[i]!.getValue(id)
    if (value === undefined && sortUndefined) continue
    const isObject = typeof value === "object"
    const known = isObject ? seenObjects : seen
    const key = isObject && resolveDataValue ? resolveDataValue(value) : value
    let number = known.get(key)
    if (number === undefined) {
      values.push(isObject || !resolveDataValue ? key : resolveDataValue(value))
      number = values.length
      known.set(key, number)
    }
    ranks[i] = number
  }

  // From a value's number to its rank: equal values share one.
  const order = values.map((_, index) => index)
  order.sort((a, b) => sort(values[a], values[b]))
  const rankOf = new Uint32Array(values.length + 1)
  let highest = 0
  for (let i = 0; i < order.length; i++) {
    if (i === 0 || sort(values[order[i - 1]!], values[order[i]!]) !== 0)
      highest++
    rankOf[order[i]! + 1] = highest
  }
  for (let i = 0; i < ranks.length; i++) ranks[i] = rankOf[ranks[i]!]!
  return { rows, by, ranks, highest }
}

/** The rows in the order of their rankings; equal rows keep theirs. */
function placeRows<TFeatures extends TableFeatures, TData extends RowData>(
  { rows, rowsById }: RowModel<TFeatures, TData>,
  rankings: Ranking<TFeatures, TData>[],
): RowModel<TFeatures, TData> {
  // The last sort first: each keeps the order of equal rows, so the first one
  // has the final say.
  const order = rankings.reduceRight<Uint32Array | null>((order, ranking) => {
    const { by, ranks, highest } = ranking
    const isReversed = by.desc !== !!by.invertSorting
    const undefinedFirst =
      by.sortUndefined === "first" || by.sortUndefined === (isReversed ? 1 : -1)
    const placeOf = (rank: number) =>
      rank === 0
        ? undefinedFirst
          ? 0
          : highest + 1
        : isReversed
          ? highest + 1 - rank
          : rank

    // Count the rows of each place: that is where the next place starts.
    const next = new Uint32Array(highest + 3)
    for (const rank of ranks) next[placeOf(rank) + 1]!++
    for (let i = 1; i < next.length; i++) next[i]! += next[i - 1]!
    const placed = new Uint32Array(rows.length)
    for (let i = 0; i < rows.length; i++) {
      const row = order ? order[i]! : i
      placed[next[placeOf(ranks[row]!)]!++] = row
    }
    return placed
  }, null)!

  const sorted = rows.slice()
  for (let i = 0; i < rows.length; i++) sorted[i] = rows[order[i]!]!
  return { rows: sorted, flatRows: sorted, rowsById }
}
