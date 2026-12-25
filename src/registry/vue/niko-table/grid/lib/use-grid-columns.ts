/**
 * Columns people can add, rename, move and remove. Only for a grid that lets
 * them: with fixed columns, hand `useDataGrid` a list of ids.
 */
import { computed, reactive, shallowRef } from "vue"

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

export interface GridColumns {
  /** The columns in order. Make the table's columns from these. */
  readonly columns: readonly GridColumnSpec[]
  /** Their ids, for `useDataGrid({ columnIds: () => columns.columnIds })`. */
  readonly columnIds: string[]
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
  const columns = shallowRef(
    initialColumns.filter(
      ({ id }, i) =>
        id !== RESERVED_ID && initialColumns.findIndex(c => c.id === id) === i,
    ),
  )
  let nextId = 0
  let nextLabel = initialColumns.length

  function freeId(wanted?: string) {
    const isTaken = (id: string) =>
      id === RESERVED_ID || columns.value.some(column => column.id === id)
    let id = wanted
    while (!id || isTaken(id)) id = makeColumnId?.() ?? `newcol_${nextId++}`
    return id
  }

  const change = (id: string, patch: Partial<GridColumnSpec>) => {
    columns.value = columns.value.map(column =>
      column.id === id ? { ...column, ...patch } : column,
    )
  }

  const api = reactive({
    columns,
    columnIds: computed(() => columns.value.map(column => column.id)),
    addColumn(spec: Partial<GridColumnSpec> = {}, atIndex = Infinity) {
      const created: GridColumnSpec = {
        ...spec,
        id: freeId(spec.id),
        label: spec.label || `Column ${++nextLabel}`,
        type: spec.type ?? "text",
      }
      const next = [...columns.value]
      next.splice(Math.max(0, atIndex), 0, created)
      columns.value = next
      return created
    },
    removeColumn(id: string) {
      if (columns.value.length > 1) {
        columns.value = columns.value.filter(column => column.id !== id)
      }
    },
    renameColumn: (id: string, label: string) => change(id, { label }),
    setColumnType: (id: string, type: string, options?: readonly string[]) =>
      change(id, { type, options }),
    moveColumn(id: string, direction: -1 | 1) {
      const from = columns.value.findIndex(column => column.id === id)
      const to = from + direction
      const moved = columns.value[from]
      if (!moved || !columns.value[to]) return
      const next = columns.value.filter(column => column !== moved)
      next.splice(to, 0, moved)
      columns.value = next
    },
    reorderColumns(ids: readonly string[]) {
      const place = ({ id }: GridColumnSpec) => {
        const index = ids.indexOf(id)
        return index < 0 ? ids.length : index
      }
      columns.value = [...columns.value].sort((a, b) => place(a) - place(b))
    },
  })
  return api
}
