<script lang="ts">
  /** One piece, with all around it that any piece asks for. */
  import type { Component } from "svelte"
  import DataTableAside from "#lib/components/niko-table/components/data-table-aside.svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/data-table-row-dnd-provider.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/row-menu-sub.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import TableDndList from "#lib/components/niko-table/filters/table-dnd-list.svelte"
  import TableDndListItem from "#lib/components/niko-table/filters/table-dnd-list-item.svelte"
  import {
    DropdownMenu,
    DropdownMenuContent,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { columns, people } from "../helpers"
  import AroundPiece from "./AroundPiece.svelte"

  let {
    Piece,
    given = {},
    at = "menu",
    rows = 3,
    isLoading,
    search = "",
  }: {
    Piece: Component<Record<string, unknown>>
    /** The piece's props. */
    given?: Record<string, unknown>
    /** Where it is drawn: next to the table, in its body, or in a row. */
    at?: "menu" | "body" | "cell"
    rows?: number
    isLoading?: boolean
    search?: string
  } = $props()

  // svelte-ignore state_referenced_locally
  let data = $state.raw(people(rows))
  let items = $state(["one"])
</script>

<DataTableRoot
  {data}
  {columns}
  {isLoading}
  config={{ enableFilters: true }}
  initialState={{ globalFilter: search }}
>
  {#snippet nameCell()}
    {#if at === "cell"}<AroundPiece {Piece} {given} />{/if}
  {/snippet}
  <DataTableRowDndProvider bind:data>
    <DataTable>
      <DataTableBody>
        {#if at === "body"}<AroundPiece {Piece} {given} />{/if}
      </DataTableBody>
    </DataTable>
  </DataTableRowDndProvider>
  {#if at === "menu"}
    <DataTableAside open>
      <DropdownMenu open>
        <DropdownMenuContent>
          <DataTableRowMenuScope row={data[0]} surface="dropdown">
            <RowMenuSub open>
              <TableDndList bind:items>
                {#snippet children({ items })}
                  {#each items as rowId, index (rowId)}
                    <TableDndListItem {rowId} {index}>
                      <AroundPiece {Piece} {given} />
                    </TableDndListItem>
                  {/each}
                {/snippet}
              </TableDndList>
            </RowMenuSub>
          </DataTableRowMenuScope>
        </DropdownMenuContent>
      </DropdownMenu>
    </DataTableAside>
  {/if}
</DataTableRoot>
