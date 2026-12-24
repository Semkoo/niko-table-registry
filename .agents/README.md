# Niko Table

Six skills that teach Claude to build React data tables and editable data grids with [Niko Table](https://niko-table.com), an open source (MIT) table for shadcn/ui, built on TanStack Table. The code goes into your project, and you own it.

## Try it

- "Make an artifact that shows these orders in a table I can search, filter and export to CSV."
- "Add a users table with search, a status filter and paging."
- "Turn this TanStack table into a Niko Table."
- "Build an editable price list, like a spreadsheet."

## What is inside

| Skill                          | Use it for                                                 |
| ------------------------------ | ---------------------------------------------------------- |
| `niko-table-best-practices`    | Entry point. Points Claude to the right one below.         |
| `niko-data-table`              | Install, structure, columns, filters, drag and drop.       |
| `niko-table-server-nuqs`       | Server-side data and table state in the URL.               |
| `niko-data-grid`               | The editable grid: cell editors, clipboard, undo and redo. |
| `niko-table-artifacts`         | Tables and grids in artifacts and single-file HTML pages.  |
| `tanstack-table-to-niko-table` | Move a TanStack Table or shadcn table you already have.    |

## What it runs and downloads

The plugin has no hooks, no MCP servers and no background tasks. It collects no data and sends none anywhere. The skills are instructions, and Claude asks for permission as usual before it runs a command.

- **In your project,** Claude runs the shadcn CLI (`npx shadcn`), which downloads the table's source code from niko-table.com, this project's own site. The same code is in the [GitHub repository](https://github.com/Semkoo/niko-table-registry). The skills tell Claude to ask you before it replaces a file you already have.
- **In an artifact,** Claude runs `skills/niko-table-artifacts/scripts/init-artifact.mjs`. It copies a starter project from this plugin into a new folder, then runs `npm install` there, which downloads public packages such as React and Vite from npm.

## Help

- [Documentation and examples](https://niko-table.com)
- [Report a problem](https://github.com/Semkoo/niko-table-registry/issues)
