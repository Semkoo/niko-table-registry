---
name: niko-table-best-practices
description: >-
  Entry point for Niko Table (shadcn-compatible data tables with TanStack
  Table) and Niko Grid, the editable data grid. Use when the user mentions Niko Table,
  niko-table.com, a data table with shadcn, TanStack Table, faceted filters,
  server-side pagination, nuqs, Drizzle ORM, an editable spreadsheet grid, or a
  table in an artifact. Routes to niko-table-setup, niko-table-server-nuqs,
  niko-grid-editor or niko-table-artifacts.
---

# Niko Table: which skill to use

This skill only routes. Read the one that matches the task:

- **`niko-table-setup`**: install, base choice (Base UI, Radix UI, React Aria, UI SDK), `DataTableRoot` structure, imports, columns, filters, row actions, drag-and-drop, grouping, virtualization, bundle size.
- **`niko-table-server-nuqs`**: server-side pagination, sorting and filtering, infinite scroll, Drizzle ORM, URL state with nuqs.
- **`niko-table-artifacts`**: a table or grid in an artifact or a single-file HTML page (claude.ai, Claude Code), with a starter project and a build to one file.
- **`niko-grid-editor`**: `useDataGrid`, typed cell editors, validation, `useGridChanges`, server-backed grids.

A task often needs two (for example a server-side table needs setup first). Docs: https://niko-table.com
