---
name: niko-data-table
description: >-
  Build a React data table with Niko Table, for shadcn/ui and TanStack Table.
  Use for installing via the shadcn CLI registry (@niko-table/...),
  choosing Base UI vs Radix UI vs React Aria vs UI SDK, DataTableRoot structure,
  direct file imports, column definitions and meta, search, faceted and advanced
  filters, column menus, row or column drag-and-drop, grouping, virtualization,
  row expansion, tree tables, row selection, row action menus, bundle size,
  styling tokens. Not for server-side
  data, URL state or the editable grid; those have their own skills.
---

# Niko Table: setup and composition

- Build tables from small nested pieces inside `DataTableRoot`. Each piece reads the table from context.
- Import every piece from its own file. There are no barrel (`index.ts`) files.
- Nest custom UI as children, such as your own filter button. Pieces have no `trigger` prop.
- Most features turn on by themselves when you render their piece (`DataTablePagination` turns on paging).
- For a vague request, start from the minimal table below. The full examples are in `references/`.
- Server data and URL state: use `niko-table-server-nuqs`. Editable cells: use `niko-data-grid`. This plugin does not cover tables in artifacts or single-file HTML pages. If the user wants one, tell them so.
- If the project already uses another table library, stay with it, unless the user asks to move. To move a TanStack or shadcn table, use `tanstack-table-to-niko-table`.

## Minimal table

```tsx
"use client"

import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableHeader, DataTableBody, DataTableSkeleton, DataTableEmptyBody } from "@/components/niko-table/core/data-table-structure"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type User = { id: string; name: string; email: string }

const columns: DataTableColumnDef<User>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "email", header: "Email" },
]

export function UsersTable({ data, isLoading }: { data: User[]; isLoading?: boolean }) {
  return (
    <DataTableRoot data={data} columns={columns} getRowId={row => row.id} isLoading={isLoading}>
      <DataTableToolbarSection>
        <DataTableSearchFilter placeholder="Search users..." />
      </DataTableToolbarSection>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableSkeleton />
          <DataTableEmptyBody />
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
    </DataTableRoot>
  )
}
```

## Installation

**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.

1. Set up shadcn/ui with Tailwind and TypeScript.
2. Add the registry to `components.json`. `{style}` picks the build for your base.
   ```json
   "registries": {
     "@niko-table": "https://niko-table.com/r/{style}/{name}.json"
   }
   ```
   niko-table.com is Niko Table's own site. It serves the MIT-licensed source in https://github.com/Semkoo/niko-table-registry, and `--dry-run` on any install command below lists the files before anything is written.
3. Ask the user to run `npx shadcn@latest add @niko-table/data-table`. It asks before it overwrites a file. Our `table.tsx` changes every table in the app a little (keyboard focus on the scroll area, checkboxes can move by 2px): tell them, so they can choose. If they keep their own, add this to it, and to its exports. Without it the table does not build.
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
4. Put only the pieces you use in that command, such as `@niko-table/data-table-pagination` or `@niko-table/data-table-search-filter`. All names: `references/components.md`
5. Put `"use client"` at the top of files that render the table (Next.js App Router).

- **You own the TanStack instance:** install the control items without `data-table`, and wrap them in `DataTableProvider`.
- **shadcn's old `default` style** is not supported. Fix: set `"style": "new-york"` in `components.json`, then ask the user to run `npx shadcn@latest add button select dropdown-menu --overwrite`. It replaces those three files.

## Update an existing copy

The files are the user's own copy, so they never update by themselves. Fixes and speed work reach them only when they install again.

- **When to bring it up:** the table is slow, the user misses a new fix or feature, or `components/niko-table/lib/row-models.ts` does not exist. That file came with the December 2026 speed work, which made edits and sorting in big tables many times faster.
- **Suggest it once and let the user decide.** Do not update as a side effect of another task, and do not start step 4 without their yes.

1. Is the project still on TanStack Table v8? The update moves all of it to v9 and breaks other v8 tables. Follow "Keep the other v8 tables working" in `tanstack-table-to-niko-table`.
2. Ask the user to commit their work, and check that `git status` is clean. If it is not, stop: the update would replace edits that git cannot bring back.
3. Ask the user to run a preview, with every Niko Table item the project uses in one command: `npx shadcn@latest add @niko-table/data-table @niko-table/data-table-pagination --dry-run`. It writes nothing. Go through the files marked `overwrite` with them.
4. If they want to go on, ask them to run the same command with `--overwrite` in place of `--dry-run`.
5. The list can include shadcn files of theirs, such as `button.tsx`. Restore those by name, not the whole folder: `git restore src/components/ui/button.tsx`. Keep the new `table.tsx`, and put back any edits they had made to it.
6. Read `git diff` and put their edits to Niko Table back, such as a trimmed `lib/data-table-features.ts`. Changes to only the comment at the top of a file mean nothing.
7. Type-check to find what was renamed (`references/upgrading.md` has the v9 names) and try the table in a browser.

## Bases

The `style` in `components.json` tells you the base. On every base, import shadcn components from `@/components/ui/<name>`, and write your own code with that base's props:

| Base                              | Menu trigger                         | Checkbox, some rows selected |
| --------------------------------- | ------------------------------------ | ---------------------------- |
| Base UI (`base-*`, default)       | `render={<Button />}`                | `indeterminate`              |
| Radix (`new-york`, `radix-*`)     | `asChild`                            | `checked="indeterminate"`    |
| React Aria (`aria-*`)             | `Button` and menu inside the trigger | `isIndeterminate`            |
| UI SDK (`ui-sdk-*`, experimental) | `render={<Button />}`                | `checked="indeterminate"`    |

React Aria also uses `isSelected` on checkboxes, `onPress` on buttons, `onAction` on menu items and `placement` on popups. The examples in `references/` are for Base UI: change the props with this table.

## Imports and layers

- `DataTable*` pieces (`components/`, `core/`) read the table from context. Use these.
- `Table*` pieces (`filters/`) take a `table` prop. Use them to build your own controls.
- Header, body, skeleton and empty body: `core/data-table-structure`. Types: `types`.
- One piece per file: `DataTableFilterMenu` is in `components/data-table-filter-menu`.
- Column menus: `components/data-table-column-sort`, `data-table-column-faceted-filter`, `data-table-column-slider-filter-options`, `data-table-column-date-filter-options`.

## Columns

- Use `DataTableColumnDef<T>[]` for plain or dynamic columns.
- Use the helper for a typed `getValue()`. Pass its columns on as `DataTableColumns<T>`:

```tsx
import { createDataTableColumnHelper } from "@/components/niko-table/lib/data-table-features"
import type { DataTableColumns } from "@/components/niko-table/types"

type Product = { id: string; name: string; price: number }

const columnHelper = createDataTableColumnHelper<Product>()

export const columns: DataTableColumns<Product> = [
  columnHelper.accessor("name", { header: "Name" }),
  columnHelper.accessor("price", {
    header: "Price",
    cell: ({ getValue }) => getValue().toFixed(2),
  }),
]
```

- **Types with the features filled in** (from `types`): `DataTableHeaderContext`, `DataTableCellContext`, `DataTableFilterFn`, `DataTableInitialState`.
- **Custom sort:** `sortFn`. TanStack Table v9 ignores the old name `sortingFn` without an error. More renames: `references/upgrading.md`
- **Keep a column out of the search:** `enableGlobalFilter: false`.
- **Keep a column out of filters and search:** `enableColumnFilter: false`. Add `enableGlobalFilter: true` to keep it in the search.
- **`meta` sets up the filters:**
  - `label`, `placeholder`, `unit` (such as `"$"`), and `description` (help text inside the slider filter).
  - `variant`: `text`, `number`, `range`, `date`, `dateRange`, `select`, `multiSelect` or `boolean`.
  - `options`: your own `{ label, value }[]`. Without them, options come from the data.
  - `mergeStrategy`: `preserve` keeps your options, `augment` adds counts to them, `replace` uses the data's.

## Filtering

Toolbar pieces, inside `DataTableToolbarSection`:

- `DataTableSearchFilter`: one search box for all columns.
- `<DataTableFacetedFilter accessorKey="brand" multiple />`: pick from a column's values. `multiple` means "is any of".
- `DataTableSliderFilter` and `DataTableDateFilter`: a number range, and a day or date range.
- `DataTableFilterMenu`: the user builds rules with AND and OR. `DataTableInlineFilter` shows the rules in the toolbar.
- `DataTableClearFilter`: clears every filter.
- `DataTableFilterPrompt` (AI, experimental, separate install): suggest it only when the user asks for filters in plain language. Never put an API key in the browser. Its guide, for the user: https://niko-table.com/examples/filter-prompt-table

In a column header:

```tsx
header: () => (
  <DataTableColumnHeader>
    <DataTableColumnTitle />
    <DataTableColumnSortMenu />
    <DataTableColumnFacetedFilterMenu multiple />
  </DataTableColumnHeader>
),
```

Use `DataTableColumnSliderFilterMenu` or `DataTableColumnDateFilterMenu` there for numbers and dates.

### Filter rules: AND and OR

- AND comes before OR, like SQL: "A AND B OR C" is "(A AND B) OR C".
- "brand is Nike AND brand is Adidas" matches nothing. Use OR, or a multi-select "is any of".
- OR rules and the search share one `globalFilter`. If you control it, see "Search with OR rules" in `niko-table-server-nuqs`.

### Rows with no date

```tsx
<DataTableDateFilter
  accessorKey="day"
  multiple
  options={[{ label: "No date set", value: "empty" }]}
/>
```

- `"empty"` finds blank cells. Any other value finds cells with exactly that text, such as `"tba"`.
- A value must not read as a date: `"2026"` does not work.

## Row actions

Write the actions once, as a component that reads its row. Put that same component in the dropdown and in the right-click menu.

```tsx
import { DataTableRowMenuScope, RowMenuItem, useDataTableRow } from "@/components/niko-table/components/data-table-row-menu"
import { DataTableRowContextMenuSlot } from "@/components/niko-table/components/data-table-row-context-menu-slot"

function UserRowMenu({ onEdit }: { onEdit: (user: User) => void }) {
  const user = useDataTableRow<User>()
  return <RowMenuItem onClick={() => onEdit(user)}>Edit</RowMenuItem>
}

// In the actions column's cell, inside your DropdownMenu:
<DropdownMenuContent align="end">
  <DataTableRowMenuScope row={row.original} surface="dropdown">
    <UserRowMenu onEdit={onEdit} />
  </DataTableRowMenuScope>
</DropdownMenuContent>

// In the table body, for right-click:
<DataTableBody>
  <DataTableRowContextMenuSlot>
    <UserRowMenu onEdit={onEdit} />
  </DataTableRowContextMenuSlot>
</DataTableBody>
```

- `enabledFor` on the slot turns the right-click menu off for some rows.
- `renderRowContextMenu` no longer exists. Use the slot.
- Full example: `references/row-context-menu-table.md`

## State and config

- **Only set the start:** `initialState={{ sorting: [{ id: "name", desc: false }] }}`.
- **Own the state:** pass both the slice and its handler, such as `state={{ sorting }}` with `onSortingChange`.
- **Only listen:** pass the handler alone.
- **`config`** overrides what the table detects: `initialPageSize`, `autoResetPageIndex`, `enableMultiSort` and the `manual*` server modes. All keys: `DataTableConfig` in the project's `components/niko-table/core/data-table-root.tsx`

## Large lists

- Above about 10,000 rows, use `DataTableVirtualizedHeader` and `DataTableVirtualizedBody` from `core/data-table-virtualized-structure`. It is a separate install: `@niko-table/data-table-virtualized`.
- They have their own `DataTableVirtualizedSkeleton` and `DataTableVirtualizedEmptyBody`.
- The `DataTable` around them must have a height: `<DataTable height={600}>`.
- Load more rows with `onNearEnd`: see `niko-table-server-nuqs`.

## Smaller bundle

`lib/data-table-features.ts` registers every feature. Delete the groups your tables do not use from `features`, and the bundle gets smaller. Tables that only sort need `coreFeatures` and `sortingFeatures`.

- Always keep `coreFeatures`.
- A piece whose group is gone fails when it renders, and TypeScript does not warn you.
- Which piece needs which group: `references/trimming.md`

## Drag and drop

- **Rows:** put `DataTableRowDndProvider` around `DataTable`, never inside it. Use `DataTableDndBody`, and a column with `<DataTableRowDragHandle rowId={row.id} />`. Do not combine it with sorting, filtering or grouping.
- **Columns:** `DataTableColumnDndProvider` with `DataTableDndHeader` and `DataTableDndColumnBody`. Safe with every feature.
- Guides: `references/row-dnd-table.md` and `references/column-dnd-table.md`

## Grouping, trees and side panels

- **Grouping** (flat rows, grouped by a column): nest `DataTableGroupedRows` in the body, or no groups show. Add `DataTableColumnGroupOptions` inside `DataTableColumnActions` in the header. Totals come from `aggregationFn`. `references/grouping-table.md`
- **Tree** (rows with sub-rows): `getSubRows={row => row.subRows}` on `DataTableRoot`. Do not combine it with grouping. `references/tree-table.md`
- **Expandable rows:** a column with `id: "expand"`, and `meta.expandedContent`. `references/row-expansion-table.md`
- **Row selection:** a column with `id: "select"`, and `DataTableSelectionBar`. `references/row-selection-table.md`
- **Side panel:** `DataTableAside`. `references/aside-table.md`

## Pitfalls

- **A render error breaks the page:** wrap the table in `DataTableErrorBoundary` (`core/data-table-error-boundary`).
- **State that never changes:** `state.x` without its handler is read-only. Use `initialState`.
- **An old value stays on screen:** give a changed row a new object, `{ ...row, name }`. Do not edit the row in place.
- **An old value stays in a component outside the table with the React Compiler on:** a toolbar button that gets a `column` must read it with `useTableValue` (`core/data-table-context`): `const isSorted = useTableValue(column, c => c.getIsSorted())`. So must a row or column you look up yourself (`row.getParentRow()`). Cells and headers read what they get directly. With your own `useTable`, wrap the components in `DataTableProvider`.
- **An effect in a cell or header runs on every draw:** depend on `row.id` or `column.id`, not `row` or `column`.
- **Wrong rows selected, open or moved:** pass `getRowId={row => row.id}`. The default id is the row's position.
- **Colours:** use theme tokens such as `text-success`, not fixed Tailwind colours.
