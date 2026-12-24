---
name: niko-table-server-nuqs
description: >-
  Wire Niko Table to server data and the URL. Use for server-side pagination,
  sorting, filtering and search, manualPagination, manualSorting,
  manualFiltering, pageCount, totalCount, infinite scroll with onNearEnd,
  Drizzle ORM, Prisma or Supabase backends, and syncing table state to the URL
  with nuqs (shareable, bookmarkable tables, NuqsAdapter, useQueryStates).
  Assumes the table is already set up; see niko-table-setup for structure and
  imports.
---

# Niko Table: server-side data and URL state

Table structure, install and imports are in the `niko-table-setup` skill. Use direct file imports only (no barrels), for example `@/components/niko-table/core/data-table-root`.

## Server-side

- Set `config.manualPagination`, `manualSorting` and `manualFiltering` on `DataTableRoot`, plus `config.pageCount` (for example `Math.ceil(totalCount / pageSize)`).
- Pass `totalCount` to `DataTablePagination`.
- Set `maxHeight` on `DataTable` so page-size changes scroll.
- Use one serializable wire contract so any backend (SQL, Drizzle, Prisma, Supabase, REST) plugs in: `fetch(query: { page, pageSize, sorting, search, columnFilters })` returns `{ data, total, facets }`.
- Infinite scroll: on `DataTableVirtualizedBody` use `onNearEnd` (index-driven), not `onScrolledBottom`, and guard the loader with an `isFetching` flag.
- Never use `Math.random()` or `Date.now()` in mock data; use index-based values.
- Examples: Server-Side Table, Server-Side Nuqs Table, Infinite Scroll; the Drizzle ORM guide at https://niko-table.com.

## URL state (nuqs)

Sync table state (pagination, sorting, filters, search) with the URL for shareable, bookmarkable views. Use [nuqs](https://nuqs.dev/): install `nuqs` and wrap the app with the framework-specific **NuqsAdapter** in the app root (`nuqs/adapters/next/app`, `nuqs/adapters/next/pages`, or `nuqs/adapters/react`). See [nuqs adapters docs](https://nuqs.dev/docs/adapters) for setup.

- **Parsers:** Define parsers with `parseAsInteger.withDefault(0)` for `pageIndex` and `parseAsInteger.withDefault(10)` for `pageSize` (a zero page size breaks the server query), `parseAsJson` for `sort`/`filters`, `parseAsString` for `search`. Match TanStack Table state shape so URL params map 1:1 to `state`.
- **Wiring:** `useQueryStates(parsers, { history: "replace" })` → `[urlParams, setUrlParams]`. Derive `pagination`, `sorting`, `columnFilters`, `globalFilter` from `urlParams` (e.g. via `useMemo`). Pass to `DataTableRoot` as `state={{ pagination, sorting, columnFilters, globalFilter }}`. In `onPaginationChange`, `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange`, call `setUrlParams` with the updated slice so the URL stays in sync.
- **DataTableFilterMenu:** When using the filter menu with nuqs, filters in the URL are often stored as extended filter objects; convert between TanStack `ColumnFiltersState` and that shape in the handlers using `serializeFiltersForUrl` / `normalizeFiltersFromUrl` (exported from `lib/data-table` — they strip/regenerate `filterId` to keep URLs short and input focus stable). See Advanced Nuqs Table and Server-Side Nuqs Table examples at niko-table.com.
- **Search with OR rules:** both share `globalFilter`: `{ filters, joinOperator, search? }`, or the plain text without rules. Keep them in two URL params (`search`, `global`) and combine them with `withSearchText(urlParams.global ?? "", urlParams.search)`. On the server read the text with `getSearchText(query.search).trim()` and AND it with the rules. Both helpers come from `lib/data-table`.

Grids backed by a server do not paginate; see the `niko-grid-editor` skill.
