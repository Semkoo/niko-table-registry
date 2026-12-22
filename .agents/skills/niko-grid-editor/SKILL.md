---
name: niko-grid-editor
description: >-
  Build an editable spreadsheet-style grid with Niko Grid. Use for useDataGrid,
  DataGrid, typed cell editors (GridTextCell, GridNumberCell, GridDateCell,
  GridSelectCell, GridComboboxCell, GridCheckboxCell), cell validation and
  CellState, clipboard, fill handle, undo and redo, saving edits with
  useGridChanges, and server-backed grids that stream rows on scroll. For
  read-only tables use niko-table-setup.
---

# Niko Grid: editable data grid

Install, imports and base choice are in the `niko-table-setup` skill. Install `@niko-table/data-table @niko-table/data-table-grid`, plus `@niko-table/data-table-grid-changes` for persistence.

Editable spreadsheet-style grid built on the same `DataTableRoot` / virtualized body. Do **not** invent a separate widget API.

```
DataTableRoot data={grid.rows} getRowId={(r) => r.id}
  → DataGrid grid={grid}
      → opt-in: DataGridClipboard, DataGridFillHandle, DataGridMove, …
      → DataTable → VirtualizedHeader + VirtualizedBody (fixed height)
```

- **Engine:** `useDataGrid({ columnIds, createEmptyRow, initialRows? })` — uncontrolled rows, focus/selection by `{ rowId, columnId }`, undo/redo.
- **Cells:** Wrap editors in `<DataGridCell row={…} columnId={…}>`. Use `GridTextCell`, `GridNumberCell`, `GridCheckboxCell`, `GridDateCell`, `GridSelectCell` / `GridComboboxCell`. Validity comes from your `resolve` → `CellState`.
- **Opt-in features:** Mount as children of `<DataGrid>` only — unmounted = tree-shaken.
- **Persistence:** Separate install `@niko-table/data-table-grid-changes` → `useGridChanges(grid, { initialRows })`.
- **Server-side grid:** no pagination — stream rows on scroll via `DataTableVirtualizedBody`'s `onNearEnd` + `prefetchThreshold`. Load each chunk with `grid.updateRows(() => rows, { history: false })` + `changes.reset(rows)`, merging around `changes.dirtyRowIds` so unsaved edits survive (a dirty id missing from the grid is an unsaved delete: leave it out; spread kept dirty rows, `{ ...local }`, so the tracker recounts after `reset`). Save via `changes.getChangeSet()` → POST `{ created, updated, deleted }` → `changes.reconcile({ succeededIds, failedIds, sent })` (pass the change set you saved as `sent`, so a cell edited while the save was in flight stays dirty); failed rows stay dirty (highlight with `failedRowIds`). Raise `useDataGrid`'s `maxRows` (default 200) above the expected loaded count. See Server-Side Grid example.
- **Docs:** https://niko-table.com/data-grid/introduction · https://niko-table.com/examples/basic-grid

- **Validation:** validity comes from your `resolve` returning a `CellState`.
- **Layout:** mount `<DataTableColumnResize />` inside the grid so columns flex-fill, and pass `className="space-y-2 outline-none"` to `<DataGrid>`.
- **Height:** the virtualized body needs a fixed height.
