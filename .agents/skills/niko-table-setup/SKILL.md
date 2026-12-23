---
name: niko-table-setup
description: >-
  Set up and compose Niko Table (shadcn-compatible data tables on TanStack
  Table). Use for installing via the shadcn CLI registry (@niko-table/...),
  choosing Base UI vs Radix UI vs React Aria vs UI SDK, DataTableRoot structure,
  direct file imports, column definitions and meta, search, faceted and advanced
  filters, column menus, row or column drag-and-drop, grouping, virtualization,
  row expansion, tree tables, row selection, styling tokens. Not for server-side
  data, URL state or the editable grid; those have their own skills.
---

# Niko Table Setup and Composition

Related skills: `niko-table-server-nuqs` (server-side data, URL state) and `niko-grid-editor` (editable grid). Use them instead of guessing those parts.

A skill for building and configuring data tables with Niko Table: structure, filters (search, faceted, advanced), column menus, DnD, server-side patterns, and the editable Data Grid.

At a high level:

- **New table**: DataTableRoot → ToolbarSection (optional) → DataTable → Header + Body (Skeleton, EmptyBody) → Pagination. Use direct file imports only (no barrel exports). Install `@niko-table/data-table` for the owner; à-la-carte controls depend on `@niko-table/data-table-core` (context + structure, no Root) when you own the TanStack instance.
- **Adding filters**: Toolbar = DataTableSearchFilter, DataTableFacetedFilter, DataTableFilterMenu. Column headers = DataTableColumnFacetedFilterMenu, DataTableColumnSliderFilterMenu, DataTableColumnDateFilterMenu. Set column `meta` (variant, options, etc.). Columns with data are filterable; set `enableColumnFilter: false` to leave one out.
- **Row/column DnD**: Row DnD needs `getRowId`, DataTableRowDndProvider outside DataTable; don’t combine row DnD with sorting/filtering. Column DnD is safe with everything.
- **Grouping**: Mount `DataTableColumnGroupOptions` in `DataTableColumnActions` (or `config.enableGrouping`). Use `aggregationFn` / `aggregatedCell` for rollups and `getGroupingValue` for buckets (e.g. month). Don’t combine with row DnD or with tree `getSubRows` — tree = nested data; grouping = flat rows bucketed by column. See Grouping Table / Tree Table on niko-table.com.
- **Large lists:** Use `DataTableVirtualizedBody` (from `core/data-table-virtualized-structure`) instead of `DataTableBody` for 10k+ rows; same children (Skeleton, EmptyBody). See Virtualization Table example.
- **Sidebar:** Use `DataTableAside` (and trigger) for a detail panel next to the table. See Aside Table example.

Your job when using this skill is to figure out where the user is — new table, adding filters/DnD/grouping, fixing imports, wiring server-side, URL state (nuqs), row expansion, tree table, row selection, or editable Data Grid — and give them the right structure, imports, and patterns. If they’re vague (“I want a table”), suggest the minimal template and point to niko-table.com for examples. If they already have a table and want faceted filters or the advanced filter menu, jump to the Filtering section. If they want spreadsheet editing, go to Data Grid. Stay flexible: some users want copy-paste snippets; others want to understand the two-layer (DataTable* vs Table*) pattern.

Full docs and examples: **https://niko-table.com**. Registry: `https://niko-table.com/r/{style}/{name}.json` in `components.json` under `registries["@niko-table"]`.

## Where to import shadcn components from

- Import from `@/components/ui/<name>`, on every base. Niko Table's own source and its examples do the same.
- Updating: Base UI and Radix can update one item at a time (except the filter menu and inline filter: update them together with `data-table`). React Aria and UI SDK must reinstall all Niko Table items together.

## Quick Reference

- **Docs and examples**: https://niko-table.com (installation, examples, API overview)
- **Registry URL**: `https://niko-table.com/r/{style}/{name}.json` — add to `components.json` under `registries["@niko-table"]`
- **Styles**: Base UI (`base-*`, the default), Radix UI (`new-york`, `radix-*`), React Aria (`aria-*`), UI SDK (`ui-sdk-*`, experimental). shadcn's old `default` style is not supported: set `"style": "new-york"` and run `npx shadcn@latest add button select dropdown-menu --overwrite`.

## Communicating with the user

Users may be new to Niko Table or to the shadcn/TanStack stack. When in doubt, briefly explain why direct imports matter (tree-shaking, no barrel files) and why `getRowId` is needed for row DnD. Mention that most DataTableRoot config is auto-detected from the components they use, so they only need to pass `config` when overriding or for manual/server-side. For deep reference (all add-ons, full API), point to niko-table.com.

**When not to use:** If the project clearly uses another table library (e.g. AG Grid, MUI Data Grid, TanStack Table without this registry), don’t force Niko Table — suggest the appropriate pattern for their stack.

## Table Structure

All table UI must live inside `DataTableRoot`. Recommended composition:

```
DataTableRoot (required)
  → DataTableToolbarSection (optional: search, filters, view menu)
  → DataTable
      → DataTableHeader
      → DataTableBody
          → DataTableSkeleton   (when loading)
          → DataTableEmptyBody  (when no data)
  → DataTablePagination (optional)
```

**Optional:** Wrap the table (or DataTableRoot) in `DataTableErrorBoundary` from `@/components/niko-table/core/data-table-error-boundary` so render errors show a fallback UI instead of breaking the page.

## Imports — No Barrel Exports

Use **direct file paths only**. Do not use `index.ts` re-exports for core, components, or filters.

| Purpose           | Import path                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Root & table      | `@/components/niko-table/core/data-table-root`, `@/components/niko-table/core/data-table`                                  |
| Structure         | `@/components/niko-table/core/data-table-structure` (Header, Body, Skeleton, EmptyBody)                                    |
| Toolbar / filters | `@/components/niko-table/components/data-table-toolbar-section`, `data-table-search-filter`, `data-table-pagination`, etc. |
| Types             | `@/components/niko-table/types` (e.g. `DataTableColumnDef`)                                                                |

Examples:

```ts
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableSkeleton,
  DataTableEmptyBody,
} from "@/components/niko-table/core/data-table-structure"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import type { DataTableColumnDef } from "@/components/niko-table/types"
```

## Two-Layer Component Pattern

- **Components** (`DataTable*`): Context-aware; use `useDataTable()` internally. Import from `components/`. Prefer these for normal usage (no `table` prop).
- **Filters** (`Table*`): Accept `table` prop; import from `filters/`. Use when building custom components or managing the table instance yourself.

Use `DataTable*` components from their direct paths (e.g. `data-table-pagination`) for context-based usage; use `Table*` from filters when you need the low-level API.

## Column Definitions

- Type: `DataTableColumnDef<TData>[]` from `@/components/niko-table/types`.
- Use `accessorKey` and `header`. For sortable/filterable columns, use `DataTableColumnHeader`, `DataTableColumnTitle`, and `DataTableColumnSortMenu` (and column filter menus as needed).
- **meta** for filter config: `label`, `placeholder`, `variant` (`text`, `number`, `range`, `date`, `dateRange`, `select`, `multiSelect`, `boolean`), `options` (static `{ label, value }[]`), `autoOptions` (generate from data), `unit` (e.g. `"$"` for range), `showCounts`, `dynamicCounts`, `mergeStrategy` (`"preserve"` | `"augment"` | `"replace"` for options). Set `enableColumnFilter: false` to leave a column out of the filters.

## Filtering

### Toolbar filters (inside DataTableToolbarSection)

- **Global search**: `DataTableSearchFilter` — single search input; no column meta required.
- **Advanced (rule-based)**: `DataTableFilterMenu` — command-palette style; add multiple filter rules with AND/OR. Column `meta.variant` (e.g. `text`, `select`, `range`, `date`) determines filter type. Install `@niko-table/data-table-filter-menu` and optionally `checkbox` from Shadcn for multi-select.
- **Faceted (inline)**: `DataTableFacetedFilter` — one filter per column; shows options with counts. Use `accessorKey` to tie to a column; options come from column `meta.options` or `meta.autoOptions`. Use `multiple` for multi-select. `limitToFilteredRows` restricts options to current result set.
- **Plain language (AI, experimental, installed separately; suggest it only when the user asks for it)**: `DataTableFilterPrompt` with `TableFilterPromptInput`, `TableFilterPromptSetup`, `TableFilterPromptStatus` inside. Pass `models`, created outside the component: `builtInModel()` (Chrome), `webLlmModel()` (opt-in download, separate item `data-table-filter-prompt-web-llm`) or `chatApiModel({ url })` (Ollama, or your own route that adds the API key; never put a key in the browser). It relies on column `meta.label`, `variant` and `options`.
- **Other toolbar**: `DataTableSliderFilter`, `DataTableDateFilter` for range/date in toolbar; `DataTableClearFilter` to clear all filters.

### Column-level filter menus (in header)

Render inside the column `header` next to `DataTableColumnTitle` and `DataTableColumnSortMenu`:

- **Faceted**: `DataTableColumnFacetedFilterMenu` — select/multi-select with counts. Column needs `meta.options` or `meta.autoOptions`; optional `meta.showCounts`, `meta.dynamicCounts`, `meta.mergeStrategy`. Use `FILTER_VARIANTS.TEXT` (or `.NUMBER`, `.DATE`) on `DataTableColumnSortMenu` when needed.
- **Slider (range)**: `DataTableColumnSliderFilterMenu` — numeric range; column `meta.variant: "range"`, optional `meta.unit`.
- **Date**: `DataTableColumnDateFilterMenu` — date or date-range; column `meta.variant: "date"` or `"dateRange"`.

Example column with faceted + sort:

```tsx
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnFacetedFilterMenu } from "@/components/niko-table/components/data-table-column-faceted-filter"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"

{
  accessorKey: "category",
  header: () => (
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
      <DataTableColumnFacetedFilterMenu multiple limitToFilteredRows={false} />
    </DataTableColumnHeader>
  ),
  meta: {
    label: "Category",
    options: categoryOptions,
    mergeStrategy: "augment",
    dynamicCounts: true,
    showCounts: true,
  },
  enableColumnFilter: true,
}
```

Example toolbar with search + faceted + advanced + clear:

```tsx
<DataTableToolbarSection>
  <DataTableSearchFilter placeholder="Search..." />
  <DataTableFacetedFilter accessorKey="category" title="Category" options={categoryOptions} multiple />
  <DataTableFacetedFilter accessorKey="brand" limitToFilteredRows />
  <DataTableFilterMenu autoOptions dynamicCounts showCounts mergeStrategy="augment" />
  <DataTableViewMenu />
  <DataTableClearFilter />
</DataTableToolbarSection>
```

Add-ons: `data-table-search-filter`, `data-table-filter-menu`, `data-table-faceted-filter`, `data-table-clear-filter`, `data-table-slider-filter`, `data-table-date-filter`, `data-table-column-faceted-filter`, `data-table-column-slider-filter`, `data-table-column-date-filter`. Full list at niko-table.com.

## DataTableRoot Config and State

**Most config is auto-detected** from the components you render: e.g. `DataTablePagination` enables pagination, `DataTableSearchFilter` / `DataTableFilterMenu` / `DataTableFacetedFilter` / column filter menus enable filtering, `DataTableColumnHeader` / `DataTableColumnSortMenu` enable sorting, `DataTableSelectionBar` enables row selection. You only need to pass `config` when overriding defaults or for features that aren’t declared by a child (e.g. server-side or manual modes).

- **config** (override when needed): `manualPagination`, `manualSorting`, `manualFiltering`, `pageCount`, `initialPageSize`, `initialPageIndex`, `autoResetPageIndex`, `autoResetExpanded`, or to turn off a feature. Full list: `enablePagination`, `enableSorting`, `enableFilters`, `enableRowSelection`, `enableExpanding`, etc.
- **state**: Optional controlled `state` plus `onPaginationChange`, `onSortingChange`, `onColumnFiltersChange`, `onColumnVisibilityChange`, `onRowSelectionChange`, `onExpandedChange`, `onRowSelection`.
- **getRowId**: Optional `(row, index) => string`. Use stable unique IDs (e.g. `(row) => row.id`) when using row DnD, row selection, or expansion — default index-based IDs break after reorder.
- **Loading**: Set `isLoading` on `DataTableRoot`; render `DataTableSkeleton` and `DataTableEmptyBody` inside `DataTableBody`.

## Installation (for projects without Niko Table)

1. **Prerequisites**: React project, Shadcn UI, TailwindCSS, TypeScript.
2. **Client components**: Table components use React state and hooks; add `"use client"` at the top of any file that renders `DataTableRoot` or Niko Table components (required in Next.js App Router and similar).
3. **Registry**: In `components.json`, add:
   ```json
   "registries": {
     "@niko-table": "https://niko-table.com/r/{style}/{name}.json"
   }
   ```
4. **Core**: `shadcn@latest add @niko-table/data-table` (pulls `data-table-core` + `data-table-ui` + Root/chrome; installs/updates `components/ui/table.tsx` with `TableComponent` and a keyboard-focusable scroll container). For controls-only / own TanStack instance: install the control items — they resolve `data-table-core` (which brings `data-table-ui` / `table.tsx`; the CLI asks before replacing yours) without `DataTableRoot`.
5. **Add-ons** (examples): `@niko-table/data-table-pagination`, `@niko-table/data-table-search-filter`, `@niko-table/data-table-view-menu`, `@niko-table/data-table-sort-menu`, `@niko-table/data-table-filter-menu`, plus column-level filter/sort components as needed. Match names from the registry at niko-table.com.

## Drag and Drop

- **Row DnD**: Do **not** combine with sorting or filtering (data order conflicts). **Requires `getRowId={(row) => row.id}`** (or similar stable ID) — index-based IDs break after reorder. Wrap with `DataTableRowDndProvider` **outside** `<DataTable>` (DnD context uses divs that cannot live inside `<table>`). Use `DataTableDndBody` and `DataTableRowDragHandle` inside. Add a drag-handle column with `cell: ({ row }) => <DataTableRowDragHandle rowId={row.id} />`.
- **Column DnD**: Safe to combine with other features. Use `DataTableColumnDndProvider`, `DataTableDraggableHeader`, `DataTableDragAlongCell`, and the corresponding core structure components (including virtualized variants when needed).

## Styling

Use semantic color tokens (e.g. `bg-success`, `text-destructive`) instead of hardcoded Tailwind colors.

## Pitfalls to Avoid

- **No barrel imports**: Do not import from `@/components/niko-table` or `.../core` or `.../components` without the full path to the file (e.g. `.../core/data-table-root`).
- **Row DnD without getRowId**: Row drag-and-drop requires stable row IDs; pass `getRowId={(row) => row.id}` (or your ID field). Omitting it or using index causes wrong behavior after reorder.
- **Row DnD with sorting/filtering**: Do not enable row reorder and sort/filter together; data order becomes ambiguous.
- **DataTableRowDndProvider inside &lt;table&gt;**: The provider must wrap the whole `DataTable` from outside; its markup cannot go inside `<table>`.

## Minimal Table Template

```tsx
"use client"

import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableSkeleton,
  DataTableEmptyBody,
} from "@/components/niko-table/core/data-table-structure"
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
    <DataTableRoot data={data} columns={columns} isLoading={isLoading}>
      <DataTableToolbarSection>
        <DataTableSearchFilter placeholder="Search..." />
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

## Where to Learn More

- **Online**: https://niko-table.com — installation, examples, component overview, API. Table examples: Simple / Basic / Faceted / Advanced / Nuqs / Server-Side / Server-Side Nuqs / Infinite Scroll / Row DnD / Column DnD / Virtualization / Aside; the Drizzle ORM guide (with a live mocked demo that shows the generated SQL) implements the server-side wire contract. Data Grid examples: Basic Grid, Cell Types, Validation, Dynamic Columns, Persistence, Server Side. For resilience: DataTableErrorBoundary (core/data-table-error-boundary).
- **Skills (AI)**: https://niko-table.com/getting-started/skills — how to install and use this skill.
- **Docs guidelines**: https://niko-table.com/contributing/documentation-guidelines
- **In-repo** (when working in niko-table-registry): `src/content/docs/` — e.g. `getting-started/installation.mdx`, `niko-table/overview/`, `data-grid/overview/`, `examples/*-table.mdx`, `examples/*-grid.mdx`.
