# Niko Table for Svelte Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything Niko Table has for Vue, for Svelte 5 and shadcn-svelte: 48 install items, every example, ten blocks, docs, tests and CI.

**Architecture:** A hand-written Svelte tree at `src/registry/svelte/`, beside Vue's. Framework-free `lib` files are tested copies. `DataTableRoot` holds the table, reads which pieces are nested through a server probe, and shares state by context.

**Tech Stack:** Svelte 5 runes, shadcn-svelte (Bits UI), @tanstack/svelte-table 9, @tanstack/svelte-virtual, @dnd-kit/svelte, Astro 7 with @astrojs/svelte, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-svelte-version-design.md` (and the Vue design it builds on).

**Behaviour spec for every piece:** the Vue file of the same name in `src/registry/vue/`, and its tests in `registry-vue/__tests__/`. Same labels, keyboard use, ARIA and rules. Port each test that states behaviour, with its values, to `registry-svelte/__tests__/` under the same file name. That is what "port the test" means below.

## Global Constraints

- Do not change `src/registry/bases/**`, `src/registry/vue/**`, `src/previews/{radix,aria,ui-sdk,vue}/**`, `public/r`, `r-radix`, `r-aria`, `r-ui-sdk`, `r-vue`, or any React or Vue URL.
- `src/previews/svelte/ui/**` is what the shadcn-svelte CLI writes: never edit it.
- Written the way Svelte developers write: Svelte 5 runes, `<script lang="ts">`, one component per file in PascalCase, `.svelte.ts` for files with runes, no barrel files. Do not translate React or Vue line by line.
- UI goes in as snippets or children, never through props. Small pieces the caller nests. One component per row action.
- shadcn-svelte components for every control: no native select, checkbox, radio, date or range input, and no `<details>`. Triggers use Bits UI's `child` snippet.
- No `any`. Cell value type is the one Vue has (`DataTableCellContext<TData>`, value `unknown`).
- Installs are à la carte. TanStack features are registered only in `lib/data-table-features.ts`; shared code works with any group removed (optional calls, `?.`).
- Every control has an accessible name and works by keyboard with visible focus. No sideways page scroll at 390px.
- Component, prop and item names equal Vue's, in camelCase. Differences: `bind:x` for `v-model:x`; `on…` callback props get the new value; snippets `nameCell`, `nameHeader`, `nameAggregated`, `header`; the open-row snippet is `expandedRow`.
- Source imports are what a new shadcn-svelte app writes: `#lib/components/ui/<name>/index.js`, `#lib/utils.js`. Relative imports inside `niko-table/`.
- Mock data is deterministic: no `Math.random()`, no `Date.now()`.
- Commits are small, with no AI attribution lines. Never push. Never use `--no-verify`.
- Kill only processes you started; use your own port. No personal or project details in requests to outside services.

## Review Focus

- A paged table inside the user's own wrapper component: the server's HTML has one page of rows, not all. (Task 1)
- `rows.push(row)`, `splice` and `rows[0] = {…}` on a `$state` array: the table shows the change. (Task 1)
- A nested piece that uses Svelte's experimental `await`: no server error, or a message naming `config`. (Task 1)
- Two tables on one page, and a table mounted by navigation without server HTML: each finds its own features, and all rows never flash. (Task 1)
- A project that already has an edited `button`: installing Niko Table without `-o` leaves it as it was. (Task 1)

---

### Task 1: Thin slice of the tree, its build and a real install

**Files:**

- Create: `src/registry/svelte/niko-table/{core,components,filters,lib,config}/` (what `data-table-core`, `data-table`, `data-table-pagination`, `data-table-column-sort` need, minus row menus, grouping, expansion, resizing, which later tasks add), `types.ts`; `src/registry/svelte/examples/niko-table/{simple,basic}.svelte`; `src/previews/svelte/ui/**` (CLI output); `registry.svelte.json`; `tsconfig.svelte.json`; `scripts/build-svelte-registry.mjs`; `scripts/test-install-svelte.mjs`; `public/r-svelte/**`
- Modify: `package.json`, `vitest.config.ts`, `eslint.config.ts`, Prettier config and ignore files, `.husky/pre-commit` if Vue has a line there
- Test: `registry-svelte/__tests__/{root,body,sorting,pagination,feature-detection,ssr,state,cell-snippets,shared-logic,registry-items,imports,parity}.test.ts`

**Interfaces — produces:**

- `useDataTable<TData>()` in `lib/use-data-table.svelte.ts`: throws outside `DataTableRoot`
- `useTableFeature(requirements: FeatureRequirements)` in `lib/use-table-feature.svelte.ts`: a piece calls it during setup; it feeds the probe, or turns the feature on when mounted later; does nothing outside a root. `FeatureRequirements` in `config/feature-detection.ts`, keys as Vue's
- `DataTableRoot` props as Vue's, each slice `$bindable`; snippets as in Global Constraints
- `withColumnSnippets(column, snippets)` in `lib/column-snippets.ts`
- package scripts `test:install:svelte`, `registry:build` (extended), `build` (with `svelte-check`); Vitest project `svelte`
- `registry.svelte.json`: files only; the script works out npm packages, shadcn-svelte components and other items (full URLs), and swaps `#lib` imports for `$UI$ $COMPONENTS$ $UTILS$ $HOOKS$ $LIB$`

- [ ] Vendor every shadcn-svelte component that `src/previews/vue/ui` has a counterpart for, with the real CLI, and commit it alone.
- [ ] Copy the framework-free files this slice needs and port `shared-logic.test.ts`. Its list holds the copied files; a second list names those still to come, and a file in both fails.
- [ ] Write the tests for the five Review Focus lines and port the Vue tests for these pieces. Run `pnpm vitest run --project svelte`; expect failures for missing modules.
- [ ] Build the pieces until they pass. The working probe to start from: `/private/tmp/claude-501/s/324599519734/scratchpad/svelte/app/src/lib/nt/` (throwaway quality: `Root.svelte`, `Probe.svelte`, `Ready.svelte`, `context.ts`).
- [ ] `parity.test.ts`: compares `registry.svelte.json` items with `registry.vue.json`, and `/svelte` pages with `vuePages`, against `NOT_YET` lists that fail when they name something that exists.
- [ ] `test-install-svelte.mjs`: fresh SvelteKit app and fresh Vite + Svelte app, items served from localhost, installed with the real CLI, `svelte-check`, production build, run in Chromium with no console errors or hydration warnings, and no `svelte/server` code in the browser files. An edited `button` stays as it was. Follow `scripts/test-install-vue.mjs`.
- [ ] `pnpm test`, `pnpm lint`, `pnpm build`; commit.

### Task 2: Find why keyboard drag fails in `vite dev`

**Files:** Create: `docs/superpowers/notes/2026-12-25-dnd-kit-svelte-keyboard.md` (cause, evidence, the fix or workaround Task 8 must use, and a ready-to-file report if the fault is dnd-kit's). Work in a scratch folder; the failing app is `/private/tmp/claude-501/s/324599519734/scratchpad/svelte/app`, route `/dnd`.

- [ ] Find the cause. A repeated check: 18 keyboard moves, all right, in `vite dev` and in a production build.
- [ ] Prove the fix or workaround with that check. Post nothing anywhere. Commit the note.

### Task 3: Svelte on the site, and CI

**Files:**

- Create: `src/content/docs/svelte/{index,installation}.mdx`, `src/content/docs/svelte/examples/{simple,basic}-table.mdx`, `src/components/markdown/svelte-preview/**`, `scripts/vite-svelte-tree.mjs`, `scripts/test-svelte-previews.mjs`
- Modify: every shared file that names Vue today (`git grep -il vue -- src/components src/data src/lib src/pages src/route-data.ts scripts .github astro.config.mts AGENTS.md README.md`), where Svelte needs the same
- Test: `src/data/__tests__/{frameworks,changed-parts}.test.ts`, the `src/lib/__tests__` files that cover Vue

**Interfaces — produces:**

- `src/data/frameworks.ts`: `sveltePages`, `isSveltePage(path)`, `counterpart(path): { react: string; vue: string; svelte: string }`. Every Vue and React answer it gives today stays the same
- `changedParts(files): { react: boolean; vue: boolean; svelte: boolean }`; the script prints three lines
- `<SveltePreview demo="…" />` for MDX; `pnpm test:previews:svelte [--only x] [--browser firefox|webkit]`

- [ ] Write the failing tests: each framework's own files run only its tests; `package.json`, the lockfile, `astro.config.mts` and an unknown file run all three; README runs none; no base commit runs all three; the switch goes page to page in all six directions and to the framework's home when there is no twin.
- [ ] Implement; update both workflows as the spec's CI section says.
- [ ] Check the header switch at 390px. Check that React and Vue pages load no Svelte code and Svelte pages load neither of the others.
- [ ] `pnpm build`, then `pnpm test:previews:svelte` in Chromium, Firefox and WebKit at 1280px and 390px, `pnpm test:previews:vue`, `pnpm test:seo`. Commit.

**Gate:** Tasks 1 to 3 are the off-ramp slice. If the probe, the site or the install cannot work as designed, rule on the safest option and write it down for the owner.

### Task 4: Core table, complete

**Items:** `data-table-core` and `data-table` complete (row menus, right-click menu, grouping, expansion, tree, empty states, resizing hooks, flash and scroll-to-row, error boundary, shortcuts), `data-table-column-hide`, `data-table-search-filter`, `data-table-clear-filter`, `data-table-view-menu`, `data-table-faceted-filter`, `data-table-column-faceted-filter`, `data-table-selection-bar`, `data-table-export-button`, `data-table-aside`.
**Examples and pages:** search, row-selection, faceted, aside, row-expansion, tree-table, grouping, row-context-menu, inline-edit, infinite-scroll-table.
**Tests to port:** trimmed-features, search, clear-filter, view-menu, faceted, faceted-header, selection, export-csv, aside, rows, row-menu, shortcuts, example-details, examples-smoke, example-installs, docs (API pages), review-fixes.
**Produces:** `components.mdx` and `api.mdx` for all of it; every later task adds its own part.

- [ ] Port the tests, see them fail, build, see them pass.
- [ ] Items, pages, sidebar, page map, `NOT_YET` shrinks. `trimmed-features` removes each group in turn.
- [ ] Previews at both widths, install test, commit.

### Task 5: Filters

**Items:** `data-table-slider-filter`, `data-table-column-slider-filter`, `data-table-date-filter`, `data-table-column-date-filter`, `data-table-dnd-list`, `data-table-field-list`, `data-table-sort-menu`, `data-table-filter-rules`, `data-table-filter-menu`, `data-table-inline-filter`, `data-table-filter-prompt`, `data-table-filter-prompt-web-llm`.
**Examples and pages:** advanced, advanced-inline, faceted (sliders and dates), filter-prompt.
**Tests to port:** slider-date-filters, sort-menu, filter-menus, filter-rules, filter-prompt, filter-prompt-opt-in.
**Consumes:** Task 4's column and faceted pieces; Task 2's note for `data-table-dnd-list`.

- [ ] Same steps as Task 4.

### Task 6: Columns

**Items:** `data-table-column-pin`, `data-table-column-group`, `data-table-column-resize`, `data-table-column-auto-fit`, `data-table-column-sizing-persistence`.
**Examples and pages:** column-pinning, column-resize, column-resize-autofit, column-resize-persisted.
**Tests to port:** columns.
**Consumes:** Task 4.

- [ ] Same steps as Task 4.

### Task 7: Virtual tables

**Items:** `data-table-virtualized`. **Examples and pages:** virtualization-table, infinite-scroll-virtualized-table. **Tests to port:** virtualized.
**Consumes:** Task 4. **Produces:** `use-row-virtualizer.svelte.ts`, used by Tasks 8 and 9.

- [ ] Same steps as Task 4. Also 1,000,000 rows in Chromium, Firefox and WebKit: the last row can be reached, as `scripts/test-scaled-scroll.mjs` checks for React.

### Task 8: Drag and drop

**Items:** `data-table-row-dnd`, `data-table-column-dnd`, `data-table-virtualized-row-dnd`, `data-table-virtualized-column-dnd`, `data-table-view-dnd-menu`.
**Examples and pages:** row-dnd, column-dnd, virtualized-row-dnd, virtualized-column-dnd. **Tests to port:** dnd.
**Consumes:** Tasks 2, 5 (`dnd-list`), 6, 7.

- [ ] Same steps as Task 4. Previews with `--only dnd` in Chromium, Firefox and WebKit, by mouse and keyboard.

### Task 9: Niko Grid

**Items:** `data-table-grid`, `data-table-grid-changes`. **Examples and pages:** the nine grid pages and three `data-grid` pages. **Tests to port:** `grid/*`.
**Consumes:** Tasks 4, 6, 7, 8 as Vue's grid does.

- [ ] Same steps as Task 4. `redraws` holds: selecting a cell does not redraw the other rows.

### Task 10: Server and URL examples

**Examples and pages:** server-side-table, server-side-url-table, advanced-url-table, drizzle-orm, drizzle-orm-url. **Tests to port:** example-server, example-url. **Consumes:** Task 5.
**Produces:** `examples/niko-table/shared/use-url-table-state.svelte.ts` on `URLSearchParams` and `history`; the pages show SvelteKit code for the server half.

- [ ] Same steps as Task 4. Back and forward restore the table; a bad value in the URL is ignored.

### Task 11: Blocks

**Items:** the ten blocks; pages `/svelte/blocks` and `/svelte/blocks/<name>`, `/view/svelte/<name>`; `src/data/svelte-blocks.ts`; `scripts/test-svelte-blocks.mjs`. **Tests to port:** blocks. **Consumes:** all pieces.

- [ ] Same steps as Task 4, with every block at 1280px and 390px, by mouse and keyboard.

### Task 12: Docs, changelogs and the full check

- [ ] `NOT_YET` lists are empty. Manual installation page, llms.txt, social images, sitemap, "Differences" on the introduction (snippet names, `expandedRow`, children running twice on the server, changing one field in a row).
- [ ] AGENTS.md "Svelte (Experimental)", README, `CHANGELOG.md`, `src/content/docs/changelog.mdx`.
- [ ] Read every Svelte page against the source.
- [ ] Merge `feat/vue`. Run `pnpm test`, `pnpm lint`, `pnpm build`, all preview, accessibility, SEO and install tests. `git diff feat/vue -- public/r public/r-radix public/r-aria public/r-ui-sdk public/r-vue` is empty.
- [ ] Every example and block in Chromium, Firefox and WebKit at 1280px and 390px. Commit.

## Order

1 and 2 at the same time; 3; 4; then 5, 6 and 7 at the same time; 8 and 10 at the same time; 9; 11; 12. Tasks that run at the same time each have their own worktree and branch from `feat/svelte`; the controller merges them, one by one, running `pnpm test` after each merge. Files all of them touch (`registry.svelte.json`, page map, sidebar, parity lists, `components.mdx`, `api.mdx`) are resolved by keeping both sides, and `public/r-svelte` by running `pnpm registry:build`.
