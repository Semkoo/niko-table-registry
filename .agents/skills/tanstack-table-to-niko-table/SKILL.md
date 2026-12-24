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

1. Find every table: `grep -rln "@tanstack/react-table" src`. Installing Niko Table upgrades TanStack Table to v9 for the **whole project**, so every v8 table in it is affected (step 3).
2. For the table you move, list what it does now: sorting, each filter, search and which columns it covers, page size, selection, hidden or pinned columns, row actions, extra text such as "2 of 5 rows selected". This list is your check in step 6.
3. Start from a clean git state, so the user can go back.

## 2. Install

Add the registry to `components.json`:

```json
"registries": {
  "@niko-table": "https://niko-table.com/r/{style}/{name}.json"
}
```

Install the pieces this table needs. The CLI asks before it overwrites a shadcn file, and **stops halfway** if nobody answers. `yes n` answers "no" for all of them:

```bash
yes n | npx shadcn@latest add @niko-table/data-table @niko-table/data-table-pagination @niko-table/data-table-search-filter @niko-table/data-table-faceted-filter @niko-table/data-table-clear-filter @niko-table/data-table-view-menu @niko-table/data-table-column-sort
```

Niko Table needs one export that shadcn's `table.tsx` does not have, `TableComponent`. Without it: `has no exported member 'TableComponent'`.

- **The user never edited `components/ui/table.tsx`:** `npx shadcn@latest add @niko-table/data-table-ui --overwrite`. It keeps every shadcn export.
- **They edited it:** add `TableComponent` by hand: https://niko-table.com/getting-started/installation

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
- All `get*RowModel` functions come from `/legacy`.
- TanStack calls this a temporary step, so tell the user which tables still use it.

## 4. Move the columns

Keep `accessorKey`, `cell`, `id` and `size`. Then:

| Old                                             | New                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| `ColumnDef<T>[]`                                | `DataTableColumnDef<T>[]` from `types`                            |
| `createColumnHelper<T>()`                       | `createDataTableColumnHelper<T>()` from `lib/data-table-features` |
| `Row<T>`, `Column<T, V>` in your own components | `DataTableRow<T>`, `DataTableColumn<T, V>` from `types`           |
| A header with a sort button                     | The header below                                                  |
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

| Hand-written                                           | Niko Table                                                 |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `<Table>` with `getHeaderGroups()` and `getRowModel()` | `DataTable`, `DataTableHeader`, `DataTableBody`            |
| "No results." row                                      | `DataTableEmptyBody`                                       |
| Search `Input`                                         | `DataTableSearchFilter`                                    |
| shadcn's own `DataTableFacetedFilter`                  | `DataTableFacetedFilter` with `accessorKey` and `multiple` |
| "Reset" button                                         | `DataTableClearFilter`                                     |
| "Columns" or "View" menu                               | `DataTableViewMenu`                                        |
| Previous and Next buttons                              | `DataTablePagination`                                      |
| `initialState.pagination.pageSize`                     | `config={{ initialPageSize: 25 }}`                         |
| State that another part of the page uses               | Keep it: `state={{ sorting }}` with `onSortingChange`      |
| `manualPagination`, `manualSorting`, `manualFiltering` | The same names in `config`. See `niko-table-server-nuqs`   |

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

shadcn's example and Niko Table both export `DataTable`, `DataTableColumnHeader`, `DataTablePagination` and `DataTableFacetedFilter`. Check that each import points to `@/components/niko-table/`. Then delete the old files that nothing imports.

## 6. Check it in a browser

These four mistakes pass the type check, so a green build is not enough:

- **Sort buttons do nothing.** You kept your own header button. Use `DataTableColumnSortMenu`, or pass `config={{ enableSorting: true }}`.
- **A faceted filter changes nothing, or React throws an error.** The column still has its old `filterFn`. Delete it.
- **Your own filter input does nothing.** Pass `config={{ enableFilters: true }}`.
- **Search finds too much.** An old "Filter emails..." box searched one column. `DataTableSearchFilter` searches all of them. Set `enableGlobalFilter: false` on the others, or ask the user if they prefer searching everything.

Go through your list from step 1 and try each thing, at desktop width and at 390px. One change comes from TanStack Table v9, not from a mistake: sorting text can ignore upper and lower case, so the order may differ a little from v8.

Then tell the user what moved, which tables are still on `/legacy`, and two or three things they can now add, such as filter rules with AND and OR, grouping with totals, or CSV export.
