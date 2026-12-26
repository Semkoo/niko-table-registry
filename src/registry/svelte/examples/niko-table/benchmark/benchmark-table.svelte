<script lang="ts">
  import { renderSnippet } from "@tanstack/svelte-table"
  /**
   * Niko Table as the Performance page's benchmark runs it: a virtualized table
   * with search, a faceted filter, sorting and row selection.
   */
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import type {
    DataTableColumns,
    DataTableRow,
  } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import BenchmarkTarget from "./benchmark-target.svelte"
  import BenchmarkToolbar from "./benchmark-toolbar.svelte"
  import {
    COLUMNS,
    FIRST_ROWS,
    makeTableRows,
    ROW_HEIGHT,
    textOf,
    variantOf,
    type BenchmarkColumn,
    type Person,
  } from "./rows.js"

  type Cell = { row: DataTableRow<Person>; column: BenchmarkColumn }

  const columns: DataTableColumns<Person> = [
    {
      id: "select",
      size: 44,
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
    },
    ...COLUMNS.map(column => ({
      accessorKey: column.id,
      size: column.size,
      meta: { label: column.label, variant: variantOf(column.type) },
      cell: ({ row }: { row: Cell["row"] }) =>
        renderSnippet(cell, { row, column }),
    })),
  ]
  let rows = $state.raw(makeTableRows(FIRST_ROWS))
  const commands = {
    rows: (count: unknown) => (rows = makeTableRows(Number(count))),
  }
</script>

{#snippet cell({ row, column }: Cell)}
  {#if column.id === "status"}
    <Badge variant="outline">{row.original.status}</Badge>
  {:else}
    {textOf(column, row.original)}
  {/if}
{/snippet}

<DataTableRoot data={rows} {columns} getRowId={row => row.id}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet selectHeader({ table })}
    <Checkbox
      bind:checked={
        () => table.getIsAllRowsSelected(),
        checked => table.toggleAllRowsSelected(checked)
      }
      aria-label="Select all rows"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <Checkbox
      bind:checked={
        () => row.getIsSelected(), checked => row.toggleSelected(checked)
      }
      aria-label="Select row"
    />
  {/snippet}
  <BenchmarkTarget {commands} />
  <BenchmarkToolbar />
  <DataTable height={420}>
    <DataTableHeader />
    <DataTableVirtualizedBody estimateSize={ROW_HEIGHT} fixedRowHeight />
  </DataTable>
</DataTableRoot>
