# Niko Table for Vue: design

Status: approved 2026-12-24. Branch: `feat/vue` (from `main`).

Marks: **[owner]** = decided by the repo owner. **[call]** = decided while writing, open to correction.

## Intent

Niko Table is React only. The owner wants to support Vue too. **[owner]**
No deadline and no outside request drives it, so quality and upkeep matter more than speed. **[call]**

A Vue developer should be able to open niko-table.com, switch to Vue, run one `shadcn-vue` command, and own a table that looks and works like the React one.

## Goals (first release)

1. Installable Vue components: core table, sorting, search, pagination, show/hide columns, row selection, faceted filters. **[owner]**
2. A Vue section at `/vue/` on the same site, with a React | Vue switch in the header. **[owner]**
3. Vue marked "Experimental" on every Vue page. **[owner]**
4. The React registry, pages and URLs do not change.

## Non-goals (first release)

- Row expansion, row menus, grouping, pinning, column resizing, drag and drop, virtualized tables, the grid, the other filters, blocks, URL state, server-side examples. Later releases, in this order: other filters, virtualized tables, grid, drag and drop. **[owner]** Row expansion, row menus, grouping, pinning and resizing come with the "other filters" release. **[call]**
- Vue support in the MCP package, the agent skills, the benchmark and Ask AI. **[call]**
- Vue 2, or shadcn-vue's Tailwind 3 / Radix Vue version. **[call]**

## Anti-goals

- React code wrapped to run inside Vue.
- React patterns that read badly in Vue (render props, updater callbacks, `useMemo` copies).
- React pages that make a reader wade through Vue, or the reverse.
- React changes blocked by Vue while Vue is Experimental.

## Facts this rests on (checked 2026-12-24)

- `@tanstack/vue-table` and `@tanstack/react-table` are both 9.3.7 on the same `table-core`. The repo is locked at 9.3.1: use the same version for both packages. Vue uses `useTable`, `tableFeatures` and `FlexRender`; `data` may be a ref or getter; read state with `table.atoms.<slice>.get()` inside `computed` or a template. `table.Subscribe` is deprecated.
- `shadcn-vue` 2.9.0 installs items from a URL or a `components.json` namespace. Its base is Reka UI. It has every component the first release uses (button, table, checkbox, dropdown-menu, popover, command, input, badge, separator, tooltip, select, skeleton, kbd, alert). It has no `sortable`.
- shadcn-vue components are PascalCase `.vue` files in `ui/<name>/` with an `index.ts`, so `import { Button } from "@/components/ui/button"` works.
- Icons come from `@lucide/vue` (`lucide-vue-next` is the old name).
- `@astrojs/vue` 7.1.7 supports Astro 7, which the site runs, and can sit beside `@astrojs/react`.
- The React items this release mirrors hold about 13,000 lines, 7,500 of them in `data-table-core`, which also ships features left out here.

## Approaches

1. **Own Vue pages on the same site and repo. Picked. [owner]** One design, domain and search; clean pages for each reader. Costs a second set of pages.
2. Vue as one more choice in the Base UI / Radix switch. Fewer pages, but text and snippets on about 70 pages are written for React and would need two versions mixed together.
3. A separate site and repo. Cleanest split, but two sites to maintain and no search traffic at the start.

## Code layout [call]

```
src/registry/vue/
  niko-table/{core,components,filters,lib,config}/  + types.ts
  examples/niko-table/
src/previews/vue/ui/          stock shadcn-vue components, read-only, for previews and tests
registry-vue/__tests__/
registry.vue.json             items for the Vue build
public/r-vue/<item>.json      build output, committed like public/r*
tsconfig.vue.json
```

- Vue is not under `src/registry/bases/`: those four trees share one file list, and Vue does not match it.
- Inside the Vue tree, `@/components/niko-table/*` and `@/components/ui/*` point at the Vue tree and `src/previews/vue/ui`, through `tsconfig.vue.json`, the Vitest project and the preview build. The existing previews already remap paths per base (`scripts/vite-base-variants.mjs`); follow that idea. It handles neither `.vue` files nor `ui/<name>/index.ts` folders today.
- Vue files are `<script setup lang="ts">` single-file components, one component per file, PascalCase (`core/DataTableRoot.vue`). Plain TypeScript files keep their React names. No barrel files.
- The root `tsconfig.json`, ESLint and Prettier must handle or exclude the Vue tree; `vue-tsc -p tsconfig.vue.json` joins `pnpm build`.

### Shared logic

These files in `lib/` import no React: `constants`, `format`, `slider-range`, `create-scroll-handler`, `filter-functions`, `filter-rows`, `row-models`, `row-click`, `flex-columns`, `data-table`, `data-table-features`, `build-faceted-options`. The Vue tree holds copies of the ones it needs. The only allowed difference is the package name, `@tanstack/react-table` to `@tanstack/vue-table`, and comments that talk about React.

A test compares the code of each copy, comments ignored, with the Base UI tree after that swap and fails on any other difference. So a fix to shared logic has to reach Vue at once; this is the one place a React change touches Vue.

`types.ts` and `config/data-table.ts` hold React types or icons, so Vue has its own versions. A feature group used only by left-out features may still be registered in `data-table-features`, to keep that file identical.

## Component design

Same names, same nesting, same two layers (`components/` reads context, `filters/` takes a `table` prop) as React.

```vue
<DataTableRoot :data="products" :columns="columns" v-model:sorting="sorting">
  <DataTableToolbarSection>
    <DataTableSearchFilter />
    <DataTableFacetedFilter accessor-key="category" />
    <DataTableViewMenu />
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableEmptyState />
    </DataTableBody>
  </DataTable>
  <DataTablePagination />
</DataTableRoot>
```

- **Context:** `provide` / `inject`. `useDataTable()` throws a clear error outside `DataTableRoot`.
- **State:** each slice is a `v-model`: `sorting`, `pagination`, `columnFilters`, `globalFilter`, `rowSelection`, `columnVisibility`, `columnOrder`. Unbound, the table keeps its own state. Bound, it follows the ref. `@update:sorting` alone only listens. Handlers get the new value, never TanStack's updater function. This replaces React's `state` plus `on…Change` pair.
- **Changing data:** adding, removing or replacing rows in a reactive array (`push`, `splice`, `rows[0] = {...}`) updates the table, as does assigning a new array. Changing one field inside a row (`rows[0].price = 5`) does not reliably update sorting, filters or cells: replace the row object, or assign a copy of the array (`rows = [...rows]`) after the edit. The shared `row-models` caches each row's values, and watching every field would slow down big tables. Documented on the installation and introduction pages, with a test and an example. **[owner]**
- **Any other TanStack option** (`meta`, `getSubRows`, `enableMultiSort`...) goes in one `options` prop. React takes these as loose props, but Vue components must declare theirs. The named props and `v-model`s win over `options`. **[call]**
- **Other root props** keep their React names and defaults: `config`, `getRowId`, `isLoading`, `enableRowSelection`, `initialState`, `globalFilterFn`, and a ready-made `table`. `autoResetPageIndex` stays `false` by default. `onRowSelection` becomes the `row-selection` event.
- **Custom UI is slots,** never props. Column `header` and `cell` in column definitions are TanStack's own contract: they return a string, `h(...)` or a component, as shadcn-vue's docs do.
- **Feature detection:** adding `<DataTablePagination />` turns pagination on, as in React. It must hold on the first render and in server output, so a paged table never flashes all rows. A feature mounted later (`v-if`) also turns on.
- **Rendering:** a change to one row's selection must not re-render every row.
- **shadcn-vue pieces only** for controls. Triggers use Reka's `as-child`.
- **Table element:** `data-table-ui` ships only if stock shadcn-vue `table` cannot give a single keyboard-focusable scroll box owned by `DataTable`. If it ships, it must not break a user's other tables. (Built without it: `DataTable` renders its own scroll box and `<table>`.)

### Smaller pieces in the mirrored items [call]

- **In:** the error boundary, row click, scroll callbacks, multi-row column group headers, and the column actions menu that holds the sort and hide items.
- **Later:** scroll-to-row and flash hooks.
- **Dropped:** `getRowMemoKey`, which exists for React's re-rendering.
- **Better than React:** a feature piece inside a user's own wrapper component also turns its feature on, once it mounts. On the server only pieces placed directly in the root are seen, so set `config` for the rest.

### Behaviour to match

The React version is the spec: labels, keyboard use, ARIA, search and filter rules, faceted counts, empty and loading states. Existing React tests for in-scope features state most of this; port the ones that test behaviour, not React internals. Any deliberate difference is listed on the Vue introduction page.

## Registry items

Eleven items, same names as React, served from `https://niko-table.com/r-vue/{name}.json`:

`data-table-core`, `data-table`, `data-table-pagination`, `data-table-search-filter`, `data-table-view-menu`, `data-table-faceted-filter`, `data-table-clear-filter`, `data-table-selection-bar`, `data-table-column-sort`, `data-table-column-hide`, `data-table-column-faceted-filter`.

- `data-table-core` ships only what this release uses.
- Users set `"@niko-table": "https://niko-table.com/r-vue/{name}.json"` in `components.json`, then run `npx shadcn-vue@latest add @niko-table/data-table`.
- Files ship without a `target`, so they land in the app's own components folder (Nuxt 4, Laravel). Composables sit in `lib/`: the CLI would take a `composables` folder for the app's.
- Every item lists all files it imports; a test checks it, as for React.
- Built in `pnpm registry:build`. The same source gives the same bytes.

## Site

- **Pages** (`src/content/docs/vue/`): introduction (at `/vue`), installation, components (API for all shipped pieces), and five examples: simple, basic, search, row selection, faceted filter. Example slugs mirror React's (`/vue/examples/basic-table`). The other pages need a small page map: Vue introduction to `/getting-started/introduction`, installation to `/getting-started/installation`, components to `/niko-table/overview/components`. The row selection and faceted examples leave out the export button and the slider and date filters.
- **Page titles** end in "for Vue", so search results and site search are clear.
- **Switch:** React | Vue in the header, on desktop and phone. It goes to the matching page, or to that framework's introduction when there is none. The address decides the framework; nothing is saved.
- **Sidebar:** Vue pages show Vue links only. React pages show today's sidebar.
- **Previews:** live Vue tables with a Preview | Code toggle. No Base UI / Radix picker on Vue pages.
- **Vue code loads only on Vue pages.**
- **Header links** (Docs, Table Examples and so on) keep pointing at React.
- **llms.txt** and **llms-full.txt** get a separate Vue section. Ask AI leaves Vue pages out, so React answers do not mix in Vue code.
- Both changelogs, README and AGENTS.md are updated. AGENTS.md says: Vue is outside the four-tree rule while Experimental, except for the shared logic files.

## Done means

1. `pnpm test`, `pnpm lint` and `pnpm build` pass, with `vue-tsc` in the build.
2. The items install with the real CLI into a fresh Vite app and a fresh Nuxt app; both type-check and build, and Nuxt shows no hydration warnings.
3. Every Vue example is used in a real browser at desktop width and 390px, by mouse and by keyboard, with no sideways page scroll.
4. Existing preview, accessibility and SEO checks cover the Vue pages.
5. Files in `public/r`, `r-radix`, `r-aria` and `r-ui-sdk` are byte-for-byte unchanged.

## Order of work and off-ramp [call]

Build one thin slice first: `DataTableRoot`, header, body and pagination, installed into a fresh Vite and a fresh Nuxt app. It proves the riskiest parts (feature detection on the server, the CLI, path mapping, Vue beside React in Astro). If one of them cannot work as designed, stop and bring it back to the owner before porting the rest.

Work ends as a pull request. Merging and deploying are the owner's.

## Left to the builder

How feature detection is done, how the drift test is written, whether `shadcn-vue build` or a script writes `r-vue`, how the sidebar is filtered, and how the header region is split into files.
