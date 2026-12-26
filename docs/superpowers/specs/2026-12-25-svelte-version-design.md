# Niko Table for Svelte: design

Status: the owner said to go ahead on 2026-12-25, before reading this document in full. Branch: `feat/svelte` (from the local `feat/vue`), in its own worktree.

Marks: **[owner]** = decided by the repo owner. **[call]** = decided while writing, open to correction.

Read with `2026-12-24-vue-version-design.md`. That design holds here too, except where this one says otherwise.

## Intent

Niko Table has React and Vue. The owner wants one more framework, added the way Vue was, and picked Svelte after four candidates were tried. **[owner]** No reason beyond that was given. No deadline was given either, so quality and upkeep come before speed. **[call]**

A Svelte developer opens niko-table.com, switches to Svelte, runs one `shadcn-svelte` command, and owns a table that looks and works like the React one and reads like Svelte code.

## Goals

1. The full copy, in one go: all 48 items in `registry.vue.json`, every example page and grid page Vue has, all ten blocks. **[owner: "the way Vue was added"]**
2. Svelte pages at `/svelte/`, and React | Vue | Svelte in the header switch.
3. Every Svelte page is marked "Experimental", as Vue's are. **[call]**
4. React's and Vue's trees, `public/r*` output, pages and URLs do not change. **[owner]**

## Non-goals [call]

- Svelte in the MCP package, the agent skills, the benchmark and Ask AI. Same as Vue.
- Svelte 4, stores-style component code, Tailwind 3, JavaScript-only projects.
- Splitting the repo into `packages/`. **[owner: keep the current layout]**

## Anti-goals

- React or Vue code translated line by line. Easy to copy and paste comes first. **[owner]**
- UI passed through props. It goes in as snippets or children. **[owner]**
- A gap nobody hears about. The parity test lists what is missing. **[owner]**

## Facts this rests on

Tried on 2026-12-25 in a fresh SvelteKit app: svelte 5.63.0, kit 3.7.0, shadcn-svelte 1.8.2, bits-ui 2.24.3, @tanstack/svelte-table 9.3.8, @tanstack/svelte-virtual 3.14.4, @dnd-kit/svelte 0.5.4.

- All 30 shadcn-svelte components we use install, with no type errors. Files land in `src/lib/components/ui/<name>/`.
- **Aliases:** new apps import from `#lib/…`; `$lib` is not set up in them. The CLI rewrites only the placeholders `$UI$ $COMPONENTS$ $UTILS$ $HOOKS$ $LIB$` in an item. Any other alias stays as written.
- **File names (corrected 2026-12-25) [owner]:** every `.svelte` file has a kebab-case name, as in shadcn-svelte: `DataTableRoot` is in `core/data-table-root.svelte`. Where this document writes `DataTableRoot.svelte` and the like, read that.
- **Hooks (corrected 2026-12-25) [owner]:** files that export a `use…` hook live in `niko-table/hooks/` and `grid/hooks/`, not in `lib/`, and the docs page is "Hooks", not "Functions". This is shadcn-svelte's word and folder.
- **Install:** `shadcn-svelte add <url>` works, localhost included. Every file needs a `target`. `registry:component` with target `niko-table/core/X.svelte` lands in `src/lib/components/niko-table/core/`. A dependency may be a stock name or a full URL. Namespaces (`@niko-table/x`) do not work.
- **If a stock component is already there,** `add -y` still asks, and without a terminal installs nothing. `-o` overwrites the user's own shadcn files.
- **Table:** `createTable` with getters; state is read with `table.atoms.<slice>.get()`; there is no `table.state`. On the server `createTable` copies its options once, so later changes need `table.setOptions`.
- **`rows.push()`** on a `$state` array updates the table only if the root reads a copy (`[...data]`).
- **Snippets become props,** so their names must be identifiers: `nameCell`, not `name-cell`.
- **Virtual rows:** 10,000 rows, 17 in the page, worst frame 18 ms.
- **Drag by keyboard** is right in a production build (18 of 18) and wrong in `vite dev` (18 of 18): the second arrow press moves the row back. Cause unknown. Mouse works in both.
- `@astrojs/svelte` 9.1.7 accepts Astro 7 and Svelte 5 by its peer dependencies. Not run.

Not tried yet: Svelte inside this docs site, 390px, Firefox, Safari, column drag, virtual plus drag, the grid.

## Approaches

How the table learns which pieces are nested in it:

1. **Automatic, by a server probe. Picked. [owner]** Adding `<DataTablePagination />` is enough, as in React and Vue. Costs a second run of the children on the server.
2. **Manual, by `config`.** Less code for us. A user who forgets it sees every row, then a jump to 10.

Ruled out: letting each piece register itself when it mounts. The server had already drawn all 2,000 rows by then.

## Component design

Same component names, nesting and two layers (`components/` reads context, `filters/` takes a `table` prop) as React and Vue.

```svelte
<script lang="ts">
  let sorting = $state<SortingState>([])
</script>

<DataTableRoot data={products} {columns} bind:sorting>
  {#snippet header()}
    <DataTableColumnHeader><DataTableColumnTitle /><DataTableColumnSortMenu /></DataTableColumnHeader>
  {/snippet}
  {#snippet nameCell({ row })}
    <span class="font-medium">{row.original.name}</span>
  {/snippet}

  <DataTableToolbarSection>
    <DataTableSearchFilter />
    <DataTableFacetedFilter accessorKey="category" />
    <DataTableViewMenu />
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody><DataTableEmptyState /></DataTableBody>
  </DataTable>
  <DataTablePagination />
</DataTableRoot>
```

All of this section is **[call]** unless marked.

- **Code style:** Svelte 5 runes, `<script lang="ts">`, generics where a row type matters. One component per file, PascalCase. Files that hold runes end in `.svelte.ts`. No barrel files.
- **Context:** `setContext` / `getContext`. A hook outside its provider throws an error that says what to nest.
- **State:** the slices Vue has as `v-model` are `$bindable` props: `bind:sorting`, `bind:pagination` and so on. Unbound, the table keeps its own state. `onSortingChange` and the like get the new value, never TanStack's updater function. `options` takes any other TanStack option; named props win.
- **Cells and headers** are snippets in `DataTableRoot`: `nameCell`, `nameHeader`, `nameAggregated`, and `header` for every plain-text header. Matched by column id, with TanStack's own id for nested keys (`user.city` is `user_city`). A column id that is no identifier (`first-name`) uses the column's `cell` with `renderSnippet`, TanStack's own way; the docs show it.
- **`expandedRow`** is the snippet for what an open row shows. Vue calls that slot `expanded`, but in Svelte it would clash with `bind:expanded`. The only clash in the Vue tree. Listed as a difference on the introduction page.
- **Cell types:** `row` is typed from `data`. `getValue()` has the same type as in Vue's cells, so no `any` is needed. A misspelled snippet name cannot be caught by types; in development the root warns about a `…Cell`, `…Header` or `…Aggregated` snippet that matches no column.
- **Changing data:** `push`, `splice`, replacing a row and assigning a new array all update the table. Changing one field inside a row does not reliably update sorting and filters: replace the row. The docs advise `$state.raw` for very large lists.
- **shadcn-svelte pieces for every control.** Triggers use Bits UI's `child` snippet.
- **Row actions:** one component per action, composed once and used in both the ⋯ menu and the right-click menu, as AGENTS.md says.
- **Only what is used [owner]:** installs are à la carte, one item per piece. TanStack features are registered once, in `lib/data-table-features.ts`, the same file as React's and Vue's. Users delete the groups they do not use, and every shared piece still works without them. Detection only switches on features that are registered.
- **Rendering:** selecting one row must not redraw every row.
- **`data-table-ui` stays out:** `DataTable` draws its own scroll box, as in Vue.

### Feature detection

- On the server the root first renders its `children` with `render()` from `svelte/server`, passing on the context. Each piece names the features it needs; table bodies draw nothing in this pass. The root then turns those features on and renders for real.
- The result goes to the browser in the HTML, so the first browser render matches.
- When there is no server HTML (moving between pages in the browser), the body waits until the pieces before and after it have been set up, so all rows never flash.
- A piece shown later (`{#if}`) turns its feature on when it mounts.
- `config` wins over what was found.
- **Children with side effects run twice on the server.** Documented.
- **Svelte's experimental `await`:** a child that uses it made the test app answer with a 500. If the probe fails, the root should carry on with `config` alone and log one message that says what to set. If that proves impossible, the docs say to set `config`, and there is a way to skip the probe.
- `svelte/server` must not reach the browser bundle. A test checks a built app.

## Code layout

```
src/registry/svelte/
  niko-table/{core,components,filters,grid,lib,config}/  + types.ts
  examples/niko-table/
  blocks/
src/previews/svelte/ui/        stock shadcn-svelte, read-only
registry-svelte/__tests__/
registry.svelte.json           lists files only, as registry.vue.json does
public/r-svelte/<item>.json    build output, committed
src/content/docs/svelte/
tsconfig.svelte.json
```

- **Imports in the source** are written the way a new shadcn-svelte app writes them (`#lib/components/ui/button/index.js`), so pasted code works. The build script turns them into the CLI's placeholders, so an app with another alias works too. Niko Table's own files import each other the way the Vue tree's do: relative inside `niko-table/`, by alias from examples and blocks.
- **Shared logic:** every file `registry-vue/__tests__/shared-logic.test.ts` lists is copied, with the same kind of test. Allowed differences: the TanStack package name, and reading state from `atoms`.
- **`registry:build`** gains `scripts/build-svelte-registry.mjs`, written like the Vue one: it works out dependencies from imports, and dependencies between our items are full URLs.
- `pnpm build` gains `svelte-check`. ESLint and Prettier get their Svelte plugins, for the Svelte tree only.

## Install, as the docs will say

`npx shadcn-svelte@latest add https://niko-table.com/r-svelte/data-table.json`

The installation page says to decline when the CLI asks to overwrite a component you already have, and warns that `-o` overwrites your own edits.

## Drag and drop, virtual tables, URL state [call]

- **Drag and drop:** `@dnd-kit/svelte`, only inside the `*Dnd*` files. The keyboard fault in `vite dev` is looked into first. In order: fix it in our files; if the fault is dnd-kit's, prepare a report for the owner to file (nothing is posted without a yes) and use a workaround; if neither works, tell the owner before drag and drop is built further.
- **Virtual tables:** `@tanstack/svelte-virtual`, with the scaled scrolling to 1,000,000 rows that Vue has.
- **URL state:** one small helper in `examples/`, on the browser's own `URLSearchParams` and `history`, like Vue's `use-url-table-state`. `nuqs-svelte` has had no release since September 2025, and SvelteKit's own helpers do not run in the docs site's previews.

## Site

- Pages mirror Vue's one for one: `/svelte`, `/svelte/installation`, `/svelte/manual-installation`, `/svelte/components`, `/svelte/api`, `/svelte/examples/…`, `/svelte/data-grid/…`, `/svelte/blocks/…`. Titles end in "for Svelte".
- The header switch has three links and must fit at 390px. `src/data/frameworks.ts` is shared today by React and Vue and grows to three; Vue's links keep going where they go now.
- React and Vue pages load no Svelte code, and Svelte pages load no Vue code or React preview code.
- Sidebar, previews with a Code tab, llms.txt section, social images, breadcrumbs, structured data and the sitemap cover Svelte as they cover Vue.
- Both changelogs, README and AGENTS.md ("Svelte (Experimental)") are updated.

## CI

- `scripts/changed-parts.mjs` prints `react`, `vue` and `svelte`. A framework's own files run only its browser tests. Shared and unknown files run all three. Its test covers each pair.
- `ci.yml` runs the Svelte previews in Chromium, and the drag and drop pages in Firefox and WebKit too. `registry.yml` gets an `install-svelte` job. The check on committed registry output includes `public/r-svelte`.

## Order of work and off-ramp

1. **Thin slice:** root with detection, header, body, pagination, one custom cell; one docs page with a live preview; installed into fresh apps; looked at in Chromium, Firefox and WebKit at 1280px and 390px. Plus the drag and drop keyboard question. If one of these cannot work as designed, stop and ask the owner.
2. The rest in the order Vue used: core table, filters, rows and columns, virtual tables and drag and drop, Niko Grid, server and URL examples, blocks, docs.

Built by subagents. Those that work at the same time each get their own worktree and branch from `feat/svelte`, and are merged back into it. `feat/vue` is merged in when it moves. **[owner]** The parity test exists from the slice on, with a list of what is left that can only shrink.

## Done means [owner]

1. `pnpm test`, `pnpm lint` and `pnpm build` pass, and the regenerated registry output is committed.
2. Every example and block is used in a real browser at 1280px and 390px, by mouse and keyboard, with no console errors and no sideways page scroll.
3. Every item installs, type-checks, builds and runs in a fresh SvelteKit app and a fresh Vite + Svelte app (`pnpm test:install:svelte`). SvelteKit shows no hydration warnings. **[call: the two apps]**
4. `public/r`, `r-radix`, `r-aria`, `r-ui-sdk` and `r-vue` are byte-for-byte what `feat/vue` has.
5. The owner is told plainly what is missing or was not checked.

While the owner is away, a "stop and ask" point means: take the safest option, write it down for the owner, and go on with what does not depend on it.

Nothing is pushed and no pull request is opened without the owner's yes. **[owner]**

## Left to the builder

How each piece announces its features, how the result travels in the HTML, how the body waits without server HTML, how snippets are wired to columns inside, how the switch and page map hold three frameworks, and how tests render server output.
