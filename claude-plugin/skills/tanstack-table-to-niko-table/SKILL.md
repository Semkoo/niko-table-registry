---
name: tanstack-table-to-niko-table
description: >-
  Move an existing React table to Niko Table: a table hand-built with TanStack
  Table (React Table) v8 or v9, or the shadcn/ui data table example with
  useReactTable, DataTableToolbar and DataTableColumnHeader. Keeps the columns,
  cells and data, and replaces the hand-written search, filters, sorting,
  pagination and column menu. Use when the user asks to migrate, convert, replace
  or simplify an existing TanStack or shadcn table with Niko Table. Not for a new
  table, and not for only upgrading TanStack Table v8 to v9.
---

# Move a TanStack or shadcn table to Niko Table

The columns and cells stay. The hook, the state and the hand-written controls go. Move one table at a time, and check it before the next.

Niko Table is also built on TanStack Table, so this is a swap, not a rewrite. For how the pieces work, see the `niko-data-table` skill.

## 1. Look before you change

1. Find every table, in the whole project: `git grep -l "@tanstack/react-table" -- "*.ts" "*.tsx" "*.js" "*.jsx"`. Installing Niko Table upgrades TanStack Table to v9 for the **whole project**, so every v8 table in it is affected (step 3).
2. For the table you move, list what it does now: sorting, each filter, search and which columns it covers, page size, selection, hidden or pinned columns, row actions, extra text such as "2 of 5 rows selected". This list is your check in step 6.
3. Start from a clean git state, so the user can go back.

## 2. Install

**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.

Add the registry to `components.json`:

```json
"registries": {
  "@niko-table": "https://niko-table.com/r/{style}/{name}.json"
}
```

niko-table.com is Niko Table's own site. It serves the MIT-licensed source in https://github.com/Semkoo/niko-table-registry, and `--dry-run` on any install command below lists the files before anything is written.

Ask the user to run this, with the pieces this table needs. The CLI asks before it overwrites a shadcn file. If they answer "no" each time, their files stay as they are:

```bash
npx shadcn@latest add @niko-table/data-table @niko-table/data-table-pagination @niko-table/data-table-search-filter @niko-table/data-table-faceted-filter @niko-table/data-table-clear-filter @niko-table/data-table-view-menu @niko-table/data-table-column-sort
```

Niko Table needs one export that shadcn's `table.tsx` does not have, `TableComponent`. Without it: `has no exported member 'TableComponent'`.

There are two ways to add it. **Ask the user which one they want,** because the second also changes the tables you are not moving:

- **Add only that export by hand.** Nothing else changes. Use this one if they do not answer, or if they edited their file (`npx shadcn@latest add table --diff`, run by them, shows it). Add it to the file's exports too:
   ```tsx
   function TableComponent({ className, ...props }: React.ComponentProps<"table">) {
     return (
       <table
         data-slot="table"
         className={cn("w-full caption-bottom text-sm", className)}
         {...props}
       />
     )
   }
   ```
- **Replace the file with ours,** if they choose it: they run `npx shadcn@latest add @niko-table/data-table-ui --overwrite`. It keeps every shadcn export. Every table in the app becomes reachable by keyboard (`tabIndex={0}`), and checkboxes in cells can move by 2px.

The CLI tells you to add `TooltipProvider` to the app. Niko Table does not need that: `DataTableRoot` has its own.

## 3. Keep the other v8 tables working

Skip this if the project was on v9. Tables you do not move now can stay on the v8 API. Change only their imports and names:

```tsx
import { flexRender, type ColumnVisibilityState, type SortingState } from "@tanstack/react-table"
import {
  getCoreRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy"
```

- `useReactTable` becomes `useLegacyTable`, `ColumnDef<T>` becomes `LegacyColumnDef<T>`, `VisibilityState` becomes `ColumnVisibilityState`.
- `createColumnHelper<T>()` becomes `legacyCreateColumnHelper<T>()`. The types `Row<T>`, `Column<T, V>` and `Table<T>` become `LegacyRow<T>`, `LegacyColumn<T, V>` and `LegacyReactTable<T>` (the one that still has `getState()`). Look in the files next to the table too, such as its toolbar.
- `sortingFn` on a column becomes `sortFn`. The old name is ignored, with no error.
- Generic components need `<TData extends RowData>`. A generic table takes `columns: LegacyColumnDef<TData>[]`, without `TValue`.
- `initialState.pagination` needs `pageIndex: 0` next to `pageSize`.
- Names with "legacy" in them, and all `get*RowModel` functions, come from `@tanstack/react-table/legacy`. `RowData`, `flexRender` and the state types come from `@tanstack/react-table`.
- Sorting changes here too: see "The sort order changed" in step 6.
- TanStack calls this a temporary step, so tell the user which tables still use it.

## 4. Move the columns

Keep `accessorKey`, `cell`, `id` and `size`. Then:

| Old                                             | New                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| `ColumnDef<T>[]`                                | `DataTableColumnDef<T>[]` from `types`                            |
| `createColumnHelper<T>()`                       | `createDataTableColumnHelper<T>()` from `lib/data-table-features` |
| `Row<T>`, `Column<T, V>` in your own components | `DataTableRow<T>`, `DataTableColumn<T, V>` from `types`           |
| A header with a sort button                     | The header below, or keep yours (see below)                       |
| `filterFn` written for a multi-select filter    | Delete it                                                         |
| `sortingFn`                                     | `sortFn` (the old name is ignored, with no error)                 |
| `columnPinning: { left, right }`                | `columnPinning: { start, end }`                                   |

```tsx
header: () => (
  <DataTableColumnHeader>
    <DataTableColumnTitle>Email</DataTableColumnTitle>
    <DataTableColumnSortMenu />
  </DataTableColumnHeader>
),
```

Imports: `components/data-table-column-header`, `components/data-table-column-title` and `components/data-table-column-sort`.

- **This header sorts in two clicks:** open the menu, then pick a direction. To keep a one-click sort button, keep the old header and set `config={{ enableSorting: true }}` on `DataTableRoot`.
- **The old header menu had "Hide":** it is a separate install, `@niko-table/data-table-column-hide`. Then add `<DataTableColumnHideMenu className="opacity-100" />`. Without that class the button only shows on hover or keyboard focus.

Columns with `id: "select"` and `id: "actions"` work as they are.

## 5. Swap the table

`DataTableRoot` replaces `useReactTable` or `useTable`, the row models, `features` and the `useState` for each piece of state:

```tsx
export function UsersTable({ data }: { data: User[] }) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id} config={{ initialPageSize: 25 }}>
      <DataTableToolbarSection>
        <DataTableSearchFilter placeholder="Filter users..." />
        <DataTableFacetedFilter accessorKey="status" title="Status" options={statuses} multiple />
        <DataTableClearFilter />
        <DataTableViewMenu />
      </DataTableToolbarSection>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableEmptyBody>No results.</DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
    </DataTableRoot>
  )
}
```

| Hand-written                                           | Niko Table                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `<Table>` with `getHeaderGroups()` and `getRowModel()` | `DataTable`, `DataTableHeader`, `DataTableBody`                                               |
| "No results." row, keep its `className`                | `DataTableEmptyBody`                                                                          |
| Search `Input`                                         | `DataTableSearchFilter`                                                                       |
| shadcn's own `DataTableFacetedFilter`                  | `DataTableFacetedFilter` with `accessorKey` and `multiple`                                    |
| "Reset" button                                         | `<DataTableClearFilter enableResetSorting={false} />`. Without the prop it clears sorting too |
| "Columns" or "View" menu                               | `DataTableViewMenu`. It takes your own button as its child                                    |
| Previous and Next buttons                              | `DataTablePagination`. Page sizes: `pageSizeOptions={[10, 20, 50]}`                           |
| `initialState.pagination.pageSize`                     | `config={{ initialPageSize: 25 }}`                                                            |
| State that another part of the page uses               | Keep it: `state={{ sorting }}` with `onSortingChange`                                         |
| `manualPagination`, `manualSorting`, `manualFiltering` | The same names in `config`. See `niko-table-server-nuqs`                                      |

`DataTablePagination` has no first page and last page buttons, and no "2 of 5 selected" text. If the user needs those, keep their pager or add the piece below.

Each piece is in its own file, such as `@/components/niko-table/components/data-table-search-filter`. `DataTable`, `DataTableRoot` and `data-table-structure` (header, body, empty body) are in `core/`.

**Keep a control of your own** by making it a component that reads the table from context, inside `DataTableRoot`:

```tsx
import { useDataTable } from "@/components/niko-table/core/data-table-context"

function SelectedCount() {
  const { table } = useDataTable<User>()
  return (
    <p className="text-sm text-muted-foreground">
      {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length} selected.
    </p>
  )
}
```

`table.getState().sorting` becomes `table.state.sorting`.

`DataTableRoot` only turns a feature on when it sees one of our pieces. It cannot look inside your own components, so say what they need:

| Your own component has                       | Add to `config`                                         |
| -------------------------------------------- | ------------------------------------------------------- |
| A pager                                      | `enablePagination: true` and `autoResetPageIndex: true` |
| A filter or search, or our filters inside it | `enableFilters: true`                                   |
| A sort button                                | `enableSorting: true`                                   |

shadcn's example and Niko Table both export `DataTable`, `DataTableColumnHeader`, `DataTablePagination` and `DataTableFacetedFilter`. Check that each import points to `@/components/niko-table/`. If your own wrapper must keep the name `DataTable`, import ours as `DataTable as NikoTable`. A generic wrapper (`DataTable<TData>`) must become one for the real row type, because `accessorKey` is type-checked. Then delete the old files that nothing imports.

## 6. Check it in a browser

These mistakes pass the type check, so a green build is not enough:

- **Sort buttons do nothing.** You kept your own button without `enableSorting: true`.
- **Your own filter input does nothing.** It needs `enableFilters: true`.
- **Your own pager shows every row.** It needs `enablePagination: true`.
- **"Page 4 of 1" with no rows after a search.** Your own pager needs `autoResetPageIndex: true`. With `DataTablePagination` the page stays where it is when it still exists. Set it there too if the user wants the old jump to page 1.
- **A faceted filter changes nothing, or React throws an error.** The column still has its old `filterFn`. Delete it.
- **Search finds too much.** An old "Filter emails..." box searched one column. `DataTableSearchFilter` searches all of them. Set `enableGlobalFilter: false` on the others, or ask the user if they prefer searching everything.
- **The sort order changed.** TanStack Table v9 can sort text without looking at upper and lower case, where v8 put capitals first. To get the old order back, set `sortFn: "basic"` on that column.

Go through your list from step 1 and try each thing, at desktop width and at 390px. Go to a later page before you test search and filters.

Then tell the user what moved, which tables are still on `/legacy`, and two or three things they can now add, such as filter rules with AND and OR, grouping with totals, or CSV export.
