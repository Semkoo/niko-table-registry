---
name: niko-table-best-practices
description: >-
  Entry point for Niko Table (shadcn-compatible data tables with TanStack
  Table) and Niko Grid, the editable data grid. Use when the user mentions Niko Table,
  niko-table.com, a data table with shadcn, TanStack Table, faceted filters,
  server-side pagination, nuqs, Drizzle ORM, an editable spreadsheet grid, or a
  table in an artifact. Routes to niko-data-table, niko-table-server-nuqs,
  niko-data-grid, or tanstack-table-to-niko-table.
---

# Niko Table: which skill to use

**This plugin is for React only.** In a Vue, Nuxt, Svelte or SvelteKit project, do not use its skills: say that there is another skill. The one for Vue, for the user: https://niko-table.com/vue/getting-started/skills. The one for Svelte, for the user: https://niko-table.com/svelte/getting-started/skills.

This skill only routes. Read the one that matches the task:

- **`niko-data-table`**: install, base choice (Base UI, Radix UI, React Aria, UI SDK), `DataTableRoot` structure, imports, columns, filters, row actions, drag-and-drop, grouping, virtualization, bundle size, updating an old copy (do this first when a table is slow).
- **`niko-table-server-nuqs`**: server-side pagination, sorting and filtering, infinite scroll, Drizzle ORM, URL state with nuqs.
- This plugin does not cover tables in artifacts or single-file HTML pages. If the user wants one, tell them so.
- **`niko-data-grid`**: `useDataGrid`, typed cell editors, validation, `useGridChanges`, server-backed grids.
- **`tanstack-table-to-niko-table`**: moving an existing TanStack Table or shadcn data table to Niko Table.

A task often needs two (for example a server-side table needs setup first). Docs, for the user: https://niko-table.com

**The user runs the install commands, not you.** Installing downloads code into their project, so that step is theirs. Give them the command, say in one line what it does, and wait until they say it is done. This also holds for commands in the other Niko Table skills.
