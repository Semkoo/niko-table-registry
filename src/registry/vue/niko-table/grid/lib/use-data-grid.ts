/**
 * The state of an editable grid: its rows with undo and redo, the active cell,
 * the selection and the open editor. Cells are named by row id and column id,
 * never by place, so they stay right when the table sorts or filters.
 */
import {
  computed,
  reactive,
  shallowRef,
  toRaw,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type ShallowRef,
} from "vue"
import type { CellPosition, CellState, GridRow } from "../types/grid-cell"

const MAX_HISTORY = 100
/**
 * Each undo step holds one pointer per row, so memory is rows × steps. This
 * caps it: 100 steps up to 100k rows, 10 steps at 1M.
 */
const HISTORY_ROW_BUDGET = 10_000_000

function historyDepth(rowCount: number): number {
  return Math.max(
    1,
    Math.min(
      MAX_HISTORY,
      Math.floor(HISTORY_ROW_BUDGET / Math.max(1, rowCount)),
    ),
  )
}

type GridCommitMeta =
  | { kind: "set" | "add" | "remove"; ids: readonly string[] }
  | { kind: "bulk" | "reset" }

/**
 * What the last change did. `ids` names the rows of a small change; `bulk` and
 * `reset` do not. `seq` goes up on every real change, never on a no-op.
 */
export type GridCommit = GridCommitMeta & { seq: number }

interface History<TRow> {
  rows: TRow[]
  past: TRow[][]
  future: TRow[][]
  lastCommit: GridCommit | null
}

type Updater<TRow> = (rows: TRow[]) => TRow[]

/**
 * The same rows, by array or by item. `rows.map(…)` that changes nothing is a
 * new array: without this, a watcher that settles rows would never stop.
 */
function isSameRowList<TRow>(prev: TRow[], next: TRow[]): boolean {
  return (
    next === prev ||
    (next.length === prev.length && next.every((row, i) => row === prev[i]))
  )
}

function hasSameIds<TRow extends GridRow>(prev: TRow[], next: TRow[]): boolean {
  return (
    next.length === prev.length &&
    next.every((row, i) => row.id === prev[i]?.id)
  )
}

const nextSeq = <TRow>(state: History<TRow>) => (state.lastCommit?.seq ?? 0) + 1

/** A change by the user: one undo step. */
function commit<TRow>(
  state: History<TRow>,
  updater: Updater<TRow>,
  meta: GridCommitMeta,
): History<TRow> {
  const next = updater(state.rows)
  if (isSameRowList(state.rows, next)) return state
  return {
    rows: next,
    past: [...state.past, state.rows].slice(-historyDepth(state.rows.length)),
    future: [],
    lastCommit: { ...meta, seq: nextSeq(state) },
  }
}

/**
 * A change that is no undo step, such as validation after an edit or a page of
 * rows from a server. When it adds or removes rows, every undo step gets the
 * same change: undoing into one without the loaded rows would drop them.
 */
function settle<TRow extends GridRow>(
  state: History<TRow>,
  updater: Updater<TRow>,
): History<TRow> {
  const next = updater(state.rows)
  if (isSameRowList(state.rows, next)) return state
  const lastCommit: GridCommit = { kind: "bulk", seq: nextSeq(state) }
  if (hasSameIds(state.rows, next)) return { ...state, rows: next, lastCommit }
  // Trim before mapping: mapping every step of a big load would hold far more
  // than the budget.
  const depth = historyDepth(next.length)
  return {
    rows: next,
    past: state.past.slice(-depth).map(updater),
    future: state.future.slice(0, depth).map(updater),
    lastCommit,
  }
}

/**
 * A column changed its type: no undo step, but every step is checked again too,
 * so an undo cannot bring back a verdict of the old type.
 */
function retype<TRow extends GridRow>(
  state: History<TRow>,
  updater: Updater<TRow>,
): History<TRow> {
  const next = updater(state.rows)
  const depth = hasSameIds(state.rows, next)
    ? undefined
    : historyDepth(next.length)
  const past = (depth ? state.past.slice(-depth) : state.past).map(updater)
  const future = (depth ? state.future.slice(0, depth) : state.future).map(
    updater,
  )
  if (
    isSameRowList(state.rows, next) &&
    isSameRowList(state.past, past) &&
    isSameRowList(state.future, future)
  ) {
    return state
  }
  return {
    rows: next,
    past,
    future,
    lastCommit: { kind: "bulk", seq: nextSeq(state) },
  }
}

function undoStep<TRow>(state: History<TRow>): History<TRow> {
  const rows = state.past.at(-1)
  if (!rows) return state
  return {
    rows,
    past: state.past.slice(0, -1),
    future: [state.rows, ...state.future],
    lastCommit: { kind: "bulk", seq: nextSeq(state) },
  }
}

function redoStep<TRow>(state: History<TRow>): History<TRow> {
  const [rows, ...future] = state.future
  if (!rows) return state
  return {
    rows,
    past: [...state.past, state.rows],
    future,
    lastCommit: { kind: "bulk", seq: nextSeq(state) },
  }
}

export interface UseDataGridOptions<TRow extends GridRow> {
  /** The ids of the columns that can be edited, in order. */
  columnIds: MaybeRefOrGetter<readonly string[]>
  /** A new row with this id. Leave its cells out: a missing cell is empty. */
  createEmptyRow: (id: string) => NoInfer<TRow>
  /**
   * Your own rows: a `shallowRef`, or `defineModel` of your component. The grid
   * writes every edit to it, and takes over rows you put in it.
   */
  rows?: ShallowRef<TRow[]>
  /** The rows to start with, when the grid holds them itself. */
  initialRows?: TRow[]
  /** Blank rows to start with, without `rows` or `initialRows`. Default 5. */
  initialRowCount?: number
  /** The grid does not grow past this. Rows already there stay. Default 200. */
  maxRows?: MaybeRefOrGetter<number | undefined>
  /** The id of a row added later. Default `crypto.randomUUID()`. */
  makeId?: () => string
}

export interface DataGridState<TRow extends GridRow> {
  readonly rows: TRow[]
  /** What the last change did, or null before the first one. Watch it. */
  readonly lastCommit: GridCommit | null
  /** The active cell: the corner of the selection that moves. */
  readonly focusedCell: CellPosition | null
  /** The cell whose editor is open. */
  readonly editingCell: CellPosition | null
  /** The corner of the selection that stays. */
  readonly selectionAnchor: CellPosition | null
  /** The key that opened the editor by typing. */
  readonly editSeed: string | null
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly columnIds: readonly string[]
  readonly maxRows: number
  /** Select one cell, and close the editor. */
  selectCell: (cell: CellPosition) => void
  /** Select nothing. */
  deselect: () => void
  /** Stretch the selection to this cell. */
  extendSelectionTo: (cell: CellPosition) => void
  startEditing: (cell: CellPosition, seed?: string | null) => void
  stopEditing: () => void
  setCell: (rowId: string, columnId: string, next: CellState<string>) => void
  /**
   * Change many rows at once, as one undo step. With `history: false` it is no
   * step: for validation, or rows from a server. If that adds or removes rows,
   * the function runs on every undo step too, so read only the rows it gets.
   */
  updateRows: (
    updater: (rows: TRow[]) => TRow[],
    options?: { history?: boolean; reconcileRetypeHistory?: boolean },
  ) => void
  /** Add empty rows at the end. Returns the new rows. */
  addRows: (count: number) => TRow[]
  insertRows: (
    anchorRowId: string,
    position: "above" | "below",
    count: number,
  ) => TRow[]
  /** The last row left is replaced by a blank one. */
  removeRow: (rowId: string) => void
  removeRows: (rowIds: Iterable<string>) => void
  /** Replace every row by a blank one. */
  clearAll: () => void
  undo: () => void
  redo: () => void
}

/**
 * The state of one grid. Hand it to `<DataGrid :grid="grid">`, and `grid.rows`
 * to `DataTableRoot`.
 *
 * @example
 * const grid = useDataGrid({
 *   columnIds: ["task", "status"],
 *   createEmptyRow: id => ({ id }),
 *   initialRows,
 * })
 */
export function useDataGrid<TRow extends GridRow = GridRow>(
  options: UseDataGridOptions<TRow>,
): DataGridState<TRow> {
  const { createEmptyRow, initialRows, initialRowCount = 5 } = options
  const makeId = options.makeId ?? (() => crypto.randomUUID())
  const maxRows = computed(() => toValue(options.maxRows) ?? 200)

  const start =
    (options.rows && toRaw(options.rows.value)) ??
    initialRows ??
    // Fixed ids: a random one would differ between the server and the browser.
    Array.from({ length: initialRowCount }, (_, i) =>
      createEmptyRow(`row-${i}`),
    )
  const startCount = start.length
  const history = shallowRef<History<TRow>>({
    rows: start,
    past: [],
    future: [],
    lastCommit: null,
  })

  const focusedCell = shallowRef<CellPosition | null>(null)
  const editingCell = shallowRef<CellPosition | null>(null)
  const selectionAnchor = shallowRef<CellPosition | null>(null)
  const editSeed = shallowRef<string | null>(null)

  function apply(next: History<TRow>) {
    if (next === history.value) return
    history.value = next
    if (options.rows) options.rows.value = next.rows
    // Only these can take away a row without saying which: skip the search on
    // every edit.
    const kind = next.lastCommit?.kind
    if (kind === "bulk" || kind === "reset") {
      releaseRows(id => !next.rows.some(row => row.id === id))
    }
  }

  /** Rows that are gone cannot stay active, selected or open. */
  function releaseRows(isGone: (rowId: string) => boolean) {
    for (const cell of [focusedCell, selectionAnchor, editingCell]) {
      if (cell.value && isGone(cell.value.rowId)) cell.value = null
    }
  }

  // Rows the parent put in its own ref.
  if (options.rows) {
    watch(
      options.rows,
      rows => {
        const given = toRaw(rows)
        const state = history.value
        if (given === state.rows) return
        const byId = (list: TRow[]) => new Map(list.map(row => [row.id, row]))
        const before = byId(state.rows)
        // Other rows: the undo steps are about rows that are gone.
        const isOther = !given.some(row => before.has(row.id))
        apply(
          settle(
            isOther ? { ...state, past: [], future: [] } : state,
            // An undo step gets the same rows, each as that step had it.
            step => {
              if (step === state.rows) return given
              const then = byId(step)
              return given.map(row => then.get(row.id) ?? row)
            },
          ),
        )
      },
      { flush: "sync" },
    )
  }

  function closeEditor() {
    editingCell.value = null
    editSeed.value = null
  }

  function updateRows(
    updater: Updater<TRow>,
    { history: isStep = true, reconcileRetypeHistory = false } = {},
  ) {
    const bounded = (prev: TRow[]) => {
      const next = updater(prev)
      const cap = Math.max(maxRows.value, prev.length)
      return next.length > cap ? next.slice(0, cap) : next
    }
    const state = history.value
    if (isStep) apply(commit(state, bounded, { kind: "bulk" }))
    else if (reconcileRetypeHistory) apply(retype(state, bounded))
    else apply(settle(state, bounded))
  }

  function createRows(count: number): TRow[] {
    const room = Math.max(0, maxRows.value - history.value.rows.length)
    return Array.from({ length: Math.min(count, room) }, () =>
      createEmptyRow(makeId()),
    )
  }

  function insert(created: TRow[], indexIn: (rows: TRow[]) => number) {
    if (!created.length) return created
    apply(
      commit(
        history.value,
        rows => {
          const index = indexIn(rows)
          return [...rows.slice(0, index), ...created, ...rows.slice(index)]
        },
        {
          kind: "add",
          ids: created.map(row => row.id),
        },
      ),
    )
    return created
  }

  function removeRows(rowIds: Iterable<string>) {
    const ids = new Set(rowIds)
    apply(
      commit(
        history.value,
        rows => {
          const kept = rows.filter(row => !ids.has(row.id))
          if (kept.length === rows.length) return rows
          return kept.length ? kept : [createEmptyRow(makeId())]
        },
        { kind: "remove", ids: [...ids] },
      ),
    )
    releaseRows(id => ids.has(id))
  }

  // Not returned at once: the return type would then stop TypeScript unwrapping
  // the refs.
  const api = reactive({
    rows: computed(() => history.value.rows),
    lastCommit: computed(() => history.value.lastCommit),
    canUndo: computed(() => history.value.past.length > 0),
    canRedo: computed(() => history.value.future.length > 0),
    focusedCell,
    editingCell,
    selectionAnchor,
    editSeed,
    columnIds: computed(() => toValue(options.columnIds)),
    maxRows,

    selectCell(cell: CellPosition) {
      focusedCell.value = cell
      selectionAnchor.value = cell
      closeEditor()
    },
    deselect() {
      focusedCell.value = null
      selectionAnchor.value = null
      closeEditor()
    },
    extendSelectionTo(cell: CellPosition) {
      selectionAnchor.value ??= focusedCell.value ?? cell
      focusedCell.value = cell
      closeEditor()
    },
    startEditing(cell: CellPosition, seed: string | null = null) {
      const active = focusedCell.value
      // Typing in the active cell keeps the range, for Ctrl/Cmd+Enter to fill.
      if (active?.rowId !== cell.rowId || active.columnId !== cell.columnId) {
        selectionAnchor.value = cell
        focusedCell.value = cell
      }
      editingCell.value = cell
      editSeed.value = seed
    },
    stopEditing: closeEditor,

    setCell(rowId: string, columnId: string, next: CellState<string>) {
      apply(
        commit(
          history.value,
          rows =>
            rows.map(row =>
              row.id === rowId ? { ...row, [columnId]: next } : row,
            ),
          { kind: "set", ids: [rowId] },
        ),
      )
    },
    updateRows,
    addRows: (count: number) => insert(createRows(count), rows => rows.length),
    insertRows: (
      anchorRowId: string,
      position: "above" | "below",
      count: number,
    ) =>
      insert(createRows(count), rows => {
        const index = rows.findIndex(row => row.id === anchorRowId)
        if (index === -1) return rows.length
        return position === "above" ? index : index + 1
      }),
    removeRow: (rowId: string) => removeRows([rowId]),
    removeRows,
    clearAll() {
      apply(
        commit(
          history.value,
          () =>
            Array.from({ length: startCount }, () => createEmptyRow(makeId())),
          { kind: "reset" },
        ),
      )
      closeEditor()
    },
    undo: () => apply(undoStep(history.value)),
    redo: () => apply(redoStep(history.value)),
  })
  return api as DataGridState<TRow>
}
