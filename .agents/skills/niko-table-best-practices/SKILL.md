---
name: niko-table-best-practices
description: >-
  Entry point for Niko Table (shadcn-compatible data tables with TanStack
  Table) and the editable Data Grid. Use when the user mentions Niko Table,
  niko-table.com, a data table with shadcn, TanStack Table, faceted filters,
  server-side pagination, nuqs, Drizzle ORM, or an editable spreadsheet grid.
  Routes to niko-table-setup, niko-table-server-nuqs or niko-grid-editor.
---

# Niko Table: which skill to use

This skill only routes. Read the one that matches the task:

- **`niko-table-setup`**: install, base choice (Base UI, Radix UI, React Aria, UI SDK), `DataTableRoot` structure, imports, columns, filters, row actions, drag-and-drop, grouping, virtualization, bundle size.
- **`niko-table-server-nuqs`**: server-side pagination, sorting and filtering, infinite scroll, Drizzle ORM, URL state with nuqs.
- **`niko-grid-editor`**: `useDataGrid`, typed cell editors, validation, `useGridChanges`, server-backed grids.

A task often needs two (for example a server-side table needs setup first). Docs: https://niko-table.com
