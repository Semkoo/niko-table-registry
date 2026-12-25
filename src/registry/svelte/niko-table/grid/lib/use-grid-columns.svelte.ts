/**
 * Columns people can add, rename, move and remove. Only for a grid that lets
 * them: with fixed columns, hand `useDataGrid` a list of ids.
 */
import { untrack } from "svelte"

export interface GridColumnSpec {
  id: string
  label: string
  /** Your own word for the kind of cell, such as `text` or `select`. */
  type: string
  width?: number
  /** The choices of a column with a list. */
  options?: readonly string[]
}

export interface UseGridColumnsOptions {
  initialColumns: readonly GridColumnSpec[]
  /** The id of a new column. Default `newcol_0`, `newcol_1`, … */
  makeColumnId?: () => string
}

/** Read `columns` and `columnIds` where you use them: they are getters. */
export interface GridColumns {
  /** The columns in order. Make the table's columns from these. */
  readonly columns: readonly GridColumnSpec[]
  /** Their ids, for `useDataGrid({ columnIds: () => columns.columnIds })`. */
  readonly columnIds: readonly string[]
  /** Add a column at the end or at a place. Returns it. */
  addColumn: (
    spec?: Partial<GridColumnSpec>,
    atIndex?: number,
  ) => GridColumnSpec
  /** The last column stays. */
  removeColumn: (id: string) => void
  renameColumn: (id: string, label: string) => void
  setColumnType: (id: string, type: string, options?: readonly string[]) => void
  /** One place to the left (`-1`) or the right (`1`). */
  moveColumn: (id: string, direction: -1 | 1) => void
  /** Put the columns in this order. Ids you leave out go last. */
  reorderColumns: (ids: readonly string[]) => void
}

/** Every row has an `id` of its own: a column cannot use that name. */
const RESERVED_ID = "id"

/**
 * The columns of a grid as state. Hand it to `DataGridColumns` too, for the
 * column menu and the "Add column" button.
 *
 * @example
 * const columns = useGridColumns({ initialColumns })
 * const grid = useDataGrid({
 *   columnIds: () => columns.columnIds,
 *   createEmptyRow: id => ({ id }),
 * })
 */
export function useGridColumns({
  initialColumns,
  makeColumnId,
}: UseGridColumnsOptions): GridColumns {
  let columns = $state.raw<readonly GridColumnSpec[]>(
    initialColumns.filter(
      ({ id }, i) =>
        id !== RESERVED_ID && initialColumns.findIndex(c => c.id === id) === i,
    ),
  )
  let nextId = 0
  let nextLabel = initialColumns.length

  function freeId(wanted?: string) {
    const isTaken = (id: string) =>
      id === RESERVED_ID || columns.some(column => column.id === id)
    let id = wanted
    while (!id || isTaken(id)) id = makeColumnId?.() ?? `newcol_${nextId++}`
    return id
  }

  /** So an effect that changes the columns does not run again for them. */
  const change = (
    update: (columns: readonly GridColumnSpec[]) => readonly GridColumnSpec[],
  ) => {
    columns = update(untrack(() => columns))
  }
  const patch = (id: string, changes: Partial<GridColumnSpec>) =>
    change(all =>
      all.map(column =>
        column.id === id ? { ...column, ...changes } : column,
      ),
    )

  return {
    get columns() {
      return columns
    },
    get columnIds() {
      return columns.map(column => column.id)
    },
    addColumn(spec = {}, atIndex = Infinity) {
      const created: GridColumnSpec = {
        ...spec,
        id: untrack(() => freeId(spec.id)),
        label: spec.label || `Column ${++nextLabel}`,
        type: spec.type ?? "text",
      }
      change(all => {
        const next = [...all]
        next.splice(Math.max(0, atIndex), 0, created)
        return next
      })
      return created
    },
    removeColumn: id =>
      change(all =>
        all.length > 1 ? all.filter(column => column.id !== id) : all,
      ),
    renameColumn: (id, label) => patch(id, { label }),
    setColumnType: (id, type, options) => patch(id, { type, options }),
    moveColumn: (id, direction) =>
      change(all => {
        const from = all.findIndex(column => column.id === id)
        const to = from + direction
        const moved = all[from]
        if (!moved || !all[to]) return all
        const next = all.filter(column => column !== moved)
        next.splice(to, 0, moved)
        return next
      }),
    reorderColumns: ids =>
      change(all => {
        const place = ({ id }: GridColumnSpec) => {
          const index = ids.indexOf(id)
          return index < 0 ? ids.length : index
        }
        return [...all].sort((a, b) => place(a) - place(b))
      }),
  }
}
