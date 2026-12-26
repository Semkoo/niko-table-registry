/**
 * The state of an editable grid: its rows with undo and redo, the active cell,
 * the selection and the open editor. Cells are named by row id and column id,
 * never by place, so they stay right when the table sorts or filters.
 */
import { onDestroy, untrack } from "svelte"
import { isSame } from "../../hooks/use-table-state.svelte.js"
import type { CellPosition, CellState, GridRow } from "../types/grid-cell.js"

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
 * new array: without this, an effect that settles rows would never stop.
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

/** The page put other rows in: an undo step keeps its own version of each. */
function takeOver<TRow extends GridRow>(
  state: History<TRow>,
  given: TRow[],
): History<TRow> {
  const byId = (rows: TRow[]) => new Map(rows.map(row => [row.id, row]))
  const before = byId(state.rows)
  // Other rows: the undo steps are about rows that are gone.
  const isOther = !given.some(row => before.has(row.id))
  return settle(isOther ? { ...state, past: [], future: [] } : state, step => {
    if (step === state.rows) return given
    const then = byId(step)
    return given.map(row => then.get(row.id) ?? row)
  })
}

/** Whether this is a deep `$state` list: `$state` leaves only that as it is. */
function isDeepState(rows: unknown[]): boolean {
  const proxied = $state(rows)
  // Not `===`: Svelte warns about it, as it is wrong most of the time.
  return Object.is(proxied, rows)
}

/**
 * The page's own rows. A deep `$state` list changes in place, and its rows are
 * no plain objects: this gives copies, where a row that holds the same stays the
 * same object. That is how the table and `useGridChanges` see what changed.
 */
function usePageRows<TRow extends GridRow>(readRows?: () => TRow[]) {
  // One per row, so an edit does not read all the other rows again.
  const copies = new WeakMap<TRow, () => TRow>()
  const originals = new WeakMap<TRow, TRow>()
  /** Rows on their way to the page. */
  let handed: TRow[] = []

  function follow(original: TRow, start?: TRow) {
    let last = start
    const copy = $derived.by(() => {
      const now = $state.snapshot(original) as TRow
      if (!last || !isSame(last, now)) last = now
      originals.set(last, original)
      return last
    })
    const read = () => copy
    copies.set(original, read)
    return read
  }

  const list = $derived(readRows?.())
  // On its own: Svelte does not track a `$derived` where it is made.
  const readers = $derived(
    list && isDeepState(list)
      ? list.map((row, i) => copies.get(row) ?? follow(row, handed[i]))
      : undefined,
  )
  const current = $derived(readers?.map(read => read()) ?? list)

  return {
    get current() {
      return current
    },
    /** Hands an edit to the page, and gives back what the page has then. */
    write(rows: TRow[], onRowsChange: (rows: TRow[]) => void) {
      handed = rows
      onRowsChange(
        readers
          ? rows.map(row => {
              const original = originals.get(row)
              // An undo step can hold what the page's object no longer does.
              return original && copies.get(original)?.() === row
                ? original
                : row
            })
          : rows,
      )
      const now = current
      handed = []
      return now
    },
  }
}

export interface UseDataGridOptions<TRow extends GridRow> {
  /** The ids of the columns that can be edited, in order. A function: read again. */
  columnIds: readonly string[] | (() => readonly string[])
  /** A new row with this id. Leave its cells out: a missing cell is empty. */
  createEmptyRow: (id: string) => NoInfer<TRow>
  /**
   * Your own rows. The grid takes over what you put in them, and hands each edit
   * to `onRowsChange`. `$state.raw` is faster than `$state` for a long list.
   */
  rows?: () => TRow[]
  /** Your rows have the last word: what you leave as it was is no edit. */
  onRowsChange?: (rows: TRow[]) => void
  /** The rows to start with, when the grid holds them itself. */
  initialRows?: TRow[]
  /** Blank rows to start with, without `rows` or `initialRows`. Default 5. */
  initialRowCount?: number
  /** The grid does not grow past this. Rows already there stay. Default 200. */
  maxRows?: number | (() => number | undefined)
  /** The id of a row added later. Default `crypto.randomUUID()`. */
  makeId?: () => string
}

/** Read a property where you use it (`grid.rows`): it is a getter. */
export interface DataGridState<TRow extends GridRow> {
  readonly rows: TRow[]
  /** What the last change did, or null before the first one. */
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
  /** Add empty rows at the end. Returns those that your page kept. */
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
 * The state of one grid. Hand it to `<DataGrid {grid}>`, and `grid.rows` to
 * `DataTableRoot`.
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
  const {
    columnIds,
    createEmptyRow,
    rows: readRows,
    onRowsChange,
    initialRows,
    initialRowCount = 5,
    maxRows,
    makeId = () => crypto.randomUUID(),
  } = options

  const page = usePageRows(readRows)
  /** The component that made this grid is gone. */
  let isGone = false
  try {
    onDestroy(() => void (isGone = true))
  } catch {
    // Made outside of a component: it stays.
  }
  /** The page's own rows, as they were last. */
  let given = untrack(() => page.current)
  const start =
    given ??
    initialRows ??
    // Fixed ids: a random one would differ between the server and the browser.
    Array.from({ length: initialRowCount }, (_, i) =>
      createEmptyRow(`row-${i}`),
    )
  const startCount = start.length

  // Not state itself: reading it can take over the page's rows, and a read must
  // not write state. `version` tells Svelte about the other changes.
  let latest: History<TRow> = {
    rows: start,
    past: [],
    future: [],
    lastCommit: null,
  }
  let version = $state(0)
  function read() {
    void version
    const now = isGone ? given : page.current
    if (now && now !== given) {
      given = now
      latest = takeOver(latest, now)
      // Later: a read must not write state.
      queueMicrotask(releaseGoneRows)
    }
    return latest
  }

  // On its own: a page that sets a new list of the same rows is no commit.
  const lastCommit = $derived(read().lastCommit)

  let focusedCell = $state.raw<CellPosition | null>(null)
  let editingCell = $state.raw<CellPosition | null>(null)
  let selectionAnchor = $state.raw<CellPosition | null>(null)
  let editSeed = $state.raw<string | null>(null)

  function apply(next: History<TRow>) {
    // `rows` could by now be those of another record.
    if (next === latest || (isGone && readRows)) return
    const before = latest
    latest = next
    if (onRowsChange) {
      given = page.write(next.rows, onRowsChange)
      // The page may have made something else of them, or left its own.
      if (given && !isSameRowList(next.rows, given)) {
        // By what they hold: the page can make new objects of its old rows.
        if (isSame(before.rows, given)) {
          // As if nothing happened. An effect that checks the rows after each
          // edit would else run again, and be refused again, without end.
          latest = before
          return
        }
        latest = takeOver(next, given)
      }
    }
    version++
    // Only these can take away a row without saying which: skip the search on
    // every edit.
    const kind = latest.lastCommit?.kind
    if (kind === "bulk" || kind === "reset") releaseGoneRows()
  }

  /** Rows that are gone cannot stay active, selected or open. */
  function releaseGoneRows() {
    const ids = new Set(untrack(read).rows.map(row => row.id))
    if (focusedCell && !ids.has(focusedCell.rowId)) focusedCell = null
    if (selectionAnchor && !ids.has(selectionAnchor.rowId))
      selectionAnchor = null
    if (editingCell && !ids.has(editingCell.rowId)) closeEditor()
  }

  function closeEditor() {
    editingCell = null
    editSeed = null
  }

  const rowLimit = () =>
    (typeof maxRows === "function" ? maxRows() : maxRows) ?? 200

  function updateRows(
    updater: Updater<TRow>,
    { history: isStep = true, reconcileRetypeHistory = false } = {},
  ) {
    const cap = rowLimit()
    const bounded = (prev: TRow[]) => {
      const next = updater(prev)
      const most = Math.max(cap, prev.length)
      return next.length > most ? next.slice(0, most) : next
    }
    if (isStep) apply(commit(read(), bounded, { kind: "bulk" }))
    else if (reconcileRetypeHistory) apply(retype(read(), bounded))
    else apply(settle(read(), bounded))
  }

  function createRows(count: number): TRow[] {
    const room = Math.max(0, rowLimit() - read().rows.length)
    return Array.from({ length: Math.min(count, room) }, () =>
      createEmptyRow(makeId()),
    )
  }

  function insert(created: TRow[], indexIn: (rows: TRow[]) => number) {
    if (!created.length) return created
    apply(
      commit(
        read(),
        rows => {
          const index = indexIn(rows)
          return [...rows.slice(0, index), ...created, ...rows.slice(index)]
        },
        { kind: "add", ids: created.map(row => row.id) },
      ),
    )
    // Not those that the page refused.
    const ids = new Set(read().rows.map(row => row.id))
    return created.filter(row => ids.has(row.id))
  }

  function removeRows(rowIds: Iterable<string>) {
    const ids = new Set(rowIds)
    apply(
      commit(
        read(),
        rows => {
          const kept = rows.filter(row => !ids.has(row.id))
          if (kept.length === rows.length) return rows
          return kept.length ? kept : [createEmptyRow(makeId())]
        },
        { kind: "remove", ids: [...ids] },
      ),
    )
    releaseGoneRows()
  }

  /** So an effect that changes the grid does not run again for what that read. */
  const action =
    <Args extends unknown[], Result>(run: (...args: Args) => Result) =>
    (...args: Args) =>
      untrack(() => run(...args))

  return {
    get rows() {
      return read().rows
    },
    get lastCommit() {
      return isGone ? latest.lastCommit : lastCommit
    },
    get canUndo() {
      return read().past.length > 0
    },
    get canRedo() {
      return read().future.length > 0
    },
    get focusedCell() {
      return focusedCell
    },
    get editingCell() {
      return editingCell
    },
    get selectionAnchor() {
      return selectionAnchor
    },
    get editSeed() {
      return editSeed
    },
    get columnIds() {
      return typeof columnIds === "function" ? columnIds() : columnIds
    },
    get maxRows() {
      return rowLimit()
    },

    selectCell(cell) {
      focusedCell = cell
      selectionAnchor = cell
      closeEditor()
    },
    deselect() {
      focusedCell = null
      selectionAnchor = null
      closeEditor()
    },
    extendSelectionTo: action(cell => {
      selectionAnchor ??= focusedCell ?? cell
      focusedCell = cell
      closeEditor()
    }),
    startEditing: action((cell, seed = null) => {
      // Typing in the active cell keeps the range, for Ctrl/Cmd+Enter to fill.
      if (
        focusedCell?.rowId !== cell.rowId ||
        focusedCell.columnId !== cell.columnId
      ) {
        selectionAnchor = cell
        focusedCell = cell
      }
      editingCell = cell
      editSeed = seed
    }),
    stopEditing: closeEditor,

    setCell: action((rowId, columnId, next) =>
      apply(
        commit(
          read(),
          rows =>
            rows.map(row =>
              row.id === rowId ? { ...row, [columnId]: next } : row,
            ),
          { kind: "set", ids: [rowId] },
        ),
      ),
    ),
    updateRows: action(updateRows),
    addRows: action(count => insert(createRows(count), rows => rows.length)),
    insertRows: action((anchorRowId, position, count) =>
      insert(createRows(count), rows => {
        const index = rows.findIndex(row => row.id === anchorRowId)
        if (index === -1) return rows.length
        return position === "above" ? index : index + 1
      }),
    ),
    removeRow: action(rowId => removeRows([rowId])),
    removeRows: action(removeRows),
    clearAll: action(() => {
      apply(
        commit(
          read(),
          () =>
            Array.from({ length: startCount }, () => createEmptyRow(makeId())),
          { kind: "reset" },
        ),
      )
      closeEditor()
    }),
    undo: action(() => apply(undoStep(read()))),
    redo: action(() => apply(redoStep(read()))),
  }
}
