# Vue version: the full copy

**Goal:** everything Niko Table has for React, for Vue, tried in a real browser. The owner asked for it on 2026-12-24 ("a full full copy for vue and smoke tested"). This replaces the "Later" list in the first release's spec; nothing is pushed until it is all in.

**Spec:** `docs/superpowers/specs/2026-12-24-vue-version-design.md`. Its design rules hold for every piece here. The React source is the behaviour spec; read the tests in `registry-base/__tests__` for each piece and port the ones that test behaviour.

## Decisions

- **Same rules as the first release** (AGENTS.md, "Vue"): `.vue` files, slots, `v-model`, `useTableFeature()`, logic in `lib/`, items in `registry.vue.json`.
- **Framework-free files are copies** and join `shared-logic.test.ts`.
- **Drag and drop:** `@dnd-kit/vue`, dnd-kit's own Vue package. Version 0.x, so its use stays inside the `*Dnd*` files.
- **Virtualized tables:** `@tanstack/vue-virtual`.
- **URL state examples:** VueUse's `useUrlSearchParams`; nuqs has no Vue version.
- **`data-table-ui` stays out:** `DataTable` renders its own scroll box.
- **`-state` examples** (a second copy of a React example with controlled state) become one example each, with `v-model`s where the state matters.
- **Agent skills, the MCP package, the benchmark page and Ask AI** are tools around the table, not the table. They stay React until the owner says otherwise.

## Tasks

Each ends with tests seen failing first, `vue-tsc`, ESLint, its registry items, a live example with a docs page in the sidebar and `src/data/frameworks.ts`, `pnpm test:previews:vue` on that page, and a commit.

- [ ] 1. **Foundation:** packages, vendored shadcn-vue pieces, framework-free `lib/` and `grid/` files, `useGeneratedOptions`, keyboard shortcuts, filter sync.
- [ ] 2. **Filters:** slider, date, sort menu, filter menu, inline filter; slider and date in column headers. Examples: advanced, advanced inline, faceted (complete).
- [ ] 3. **Export, side panel, row selection (complete).** Examples: aside.
- [ ] 4. **Rows:** expansion, tree, grouping, row menu and right-click menu, inline edit, infinite scroll, flash and scroll-to-row.
- [ ] 5. **Columns:** pin, group, resize, auto-fit, saved sizes.
- [ ] 6. **Virtualized tables,** with scaled scroll to 1M rows.
- [ ] 7. **Drag and drop:** rows, columns, both virtualized, the reorder view menu.
- [ ] 8. **Niko Grid:** cells, core, hooks, all eleven pieces, change sets. Examples: all nine grid pages.
- [ ] 9. **Filter prompt** (AI), with its optional web-llm item.
- [ ] 10. **Server side:** server, URL state and Drizzle examples.
- [ ] 11. **Blocks:** all ten, installable, each with its page.
- [ ] 12. **Docs and wrap-up:** API pages for all of it, "What is missing" on the introduction, changelogs, every registry item in fresh Vite and Nuxt apps, every page in a browser at 1280px and 390px, independent review.

## Supported shadcn-vue

The current one only, on Reka UI. The older Radix Vue version is out (owner's decision, 2026-12-24).

## Documentation

`registry-vue/__tests__/docs.test.ts` fails when a component, prop, event, composable, column setting, config option or `DataTable*` type is missing from `src/content/docs/vue`, or when the docs name a component or path that does not exist. Pages: `components.mdx` (what goes in a template), `api.mdx` (what goes in a script), one page per example, and their own pages for the grid. It cannot tell whether a sentence is true: the final review reads every page against the source.

## Done means

A script lists every React item, block, example page and exported component, and finds its Vue twin or a line in an allow-list with a reason. It runs in `pnpm test`.
