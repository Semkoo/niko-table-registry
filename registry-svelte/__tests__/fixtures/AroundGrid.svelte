<script lang="ts">
  /** One grid piece, with all around it that any grid piece asks for. */
  import { untrack, type Component } from "svelte"
  import DataTableColumnHeaderRoot from "#lib/components/niko-table/components/data-table-column-header-root.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import DataGridColumns from "#lib/components/niko-table/grid/core/data-grid-columns.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import { useGridColumns } from "#lib/components/niko-table/grid/hooks/use-grid-columns.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { gridRows } from "../grid/values"

  let {
    Piece,
    given,
    at,
    isEditing = false,
  }: {
    Piece: Component<Record<string, unknown>>
    given: Record<string, unknown>
    /** Where it is drawn: around the table, in a cell, as the cell, or in a column's menu. */
    at: "grid" | "cell" | "itself" | "menu"
    isEditing?: boolean
  } = $props()

  const columns = useGridColumns({
    initialColumns: [{ id: "a", label: "A", type: "text" }],
  })
  const grid = useDataGrid<GridRow>({
    columnIds: () => columns.columnIds,
    createEmptyRow: id => ({ id }),
    initialRows: gridRows(1, ["a"]),
  })
  // svelte-ignore state_referenced_locally
  if (isEditing)
    untrack(() => grid.startEditing({ rowId: "r0", columnId: "a" }))
</script>

<DataTableRoot
  data={grid.rows}
  columns={[{ id: "a", accessorFn: () => "", header: "A" }]}
>
  {#snippet aHeader({ column })}
    {#if at === "menu"}
      <DropdownMenu open>
        <DropdownMenuContent>
          <DataTableColumnHeaderRoot {column}>
            <Piece {...given} />
          </DataTableColumnHeaderRoot>
        </DropdownMenuContent>
      </DropdownMenu>
    {/if}
  {/snippet}
  {#snippet aCell({ row })}
    {#if at === "itself"}
      <Piece {...given} row={row.original} columnId="a" />
    {:else}
      <DataGridCell row={row.original} columnId="a">
        {#if at === "cell"}<Piece {...given} />{/if}
      </DataGridCell>
    {/if}
  {/snippet}
  <DataGrid {grid}>
    <DataGridColumns {columns}>
      {#if at === "grid"}<Piece {...given} {grid} />{/if}
      <DataTable><DataTableHeader /><DataTableBody /></DataTable>
    </DataGridColumns>
  </DataGrid>
</DataTableRoot>
