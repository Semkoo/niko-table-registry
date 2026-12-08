# AGENTS.md - Niko Table Registry

The one instruction file for every coding agent (Claude Code reads it through `CLAUDE.md`).

## Project Overview

Niko Table is a composable, shadcn-compatible data table component registry built with TanStack Table and React. The documentation site is powered by Astro Starlight. Components follow an open-code philosophy — users copy the source into their projects and own it.

## Commands

- `npm run dev` — Start dev server (http://localhost:4321)
- `npm run build` — Full build: `astro check && shadcn build && astro build`
- `npm run registry:build` — Rebuild component registry from `registry.json`
- `npm run lint` — ESLint with auto-fix
- `npm run format` — Prettier formatting

## Project Structure

```
src/
  components/niko-table/
    core/           # DataTableRoot, DataTable, context, structure components
                    # (regular, virtualized, DnD, and virtualized DnD variants)
    components/     # Context-aware wrappers (DataTable* prefix, use useDataTable())
    filters/        # Direct table prop components (Table* prefix)
    hooks/          # Table-specific hooks
    lib/            # Utilities (formatting, filtering, styles)
    types/          # TypeScript types
    config/         # Feature detection
  content/docs/     # Astro Starlight MDX documentation
  registry/new-york/examples/  # Registry example implementations
  registry/bases/<base>/       # radix, aria, ui-sdk copies of niko-table/, blocks/, examples/ (hand-kept)
```

## Architecture Rules

- **Layer dependency (one-way only)**: Shared → Niko Table → Registry → Documentation
- **Two-layer component pattern**:
  - `components/` = context-aware (`DataTable*` prefix, use `useDataTable()` hook)
  - `filters/` = direct prop (`Table*` prefix, accept `table` prop)
- **No barrel exports**: Use direct file imports only (e.g. `@/components/niko-table/core/data-table-root`, `@/components/niko-table/lib/constants`) for tree-shaking and to follow the shadcn pattern. Do not add or use `index.ts` re-exports for core, components, filters, hooks, lib, or config. Types live in the single file `types.ts`.
- Registry examples must be self-contained (import only from `@/components/niko-table/*` direct paths and `@/components/ui`)
- Use semantic color tokens (`bg-success`, `text-destructive`) not hardcoded Tailwind colors
- **shadcn imports**: Niko Table's Base UI source is plain Base UI shadcn code. Import every shadcn component from `@/components/ui/<name>`, never an adapters path. Triggers take `render`, never `asChild`. Write at the call site what a base needs: every `CommandInput` gets an `aria-label` (its placeholder), and every `CommandItem` ends with `<span data-slot="command-shortcut" hidden />`. A source file imports only `@/components/ui/*` and files the install ships, so it works copied as is. Free-form content inside a menu or command list (a calendar, a slider) is written plainly; the UI SDK tree wraps it in its adapter's panel (`DropdownMenuPanel`, `CommandPanel`).
- **One source tree per base (shadcn's `registry/bases/` layout)**: Base UI is `src/components/niko-table/` and `src/registry/new-york/{blocks,examples}/`. Every other base has its own hand-kept copy of every one of those files in `src/registry/bases/<base>/{niko-table,blocks,examples}/` (`radix`, `aria`, `ui-sdk`), importing the same paths a user's project has (`@/components/niko-table/*`, `@/components/ui/*`, `@/lib/utils`). Radix's is written for Radix (triggers take `asChild`, `checked="indeterminate"`, `collisionPadding={5}` on popover and dropdown content). React Aria's is written for React Aria (`onPress`, `isSelected`, `placement`, `TooltipTrigger` around its trigger) and imports only `@/components/ui/*`; `registry-aria/` holds its tests. UI SDK's still imports `@/components/niko-table/adapters/<name>` where its shadcn component's shape differs (adapters in `registry-ui-sdk/`, see its README, shipped with each item). Apply every change to every tree, adjusting only what must differ for that base; add or remove a file in every tree. Each base's registry (`public/r-<base>`), live previews and docs code read its tree; `tsc -p tsconfig.<base>.json` type-checks it against `src/previews/<base>/ui` in `pnpm build`. Inline docs code snippets (not files) get Radix's and UI SDK's code from `scripts/rewrite-for-base.mjs` (`PANELS` lists the panel wraps it applies); React Aria has no snippet code: a snippet that uses a shadcn component or a row-menu piece, with or without its import line (`usesAriaShapedUi` in `scripts/code-by-base.mjs`), shows React Aria readers a note pointing at the example's Code tab instead (`scripts/remark-base-code.mjs`); a snippet that uses only Niko Table components shows on every base, so keep such snippets to props every base shares. Guarded by `__tests__/ui-imports-guard.test.ts` (same file list in every tree, each tree's imports, Radix triggers).
- **What users import**: their own `@/components/ui/<name>`. `adapters/` is internal; Base UI and Radix installs have none. React Aria installs have none either. The one exception is code copied from an example on UI SDK, which keeps its `adapters/` imports.

## Row Menu & Hook Conventions

- **Composable-first row actions**: define row actions ONCE as a declarative component — `function XRowMenu(props){ const row = useDataTableRow<T>(); return <><RowMenuItem …/>…</> }` using the polymorphic `RowMenuItem` / `RowMenuSub` / … from `data-table-row-menu` — and drop the SAME `<XRowMenu/>` into the kebab cell (inside `<DataTableRowMenuScope surface="dropdown">`) and the body's `<DataTableRowContextMenuSlot>`. It renders as a dropdown or context menu by the surface it reads from context. No `(row) =>` render function and no injected component maps at the call site; no duplicated item lists. Per-row opt-out uses the slot's `enabledFor` predicate.
- **Context-scope hooks must throw outside their provider**: a hook that reads a required context (e.g. `useDataTableRow`, `useRowMenuSurface`) must detect the missing provider (use a sentinel default, not `undefined`, since a legitimate value may be `undefined`/`null`) and throw an actionable error — never silently return `undefined` for callers to trip over later.
- **Body-side per-row render resolvers must return a STABLE callback identity** so memoized rows (`React.memo` `BodyRow`) don't re-render when the body re-renders for unrelated reasons. A resolver that closes over `children` produces a fresh function each render; wrap it in the latest-ref pattern (`useResolvedRowContextMenuRenderer`): keep the freshly-resolved fn in a ref and hand out a memoized wrapper whose identity only changes when the menu's presence changes. Bodies must consume the hook, not the raw resolver.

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
- Sidebar navigation defined in `astro.config.mts`
- `CodePreview` component references registry examples by name: `<CodePreview demo="niko-table/example-name" />`
- Source code buttons link to GitHub using `GITHUB_REPO_URL` env variable
- Doc page pattern: frontmatter → overview with CodePreview → installation → code examples → props tables → key points → when to use → next steps

## Agent Rules

- **Deterministic mock data**: never use `Math.random()` or `Date.now()` in examples or mock data; use index-based values so SSR and client render match when users copy the code into Next.js or Remix.
- **Virtualized tables need a height**: the `<DataTable>` around `DataTableVirtualizedBody` must have a fixed height (`height={600}` or `className="max-h-[600px]"`).
- **Infinite scroll**: on virtualized tables use `onNearEnd` (index-driven), not `onScrolledBottom`, and guard loaders with an `isFetching` state against double fetches.
- **Types**: extend `@tanstack/react-table` through module augmentation in `types.ts`; never invent TanStack properties.
- **Commits**: never add an AI co-author trailer (`Co-authored-by: Cursor`, `Co-Authored-By: Claude`) or a "Generated with" line. Strip one a tool added before pushing.
- **Skills**: the `niko-table-best-practices` skill lives once, in `.agents/skills/`; `.claude/skills/` links to it. Edit only that copy.

## Changelog Rules

There are two changelogs. Update both when a change is user-facing.

- **`src/content/docs/changelog.mdx`** is the public page (niko-table.com/changelog). Write it for a busy reader:
  - Plain English. Lead with what changed for the user, not how it was built.
  - Point form: one bold lead-in per bullet, one short sentence. Put extra facts in sub-bullets, not in the sentence.
  - Group by month (`## November 2026`), then `### New`, `### Changed`, `### Removed`, `### Fixed`, `### Faster`.
  - Say "This is a breaking change" in the bullet when it is one, and list what to rename.
  - Link to the page that shows the feature. Every link must point to a real page.
  - No em dashes, no paragraphs, no internal detail (file names, memo keys, refactors).
- **`CHANGELOG.md`** (repo root) is the full technical record: file names, API names, root causes, issue links. Detail belongs here.

## Adding New Components

1. Create component in appropriate directory (`core/`, `components/`, or `filters/`), and its copy in every base tree (`src/registry/bases/<base>/niko-table/`)
2. Do not add barrel `index.ts`; consumers import from the component file directly
3. Add registry entry in `registry.json` if installable
4. Create example in `src/registry/new-york/examples/niko-table/`, and its copy in every base tree (`src/registry/bases/<base>/examples/niko-table/`)
5. Document in corresponding `overview/` MDX file
6. Create example page MDX in `src/content/docs/examples/`
7. Add sidebar entry in `astro.config.mts`
