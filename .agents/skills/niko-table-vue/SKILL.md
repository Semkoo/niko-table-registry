---
name: niko-table-vue
description: >-
  Build a Vue 3 or Nuxt data table, or an editable data grid like a
  spreadsheet, with Niko Table for shadcn-vue and TanStack Table
  (@tanstack/vue-table). Use in any project with .vue files that needs a table:
  installing with the shadcn-vue CLI (@niko-table/...), DataTableRoot, cell and
  header slots, search, faceted and advanced filters, sorting, pagination, row
  selection, row menus, drag and drop, trees, groups, long lists, server data,
  URL state, useDataGrid, and moving an existing Vue table to Niko Table. The
  other Niko Table skills are for React only.
---

# Niko Table for Vue

- **Only for Vue.** Docs: https://niko-table.com/vue. A page without `/vue` is for React: its code does not work here. Do not translate it, open the same page under `/vue`.
- Build tables from small nested pieces inside `DataTableRoot`. Each piece finds the table by itself.
- Import every piece from its own `.vue` file. There are no `index` files.
- Draw cells and headers in slots of `DataTableRoot`, not with `h()` or render functions.
- Hold state with `v-model`, and listen with events. Custom UI goes in slots, never in a prop.
- Most features turn on when you nest their piece (`DataTablePagination` turns on paging).
- Folders: `DataTableRoot`, `DataTable`, `DataTableHeader`, the bodies, `DataTableSkeleton`, `DataTableLoading`, `DataTableLoadingMore`, `DataTableGroupedRowCells` and `DataTableErrorBoundary` are in `core/`. Every other `DataTable*` and `RowMenu*` piece is in `components/`, composables in `lib/`. The grid has its own `grid/core/`, `grid/components/`, `grid/cells/`, `grid/lib/` and `grid/types/`.
- Do not guess a prop. Read the file in `components/niko-table`, or its docs page.
- The Vue version is experimental: its parts may still change. Tell the user once.
- If the project already uses another table library, stay with it, unless the user asks to move.

## Minimal table

```vue
<script setup lang="ts">
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import type { DataTableColumns } from "@/components/niko-table/types"

type User = { id: string; name: string; email: string }

defineProps<{ users: User[]; isLoading?: boolean }>()

const columns: DataTableColumns<User> = [
  { accessorKey: "name", meta: { label: "Name" } },
  { accessorKey: "email", meta: { label: "Email" } },
]
</script>

<template>
  <DataTableRoot :data="users" :columns="columns" :is-loading="isLoading">
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #name-cell="{ row }">
      <span class="font-medium">{{ row.original.name }}</span>
    </template>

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
</template>
```

It needs `@niko-table/data-table @niko-table/data-table-search-filter @niko-table/data-table-column-sort @niko-table/data-table-pagination`.

## Installation

1. The project needs shadcn-vue on Reka UI, Tailwind CSS 4 and TypeScript. The older Radix Vue version is not supported.
2. Add the registry to `components.json`. Mind the `r-vue`: the address in the React docs installs React files.
   ```json
   "registries": {
     "@niko-table": "https://niko-table.com/r-vue/{name}.json"
   }
   ```
   niko-table.com is Niko Table's own site. It serves the MIT-licensed source in https://github.com/Semkoo/niko-table-registry, and `--dry-run` on the command below lists the files before anything is written.
3. Install the table and only the pieces you use, in one command: `npx shadcn-vue@latest add @niko-table/data-table @niko-table/data-table-pagination`. Use `shadcn-vue`, never `shadcn`. It asks before it overwrites a file: ask the user before you say yes for one of theirs.
4. All names: https://niko-table.com/vue/getting-started/components

**Update an old copy:** the files are the user's own and never update by themselves. Ask first, commit, preview with `--dry-run`, then run the same command with `--overwrite` and put their own edits back. Steps: https://niko-table.com/vue/getting-started/installation#update-to-the-latest-version

## Columns and slots

- Type columns as `DataTableColumns<T>`. `row.original` in a slot then has your type.
- `#[id]-cell` draws a column's cells, `#[id]-header` its header, and `#header` every other header.
- `accessorKey: "user.city"` has the id `user_city`, so its slot is `#user_city-cell`.
- Put a `v-if` inside a slot, not on its `<template>`.
- A column with only an `id`, such as `{ id: "actions" }`, holds buttons.
- `enableGlobalFilter: false` keeps a column out of the search, `enableColumnFilter: false` out of filters and search.
- `meta` sets up the filters:
  - `label`, `placeholder`, `unit` (such as `"$"`) and `description`.
  - `variant`: `text`, `number`, `range`, `date`, `dateRange`, `select`, `multiSelect` or `boolean`.
  - `options`: your own `{ label, value }[]`. Without them, options come from the rows. With `mergeStrategy: "augment"`, yours get counts.

More: https://niko-table.com/vue/niko-table/overview/core#cells-and-headers

## Filters

In `DataTableToolbarSection`:

- `<DataTableSearchFilter />`: one search box for all columns.
- `<DataTableFacetedFilter accessor-key="brand" multiple />`: pick from a column's values.
- `<DataTableSliderFilter accessor-key="price" />` needs `meta.variant: "range"`, and `<DataTableDateFilter accessor-key="day" multiple />` needs `"dateRange"`.
- `<DataTableFilterMenu />`: people build rules with "and" and "or". `<DataTableInlineFilter />` shows the rules as chips.
- `<DataTableSortMenu />`, `<DataTableViewMenu />` and `<DataTableClearFilter />`.

In a header, inside `DataTableColumnHeader`: `DataTableColumnFacetedFilterMenu`, `DataTableColumnSliderFilterMenu` and `DataTableColumnDateFilterMenu`. "And" goes before "or", as in SQL.

## State

- **Own it:** `v-model:sorting`, `v-model:pagination`, `v-model:column-filters`, `v-model:global-filter`, `v-model:row-selection`, `v-model:expanded`, `v-model:grouping`, `v-model:column-order`, `v-model:column-visibility`, `v-model:column-pinning` and `v-model:column-sizing`.
- **Only listen:** the event alone, `@update:sorting="save"`.
- **Only set the start:** `:initial-state="{ sorting: [{ id: 'name', desc: false }] }"`.
- **Read-only by mistake:** `:sorting="sorting"` without its event goes back to your value after each change.
- **A control of your own** does not turn its feature on. Set `:config="{ enableFilters: true }"`, `enableSorting` or `enablePagination`.
- **In your own components:** `const { table } = useDataTable()` from `lib/use-data-table`. Read its values in the template or a `computed`, never once in the script. Call methods on their object: `column.getIsSorted()`.

## Row actions

Write each action as its own small component. Put them together once, and show the same menu behind the "…" button and on right-click.

```vue
<!-- EditUserItem.vue -->
<script setup lang="ts">
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { User } from "./users"

const emit = defineEmits<{ select: [user: User] }>()
const user = useDataTableRow<User>()
</script>

<template>
  <RowMenuItem @select="emit('select', user)">Edit</RowMenuItem>
</template>
```

In the table's component, `const [DefineRowMenu, RowMenu] = createReusableTemplate()` from `@vueuse/core`. Then:

```vue
<template>
  <DefineRowMenu>
    <EditUserItem @select="edit" />
    <RemoveUserItem v-if="canRemove" @select="remove" />
  </DefineRowMenu>

  <DataTableRoot :data="users" :columns="columns">
    <!-- The column is { id: "actions" }. -->
    <template #actions-cell="{ row }">
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" size="icon" :aria-label="`Actions for ${row.original.name}`">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DataTableRowMenuScope :row="row.original" surface="dropdown">
            <RowMenu />
          </DataTableRowMenuScope>
        </DropdownMenuContent>
      </DropdownMenu>
    </template>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableRowContextMenuSlot><RowMenu /></DataTableRowContextMenuSlot>
      </DataTableBody>
    </DataTable>
  </DataTableRoot>
</template>
```

Leave an action out with `v-if`. Full example: https://niko-table.com/vue/examples/row-context-menu-table

## Selection, open rows, trees and groups

- **Row selection:** a column `{ id: "select", size: 40 }`, and your shadcn-vue `Checkbox` in its slots. Example: https://niko-table.com/vue/examples/row-selection-table

  ```vue
  <template #select-header="{ table }">
    <Checkbox
      :model-value="table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')"
      aria-label="Select all"
      @update:model-value="table.toggleAllPageRowsSelected($event === true)"
    />
  </template>
  <template #select-cell="{ row }">
    <Checkbox
      :model-value="row.getIsSelected()"
      :aria-label="`Select ${row.original.name}`"
      @update:model-value="row.toggleSelected($event === true)"
    />
  </template>
  ```

  `@row-selection` gives the selected rows, `v-model:row-selection` their ids. Your buttons go in `<DataTableSelectionBar :selected-count="selected.length" @clear="rowSelection = {}">`. After you delete rows, clear their ids too. With pages from a server, `@row-selection` only has rows of the loaded page: count and act on the ids instead.

- **Rows that open:** the `#expanded="{ row }"` slot, and a column `{ id: "expand" }` with a button that calls `row.toggleExpanded()`. https://niko-table.com/vue/examples/row-expansion-table
- **Tree** (rows inside rows): `:get-sub-rows="row => row.subRows"` and `:config="{ enableExpanding: true }"`. Not together with groups. https://niko-table.com/vue/examples/tree-table
- **Groups** (flat rows): nest `<DataTableGroupedRows />` in the body and set `grouping`. Totals: `aggregationFn` on the column, drawn in `#[id]-aggregated`. https://niko-table.com/vue/examples/grouping-table
- **Side panel:** `DataTableAside`. https://niko-table.com/vue/examples/aside-table

## Drag and drop

The header and body stay the same, only a provider goes around `DataTable`:

- **Rows:** `<DataTableRowDndProvider v-model="tasks">`, the same array as `data`, and `<DataTableRowDragHandle />` in a cell. Save on `@reorder`. Do not combine it with sorting or filters.
- **Columns:** `<DataTableColumnDndProvider>`. The order is `v-model:column-order`. Goes with everything.

Guides: https://niko-table.com/vue/examples/row-dnd-table and https://niko-table.com/vue/examples/column-dnd-table

## Long lists

- Swap the body: `DataTableVirtualizedBody` from `@niko-table/data-table-virtualized`, with the usual `DataTableHeader`.
- It needs a height: `<DataTable :height="600">`.
- Say how tall a row is with `:estimate-size="52"`. Add `fixed-row-height` when all rows are exactly that tall, but not with rows that open, groups or text that wraps.
- Keep the rows in a `shallowRef`, and set a new array to change them.
- Load more with `@near-end="loadMore"`. On `DataTableBody` it is `@scrolled-bottom`. Both can come many times: skip them while a page is loading. Leave out `DataTablePagination`.

Tables that only need a few features can be smaller: delete groups from `features` in `lib/data-table-features.ts`, and keep `coreFeatures`. https://niko-table.com/vue/niko-table/overview/config#make-your-bundle-smaller

## Data from a server

```vue
<DataTableRoot
  v-model:pagination="pagination"
  v-model:sorting="sorting"
  v-model:column-filters="columnFilters"
  v-model:global-filter="globalFilter"
  :data="page?.data ?? []"
  :columns="columns"
  :is-loading="isLoading"
  :config="{ manualPagination: true, manualSorting: true, manualFiltering: true, pageCount }"
>
  <!-- the toolbar and the table -->
  <DataTablePagination :total-count="page?.total" />
</DataTableRoot>
```

- **Go back to page 0** when the sort, a filter or the search changes. Use `watch` with `{ flush: "sync" }`, so there is one request and not two.
- **Never show an old answer.** In Nuxt, `useFetch` does it, with `refDebounced` for typing. In Vite, abort the last request with `onWatcherCleanup`: copy `use-latest.ts` from the guide.
- **Some rules arrive in `globalFilter`,** as `{ filters, joinOperator, search? }`: all of the filter menu's rules, once one has an "or" or two are on the same column. Follow each rule's own `joinOperator`: "and" goes before "or", and the first rule's is ignored. Reading them all as "or" gives wrong rows. `getSearchText()` from `lib/data-table` always gives the search text.
- **Faceted filters send a rule,** `{ operator: "in", value: [...] }`, as the filter menu does. Sliders and dates send plain values.
- **Check on the server:** sort and filter only by columns you list, limit the page size, and check that this person may see the rows.
- **Faceted options** come from the server too: pass `options` with a `count`.

Guide: https://niko-table.com/vue/examples/server-side-table. With Drizzle ORM: https://niko-table.com/vue/examples/drizzle-orm

**State in the address:** nuqs is React only. Copy `use-url-query.ts` and `use-url-table-state.ts`, and in Nuxt the guide's own `useUrlQuery`: https://niko-table.com/vue/examples/advanced-url-table

**Nuxt:** a piece inside a component of your own turns its feature on only when it mounts. Also set it in `config` on the root, such as `enablePagination: true`, so the first HTML is right.

## Niko Grid: cells people edit

Install `@niko-table/data-table @niko-table/data-table-grid @niko-table/data-table-virtualized`, plus `@niko-table/data-table-grid-changes` to save edits.

```vue
<script setup lang="ts">
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import type { CellState, GridRow } from "@/components/niko-table/grid/types/grid-cell"
import type { DataTableColumns } from "@/components/niko-table/types"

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

<template>
  <DataTableRoot :data="grid.rows" :columns="columns">
    <template #task-cell="{ row }">
      <DataGridCell :row="row.original" column-id="task">
        <GridTextCell :resolve-cell="resolveCell" />
      </DataGridCell>
    </template>
    <DataGrid :grid="grid">
      <DataGridClipboard :resolve-cell="resolveCell" />
      <DataTable :max-height="360">
        <DataTableHeader />
        <DataTableVirtualizedBody
          :estimate-size="37"
          fixed-row-height
          :cell-class="() => 'border-r p-0 last:border-r-0'"
        />
      </DataTable>
    </DataGrid>
  </DataTableRoot>
</template>
```

- **Cells:** `GridTextCell`, `GridNumberCell`, `GridDateCell`, `GridSelectCell`, `GridComboboxCell` and `GridCheckboxCell`, each in a `DataGridCell`. One of your own calls `useGridCell()`: https://niko-table.com/vue/examples/cell-types-grid
- **Checks:** one `resolveCell(columnId, raw)` returns `{ raw, value, status, error? }`, with status `valid`, `invalid` or `empty`. Both `raw` and `value` are text, also for a number: make it a number when you save. Give it to `GridTextCell` and `GridNumberCell` (the others do not take it) **and** to `DataGridClipboard`, so pasted text is checked too. `required` on `DataGridCell` is for screen readers and checks nothing.
- **Money:** `<GridNumberCell :resolve-cell="resolveCell" :format="raw => usd.format(Number(raw))" />`. **Dates** are `YYYY-MM-DD`. **Lists** need `:options` and `placeholder`: a pick saves the label as `raw` and the option's value as `value`, so `resolveCell` must do the same for pasted text and the first rows.
- **Pieces of the grid** go inside `DataGrid`: `DataGridUndo`, `DataGridRedo`, `DataGridAddRows`, `DataGridFillHandle`, `DataGridMove`, `DataGridRowReorder`, `DataGridStatusBar`. Search and filters go anywhere in `DataTableRoot`.
- **Rows:** a grid holds up to 200 unless you raise `maxRows` in `useDataGrid`.

**Save edits:**

1. `const changes = useGridChanges(grid, { initialRows })`, from `grid/lib/use-grid-changes`.
2. Send `const sent = changes.getChangeSet()`: `{ created, updated, deleted }`. Rows with an `invalid` cell are in it too: do not send those, and add their ids to `failedIds`.
3. Call `changes.reconcile({ succeededIds, failedIds, sent })`. With `sent`, what people type during the save stays unsaved. `changes.isDirty` turns the Save button on, and `changes.failedRowIds` says which rows to mark, with `:row-class` on the body.

Guides: https://niko-table.com/vue/examples/persistence-grid, and for rows that load on scroll https://niko-table.com/vue/examples/server-side-grid

## Move a table you already have

One table at a time, and ask the user to commit first.

1. Keep the data and the column definitions: both use TanStack Table. Niko Table needs version 9. On version 8, moving changes every table in the project, so ask first: https://tanstack.com/table/latest/docs/framework/vue/guide/migrating
2. Move what a column's `cell` or `header` draws to `#[id]-cell` and `#[id]-header`, and delete the `h()` calls.
3. Replace `useVueTable`, the row models and `FlexRender` with `DataTableRoot`, `DataTableHeader` and `DataTableBody`.
4. Replace the search, filters, sorting and paging with Niko Table pieces.
5. Try the old table's features one by one in a browser.

## Pitfalls

- **React code in a Vue project** (`className`, `useState`, `.tsx`): you read a React page. Go to https://niko-table.com/vue.
- **Wrong rows selected, open or moved:** each row needs an `id`. If yours is called something else, set `:get-row-id="row => row.sku"`.
- **A changed field that sorting does not see:** after `rows.value[0].price = 5`, copy the array: `rows.value = [...rows.value]`.
- **A render error breaks the page:** wrap the table in `DataTableErrorBoundary`.
- **Colours:** use theme tokens such as `text-destructive`, not fixed Tailwind colours. `text-success` and `text-warning` work only after you add them: https://niko-table.com/vue/getting-started/installation#colours-in-the-examples
- **Phones:** a wide table scrolls in its own box. The page must not scroll sideways at 390px.
