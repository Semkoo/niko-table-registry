<script lang="ts">
  /** One table with every way to take a row away: see `Focus.svelte`. */
  import type { Snippet } from "svelte"
  import DataTableClearFilter from "#lib/components/niko-table/components/DataTableClearFilter.svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnGroupOptions from "#lib/components/niko-table/components/DataTableColumnGroupOptions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/DataTableColumnHideOptions.svelte"
  import DataTableColumnPinOptions from "#lib/components/niko-table/components/DataTableColumnPinOptions.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/DataTableGroupedRows.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/DataTableRowMenuScope.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import {
    Dialog,
    DialogContent,
    DialogTitle,
  } from "#lib/components/ui/dialog/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { columns, type Person } from "../helpers"
  import FocusMenu from "./FocusMenu.svelte"

  let {
    id,
    rows,
    drop,
    inner,
  }: {
    id: string
    rows: Person[]
    drop: (id: string) => void
    inner?: Snippet<[Person]>
  } = $props()

  let asked = $state("")
  let isAsking = $state(false)
</script>

{#snippet rowMenu()}<FocusMenu {drop} />{/snippet}

<div {id}>
  <DataTableRoot
    data={rows}
    columns={[...columns, { id: "actions" }]}
    initialState={{ expanded: { p1: true }, globalFilter: "Person" }}
    expandedRow={inner && open}
  >
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnActions>
          <DataTableColumnPinOptions />
          <DataTableColumnGroupOptions />
          <DataTableColumnHideOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    {/snippet}
    {#snippet actionsCell({ row })}
      <button type="button" onclick={() => drop(row.id)}>Drop {row.id}</button>
      <button
        type="button"
        onclick={() => {
          asked = row.id
          isAsking = true
        }}
      >
        Ask {row.id}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger>Menu {row.id}</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DataTableRowMenuScope row={row.original} surface="dropdown">
            {@render rowMenu()}
          </DataTableRowMenuScope>
        </DropdownMenuContent>
      </DropdownMenu>
    {/snippet}

    <DataTableClearFilter />
    <Popover>
      <PopoverTrigger>Rows</PopoverTrigger>
      <PopoverContent>
        {#each rows as row (row.id)}
          <button type="button" onclick={() => drop(row.id)}>
            Pop {row.id}
          </button>
        {/each}
      </PopoverContent>
    </Popover>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableGroupedRows />
        <DataTableRowContextMenuSlot>
          {@render rowMenu()}
        </DataTableRowContextMenuSlot>
      </DataTableBody>
    </DataTable>
    <Dialog bind:open={isAsking}>
      <DialogContent>
        <DialogTitle>Sure?</DialogTitle>
        <button
          type="button"
          onclick={() => {
            drop(asked)
            isAsking = false
          }}
        >
          Yes
        </button>
      </DialogContent>
    </Dialog>
  </DataTableRoot>
</div>

{#snippet open({ row }: { row: { original: Person } })}
  {@render inner?.(row.original)}
{/snippet}
