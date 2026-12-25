<script setup lang="ts">
/**
 * Columns people can change. Put it in `DataGrid`, around the toolbar and the
 * table; it also holds the "Rename column" dialog.
 *
 * @example
 * <DataGrid :grid="grid">
 *   <DataGridColumns :columns="columns" :column-types="types">
 *     <DataGridToolbar><DataGridAddColumnButton /></DataGridToolbar>
 *     <DataTable>…</DataTable>
 *   </DataGridColumns>
 * </DataGrid>
 */
import { computed, provide, shallowRef, watch } from "vue"
import { useDataGridContext } from "../lib/use-data-grid-context"
import {
  dataGridColumnsKey,
  type GridColumnTypeOption,
} from "../lib/use-data-grid-columns"
import type { ResolveCell } from "../lib/use-grid-cell"
import type { GridColumns } from "../lib/use-grid-columns"
import type { CellState, GridRow } from "../types/grid-cell"
import GridColumnRename from "./GridColumnRename.vue"

const props = withDefaults(
  defineProps<{
    /** What `useGridColumns()` gave you. */
    columns: GridColumns
    /** The kinds of column to pick from. Left out: no "Column type" menu. */
    columnTypes?: readonly GridColumnTypeOption[]
    /**
     * Checks the cells of a column again when its type changes. Left out: they
     * stay as they are until someone edits them.
     */
    resolveCell?: ResolveCell
  }>(),
  { columnTypes: () => [], resolveCell: undefined },
)

const { grid } = useDataGridContext()
const renameTarget = shallowRef<string | null>(null)

provide(dataGridColumnsKey, {
  columns: props.columns,
  columnTypes: computed(() => props.columnTypes),
  renameTarget,
  changeColumnType(id, type) {
    const picked = props.columnTypes.find(option => option.value === type)
    props.columns.setColumnType(id, type, picked?.options)
  },
})

const kindOf = () =>
  new Map(
    props.columns.columns.map(({ id, type, options = [] }) => [
      id,
      JSON.stringify([type, ...options]),
    ]),
  )
watch(kindOf, (kinds, before) => {
  const changed = [...kinds.keys()].filter(
    id => before.has(id) && before.get(id) !== kinds.get(id),
  )
  if (changed.length && props.resolveCell) {
    checkAgain(changed, props.resolveCell)
  }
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

<template>
  <slot />
  <GridColumnRename />
</template>
