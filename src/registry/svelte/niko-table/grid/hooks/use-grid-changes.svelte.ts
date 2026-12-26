/**
 * Which rows of a grid still have to be saved. For a Save button, for saving
 * while people type, and for a server that creates, updates and deletes. A grid
 * that saves nothing does not need this file.
 */
import { untrack } from "svelte"
import { isSame } from "../../hooks/use-table-state.svelte.js"
import type { CellState, GridRow } from "../types/grid-cell.js"
import type { DataGridState } from "./use-data-grid.svelte.js"

export interface UseGridChangesOptions<TRow extends GridRow> {
  /**
   * The rows the server has: the same ones you gave the grid. Left out: all
   * people enter is new.
   */
  initialRows?: readonly TRow[]
  /** What names a row. Default `row => row.id`. */
  getRowId?: (row: TRow) => string
  /**
   * Whether a row still holds what was saved. Without it an edited row counts
   * as changed, also when someone types the old value back.
   */
  isEqual?: (current: TRow, saved: TRow) => boolean
}

/** What to send to the server. */
export interface GridChangeSet<TRow extends GridRow> {
  created: TRow[]
  updated: TRow[]
  /** The ids of rows that were removed. */
  deleted: string[]
}

/** How a save went. */
export interface GridReconcileResult<TRow extends GridRow = GridRow> {
  /** The ids that are saved, also of deleted rows. */
  succeededIds?: Iterable<string>
  /** The ids the server refused. They stay unsaved. */
  failedIds?: Iterable<string>
  /**
   * What `getChangeSet()` gave you for this save. With it, an edit made while
   * the save ran stays unsaved.
   */
  sent?: Partial<GridChangeSet<TRow>>
}

/** Read a property where you use it (`changes.isDirty`): it is a getter. */
export interface GridChanges<TRow extends GridRow> {
  /** The rows to save. A new set after each edit: read it in an `$effect` to save on edits. */
  readonly dirtyRowIds: ReadonlySet<string>
  readonly isDirty: boolean
  /** The rows the last save could not store. */
  readonly failedRowIds: ReadonlySet<string>
  getChangeSet: () => GridChangeSet<TRow>
  /** Say how a save went. */
  reconcile: (result: GridReconcileResult<TRow>) => void
  /** Everything is saved: after you load the grid with other rows. */
  reset: (rows?: readonly TRow[]) => void
}

/**
 * @example
 * const changes = useGridChanges(grid, { initialRows })
 *
 * async function save() {
 *   const sent = changes.getChangeSet()
 *   const { savedIds, failedIds } = await api.save(sent)
 *   changes.reconcile({ succeededIds: savedIds, failedIds, sent })
 * }
 */
export function useGridChanges<TRow extends GridRow>(
  grid: DataGridState<TRow>,
  options: UseGridChangesOptions<TRow> = {},
): GridChanges<TRow> {
  const { getRowId = row => row.id, isEqual, initialRows = [] } = options
  const byId = (rows: readonly TRow[]) =>
    new Map(rows.map(row => [getRowId(row), row]))

  /** By id, as the grid's own objects where they hold the same. */
  function savedRows(rows: readonly TRow[]) {
    const shown = untrack(() => byId(grid.rows))
    return byId(
      rows.map(row => {
        const own = shown.get(getRowId(row))
        // A deep `$state` list hands the grid a copy of each row.
        return own && own !== row && isSame(own, row) ? own : row
      }),
    )
  }

  /** The rows as the server has them. */
  let saved = $state.raw(savedRows(initialRows))
  // What a new grid starts with is nothing to save until someone types.
  // Not the server's own rows: a deleted one that Undo brings back is new.
  const untouched = untrack(
    () => new Set(grid.rows.filter(row => !saved.has(getRowId(row)))),
  )
  /** A line nobody typed in, or that someone emptied again. */
  const isBlank = (row: TRow) =>
    grid.columnIds.every(
      id => !(row[id] as CellState<unknown> | undefined)?.raw,
    )
  let failedRowIds = $state.raw<ReadonlySet<string>>(new Set())

  // One look at every row after an edit: 100,000 rows take a few milliseconds.
  const changeSet = $derived.by((): GridChangeSet<TRow> => {
    const created: TRow[] = []
    const updated: TRow[] = []
    const gone = new Set(saved.keys())
    for (const row of grid.rows) {
      const id = getRowId(row)
      const before = saved.get(id)
      gone.delete(id)
      if (row === before) continue
      if (before) {
        if (!isEqual?.(row, before)) updated.push(row)
      } else if (!untouched.has(row) && !isBlank(row)) created.push(row)
    }
    return { created, updated, deleted: [...gone] }
  })
  const dirtyRowIds = $derived.by((): ReadonlySet<string> => {
    const { created, updated, deleted } = changeSet
    return new Set([...[...created, ...updated].map(getRowId), ...deleted])
  })

  return {
    get dirtyRowIds() {
      return dirtyRowIds
    },
    get isDirty() {
      return dirtyRowIds.size > 0
    },
    get failedRowIds() {
      return failedRowIds
    },
    getChangeSet: () => changeSet,

    reconcile: ({ succeededIds, failedIds, sent }) =>
      untrack(() => {
        const current = byId(grid.rows)
        const stored = byId([
          ...(sent?.created ?? []),
          ...(sent?.updated ?? []),
        ])
        const deleted = new Set(sent?.deleted)
        const succeeded = [...(succeededIds ?? [])]
        const next = new Map(saved)
        for (const id of succeeded) {
          // The row as it was sent: an edit made since then is not saved yet.
          const row = deleted.has(id)
            ? undefined
            : (stored.get(id) ?? current.get(id))
          if (row) next.set(id, row)
          else next.delete(id)
          const shown = current.get(id)
          if (shown) untouched.delete(shown)
        }
        // Not when all failed: an effect that saves would try again for ever.
        if (succeeded.length) saved = next
        failedRowIds = new Set(failedIds)
      }),

    reset: rows =>
      untrack(() => {
        untouched.clear()
        saved = savedRows(rows ?? grid.rows)
        failedRowIds = new Set()
      }),
  }
}
