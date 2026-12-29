# AGENTS.md - Niko Table Registry

The one instruction file for every coding agent (Claude Code reads it through `CLAUDE.md`).

## Project Overview

Niko Table is a composable, shadcn-compatible data table component registry built with TanStack Table and React. The documentation site is powered by Astro Starlight. Components follow an open-code philosophy — users copy the source into their projects and own it.

## Commands

- `pnpm dev` — Start dev server (http://localhost:4321)
- `pnpm build` — Full build: `check-sidebar-slugs`, `astro check`, `tsc -p tsconfig.{radix,aria,ui-sdk}.json`, `vue-tsc -p tsconfig.vue.json`, `check-strict-index` (every `niko-table/` tree with `noUncheckedIndexedAccess` on), `pnpm run registry:build`, `astro build`
- `pnpm registry:build` — `shadcn build` from `registry.json` (Base UI, `public/r`), then `scripts/build-registry-variants.mjs` writes `public/r-radix`, `public/r-aria` and `public/r-ui-sdk` from each base's tree, and `scripts/build-artifact-skill.mjs` writes the components the `niko-table-artifacts` skill ships
- `pnpm test` — Vitest (projects `base`, `react-compiler`, `radix`, `aria`, `ui-sdk`, `vue`, `svelte`)
- `pnpm lint` — Oxlint (JS, TS) then ESLint (Vue, Svelte and Astro templates, JSON), with auto-fix
- `pnpm format` — Prettier formatting

## Project Structure

```
src/
  registry/bases/<base>/  # one tree per base: base (Base UI, the default), radix, aria, ui-sdk
    niko-table/     # what users install (as components/niko-table/)
      core/         # DataTableRoot, DataTable, context, structure components
                    # (regular, virtualized, DnD, and virtualized DnD variants)
      components/   # Context-aware wrappers (DataTable* prefix, use useDataTable())
      filters/      # Direct table prop components (Table* prefix)
      hooks/        # Table-specific hooks
      lib/          # Utilities (formatting, filtering, styles)
      grid/         # Niko Grid (editable spreadsheet layer)
      config/       # Feature detection
      types.ts      # TypeScript types
    examples/niko-table/  # Docs examples (CodePreview)
    blocks/         # Full-page blocks
  content/docs/     # Astro Starlight MDX documentation
registry-<base>/__tests__/  # tests per base (registry-base, registry-aria, registry-ui-sdk; registry-radix: only the Radix shadcn fixtures its test project uses)
```

`@/components/niko-table/*` is a path mapping, not a folder: `tsconfig.json` and the Vitest `base` project point it at `src/registry/bases/base/niko-table/*`; `tsconfig.<base>.json`, the `aria` and `ui-sdk` Vitest projects and the live previews (`scripts/vite-base-variants.mjs`) point it at that base's tree (the `radix` Vitest project runs `triggers-render.test.tsx` on Base UI's tree, rewritten as docs snippets are, against stock Radix components in `registry-radix/__tests__/ui`). Each other tree has a one-line `tsconfig.json` that extends its `tsconfig.<base>.json`, so an editor resolves imports in that tree. Base UI's tree also holds the source notes (`niko-table/README.md` and the folder READMEs, `CHANGELOG.md`, `EMPTY_STATE_COMPOSITION.md`, `PERFORMANCE_ANALYSIS.md`); they exist once and nothing ships them.

## Architecture Rules

- **Layer dependency (one-way only)**: Shared → Niko Table → Registry → Documentation
- **Two-layer component pattern**:
  - `components/` = context-aware (`DataTable*` prefix, use `useDataTable()` hook)
  - `filters/` = direct prop (`Table*` prefix, accept `table` prop)
- **No barrel exports**: Use direct file imports only (e.g. `@/components/niko-table/core/data-table-root`, `@/components/niko-table/lib/constants`) for tree-shaking and to follow the shadcn pattern. Do not add or use `index.ts` re-exports for core, components, filters, hooks, lib, or config. Types live in the single file `types.ts`.
- Registry examples must be self-contained (import only `@/components/niko-table/*` direct paths, `@/components/ui/*`, `@/lib/utils` and sibling example files)
- **Registry items list every file they import**: each `registry.json` item's `files` must include every Niko Table file those files import (or the item must depend on the item that ships it). A test in `src/registry/__tests__` fails if an item imports a file its install does not ship.
- **shadcn imports**: Niko Table's Base UI source is plain Base UI shadcn code. Import every shadcn component from `@/components/ui/<name>`, never an adapters path. Triggers take `render`, never `asChild`. Write at the call site what a base needs: every `CommandInput` gets an `aria-label` (its placeholder), and every `CommandItem` ends with `<span data-slot="command-shortcut" hidden />`. A source file imports only `@/components/ui/*` and files the install ships, so it works copied as is.
- **One source tree per base (shadcn's `registry/bases/` layout)**: every base has its own hand-kept copy of every file in `src/registry/bases/<base>/{niko-table,blocks,examples}/` (`base` for Base UI, the default; `radix`, `aria`, `ui-sdk`), importing the same paths a user's project has (`@/components/niko-table/*`, `@/components/ui/*`, `@/lib/utils`). Radix's is written for Radix (triggers take `asChild`, `checked="indeterminate"`, `collisionPadding={5}` on popover and dropdown content). React Aria's is written for React Aria (`onPress`, `isSelected`, `placement`, `TooltipTrigger` around its trigger) and imports only `@/components/ui/*`; `registry-aria/` holds its tests (`registry-base/` holds Base UI's). UI SDK's is written for UI SDK (Base UI-shaped, plus: menu items take `onSelect` so Enter runs them too, `checked="indeterminate"`, `Command` `query`/`onQueryChange`, ISO-string `Calendar` `value`/`onValueChange`, `container` on popovers and the row context menu, `delay` on each table tooltip) and imports only `@/components/ui/*`. Apply every change to every tree, adjusting only what must differ for that base; add or remove a file in every tree. Each base's registry (`public/r` for Base UI, `public/r-<base>`), live previews and docs code read its tree; `tsc -p tsconfig.<base>.json` type-checks it against `src/previews/<base>/ui` in `pnpm build`. Inline docs code snippets (not files) get Radix's and UI SDK's code from `scripts/rewrite-for-base.mjs` (UI SDK: only `indeterminate` is folded into `checked`; a snippet in a shape UI SDK writes differently, `hasUiSdkVersion`, shows UI SDK readers the same note as React Aria's); React Aria has no snippet code: a snippet that uses a shadcn component or a row-menu piece, with or without its import line (`usesAriaShapedUi` in `scripts/code-by-base.mjs`), shows React Aria readers a note pointing at the example's Code tab instead (`scripts/remark-base-code.mjs`); a snippet that uses only Niko Table components shows on every base, so keep such snippets to props every base shares. Guarded by `src/registry/__tests__/ui-imports-guard.test.ts` (same file list in every tree, each tree's imports, Radix triggers).
- **What users import**: their own `@/components/ui/<name>`, on every base. No install has an `adapters/` folder.

## Vue (Experimental)

`src/registry/vue/` holds a Vue 3 version of the core table for shadcn-vue: `niko-table/`, `examples/niko-table/`, tests in `registry-vue/__tests__/`, items in `registry.vue.json`, output in `public/r-vue`, docs in `src/content/docs/vue/`.

- **Outside the four-tree rule.** A React change does not need a Vue one, with one exception: the framework-free `lib/` files that `registry-vue/__tests__/shared-logic.test.ts` compares. Copy a change to one of those into the Vue tree.
- **Written as Vue.** `<script setup lang="ts">`, one component per file, slots for UI, `v-model` for state. Composables live in `lib/`, because the shadcn-vue CLI takes a `composables/` folder for the app's own.
- **Cells and headers are slots of `DataTableRoot`:** `#[id]-cell`, `#[id]-header`, and `#header` for every plain-text header (`lib/column-slots.ts` turns them into column definitions, so every body draws them). Examples and docs use these, never `h()`; `registry-vue/__tests__/docs.test.ts` guards it.
- **Row actions**: one component per action, which reads its row with `useDataTableRow()` and emits `select`. The table puts them together once with VueUse's `createReusableTemplate()`, and uses that `<RowMenu />` behind the "…" button and in `DataTableRowContextMenuSlot`. `registry-vue/__tests__/blocks.test.ts` guards it.
- **A piece that needs a feature** declares `defineOptions({ tableFeatures: { … } })`, on the `DataTable*` wrapper and the `Table*` piece, and the `Table*` piece calls `useTableFeature()`.
- **Listeners the component must know about** are `on…` props, used as `@…` in templates. An optional boolean prop needs `withDefaults(…, { x: undefined })`, since Vue turns a missing one into `false`.
- **Call column methods on the column** (`column.setFilterValue(…)`): TanStack v9 methods lose `this` when destructured.
- **`registry.vue.json` lists files only.** `scripts/build-vue-registry.mjs` works out the dependencies.
- `src/previews/vue/ui/**` is vendored shadcn-vue: read-only.
- **Check** with `pnpm test:previews:vue` (built site) and `pnpm test:install:vue` (fresh Vite and Nuxt apps).
- **CI on a pull request runs only the browser tests a change needs; on `main` it runs all.** `scripts/changed-parts.mjs` lists which files belong to one framework only; a file in no list runs all. Put a new framework-only folder or script in its list.
- **The Vue docs have the same pages as React's,** in the same menu order, at the React address under `/vue/`. A new React page needs a Vue one: write it, and add its address to `SAME` in `src/data/frameworks.ts` (`src/data/sidebar.ts` makes the Vue and Svelte menus from React's). Each page also explains the same sections, under the same titles; one that Vue does another way goes in that test's `reactOnly`, with the reason. `src/data/__tests__/frameworks.test.ts` guards it.

## Svelte (Experimental)

`src/registry/svelte/` holds a Svelte 5 version for shadcn-svelte, laid out as the Vue one: items in `registry.svelte.json`, tests in `registry-svelte/__tests__/`, output in `public/r-svelte`, docs in `src/content/docs/svelte/`. It is outside the four-tree rule too, and `src/previews/svelte/ui/**` is read-only.

- **What it lacks next to Vue** goes in `registry-svelte/__tests__/parity.test.ts` (files: `ONLY_VUE` and `ONLY_SVELTE`, each with the reason) and in `svelteNotYet` in `src/data/frameworks.ts` (pages; empty). A new Vue component, block, example or page needs a Svelte one, or a line there. The install items are the same, with no exceptions.
- **The Svelte docs have the same pages as React's** too, under `/svelte/`. A page in `svelteNotYet` is in no menu, switch or llms.txt. A new page's demo goes in `FEATURES` in `scripts/test-svelte-previews.mjs`. Each page also explains the sections of the Vue page, under the same titles; one that Svelte does another way, or does not have, goes in `notInSvelte` in `src/data/__tests__/frameworks.test.ts`, with the reason.
- **Written as Svelte 5.** Runes, one component per file with a kebab-case name as in shadcn-svelte (`DataTableRoot` is in `data-table-root.svelte`), snippets for UI, `bind:` for state with an `on…Change(value)` callback. Files with runes end in `.svelte.ts`. A file that exports a `use…` hook lives in `hooks/` (or `grid/hooks/`), a plain helper in `lib/`. The docs say "hooks", as shadcn-svelte does. They install as `registry:component`: the CLI would put a `registry:hook` in the app's `$lib/hooks`, away from the table. Cells and headers are snippets of `DataTableRoot` (`[id]Cell`, `[id]Header`, `header`).
- **A piece that draws something** takes `class` and merges it with `cn()`; the `DataTable*` wrapper passes it on.
- **A piece that needs a feature** calls `useTableFeature()`.
- **Check** with `pnpm test:previews:svelte` (built site), `pnpm test:drag:svelte` and `pnpm test:install:svelte` (fresh SvelteKit and Vite apps).

## Design Rules

The Key Features on the home page (`src/content/docs/index.mdx`) are promises to users. Every change keeps all eight:

- **Type-safe**: full TypeScript, no `any`. Extend `@tanstack/react-table` through module augmentation in `types.ts`, using only properties TanStack defines.
- **Accessible**: every control has an accessible name and works by keyboard alone, with visible focus (`focus-visible:` styles on controls that are hidden until hover). Form controls are the shadcn ones from `@/components/ui/*` (Select, Checkbox, Calendar in a Popover, Collapsible); a control posted with a form keeps its `name` through a hidden input. jsx-a11y lints this.
- **Responsive**: phone first. Every page works at 390px wide with no sideways page scroll; tables scroll inside their own `overflow-auto` box.
- **Customizable**: users own the source, so colours come from theme tokens (`text-success`, `bg-destructive`, `text-info`).
- **Composable**: small pieces the caller nests, each reading shared state from context. UI arrives as children or slots; a new capability is a new nestable piece. Library props that are the API contract (Base UI `render`, Suspense `fallback`) are the only UI-valued props.
- **Built from shadcn/ui**: components reuse the user's own `@/components/ui/*`. Treat `src/components/ui/**`, `src/previews/*/ui/**` and `registry-radix/__tests__/ui/**` as read-only vendored copies of shadcn and Dice UI: change Niko Table code to fit them, and report a bug in them upstream.
- **Performance**: smooth at hundreds of thousands of client rows (the grid stress test loads 1,000,000). Per-row work stays out of the render path and memoized rows get stable props.
- **State management**: state can be controlled and synced to the URL (nuqs), so a component follows the state it is given. TanStack features are registered once, in `lib/data-table-features.ts`, and only the ones used.

Breaking changes are clean breaks: move every caller to the new shape and list the rename in both changelogs.

Done means seen working: run UI changes in a real browser, at desktop width and at 390px, on each base the change touches. `pnpm test:previews` and `pnpm test:a11y` run against a built site (`pnpm build` first).

## Row Menu & Hook Conventions

- **Composable-first row actions**: define row actions ONCE as a declarative component — `function XRowMenu(props){ const row = useDataTableRow<T>(); return <><RowMenuItem …/>…</> }` using the polymorphic `RowMenuItem` / `RowMenuSub` / … from `data-table-row-menu` — and drop the SAME `<XRowMenu/>` into the kebab cell (inside `<DataTableRowMenuScope surface="dropdown">`) and the body's `<DataTableRowContextMenuSlot>`. It renders as a dropdown or context menu by the surface it reads from context. No `(row) =>` render function and no injected component maps at the call site; no duplicated item lists. Per-row opt-out uses the slot's `enabledFor` predicate.
- **Context-scope hooks must throw outside their provider**: a hook that reads a required context (e.g. `useDataTableRow`, `useRowMenuSurface`) must detect the missing provider (use a sentinel default, not `undefined`, since a legitimate value may be `undefined`/`null`) and throw an actionable error — never silently return `undefined` for callers to trip over later.
- **Body-side per-row render resolvers must return a STABLE identity** so memoized rows (`React.memo` `BodyRow`) don't re-render when the body re-renders for unrelated reasons. A resolver that closes over `children` is new each render; use the latest-ref pattern (`useRowContextMenu`): keep the fresh value in a ref and hand out a memoized object whose identity only changes when the menu appears or goes away. An open menu subscribes to that value, so it updates without its row re-rendering.
- **Read a changing value off a `column`, `row`, `cell` or `header` with `useTableValue`** (`core/data-table-context.tsx`), never straight from a component body: `const isFiltered = useTableValue(column, c => c.getIsFiltered())`. TanStack changes these objects in place, so the React Compiler keeps the old value. `table` from `useDataTable()` is a new object on every change, so reading it directly is fine. Cells and headers that callers write read these directly: every `cell.getContext()` and `header.getContext()` drawn goes through `freshContext` (`lib/render-cell-content.tsx`), which gives new stand-ins on each draw. So inside a header, depend on `column.id` or `column.columnDef` in a memo or effect, never on `column`. Only a function that draws caller-written cells (a body row) opts out with `"use no memo"`. The `react-compiler` Vitest project runs Base UI's tests with the compiler on; `react-compiler-trees.test.ts` checks the other trees match.
- **Shared table code works with any feature group removed.** Users trim `lib/data-table-features.ts`, so headers, bodies, cells and the provider call feature APIs with `?.` (`row.getIsSelected?.() ?? false`). Only `coreFeatures` is always there. `registry-base/__tests__/trimmed-features.test.tsx` guards it.
- **Bodies never import the row menu.** The menu pieces come from the nested slot element (`DataTableRowContextMenuSlot.Menu`, `.Trigger`, `.Content`), so a table without a row menu does not load the context-menu code. `src/registry/__tests__/basic-table-imports.test.ts` guards it.

## DnD Architecture

Built on `@dnd-kit`. Three tiers of components:

1. **Filters** (`/filters/`) — Low-level primitives: `TableRowDndProvider`, `TableDraggableRow`, `TableRowDragHandle`, `TableColumnDndProvider`, `TableDraggableHeader`, `TableDragAlongCell`
2. **Components** (`/components/`) — Context-aware wrappers: `DataTableRowDndProvider`, `DataTableRowDragHandle`, `DataTableColumnDndProvider`, `DataTableDraggableHeader`, `DataTableDragAlongCell`
3. **Core** (`/core/`) — Structure components:
   - Standard: `DataTableDndBody`, `DataTableDndHeader`, `DataTableDndColumnBody`
   - Virtualized: `DataTableVirtualizedDndBody`, `DataTableVirtualizedDndHeader`, `DataTableVirtualizedDndColumnBody`

**Constraint**: Row DnD should NOT be combined with sorting/filtering (data order conflicts). Column DnD IS safe to combine with any feature.

## Documentation Patterns

- MDX files in `src/content/docs/niko-table/`
- Overview API docs in `overview/` subdirectory (`core.mdx`, `components.mdx`, `filters.mdx`)
- Example pages in `src/content/docs/examples/` (`row-dnd-table.mdx`, `column-dnd-table.mdx`, etc.)
- Sidebar navigation defined in `src/data/sidebar.ts` (read by `astro.config.mts`; `pnpm check:sidebar` checks every slug has a page)
- `CodePreview` component references registry examples by name: `<CodePreview demo="niko-table/example-name" />`
- Source code buttons link to GitHub using `GITHUB_REPO_URL` env variable
- Doc page pattern: frontmatter → overview with CodePreview → installation → code examples → props tables → key points → when to use → next steps

## Agent Rules

- **Before you finish any change**: keep all four base trees in sync, then run `pnpm test`, `pnpm lint` and `pnpm build`, and commit the regenerated `public/r*`. A user-facing change also gets both changelogs (see Changelog Rules).
- **Deterministic mock data**: never use `Math.random()` or `Date.now()` in examples or mock data; use index-based values so SSR and client render match when users copy the code into Next.js or Remix.
- **Virtualized tables need a height**: the `<DataTable>` around `DataTableVirtualizedBody` must have a fixed height (`height={600}` or `className="max-h-[600px]"`).
- **Infinite scroll**: on virtualized tables use `onNearEnd` (index-driven), not `onScrolledBottom`, and guard loaders with an `isFetching` state against double fetches.
- **Commits**: never add an AI co-author trailer (`Co-authored-by: Cursor`, `Co-Authored-By: Claude`) or a "Generated with" line. Strip one a tool added before pushing.
- **Skills**: the `niko-table-best-practices` skill lives once, in `.agents/skills/`; `.claude/skills/` links to it. Edit only that copy. When you rename a skill, add the old name to `redirects` in `skills.sh.json`, so skills.sh keeps its installs, and point every older name straight at the newest one (it ignores chains). `niko-table-vue` is the only Vue skill and `niko-table-svelte` the only Svelte one, and the others are for React: a change to a Vue or Svelte component's name, prop, slot or snippet goes in its skill too. `claude-plugin/` is the Claude plugin: `scripts/build-claude-plugin.mjs` copies the text-only React skills into `claude-plugin/skills/` (never edit those), where the user runs every install command and linked examples become `references/*.md` files; its `CHANGES` list holds the wording that differs, and a new or renamed skill also goes in the table in `claude-plugin/README.md`. Never run `npx skills add` for this repo's own skills here: it replaces the links with copies and writes a `skills-lock.json`, which hides the listed skills from users.

## Changelog Rules

There are two changelogs. Update both when a change is user-facing.

- **`src/content/docs/changelog.mdx`** is the public page (niko-table.com/changelog). Write it for a busy reader:
  - Plain English. Lead with what changed for the user, not how it was built.
  - Point form: one bold lead-in per bullet, one or two short sentences. Sub-bullets are for renames and steps the reader must do.
  - Keep it short: skip details nobody needs to act on. Group small fixes by area (Filters, Niko Grid, Virtualized tables), one line each, at most five per area.
  - Group by month (`## November 2026`), then `### New`, `### Changed`, `### Removed`, `### Fixed`, `### Faster`.
  - Say "This is a breaking change" in the bullet when it is one, and list what to rename.
  - Link to the page that shows the feature. Every link must point to a real page.
  - No em dashes, no paragraphs, no internal detail (file names, memo keys, refactors).
- **`CHANGELOG.md`** (repo root) is the full technical record: file names, API names, root causes, issue links. Detail belongs here.

## Adding New Components

Do every step in all four trees: `base` (Base UI), `radix`, `aria`, `ui-sdk`. `ui-imports-guard.test.ts` fails if the file lists differ.

1. **Source file**: create it in the right folder (`core/`, `components/`, `filters/`, `hooks/`, `lib/`, `grid/…`) of `src/registry/bases/base/niko-table/`, then its copy at the same path in `src/registry/bases/{radix,aria,ui-sdk}/niko-table/`, written for that base. No barrel `index.ts`; import by file path.
2. **Registry item** (if installable): add an item to `registry.json` whose `files` point at the Base UI tree (`src/registry/bases/base/niko-table/…`) and list every file it imports, or depend on the item that ships it (`registryDependencies: ["https://niko-table.com/r/<item>.json"]`). The other bases' builds read the same paths from their trees.
3. **Example**: add `src/registry/bases/base/examples/niko-table/<demo>.tsx` (deterministic mock data) and its copy in `src/registry/bases/{radix,aria,ui-sdk}/examples/niko-table/`. The examples smoke test picks it up by glob.
4. **Demo name**: add `"niko-table/<demo>"` to the `Demo` union in `src/components/markdown/code-preview/_code-preview-internal.tsx`.
5. **Example page**: create `src/content/docs/examples/<feature>-table.mdx` (or `-grid.mdx`) with `<CodePreview demo="niko-table/<demo>" />` and the install line for its items.
6. **Gallery**: add `{ slug, demo }` to the right group in `src/data/example-gallery.ts` (`src/data/__tests__/example-gallery.test.ts` fails if an example page is missing).
7. **Sidebar**: add the page to `src/data/sidebar.ts`; run `pnpm check:sidebar`.
8. **API docs**: document the component in the matching `src/content/docs/niko-table/overview/*.mdx` (or `data-grid/overview/*.mdx`), and list a new registry item in `src/content/docs/getting-started/components.mdx` and `installation.mdx`.
9. **Changelogs**: update `CHANGELOG.md` and `src/content/docs/changelog.mdx` (see Changelog Rules).
10. **Check**: `pnpm test`, `pnpm lint` and `pnpm build`. The build type-checks the other three trees (`tsc -p tsconfig.<base>.json`) and rebuilds `public/r*`; commit the regenerated registry output.
