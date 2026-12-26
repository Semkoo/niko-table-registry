---
name: niko-table-svelte
description: >-
  Build a Svelte 5 or SvelteKit data table, or an editable data grid like a
  spreadsheet, with Niko Table for shadcn-svelte and TanStack Table
  (@tanstack/svelte-table). Use in any project with .svelte files that needs a
  table: installing with the shadcn-svelte CLI, DataTableRoot, cell and header
  snippets, search, faceted and advanced filters, sorting, pagination, row
  selection, row menus, drag and drop, trees, groups, long lists, server data,
  URL state, useDataGrid, and moving an existing Svelte table to Niko Table.
  The other Niko Table skills are for React or Vue.
---

# Niko Table for Svelte

- **Only for Svelte.** Docs: https://niko-table.com/svelte. A page without `/svelte` is for React or Vue: its code does not work here. Do not translate it, open the same page under `/svelte`.
- Build tables from small nested pieces inside `DataTableRoot`. Each piece finds the table by itself.
- Import every piece from its own file. The file has the component's name in kebab-case: `DataTableRoot` is in `core/data-table-root.svelte`. There are no `index` files.
- Draw cells and headers in snippets of `DataTableRoot`. Your own UI goes in a snippet or as children, never in a prop as text or HTML.
- Write Svelte 5: `$state`, `$derived`, `$props()`, `bind:` and `on…` props. No stores, no `on:click`, no `<slot>`.
- Most features turn on when you nest their piece (`DataTablePagination` turns on paging).
- Folders: `DataTableRoot`, `DataTable`, `DataTableHeader`, the bodies, `DataTableEmptyBody`, `DataTableSkeleton`, `DataTableLoading`, `DataTableLoadingMore`, `DataTableGroupedRowCells` and `DataTableErrorBoundary` are in `core/`. Every other `DataTable*` and `RowMenu*` piece is in `components/`, hooks in `hooks/`, plain functions in `lib/`. The grid has its own `grid/core/`, `grid/components/`, `grid/cells/`, `grid/hooks/` and `grid/types/`.
- `#lib` or `$lib`? Write what the project uses. Older projects use `$lib`.
- Do not guess a prop. Read the file in `src/lib/components/niko-table`, or its docs page.
- The Svelte version is experimental: its parts may still change. Tell the user once.
- If the project already uses another table library, stay with it, unless the user asks to move.

## Minimal table

```svelte
<script lang="ts">
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  type User = { id: string; name: string; email: string }

  let { users, isLoading = false }: { users: User[]; isLoading?: boolean } =
    $props()

  const columns: DataTableColumns<User> = [
    { accessorKey: "name", meta: { label: "Name" } },
    { accessorKey: "email", meta: { label: "Email" } },
  ]
</script>

<DataTableRoot data={users} {columns} {isLoading}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet nameCell({ row })}
    <span class="font-medium">{row.original.name}</span>
  {/snippet}

  <DataTableToolbarSection>
    <DataTableSearchFilter placeholder="Search users..." />
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableSkeleton />
      <DataTableEmptyBody>
        <DataTableEmptyMessage>No users yet</DataTableEmptyMessage>
        <DataTableEmptyFilteredMessage>No matches</DataTableEmptyFilteredMessage>
      </DataTableEmptyBody>
    </DataTableBody>
  </DataTable>
  <DataTablePagination />
</DataTableRoot>
```

It needs the items `data-table`, `data-table-search-filter`, `data-table-column-sort` and `data-table-pagination`.

## Installation

1. The project needs Svelte 5, shadcn-svelte, Tailwind CSS 4 and TypeScript.
2. Install the table and only the pieces you use, in one command. The CLI takes full addresses, so there is nothing to set up. Mind the `r-svelte`: the addresses in the React and Vue docs install other files. Use `shadcn-svelte`, never `shadcn`.

   ```bash
   npx shadcn-svelte@latest add -y -o https://niko-table.com/r-svelte/data-table.json https://niko-table.com/r-svelte/data-table-pagination.json
   ```

   niko-table.com is Niko Table's own site. It serves the MIT-licensed source in https://github.com/Semkoo/niko-table-registry.

3. **Know the two flags before you run it:**
   - `-y` skips the first question only. If a file is already there, such as the project's `button`, the CLI still asks. Without a terminal to answer in, it stops and installs nothing.
   - `-o` replaces every file that the items bring, also the project's own shadcn-svelte components. So ask the user first and commit. Afterwards read `git diff src/lib/components/ui`, and `git restore` each component they had changed.
   - There is no dry run. To see an item's files first, open its address.
4. All names: https://niko-table.com/svelte/getting-started/components

**Update an old copy:** the files are the user's own and never update by themselves. Ask first, commit, run the same command with every item they use, and put their own edits back from `git diff`. Steps: https://niko-table.com/svelte/getting-started/installation#update-to-the-latest-version

## Columns and snippets

- Type columns as `DataTableColumns<T>`. `row.original` in a snippet then has your type.
- `[id]Cell` draws a column's cells, `[id]Header` its header, and `header` every other header: `{#snippet priceCell({ row })}`.
- `accessorKey: "user.city"` has the id `user_city`, so its snippet is `user_cityCell`. Give a key with a dash an `id` without one.
- Put an `{#if}` inside a snippet, not around it.
- A column with only an `id`, such as `{ id: "actions" }`, holds buttons.
- `enableGlobalFilter: false` keeps a column out of the search, `enableColumnFilter: false` out of filters and search.
- `meta` sets up the filters:
  - `label`, `placeholder`, `unit` (such as `"$"`) and `description`.
  - `variant`: `text`, `number`, `range`, `date`, `dateRange`, `select`, `multiSelect` or `boolean`.
  - `options`: your own `{ label, value }[]`. Without them, options come from the rows. With `mergeStrategy: "augment"`, yours get counts.

More: https://niko-table.com/svelte/niko-table/overview/core#cells-and-headers

## Filters

In `DataTableToolbarSection`:

- `<DataTableSearchFilter />`: one search box for all columns.
- `<DataTableFacetedFilter accessorKey="brand" multiple />`: pick from a column's values.
- `<DataTableSliderFilter accessorKey="price" />` needs `meta.variant: "range"`, and `<DataTableDateFilter accessorKey="day" multiple />` needs `"dateRange"`.
- `<DataTableFilterMenu />`: people build rules with "and" and "or". `<DataTableInlineFilter />` shows the rules as chips.
- `<DataTableSortMenu />`, `<DataTableViewMenu />` and `<DataTableClearFilter />`.

In a header, inside `DataTableColumnHeader`: `DataTableColumnFacetedFilterMenu`, `DataTableColumnSliderFilterMenu` and `DataTableColumnDateFilterMenu`. "And" goes before "or", as in SQL.

## State

- **Own it:** `bind:sorting`, `bind:pagination`, `bind:columnFilters`, `bind:globalFilter`, `bind:rowSelection`, `bind:expanded`, `bind:grouping`, `bind:columnOrder`, `bind:columnVisibility`, `bind:columnPinning` and `bind:columnSizing`. Types such as `SortingState` come from `@tanstack/svelte-table`, and `GlobalFilter` from `types.js`.
- **Only listen:** `onSortingChange={value => save(value)}`. It gets the new value, never an updater function as in React.
- **Only set the start:** `initialState={{ sorting: [{ id: "name", desc: false }] }}`.
- **Clear it** with `[]`, `{}` or `""`, not with `undefined`.
- **Page buttons of your own** in place of `DataTablePagination` need `config={{ enablePagination: true }}`.
- **In your own components:** `const { table } = useDataTable()` from `hooks/use-data-table.svelte.js`. Read what changes in the markup or a `$derived`, never once in the script. Call methods on their object: `column.getIsSorted()`.

**Change the rows:**

- `rows.push(row)` and `rows[0] = { ...rows[0], price: 5 }` work on a `$state` array.
- `rows[0].price = 5` is not enough: sorting may keep the old value. Replace the row.
- For thousands of rows use `$state.raw`, and set a new array: `rows = [...rows, ...next]`.

## Row actions

Write each action as its own small component. Put them together once in a snippet, and show it behind the "…" button and on right-click.

```svelte
<!-- edit-user-item.svelte -->
<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { User } from "./users.js"

  let { onSelect }: { onSelect: (user: User) => void } = $props()

  const user = useDataTableRow<User>()
</script>

<RowMenuItem onSelect={() => onSelect(user.current)}>Edit</RowMenuItem>
```

Then, in the table's component:

```svelte
<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import EditUserItem from "./edit-user-item.svelte"
  import RemoveUserItem from "./remove-user-item.svelte"
  import type { User } from "./users.js"

  let {
    users,
    canRemove,
    onEdit,
    onRemove,
  }: {
    users: User[]
    canRemove: boolean
    onEdit: (user: User) => void
    onRemove: (user: User) => void
  } = $props()

  const columns: DataTableColumns<User> = [
    { accessorKey: "name", header: "Name" },
    { id: "actions", size: 48 },
  ]
</script>

{#snippet rowMenu()}
  <EditUserItem onSelect={onEdit} />
  {#if canRemove}<RemoveUserItem onSelect={onRemove} />{/if}
{/snippet}

<DataTableRoot data={users} {columns}>
  {#snippet actionsHeader()}<span class="sr-only">Actions</span>{/snippet}
  {#snippet actionsCell({ row })}
    <DropdownMenu>
      <DropdownMenuTrigger>
        {#snippet child({ props })}
          <Button
            {...props}
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${row.original.name}`}
          >
            <Ellipsis />
          </Button>
        {/snippet}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DataTableRowMenuScope row={row.original} surface="dropdown">
          {@render rowMenu()}
        </DataTableRowMenuScope>
      </DropdownMenuContent>
    </DropdownMenu>
  {/snippet}

  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableRowContextMenuSlot>
        {@render rowMenu()}
      </DataTableRowContextMenuSlot>
    </DataTableBody>
  </DataTable>
</DataTableRoot>
```

Leave an action out with `{#if}`. Read `user.current` where you use it, not once in the script. Full example: https://niko-table.com/svelte/examples/row-context-menu-table

**A click on the whole row:** `<DataTableBody onRowClick={(user: User) => open(user)} />`. Write the type: the body does not know it. A keyboard cannot click a row, so add a button too.

## Selection, open rows, trees and groups

- **Row selection:** a column `{ id: "select", size: 40 }`, and your shadcn-svelte `Checkbox` in its snippets. Example: https://niko-table.com/svelte/examples/row-selection-table

  ```svelte
  {#snippet selectHeader({ table })}
    <Checkbox
      bind:checked={
        () => table.getIsAllPageRowsSelected(),
        checked => table.toggleAllPageRowsSelected(checked)
      }
      bind:indeterminate={
        () => table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected(),
        () => {}
      }
      aria-label="Select all"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <Checkbox
      bind:checked={() => row.getIsSelected(), checked => row.toggleSelected(checked)}
      aria-label={`Select ${row.original.name}`}
    />
  {/snippet}
  ```

  `onRowSelection` gives the selected rows, `bind:rowSelection` their ids. Your buttons go in `<DataTableSelectionBar selectedCount={selected.length} onClear={() => (rowSelection = {})}>`. After you delete rows, clear their ids too. With pages from a server, `onRowSelection` only has rows of the loaded page: count and act on the ids instead.

- **Rows that open:** the `expandedRow` snippet, which gets `{ row }`, and a column `{ id: "expand" }` with a button that calls `row.toggleExpanded()`. https://niko-table.com/svelte/examples/row-expansion-table
- **Tree** (rows inside rows): `getSubRows={row => row.subRows}` and `config={{ enableExpanding: true }}`. https://niko-table.com/svelte/examples/tree-table
- **Groups** (flat rows): nest `<DataTableGroupedRows />` in the body and set `grouping`. Totals: `aggregationFn` on the column, drawn in the `[id]Aggregated` snippet. https://niko-table.com/svelte/examples/grouping-table
- **Side panel:** `DataTableAside`. https://niko-table.com/svelte/examples/aside-table

## Drag and drop

The header and body stay the same, only a provider goes around `DataTable`:

- **Rows:** `<DataTableRowDndProvider bind:data={tasks}>`, the same array as the root's `data`, and `<DataTableRowDragHandle />` in a cell. Save in `onReorder`. **Do not combine it with sorting or filters:** both set the order of the rows. Each row needs an `id`.
- **Columns:** `<DataTableColumnDndProvider>`. The order is `bind:columnOrder`. Goes with everything.

Guides: https://niko-table.com/svelte/examples/row-dnd-table and https://niko-table.com/svelte/examples/column-dnd-table

## Long lists

- Swap the body: `DataTableVirtualizedBody` from the item `data-table-virtualized`, with the usual `DataTableHeader`.
- **It needs a height:** `<DataTable height={600}>`. Without one, every row is drawn.
- Say how tall a row is with `estimateSize={52}`. Add `fixedRowHeight` when all rows are exactly that tall, but not with rows that open, groups or text that wraps.
- Keep the rows in `$state.raw`, and set a new array to change them.
- Load more with `onNearEnd={loadMore}`. On `DataTableBody` it is `onScrolledBottom`, which needs a height too. Both can come many times: return at once while a page is loading. Leave out `DataTablePagination`.

Tables that only need a few features can be smaller: delete groups from `features` in `lib/data-table-features.ts`, and keep `coreFeatures`. https://niko-table.com/svelte/niko-table/overview/config#make-your-bundle-smaller

## Data from a server

When the server sorts, filters or pages, say so in `config`. Without it, the table does the same work again on the one page it has, and shows wrong rows.

```svelte
<script lang="ts">
  import type { ColumnFiltersState, SortingState } from "@tanstack/svelte-table"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import type { DataTableColumns, GlobalFilter } from "#lib/components/niko-table/types.js"
  import { fetchProducts, type Product } from "./products-api.js"
  import { useLatest } from "./use-latest.svelte.js"

  const columns: DataTableColumns<Product> = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "price", header: "Price" },
  ]

  let pagination = $state.raw({ pageIndex: 0, pageSize: 10 })
  let sorting = $state.raw<SortingState>([])
  let columnFilters = $state.raw<ColumnFiltersState>([])
  let globalFilter = $state.raw<GlobalFilter>("")

  const query = $derived({
    page: pagination.pageIndex,
    pageSize: pagination.pageSize,
    sorting,
    search: globalFilter,
    columnFilters,
  })
  const answer = useLatest(() => query, fetchProducts)
  // Before the first answer, the page people are on has to exist.
  const pageCount = $derived(
    answer.data
      ? Math.max(1, Math.ceil(answer.data.total / pagination.pageSize))
      : pagination.pageIndex + 1,
  )

  function toFirstPage() {
    pagination = { ...pagination, pageIndex: 0 }
  }
</script>

{#if answer.error}<p role="alert">{answer.error}</p>{/if}

<DataTableRoot
  bind:pagination
  bind:sorting
  bind:columnFilters
  bind:globalFilter
  onSortingChange={toFirstPage}
  onColumnFiltersChange={toFirstPage}
  onGlobalFilterChange={toFirstPage}
  data={answer.data?.data ?? []}
  {columns}
  isLoading={!answer.data && answer.isFetching}
  config={{
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount,
  }}
>
  <DataTableSearchFilter isSearching={answer.isFetching} />
  <DataTable>
    <DataTableHeader />
    <DataTableBody><DataTableSkeleton /></DataTableBody>
  </DataTable>
  <DataTablePagination totalCount={answer.data?.total} isFetching={answer.isFetching} />
</DataTableRoot>
```

- **Go back to page 0** in the callbacks, not in an `$effect`: an effect runs later, so the server is asked twice.
- **Never show an old answer.** Copy `use-latest.svelte.ts` from the guide: it stops the last request. Do not take `answer` apart (`const { data } = answer`): it would never change.
- **Some rules arrive in `globalFilter`,** as `{ filters, joinOperator, search? }`: all of the filter menu's rules, once one has an "or" or two are on the same column. Follow each rule's own `joinOperator`: "and" goes before "or", and the first rule's is ignored. Reading them all as "or" gives wrong rows. `getSearchText()` from `lib/data-table.js` always gives the search text.
- **Faceted filters send a rule,** `{ operator: "in", value: [...] }`, as the filter menu does. Sliders and dates send plain values.
- **Check on the server:** sort and filter only by columns you list, limit the page size, and check that this person may see the rows. In SvelteKit, check it in `+page.server.ts` or `+server.ts` itself: a check in a layout is not enough.
- **Faceted options** come from the server too: `meta.options` with a `count`, and `autoOptions: false`.

Guide: https://niko-table.com/svelte/examples/server-side-table. With Drizzle ORM: https://niko-table.com/svelte/examples/drizzle-orm

**State in the address:** nuqs is React only. Copy `use-url-query.svelte.ts` and `use-url-table-state.svelte.ts`: https://niko-table.com/svelte/examples/advanced-url-table. In SvelteKit, take the guide's own `useUrlQuery` in place of the first, and get the rows in `load`: https://niko-table.com/svelte/examples/server-side-url-table#with-sveltekit

**SvelteKit's first HTML:** the pieces in `DataTableRoot` run twice on the server, so their scripts must do nothing that may happen only once. A piece inside a cell, or after one that uses `await`, is not seen there: name its feature in `config`, such as `enablePagination: true`.

## Niko Grid: cells people edit

Install `data-table`, `data-table-virtualized` and `data-table-grid`, plus `data-table-grid-changes` to save edits.

```svelte
<script lang="ts">
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { CellState, GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  const resolveCell = (_columnId: string, raw: string): CellState<string> => ({
    raw,
    value: raw || null,
    status: raw ? "valid" : "empty",
  })

  const grid = useDataGrid<GridRow>({
    columnIds: ["task"],
    createEmptyRow: id => ({ id }),
    initialRows: [{ id: "1", task: resolveCell("task", "Ship it") }],
  })

  const columns: DataTableColumns<GridRow> = [
    {
      id: "task",
      accessorFn: row => (row.task as CellState<string> | undefined)?.raw ?? "",
      header: "Task",
    },
  ]
</script>

<DataTableRoot data={grid.rows} {columns}>
  {#snippet taskCell({ row })}
    <DataGridCell row={row.original} columnId="task">
      <GridTextCell {resolveCell} />
    </DataGridCell>
  {/snippet}

  <DataGrid {grid}>
    <DataGridClipboard {resolveCell} />
    <DataTable maxHeight={360}>
      <DataTableHeader />
      <DataTableVirtualizedBody
        estimateSize={37}
        fixedRowHeight
        cellClass={() => "border-r p-0 last:border-r-0"}
      />
    </DataTable>
  </DataGrid>
</DataTableRoot>
```

- **Read values off `grid`** (`grid.rows`, `grid.canUndo`). `const { rows } = grid` never changes.
- **Cells:** `GridTextCell`, `GridNumberCell`, `GridDateCell`, `GridSelectCell`, `GridComboboxCell` and `GridCheckboxCell`, each in a `DataGridCell`. One of your own calls `useGridCell()`: https://niko-table.com/svelte/examples/cell-types-grid
- **Checks:** one `resolveCell(columnId, raw)` returns `{ raw, value, status, error? }`, with status `valid`, `invalid` or `empty`. Both `raw` and `value` are text, also for a number: make it a number when you save. Give it to `GridTextCell` and `GridNumberCell` (the others do not take it) **and** to `DataGridClipboard`, so pasted text is checked too. `required` on `DataGridCell` is for screen readers and checks nothing.
- **Money:** `<GridNumberCell {resolveCell} format={raw => usd.format(Number(raw))} />`. **Dates** are `YYYY-MM-DD`. **Lists** need `options` and `placeholder`: a pick saves the label as `raw` and the option's value as `value`, so `resolveCell` must do the same for pasted text and the first rows.
- **Pieces of the grid** go inside `DataGrid`: `DataGridUndo`, `DataGridRedo`, `DataGridAddRows`, `DataGridFillHandle`, `DataGridMove`, `DataGridRowReorder`, `DataGridStatusBar`. Search and filters go anywhere in `DataTableRoot`.
- **Rows:** a grid does not grow past 200 unless you raise `maxRows` in `useDataGrid`.

**Hold the rows in your page:** pass `rows: () => rows` and `onRowsChange` in place of `initialRows`. Set them at once, and save after. If you wait for the server first, the edit jumps back until it answers.

```ts
let rows = $state.raw<GridRow[]>(initialRows)
const grid = useDataGrid<GridRow>({
  columnIds: ["task"],
  createEmptyRow: id => ({ id }),
  rows: () => rows,
  onRowsChange: next => {
    rows = next
    void saveRows(next)
  },
})
```

**Save only what changed:**

1. `const changes = useGridChanges(grid, { initialRows })`, from `grid/hooks/use-grid-changes.svelte.js`.
2. Send `const sent = changes.getChangeSet()`: `{ created, updated, deleted }`. Rows with an `invalid` cell are in it too: do not send those, and add their ids to `failedIds`.
3. Call `changes.reconcile({ succeededIds, failedIds, sent })`. With `sent`, what people type during the save stays unsaved. `changes.isDirty` turns the Save button on, and `changes.failedRowIds` says which rows to mark, with `rowClass` on the body.

Guides: https://niko-table.com/svelte/examples/persistence-grid, and for rows that load on scroll https://niko-table.com/svelte/examples/server-side-grid

## Move a table you already have

One table at a time, and ask the user to commit first.

1. Keep the data and the column definitions: both use TanStack Table. Niko Table needs version 9. On version 8, moving changes every table in the project, so ask first: https://tanstack.com/table/latest/docs/framework/svelte/guide/migrating
2. Move what a column's `cell` or `header` draws to `[id]Cell` and `[id]Header` snippets, and delete the `renderSnippet()` and `renderComponent()` calls.
3. Replace `createTable` (or shadcn-svelte's `createSvelteTable`), the row models and `FlexRender` with `DataTableRoot`, `DataTableHeader` and `DataTableBody`.
4. Replace the search, filters, sorting and paging with Niko Table pieces.
5. Try the old table's features one by one in a browser.

## Pitfalls

- **React or Vue code in a Svelte project** (`className`, `useState`, `v-model`): you read another framework's page. Go to https://niko-table.com/svelte.
- **A value that never changes:** you read it once in the script. Read it in the markup or a `$derived`.
- **Wrong rows selected, open or moved:** each row needs an `id`. If yours is called something else, set `getRowId={row => row.sku}`.
- **A render error breaks the page:** wrap the table in `DataTableErrorBoundary`.
- **Colours:** use theme tokens such as `text-destructive`, not fixed Tailwind colours. `text-success` and `text-warning` work only after you add them: https://niko-table.com/svelte/getting-started/installation#colours-in-the-examples
- **Phones:** a wide table scrolls in its own box. The page must not scroll sideways at 390px.
