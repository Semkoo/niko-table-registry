/**
 * Which rows of a grid still have to be saved. For a Save button, for saving
 * while people type, and for a server that creates, updates and deletes. A grid
 * that saves nothing does not need this file.
 */
import { computed, reactive, shallowRef, triggerRef } from "vue"
import type { CellState, GridRow } from "../types/grid-cell"
import type { DataGridState } from "./use-data-grid"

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

export interface GridChanges<TRow extends GridRow> {
  /** The rows to save. A new set after each edit: watch it to save on edits. */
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

  /** The rows as the server has them. */
  const saved = shallowRef(byId(initialRows))
  // What a new grid starts with is nothing to save until someone types.
  // Not the server's own rows: a deleted one that Undo brings back is new.
  const untouched = new Set(
    grid.rows.filter(row => !saved.value.has(getRowId(row))),
  )
  /** A line nobody typed in, or that someone emptied again. */
  const isBlank = (row: TRow) =>
    grid.columnIds.every(
      id => !(row[id] as CellState<unknown> | undefined)?.raw,
    )
  const failedRowIds = shallowRef<ReadonlySet<string>>(new Set())

  // One look at every row after an edit: 100,000 rows take a few milliseconds.
  const changeSet = computed<GridChangeSet<TRow>>(() => {
    const created: TRow[] = []
    const updated: TRow[] = []
    const gone = new Set(saved.value.keys())
    for (const row of grid.rows) {
      const id = getRowId(row)
      const before = saved.value.get(id)
      gone.delete(id)
      if (row === before) continue
      if (before) {
        if (!isEqual?.(row, before)) updated.push(row)
      } else if (!untouched.has(row) && !isBlank(row)) created.push(row)
    }
    return { created, updated, deleted: [...gone] }
  })
  const dirtyRowIds = computed<ReadonlySet<string>>(() => {
    const { created, updated, deleted } = changeSet.value
    return new Set([...[...created, ...updated].map(getRowId), ...deleted])
  })

  // Not returned at once: the return type would then stop TypeScript unwrapping
  // the refs.
  const api = reactive({
    dirtyRowIds,
    isDirty: computed(() => dirtyRowIds.value.size > 0),
    failedRowIds,
    getChangeSet: () => changeSet.value,

    reconcile({ succeededIds, failedIds, sent }: GridReconcileResult<TRow>) {
      const current = byId(grid.rows)
      const stored = byId([...(sent?.created ?? []), ...(sent?.updated ?? [])])
      const deleted = new Set(sent?.deleted)
      const succeeded = [...(succeededIds ?? [])]
      for (const id of succeeded) {
        // The row as it was sent: an edit made since then is not saved yet.
        const row = deleted.has(id)
          ? undefined
          : (stored.get(id) ?? current.get(id))
        if (row) saved.value.set(id, row)
        else saved.value.delete(id)
        untouched.delete(current.get(id)!)
      }
      // Not when all failed: a watcher that saves would try again for ever.
      if (succeeded.length) triggerRef(saved)
      failedRowIds.value = new Set(failedIds)
    },

    reset(rows: readonly TRow[] = grid.rows) {
      saved.value = byId(rows)
      untouched.clear()
      failedRowIds.value = new Set()
    },
  })
  return api as GridChanges<TRow>
}
