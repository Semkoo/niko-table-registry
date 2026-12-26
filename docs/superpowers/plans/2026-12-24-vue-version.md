# Niko Table for Vue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the first Vue release of Niko Table: an installable `shadcn-vue` registry and a Vue docs section on the same site.

**Architecture:** A separate Vue tree (`src/registry/vue/`) of single-file components over `@tanstack/vue-table`, sharing byte-checked copies of the framework-free logic. Items build to `public/r-vue`. The Astro site gets `@astrojs/vue` and a `/vue` docs section.

**Tech Stack:** Vue 3.5, `@tanstack/vue-table` 9.3.7, `reka-ui` 2, shadcn-vue 2.9, `@lucide/vue`, Tailwind 4, Astro 7 + Starlight, Vitest, `@vue/test-utils`, `vue-tsc`.

**Spec:** `docs/superpowers/specs/2026-12-24-vue-version-design.md`

**Execution:** Native (inline, one final independent review). The owner asked to go straight from plan to build.

## Global Constraints

- `public/r`, `public/r-radix`, `public/r-aria`, `public/r-ui-sdk` stay byte-for-byte unchanged against `main`.
- `@tanstack/vue-table` and `@tanstack/react-table` on the same version.
- Vue files: `<script setup lang="ts">`, one component per file, PascalCase, no barrels. Import paths a user has: `@/components/niko-table/*` or relative inside the tree, `@/components/ui/<name>`, `@/lib/utils`.
- Same component names, labels, ARIA and class names as the Base UI tree. That tree is the behaviour spec: port from the file of the same kebab-case name.
- UI goes in slots, never props. No `any`. No native `<select>`, checkbox or `<details>`.
- `src/previews/vue/ui/**` is vendored: never edited.
- Mock data is deterministic. Every page works at 390px with no sideways scroll.
- Commits carry no Claude attribution.

## Review Focus

1. Two updates to one slice in the same tick (`v-model` bound): both must apply. Task 2.
2. A parent that ignores or changes an update: the table shows the parent's value. Task 2.
3. Rows that arrive after mount: page count, faceted options and counts update. Tasks 3 and 6.
4. A feature piece behind `v-if`, or inside the user's own component: its feature turns on when it mounts. Task 2.
5. Two tables on one page: no shared ids, labels point at their own control. Task 3.

## Decisions the tasks share

**Feature detection:** `detectFeatures(vnodes, columns)` walks the root's default slot and the column headers once, in setup, by component name (`__name` or `name`). It makes the first render and server output right. Each `Table*` / `DataTable*` piece also calls `useTableFeature(requirements)` in its setup, which turns its feature on when it mounts. This also covers pieces inside a user's own component, so React's "filter is ignored" warning is not needed. That replaces the spec's "follows React's detection rules" line; update the spec in Task 2.

**State:** `useTableState(props key, emit, initial)` holds one shallow ref per slice. A set writes the ref at once and emits `update:<slice>`; when the prop is bound and the parent has not taken the value by the next tick, the ref goes back to the prop.

**Rows:** `DataTableBodyRow` takes `row`, `displayIndex`, `isSelected`, `isExpanded`, `isClickable`. Each cell renders through TanStack's `FlexRender` component, so a cell that reads selection redraws alone.

---

### Task 1: Tooling, vendored UI and shared logic

**Files:**

- Modify: `package.json`, `vitest.config.ts`, `tsconfig.json` (exclude), `eslint.config.ts`, `.prettierignore` if vendored files need it
- Create: `tsconfig.vue.json`, `src/registry/vue/tsconfig.json`, `src/previews/vue/ui/**` (CLI output, style `reka-nova`)
- Create: `src/registry/vue/niko-table/lib/{constants,format,slider-range,create-scroll-handler,filter-functions,filter-rows,row-models,row-click,data-table,data-table-features,build-faceted-options}.ts`, `config/data-table.ts`, `types.ts`
- Test: `registry-vue/__tests__/shared-logic.test.ts`, `registry-vue/__tests__/setup.ts`

**Interfaces — Produces:** `types.ts` exports the React names (`DataTableColumnDef`, `DataTableColumns`, `DataTableRow`, `DataTableColumn`, `DataTableInstance`, `Option`, `GlobalFilter`, `ExtendedColumnFilter`, ...) on Vue types; `icon?: Component`. `DataTableInstance<TData> = VueTable<DataTableFeatures, TData>`. The Vitest project is named `vue`.

- [ ] Write `shared-logic.test.ts`: for each shared file, `codeOf(vueFile) === codeOf(baseFile).replaceAll("@tanstack/react-table", "@tanstack/vue-table")`, where `codeOf` prints the TypeScript AST with `removeComments: true`; plus one case proving a changed statement fails.
- [ ] Run `pnpm vitest run --project vue`: fails, files missing.
- [ ] Install packages, vendor the UI, add the files. `flex-columns` is left out: only resizing uses it.
- [ ] Run the test and `pnpm vue-tsc --noEmit -p tsconfig.vue.json`: both pass. Existing projects still pass.
- [ ] Commit `feat(vue): tooling and shared logic`.

### Task 2: Core table

**Files:**

- Create in `src/registry/vue/niko-table/`: `config/feature-detection.ts`; `composables/{use-table-state,use-data-table,use-column-header}.ts`; `core/{DataTableRoot,DataTable,DataTableHeader,DataTableBody,DataTableBodyRow,DataTableEmptyBody,DataTableSkeleton,DataTableLoading,DataTableLoadingMore,DataTableErrorBoundary}.vue`; `components/{DataTableEmptyState,DataTableEmptyIcon,DataTableEmptyMessage,DataTableEmptyFilteredMessage,DataTableEmptyActions,DataTableEmptyTitle,DataTableEmptyDescription,DataTableColumnHeaderRoot,DataTableColumnHeader,DataTableToolbarSection}.vue`
- Test: `registry-vue/__tests__/{root,state,feature-detection,body,ssr}.test.ts`

**Interfaces — Produces:**

- `useDataTable<TData>(): { table: DataTableInstance<TData>; columns: ComputedRef<DataTableColumns<TData>>; isLoading: ComputedRef<boolean>; toggleRowSelection(rowId: string, shiftKey: boolean): void }`, throws `"useDataTable must be used within DataTableRoot"`.
- `useTableFeature(requirements: FeatureRequirements): void`, does nothing outside a root.
- `useColumnHeader<TData, TValue>(): { column: DataTableColumn<TData, TValue> }`, throws outside `DataTableColumnHeaderRoot`; `useOptionalColumnHeader()` returns `undefined`.
- `DataTableRoot` props: `columns`, `data`, `table`, `config`, `getRowId`, `isLoading`, `enableRowSelection`, `initialState`, `globalFilterFn`, `options`, `class`; `v-model`s `sorting`, `pagination`, `columnFilters`, `globalFilter`, `rowSelection`, `columnVisibility`, `columnOrder`; event `row-selection` with the selected rows.
- `DataTableBody` events `row-click(row, event)`, `scroll(ScrollEvent)`, `scrolled-top`, `scrolled-bottom`; prop `scrollThreshold = 50`.

- [ ] Write the tests: renders rows; `push`, `splice`, index replace and new array update rows; copying the array after a field edit updates sort order; unbound, bound and listen-only state; two same-tick updates both apply; a parent that refuses an update wins; `options.meta` reaches the table and a named prop beats `options`; pieces behind `v-if` and inside a wrapper turn their feature on; `row-click` ignores buttons; `scrolled-bottom` fires; grouped column headers get `colspan`; the error boundary shows "Table Error" and "Try Again" recovers; toggling one row redraws no other row's plain cells; `renderToString` of a 25-row table with a pagination marker prints 10 rows; pieces outside the root throw.
- [ ] Run: fail. Implement. Run: pass, `vue-tsc` clean.
- [ ] Commit `feat(vue): core table`.

### Task 3: Pagination, registry build and real installs (go / no-go)

**Files:**

- Create: `filters/TablePagination.vue`, `components/DataTablePagination.vue`, `registry.vue.json`, `scripts/build-vue-registry.mjs`, `scripts/test-install-vue.mjs`, `public/r-vue/*.json`
- Modify: `package.json` (`registry:build`, `test:install:vue`), `eslint.config.ts` and `.prettierignore` (generated output)
- Test: `registry-vue/__tests__/{pagination,registry-items}.test.ts`

**Interfaces — Produces:** item names from the spec; `registryDependencies` between items use `https://niko-table.com/r-vue/<item>.json`. `node scripts/test-install-vue.mjs --app vite|nuxt` serves the local build, creates a fresh app, installs, type-checks and builds.

- [ ] Tests: "1-10 of 25 items"; next/previous; typing a page; page size keeps the first row in view; page index falls back when rows shrink; `isFetching` disables both buttons; `totalCount`; late rows; two paginations have different input ids; every item ships every file it imports, and `dependencies` / `registryDependencies` match its imports.
- [ ] Run: fail. Implement. Run: pass.
- [ ] Install in fresh Vite and Nuxt apps. Expected: type-check and build pass, 10 of 25 rows in Nuxt's server HTML, no hydration warning in the browser console.
- [ ] **Stop and report to the owner if any of these cannot work as designed.**
- [ ] Commit `feat(vue): pagination and the r-vue registry`.

### Task 4: Column pieces and sorting

**Files:** `filters/{TableColumnTitle,TableColumnActions,TableColumnSortOptions,TableColumnSortMenu,TableColumnHideOptions,TableColumnHideMenu}.vue`, `components/{DataTableColumnTitle,DataTableColumnActions,DataTableColumnFilter,DataTableColumnSortOptions,DataTableColumnSortMenu,DataTableSortHint,DataTableColumnHideOptions,DataTableColumnHideMenu}.vue`, `composables/use-derived-column-title.ts`; test `sorting.test.ts`, `column-hide.test.ts`.

- [ ] Tests: menu sorts asc, desc and clears; labels follow `meta.variant` ("Low to High" for number); Shift adds a second sort and shows position badges; Shift held with Enter also adds; hide removes the column; hide item is absent when `enableHiding: false`; title falls back prop, `meta.label`, formatted id.
- [ ] Run: fail. Implement. Run: pass. Commit `feat(vue): sorting and column menus`.

### Task 5: Search, reset and the view menu

**Files:** `filters/{TableSearchFilter,TableClearFilter,TableViewMenu}.vue` and their `components/DataTable*` wrappers; test `search.test.ts`, `clear-filter.test.ts`, `view-menu.test.ts`.

**Interfaces:** `DataTableSearchFilter` takes `v-model` for a controlled box. View menu and faceted filter take a `trigger` slot in place of the default button.

- [ ] Tests: typing filters and the box keeps the letter while waiting; `debounceMs`; clear button; a search set elsewhere shows; OR rules in `globalFilter` survive a search; spaces alone do not show Reset; `excludeColumnIds` stay; the view menu lists only accessor columns, toggles, keeps locked ones on, and filters its list.
- [ ] Run: fail. Implement. Run: pass. Commit `feat(vue): search, reset and view menu`.

### Task 6: Faceted filters

**Files:** `composables/{use-generated-options,use-table-faceted-filter}.ts`, `filters/{TableFacetedFilter,TableFacetedFilterContent,TableColumnFilterTrigger,TableColumnFacetedFilterOptions,TableColumnFacetedFilterMenu}.vue`, matching `components/DataTable*`; test `faceted.test.ts`, `faceted-header.test.ts`.

**Interfaces:** `useGeneratedOptions(table, config?): ComputedRef<Record<string, Option[]>>`; `useTableFacetedFilter({ column, multiple, onValueChange })` returns `{ selectedValues, hasFilter, onItemSelect, onReset }` as refs and functions. The change event is `value-change`.

- [ ] Tests: options and counts from rows; counts ignore the column's own filter and follow others; single picks close, multiple stay open and show "Select one or more."; a selected value excluded by another filter stays listed; `formatOptionLabel`; static `options`; late rows add options; the clear icon works by keyboard and returns focus to the button; header filter hides caller options with count 0 unless selected.
- [ ] Run: fail. Implement. Run: pass. Commit `feat(vue): faceted filters`.

### Task 7: Row selection

**Files:** `components/DataTableSelectionBar.vue`; test `selection.test.ts`.

- [ ] Tests: "1 row selected" / "2 rows selected"; Clear emits `clear`; hidden at 0; Shift picks the range in display order after sorting; `enableRowSelection` as a rule; `row-selection` event fires on change, not on mount.
- [ ] Run: fail. Implement. Run: pass. Commit `feat(vue): selection bar`.

### Task 8: Examples and live previews

**Files:** `src/registry/vue/examples/niko-table/{simple,basic,search,row-selection,faceted}.vue`; `scripts/vite-vue-tree.mjs`; `src/components/markdown/vue-preview/{vue-preview.astro,VuePreviewLoader.vue}`; `astro.config.mts`; test `examples-smoke.test.ts`.

**Interfaces:** `<VuePreview demo="basic" />`. The Vite plugin resolves `@/components/niko-table/*` and `@/components/ui/*` to the Vue tree only for importers under `src/registry/vue` and `src/previews/vue`.

- [ ] Smoke test mounts each example and expects its first row. Fail, implement, pass.
- [ ] Check in `pnpm dev`: a React page still works and loads no Vue code; a Vue preview is interactive.
- [ ] Commit `feat(vue): examples and live previews`.

### Task 9: The Vue docs section

**Files:** `src/content/docs/vue/{index,installation,components}.mdx`, `src/content/docs/vue/examples/{simple,basic,search,row-selection,faceted-filter}-table.mdx`; `src/data/{sidebar,frameworks}.ts`; `src/components/overrides/{sidebar,social-icons}.astro`; `src/pages/llms{,-full}.txt.ts`, `scripts/build-ai-bundle.mjs`; test `src/data/__tests__/frameworks.test.ts`.

**Interfaces:** `counterpart(path: string): { react: string; vue: string }` in `frameworks.ts`.

- [ ] Tests: `/examples/basic-table` pairs with `/vue/examples/basic-table`; an unmatched React page pairs with `/vue`; an unmatched Vue page pairs with `/getting-started/introduction`; every mapped page exists; the AI bundle has no `/vue` text; llms.txt has a Vue heading.
- [ ] Write the pages in the site's voice. Each says "Experimental". The introduction lists what is missing and how it differs from React, including the row edit rule.
- [ ] `pnpm check:sidebar`, `pnpm build`. Commit `docs(vue): Vue section and framework switch`.

### Task 10: Wrap-up

- [ ] Both changelogs, `README.md`, `AGENTS.md`, `src/content/docs/getting-started/introduction.mdx` link; CI runs `test:install:vue`.
- [ ] `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:previews`, `pnpm test:a11y`, `pnpm test:seo`: all pass, and the preview and accessibility scripts visit `/vue` pages.
- [ ] Real browser, each Vue example, 1280px and 390px, mouse and keyboard, no console errors.
- [ ] `git diff --stat origin/main -- public/r public/r-radix public/r-aria public/r-ui-sdk` prints nothing.
- [ ] Independent review of the whole branch; fix what is real.
- [ ] Commit, then ask the owner before pushing and opening the pull request.
