---
name: niko-table-artifacts
description: >-
  Build data tables and editable data grids for artifacts and single-file HTML
  pages with Niko Table, the shadcn data table. Use before writing any table
  code, whenever an artifact, dashboard, report, tracker or prototype shows rows
  people search, sort, filter, page through, group, select or edit, such as
  orders, users, transactions, logs, leads, tasks, inventory, CSV or spreadsheet
  data. Use it even when the user only says "table", "list" or "spreadsheet" and
  does not name Niko Table. Applies in claude.ai, Claude Code and other AI
  sandboxes, and alongside other artifact or design skills, including
  web-artifacts-builder. Not for short static tables.
license: MIT
---

# Data tables and data grids in artifacts, with Niko Table

Build the page as a small React project, then bundle it into one HTML file. Search, sort, filters, paging, keyboard access and phone layout come from Niko Table.

A short static table (about 20 rows or fewer, nothing to search, sort or edit) needs plain HTML, not this skill.

## Steps

`<skill>` is the folder this file is in. Only the npm registry is needed: the Niko Table and shadcn/ui source ships with the skill.

1. **Create** (installs packages, usually under a minute):

   ```bash
   node <skill>/scripts/init-artifact.mjs my-page && cd my-page
   ```

2. **Edit** `src/App.tsx`. It is already a working table with search, a status filter, sorting, paging, CSV export and an empty state. Replace its type, rows and columns. Set the `<title>` in `index.html`, and the colors in `src/index.css`.
3. **Build**: `npm run build`. It type-checks first, so fix what it reports.
4. **Deliver** `dist/index.html`. It is one file with everything inline, about 850 KB. Publish it with your artifact tool, or give the file to the user.

## With web-artifacts-builder

Both skills work the same way: create a project, edit it, bundle it into one HTML file, share it. When the page has a table or grid, follow `web-artifacts-builder` for design and use this skill's project for the whole page, not only the table. It has the same shadcn/ui components (cards, tabs, dialogs, forms) under the same `@/components/ui/*` paths.

- **Not started yet**: run step 1 here instead of its `init-artifact.sh`, and step 3 instead of its `bundle-artifact.sh`.
- **Project already made**: do not copy Niko Table into it. It uses Tailwind 3 and Radix components, which this copy of Niko Table does not support. Run step 1 in a new folder, move the page's own `src` files over (not `src/components/ui`), then change:
  - `<DialogTrigger asChild><Button>Open</Button></DialogTrigger>` to `<DialogTrigger render={<Button />}>Open</DialogTrigger>`, and the same for every other `asChild`.
  - The old shadcn toast (`components/ui/toast`) to `toast` from `sonner`, with `<Toaster />` from `@/components/ui/sonner`.
  - Custom colors in `tailwind.config.js` to CSS variables in `src/index.css`.

## Add more to the table

Everything is already in `src/components/niko-table/`: there is nothing to install. Import each file by its path (there are no `index` files) and read its header comment for props. Only what you import ends up in the page.

| Need                              | Components                                                                                 | Working code                        |
| --------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------- |
| Category, number or date filters  | `DataTableFacetedFilter`, `DataTableSliderFilter`, `DataTableDateFilter`                   | `examples/faceted.tsx`              |
| Filter rules with AND / OR        | `DataTableFilterMenu`                                                                      | `examples/advanced.tsx`             |
| 1,000+ rows without pages         | `DataTableVirtualizedHeader`, `DataTableVirtualizedBody` inside `<DataTable height={600}>` | `examples/virtualization-table.tsx` |
| Select rows and act on them       | `DataTableSelectionBar`                                                                    | `examples/row-selection.tsx`        |
| Group rows with totals            | `DataTableGroupedRows` in the body, `DataTableColumnGroupOptions` in the header            | `examples/grouping.tsx`             |
| Details under a row               | `meta.expandedContent` on a column                                                         | `examples/row-expansion.tsx`        |
| Rows inside rows, like folders    | `getSubRows` on `DataTableRoot`                                                            | `examples/tree-table.tsx`           |
| Actions per row, right-click menu | `RowMenuItem`, `DataTableRowContextMenuSlot`                                               | `examples/row-context-menu.tsx`     |
| Drag rows into order              | `DataTableRowDndProvider`, `DataTableDndBody`                                              | `examples/row-dnd.tsx`              |
| Drag columns into order           | `DataTableColumnDndProvider`, `DataTableDndHeader`                                         | `examples/column-dnd.tsx`           |
| Keep columns in view              | `DataTableColumnPinOptions`                                                                | `examples/column-pinning.tsx`       |
| Resize columns                    | `DataTableColumnResize`                                                                    | `examples/column-resize.tsx`        |
| Side panel for a row              | `DataTableAside`                                                                           | `examples/aside.tsx`                |
| Editable cells, like a sheet      | `useDataGrid`, `DataGrid`, `GridTextCell`                                                  | `examples/grid-basic.tsx`           |
| Date, select, number cells        | `GridDateCell`, `GridSelectCell`, `GridNumberCell`                                         | `examples/grid-cell-types.tsx`      |

Read the matching file in the project's `examples/` folder first and copy its shape. More guidance, if installed: `niko-table-setup` and `niko-grid-editor` (skip their install steps here).

## Export

The starter table can already export every row that passes the filters. Keep both buttons (from `src/csv-buttons.tsx`), and tell the user in your reply that they can export.

- `<CopyCsvButton />` copies the rows as CSV. It works everywhere.
- `<DownloadCsvButton filename="orders" />` saves a `.csv` file. In claude.ai, declare the `downloads` capability on the artifact (`{ downloads: true }`) if you have a tool for it. Without it, the button hides itself.
- Do not use `DataTableExportButton` here: the claude.ai viewer blocks normal downloads, so it does nothing.

## Tell the user what they can add

Build what was asked, without extras. Then end your reply with two or three features from the table above that fit their data, in plain words and with their own column names, and say more are available. For example:

> You can search, sort, filter and export these orders. I can also group them by customer with totals, let you edit cells like a spreadsheet, or open the details under each order. There are more options if you need them, such as pinned columns and drag to reorder.

## What an artifact cannot do

- **Reading the clipboard is blocked.** In an editable grid, Ctrl/Cmd+V works; the "Paste" item in the row menu does not.
- **No server and no URL state**: put the rows in the page, and do not use nuqs or server-side pagination.
- **Outside images, fonts and requests** may be blocked. Inline what the page needs.

Dark mode follows the viewer: `index.html` turns the viewer's `data-theme`, or the system setting, into the `dark` class.
