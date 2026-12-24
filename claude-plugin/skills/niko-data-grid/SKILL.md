---
name: niko-data-grid
description: >-
  Build an editable data grid, like a spreadsheet, for React and shadcn/ui with
  Niko Grid. Use for useDataGrid,
  DataGrid, typed cell editors (GridTextCell, GridNumberCell, GridDateCell,
  GridSelectCell, GridComboboxCell, GridCheckboxCell), cell validation and
  CellState, clipboard, fill handle, undo and redo, saving edits with
  useGridChanges, and server-backed grids that stream rows on scroll. For
  read-only tables use niko-data-table.
---

# Niko Grid: editable data grid

A spreadsheet-style grid on top of `DataTableRoot` and the virtualized body. Imports, base choice and updating an old copy are in the `niko-data-table` skill. Is a big grid slow? Check first that the copy is up to date.

**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.

Ask the user to run `npx shadcn@latest add @niko-table/data-table @niko-table/data-table-grid`, plus `@niko-table/data-table-grid-changes` to save edits. The registry has to be in `components.json` first: see "Installation" in `niko-data-table`.

```
DataTableRoot data={grid.rows} getRowId={r => r.id}
  → DataGrid grid={grid} className="space-y-2 outline-none"
      → DataTableColumnResize        (columns fill the width)
      → DataGridClipboard, DataGridFillHandle, DataGridMove, …   (only what you use)
      → DataTable maxHeight={360}    (a height is required)
          → DataTableVirtualizedHeader + DataTableVirtualizedBody
```

- **Engine:** `useDataGrid({ columnIds, createEmptyRow, initialRows? })` holds the rows, focus, selection and undo. Cells are found by `{ rowId, columnId }`.
- **Features:** nest them in `<DataGrid>`. A feature you do not nest stays out of the bundle.
- **Start from:** `references/basic-grid.md`

## Cells and validation

- Wrap each editor in `DataGridCell`. Editors: `GridTextCell`, `GridNumberCell`, `GridDateCell`, `GridSelectCell`, `GridComboboxCell`, `GridCheckboxCell`.
- Write one `resolveCell(columnId, raw)` that returns a `CellState`: `{ raw, value, status, error? }`, with status `valid`, `invalid` or `empty`.
- Pass it to text and number cells as `resolve`, and to `DataGridClipboard` as `resolveCell`. Pasting is off without it.
- `required` on `DataGridCell` tells screen readers the cell needs a value. It does not validate: do that in `resolveCell`.
- `isDateDisabled` on `GridDateCell` turns days off in the calendar only. Check pasted dates in `resolveCell`.

```tsx
const isOutOfSeason = (day: string) => day < "2026-06-01" || day > "2026-08-31"

function resolveCell(columnId: string, raw: string): CellState<string> {
  if (raw === "") return { raw, value: null, status: "empty" }
  if (columnId === "day" && isOutOfSeason(raw))
    return { raw, value: null, status: "invalid", error: "Pick a day from June to August" }
  return { raw, value: raw, status: "valid" }
}

// The column's cell:
cell: ctx => (
  <DataGridCell row={ctx.row.original} columnId="day" required>
    {(p: CellEditorProps) => (
      <GridDateCell
        {...p}
        isDateDisabled={date => date < new Date(2026, 5, 1) || date > new Date(2026, 7, 31)}
      />
    )}
  </DataGridCell>
),
```

More: `references/validation-grid.md`

## Saving edits

1. `const changes = useGridChanges(grid, { initialRows })` tracks what changed.
2. Send `const sent = changes.getChangeSet()` to your server: `{ created, updated, deleted }`.
3. Call `changes.reconcile({ succeededIds, failedIds, sent })`. Passing `sent` keeps a cell that was edited during the save marked as unsaved.
4. Failed rows stay unsaved. Highlight them with `changes.failedRowIds`.

More: `references/persistence-grid.md`

## Server-side grid

- A grid does not paginate. Load rows on scroll with `onNearEnd` and `prefetchThreshold` on `DataTableVirtualizedBody`.
- Raise `maxRows` in `useDataGrid` (default 200) above the number of rows you expect to load.
- For each chunk, in this order: copy `changes.dirtyRowIds`, call `changes.reset(serverRows)`, then `grid.updateRows(prev => merged, { history: false })`.
- `merged` keeps unsaved edits. For each id you copied, use the row from `prev` as a new object, `{ ...local }`. Leave out an id that is no longer in `prev`: it is an unsaved delete. Add unsaved new rows at the end.
- Copy the merge code from `references/server-side-grid.md`
