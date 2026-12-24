---
name: niko-table-best-practices
description: >-
  Entry point for Niko Table (shadcn-compatible data tables with TanStack
  Table) and Niko Grid, the editable data grid. Use when the user mentions Niko Table,
  niko-table.com, a data table with shadcn, TanStack Table, faceted filters,
  server-side pagination, nuqs, Drizzle ORM, an editable spreadsheet grid, or a
  table in an artifact. Routes to niko-data-table, niko-table-server-nuqs,
  niko-data-grid or tanstack-table-to-niko-table.
---

# Niko Table: which skill to use

This skill only routes. Read the one that matches the task:

- **`niko-data-table`**: install, base choice (Base UI, Radix UI, React Aria, UI SDK), `DataTableRoot` structure, imports, columns, filters, row actions, drag-and-drop, grouping, virtualization, bundle size, updating an old copy (do this first when a table is slow).
- **`niko-table-server-nuqs`**: server-side pagination, sorting and filtering, infinite scroll, Drizzle ORM, URL state with nuqs.
- A table or grid in an artifact or a single-file HTML page needs a skill this plugin does not have: https://niko-table.com/getting-started/skills
- **`niko-data-grid`**: `useDataGrid`, typed cell editors, validation, `useGridChanges`, server-backed grids.
- **`tanstack-table-to-niko-table`**: moving an existing TanStack Table or shadcn data table to Niko Table.

A task often needs two (for example a server-side table needs setup first). Docs: https://niko-table.com
