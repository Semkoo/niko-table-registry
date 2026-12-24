# Niko Table

Five skills that teach Claude to build React data tables and editable data grids with [Niko Table](https://niko-table.com), an open source (MIT) table for shadcn/ui, built on TanStack Table. The code goes into your project, and you own it.

## Try it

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
| `tanstack-table-to-niko-table` | Move a TanStack Table or shadcn table you already have.    |

## What it runs and downloads

The plugin is text only: no scripts, no hooks, no MCP servers. It collects no data and sends none anywhere. The skills are instructions, and Claude asks for permission as usual before it runs a command.

**You install the table yourself.** Claude gives you the command and waits. It is the shadcn CLI (`npx shadcn`), which downloads the table's source code from niko-table.com, this project's own site. The same code is in the [GitHub repository](https://github.com/Semkoo/niko-table-registry). The CLI asks before it replaces a file you already have.

The examples and guides Claude reads are in the plugin, in each skill's `references/` folder. Claude does not fetch them from the web.

## Tables in artifacts

A sixth skill builds tables and grids in artifacts and single-file HTML pages. It ships code files, so it is not in this plugin. [Get it here](https://niko-table.com/getting-started/skills#tables-in-artifacts).

## Help

- [Documentation and examples](https://niko-table.com)
- [Report a problem](https://github.com/Semkoo/niko-table-registry/issues)
- [Privacy policy](https://niko-table.com/privacy-policy#claude-plugin-and-agent-skills)
