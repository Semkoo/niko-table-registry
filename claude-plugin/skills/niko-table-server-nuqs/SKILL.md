---
name: niko-table-server-nuqs
description: >-
  Wire Niko Table to server data and the URL. Use for server-side pagination,
  sorting, filtering and search, manualPagination, manualSorting,
  manualFiltering, pageCount, totalCount, infinite scroll with onNearEnd,
  Drizzle ORM, Prisma or Supabase backends, and syncing table state to the URL
  with nuqs (shareable, bookmarkable tables, NuqsAdapter, useQueryStates).
  Assumes the table is already set up; see niko-data-table for structure and
  imports.
---

# Niko Table: server-side data and URL state

Table structure, install and imports are in the `niko-data-table` skill.

**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.

## Server-side

- Set `config.manualPagination`, `manualSorting` and `manualFiltering` on `DataTableRoot`, plus `config.pageCount` (`Math.ceil(totalCount / pageSize)`).
- Pass `totalCount` to `DataTablePagination`.
- Set `maxHeight` on `DataTable` so page-size changes scroll.
- Send one plain JSON request, so any backend fits: `{ page, pageSize, sorting, search, columnFilters }` returns `{ data, total, facets }`.
- Go back to the first page when the sorting, filters or search change.
- Show that a search is running: `<DataTableSearchFilter isSearching={isFetching} />`.
- Infinite scroll: use `onNearEnd` on `DataTableVirtualizedBody`, not `onScrolledBottom`. Skip the call while `isFetching`.
- In mock data, never use `Math.random()` or `Date.now()`. Use values based on the index.

Working code: `references/server-side-table.md` and `references/infinite-scroll-virtualized-table.md`

## Reading the filters on the server

- **Column filter values** come in two shapes: a plain value from a toolbar or header filter, or a rule with an `operator` from the filter menu.
- **Search text:** `getSearchText(query.search).trim()` from `lib/data-table`. Empty text means no search, so spaces alone hide nothing.
- **OR rules** come in `query.search` as `{ filters, joinOperator, search? }`. A row must match the rules and the text. Read AND before OR, as SQL does.
- **Dates from `DataTableDateFilter`:** a range is `[from, to]` in milliseconds, and an open end is `null` in JSON.
- **Extra date choices** come after the dates, as text: `[from, to, "tba"]`, or only `["tba"]` when no day is picked. Tell them apart by type, not position. A row matches the dates or any choice, and `"empty"` means no date:

```ts
const values = Array.isArray(value) ? value : [value]
const choices = values.filter(v => typeof v === "string")
const [from, to] = values.filter(v => typeof v !== "string")
```

- **Drizzle:** a picked day is a day where the user is. Send `timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone` with the request, and use `startOfDay(time, timeZone)` from `references/drizzle-orm.md`

## URL state (nuqs)

[nuqs](https://nuqs.dev/) keeps the page, sorting, filters and search in the URL, so a table view can be shared. Ask the user to install `nuqs` with their package manager, then wrap the app in the `NuqsAdapter` for your framework (`nuqs/adapters/next/app`, `nuqs/adapters/next/pages` or `nuqs/adapters/react`).

- **Parsers:** `parseAsInteger.withDefault(0)` for the page index and `.withDefault(10)` for the page size (a zero page size breaks the query), `parseAsJson` for sorting and filters, `parseAsString` for the search.
- **URL to table:** `useQueryStates(parsers, { history: "replace" })`, then pass `state={{ pagination, sorting, columnFilters, globalFilter }}` to `DataTableRoot`.
- **Table to URL:** save each slice in its handler: `onPaginationChange`, `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange`. A slice without its handler cannot change.
- **Filter menu rules:** save them with `serializeFiltersForUrl` and load them with `normalizeFiltersFromUrl`, both from `lib/data-table`.

Working code: `references/server-side-nuqs-table.md` and `references/advanced-nuqs-table.md`

## Search with OR rules

The search and the OR rules share one `globalFilter`: plain text, or `{ filters, joinOperator, search? }`. When you control it, keep both. The helpers come from `lib/data-table`:

```tsx
// New OR rules: keep the search.
setGlobalFilter(prev => withSearchText({ filters, joinOperator }, getSearchText(prev)))
// No OR rules left: only the search stays.
setGlobalFilter(getSearchText)
```

In the URL, use two params (`search` and `global`) and join them with `withSearchText(urlParams.global, urlParams.search)`.
