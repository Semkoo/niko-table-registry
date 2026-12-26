<script lang="ts" module>
  import type { Component } from "svelte"

  /** A component with its props, for a test to put somewhere in the grid. */
  export interface Piece {
    component: Component<Record<string, unknown>>
    props: Record<string, unknown>
  }
</script>

<script lang="ts">
  /** A grid with one kind of cell in every column, and any pieces around it. */
  import type { ComponentProps } from "svelte"
  import { renderSnippet } from "@tanstack/svelte-table"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import GridRowMenu from "#lib/components/niko-table/grid/components/grid-row-menu.svelte"
  import type { DataGridState } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import type {
    DataTableCellContext,
    DataTableColumns,
  } from "#lib/components/niko-table/types.js"
  import { rawOf } from "../grid/values"
  import GridProbe from "./GridProbe.svelte"

  let {
    grid,
    ids,
    cell: Cell,
    required,
    pieces = [],
    after = [],
    isVirtual = false,
    hasRowMenu = false,
    hasCell = () => true,
    root = {},
    onRequestShortcuts,
  }: {
    grid: DataGridState<GridRow>
    ids: string[]
    cell: Piece
    required?: boolean
    /** Before the table. */
    pieces?: Piece[]
    /** After the table. */
    after?: Piece[]
    isVirtual?: boolean
    hasRowMenu?: boolean
    /** Whether the cells of this row draw anything. */
    hasCell?: (rowId: string) => boolean
    root?: Partial<ComponentProps<typeof DataTableRoot<GridRow>>>
    onRequestShortcuts?: () => void
  } = $props()

  const columns: DataTableColumns<GridRow> = $derived(
    ids.map(id => ({
      id,
      accessorFn: row => rawOf(row, id) ?? "",
      header: id,
      cell: context => renderSnippet(gridCell, context),
    })),
  )
</script>

{#snippet gridCell({ row, column }: DataTableCellContext<GridRow>)}
  <DataGridCell row={row.original} columnId={column.id} {required}>
    {#if hasCell(row.id)}
      <Cell.component {...Cell.props} />
    {/if}
  </DataGridCell>
{/snippet}

<DataTableRoot data={grid.rows} {columns} {...root}>
  <DataGrid {grid} {onRequestShortcuts}>
    <GridProbe />
    {#each pieces as piece (piece)}
      <piece.component {...piece.props} />
    {/each}
    <DataTable height={isVirtual ? 400 : undefined}>
      <DataTableHeader />
      {#if isVirtual}
        <DataTableVirtualizedBody estimateSize={40} />
      {:else}
        <DataTableBody>
          {#if hasRowMenu}
            <DataTableRowContextMenuSlot>
              <GridRowMenu />
            </DataTableRowContextMenuSlot>
          {/if}
        </DataTableBody>
      {/if}
    </DataTable>
    {#each after as piece (piece)}
      <piece.component {...piece.props} />
    {/each}
  </DataGrid>
</DataTableRoot>
