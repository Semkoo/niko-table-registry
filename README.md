# Niko Table

**Nobody's table, everyone's solution.**

A shadcn-compatible data table registry for React, Vue and Svelte, built on [TanStack Table](https://tanstack.com/table/latest) and [shadcn/ui](https://ui.shadcn.com). Not an opaque npm package: you copy the source into your project and own it.

> Open code you can read, change, and ship. Same model as shadcn/ui.

**Docs:** [niko-table.com](https://niko-table.com)

## What you get

- **Data Table**: composable `DataTable*` pieces for sorting, filtering, pagination, selection, expansion, pinning, virtualization, export, and more
- **Niko Grid**: optional editable spreadsheet layer (`useDataGrid` + `<DataGrid>`) with clipboard, fill, undo/redo, typed editors, and persistence helpers
- **Registry install**: add `@niko-table` once, then install only the blocks you need via the shadcn CLI
- **Works with Base UI, Radix UI, React Aria, plus UI SDK (experimental)**: like shadcn/ui, the CLI installs the version that matches your project's style
- **Vue (experimental)**: the same table and editable grid for [shadcn-vue](https://www.shadcn-vue.com), written as Vue: slots, `v-model` and events. See the [Vue docs](https://niko-table.com/vue)
- **Svelte (experimental)**: the same table and editable grid for [shadcn-svelte](https://www.shadcn-svelte.com), written as Svelte 5: snippets, `bind:` and callbacks. See the [Svelte docs](https://niko-table.com/svelte)

## Principles

**Open Code.** The top layer of component code is yours to modify. Full TypeScript source, not a black box.

**Composition.** Build tables from small, predictable pieces. Start with `DataTableRoot`, add header/body, then mount filters, pagination, or grid features as you need them.

**Distribution.** Flat registry files + the `shadcn` CLI. One `components.json` entry, then install by name.

**Beautiful Defaults.** Sensible styles via shadcn/ui and Tailwind CSS, so defaults look good without a design pass.

**AI-Ready.** Clean, documented TypeScript that LLMs can read and improve. No hidden abstractions or private APIs.

## Features

**Table**

- Sorting (single / multi-column) and column menus
- Filtering: global search, faceted, date, slider, inline, AND/OR logic
- Pagination (client and server-side)
- Row selection, expansion, context menus
- Column pinning, visibility, resize, and DnD reorder
- Virtual scrolling for large client-side datasets
- CSV export, aside panels, tree tables
- Optional URL state with [nuqs](https://nuqs.dev)

**Niko Grid**

- Editable cells with typed editors (text, number, checkbox, date, select)
- Keyboard nav, selection, clipboard, fill handle, undo/redo
- Opt-in children only: unmounted features attach no listeners
- Inline validation and create/update/delete change-sets

**Quality**

- Full TypeScript
- Accessible patterns via shadcn primitives (Base UI, Radix UI, React Aria or UI SDK), ARIA in filters/menus, keyboard shortcuts, keyboard-only browser tests on every base (verify complex tables in your app)
- Responsive scroll container with touch-friendly controls
- 1,000,000 rows in the browser: see the [measured numbers](https://niko-table.com/getting-started/performance)
- Each promise has a check: see [how it is tested](https://niko-table.com/getting-started/testing)

## Quick Start

### 1. Add the registry

Merge into your project's `components.json`:

```json
{
  "registries": {
    "@niko-table": "https://niko-table.com/r/{style}/{name}.json"
  }
}
```

### 2. Install a block

```bash
pnpm dlx shadcn@latest add @niko-table/data-table
```

URL fallback (no `components.json` change). Replace `<your-style>` with the `style` value in your `components.json` (for example `base-nova`, `radix-nova`, `aria-nova` or `ui-sdk-nova`):

```bash
pnpm dlx shadcn@latest add https://niko-table.com/r/<your-style>/data-table.json
```

#### Vue (experimental)

In a Vue or Nuxt project with [shadcn-vue](https://www.shadcn-vue.com), the registry address has `r-vue` in it:

```json
{
  "registries": {
    "@niko-table": "https://niko-table.com/r-vue/{name}.json"
  }
}
```

```bash
pnpm dlx shadcn-vue@latest add @niko-table/data-table
```

See [Installation for Vue](https://niko-table.com/vue/getting-started/installation).

#### Svelte (experimental)

In a SvelteKit or Vite project with [shadcn-svelte](https://www.shadcn-svelte.com), there is no registry to add. Give the CLI the address of a block:

```bash
pnpm dlx shadcn-svelte@latest add https://niko-table.com/r-svelte/data-table.json
```

See [Installation for Svelte](https://niko-table.com/svelte/getting-started/installation).

#### More than one block

The CLI does not support wildcards like `@niko-table/**`. List items explicitly or use [Install Everything](https://niko-table.com/getting-started/installation#install-everything).

See [Installation](https://niko-table.com/getting-started/installation) and [Components](https://niko-table.com/getting-started/components) for the full catalog (pagination, filters, virtualization, DnD, Niko Grid, …).

### Using an AI assistant?

Install the [agent skills](https://niko-table.com/getting-started/skills), so Claude Code, Cursor, Codex and others build with Niko Table the right way:

```bash
npx skills add Semkoo/niko-table-registry
```

One of them, `niko-table-artifacts`, puts data tables and data grids into AI artifacts and single-file HTML pages.

### Manual installation

For React, copy files from `src/registry/bases/<base>/niko-table/` (`base` for Base UI, or `radix`, `aria`, `ui-sdk`) into your app's `components/niko-table/`. For Vue, copy `src/registry/vue/niko-table/`, and for Svelte `src/registry/svelte/niko-table/`. Guides: [React](https://niko-table.com/getting-started/manual-installation), [Vue](https://niko-table.com/vue/getting-started/manual-installation), [Svelte](https://niko-table.com/svelte/getting-started/manual-installation).

### Dependencies (React)

```bash
npm install @tanstack/react-table
```

Optional:

```bash
# Virtual scrolling
npm install @tanstack/react-virtual

# URL state
npm install nuqs

# Row / column drag-and-drop
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/modifiers @dnd-kit/utilities
```

## Usage

### React

Import from **direct file paths** (no barrel `index` re-exports for UI components):

```tsx
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
} from "@/components/niko-table/core/data-table-structure"

const columns = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "email", header: "Email" },
]

export function SimpleTable({ data }) {
  return (
    <DataTableRoot data={data} columns={columns}>
      <DataTable>
        <DataTableHeader />
        <DataTableBody />
      </DataTable>
    </DataTableRoot>
  )
}
```

Add features by mounting more pieces under `DataTableRoot`:

```tsx
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"

export function AdvancedTable({ data, columns }) {
  return (
    <DataTableRoot
      data={data}
      columns={columns}
      config={{
        enablePagination: true,
        enableFilters: true,
      }}
    >
      <DataTableToolbarSection className="justify-between">
        <div className="flex gap-2">
          <DataTableSearchFilter />
          <DataTableFilterMenu />
        </div>
        <div className="flex gap-2">
          <DataTableViewMenu />
          <DataTableSortMenu />
        </div>
      </DataTableToolbarSection>

      <DataTable>
        <DataTableHeader />
        <DataTableBody />
      </DataTable>

      <DataTablePagination />
    </DataTableRoot>
  )
}
```

### Vue

Cells and headers are slots, and state is `v-model`:

```vue
<script setup lang="ts">
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"

type User = { name: string; email: string }

const columns: DataTableColumns<User> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "email", header: "Email" },
]
const data: User[] = [{ name: "Jane Smith", email: "jane@example.com" }]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <DataTable>
      <DataTableHeader />
      <DataTableBody />
    </DataTable>
  </DataTableRoot>
</template>
```

### Svelte

Cells and headers are snippets, and state is `bind:`:

```svelte
<script lang="ts">
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  type User = { name: string; email: string }

  const columns: DataTableColumns<User> = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "email", header: "Email" },
  ]
  const data: User[] = [{ name: "Jane Smith", email: "jane@example.com" }]
</script>

<DataTableRoot {data} {columns}>
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
```

Older Svelte projects write `$lib` in place of `#lib`.

Need an editable spreadsheet? Start with the [Niko Grid introduction](https://niko-table.com/data-grid/introduction).

## Architecture

Two layers (one-way dependency: shared → niko-table → registry → docs):

**Components** (`/components/`, `DataTable*` prefix): context-aware wrappers that call `useDataTable()`. Zero prop drilling; recommended for most apps.

```tsx
<DataTableSearchFilter /> {/* table from DataTableRoot context */}
```

**Filters** (`/filters/`, `Table*` prefix): accept a `table` prop. Use when you manage the TanStack instance yourself or build custom wrappers.

```tsx
<TableSearchFilter table={table} />
```

```
niko-table/
├── core/          # DataTableRoot, DataTable, structure (incl. virtualized / DnD)
├── components/    # Context-aware DataTable* wrappers
├── filters/       # Direct-prop Table* primitives
├── grid/          # Niko Grid (useDataGrid, DataGrid, cells, features)
├── hooks/         # Table hooks (grid hooks live in grid/hooks/)
├── config/        # Feature detection
├── lib/           # Utilities, constants, formatting
└── types.ts       # TypeScript types
```

## Documentation

Interactive docs and examples: **[niko-table.com](https://niko-table.com)**

**Getting started**

- [Introduction](https://niko-table.com/getting-started/introduction)
- [Installation](https://niko-table.com/getting-started/installation)
- [Components](https://niko-table.com/getting-started/components)

**Vue and Svelte**

- [Niko Table for Vue](https://niko-table.com/vue) and its [examples](https://niko-table.com/vue/examples)
- [Niko Table for Svelte](https://niko-table.com/svelte) and its [examples](https://niko-table.com/svelte/examples)

**Table examples**

- [Simple Table](https://niko-table.com/examples/simple-table)
- [Advanced Table](https://niko-table.com/examples/advanced-table)
- [Virtualization](https://niko-table.com/examples/virtualization-table)
- [Server-Side](https://niko-table.com/examples/server-side-table)

**Niko Grid**

- [Introduction](https://niko-table.com/data-grid/introduction)
- [Composed Grid](https://niko-table.com/examples/composed-grid)
- [Cell Types](https://niko-table.com/examples/cell-types-grid)
- [Persistence](https://niko-table.com/examples/persistence-grid)

## Development

### Prerequisites

- Node.js 24+ (see `.nvmrc`)
- pnpm (recommended) or npm

### Setup

```bash
git clone https://github.com/Semkoo/niko-table-registry.git
cd niko-table-registry
pnpm install
cp .env.example .env
pnpm dev
```

Docs site: `http://localhost:4321`.

### Build the registry

```bash
pnpm registry:build
```

Install from a local registry:

```bash
npx shadcn@latest add http://localhost:4321/r/data-table.json
```

## Contributing

The source has one tree per base, like shadcn: `src/registry/bases/<base>`, with `base` (Base UI, the default), `radix`, `aria` and `ui-sdk`. Apply a change to every tree, adjusting only what must differ for that base. The Vue and Svelte versions are in `src/registry/vue` and `src/registry/svelte`.

See [CONTRIBUTING.md](CONTRIBUTING.md) and:

- [Contributing Code](https://niko-table.com/contributing/contributing-code)
- [Feature Requests](https://niko-table.com/contributing/feature-request)
- [Component Requests](https://niko-table.com/contributing/component-request)

## Credits

Built on excellent open-source work:

- [TanStack Table](https://tanstack.com/table) by Tanner Linsley
- [shadcn/ui](https://ui.shadcn.com) by shadcn
- [sadmann7](https://github.com/sadmann7): [TableCN](https://github.com/sadmann7/tablecn), [DiceUI Sortable](https://www.diceui.com/docs/components/sortable)
- [nuqs](https://nuqs.dev/) by François Best
- [Web Dev Simplified Registry](https://github.com/WebDevSimplified/wds-shadcn-registry) by Kyle Cook

## License

[MIT](LICENSE)
