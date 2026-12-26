<script lang="ts">
  /**
   * Columns people can change. Put it in `DataGrid`, around the toolbar and the
   * table; it also holds the "Rename column" dialog.
   *
   * @example
   * <DataGrid {grid}>
   *   <DataGridColumns {columns} columnTypes={types}>
   *     <DataGridToolbar><DataGridAddColumnButton /></DataGridToolbar>
   *     <DataTable>…</DataTable>
   *   </DataGridColumns>
   * </DataGrid>
   */
  import { setContext, untrack, type Snippet } from "svelte"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"
  import {
    dataGridColumnsKey,
    type DataGridColumnsContext,
    type GridColumnTypeOption,
  } from "../hooks/use-data-grid-columns.js"
  import type { ResolveCell } from "../hooks/use-grid-cell.js"
  import type { GridColumns } from "../hooks/use-grid-columns.svelte.js"
  import type { CellState, GridRow } from "../types/grid-cell.js"
  import GridColumnRename from "./grid-column-rename.svelte"

  let {
    columns: given,
    columnTypes = [],
    resolveCell,
    children,
  }: {
    /** What `useGridColumns()` gave you. */
    columns: GridColumns
    /** The kinds of column to pick from. Left out: no "Column type" menu. */
    columnTypes?: readonly GridColumnTypeOption[]
    /**
     * Checks the cells of a column again when its type changes. Left out: they
     * stay as they are until someone edits them.
     */
    resolveCell?: ResolveCell
    children?: Snippet
  } = $props()

  const { grid } = useDataGridContext()
  // As the grid itself: everything inside keeps the columns it started with.
  const columns = untrack(() => given)
  let renameTarget = $state.raw<string | null>(null)

  setContext<DataGridColumnsContext>(dataGridColumnsKey, {
    columns,
    get columnTypes() {
      return columnTypes
    },
    get renameTarget() {
      return renameTarget
    },
    set renameTarget(id) {
      renameTarget = id
    },
    changeColumnType(id, type) {
      const picked = columnTypes.find(option => option.value === type)
      columns.setColumnType(id, type, picked?.options)
    },
  })

  let before: Map<string, string> | undefined
  // Before the cells draw: a cell of the new kind would show the old verdict.
  $effect.pre(() => {
    const kinds = new Map(
      columns.columns.map(({ id, type, options = [] }) => [
        id,
        JSON.stringify([type, ...options]),
      ]),
    )
    const changed = [...kinds.keys()].filter(
      id => before?.has(id) && before.get(id) !== kinds.get(id),
    )
    before = kinds
    untrack(() => {
      if (changed.length && resolveCell) checkAgain(changed, resolveCell)
    })
  })

  function checkAgain(columnIds: string[], resolveCell: ResolveCell) {
    // Every undo step is checked too, and the steps share most of their rows.
    const checked = new WeakMap<GridRow, GridRow>()
    function check(row: GridRow) {
      const done = checked.get(row)
      if (done) return done
      const filled = columnIds.filter(id => row[id] !== undefined)
      const next = filled.length
        ? {
            ...row,
            ...Object.fromEntries(
              filled.map(id => [
                id,
                resolveCell(id, (row[id] as CellState<string>).raw),
              ]),
            ),
          }
        : row
      checked.set(row, next)
      return next
    }
    grid.updateRows(rows => rows.map(check), {
      history: false,
      reconcileRetypeHistory: true,
    })
  }
</script>

{@render children?.()}
<GridColumnRename />
