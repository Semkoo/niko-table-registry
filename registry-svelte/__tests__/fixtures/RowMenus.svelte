<script lang="ts">
  /** The same menu on right-click and behind a button. */
  import DataTableGroupedRows from "#lib/components/niko-table/components/DataTableGroupedRows.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/DataTableRowMenuScope.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import type { DataTableInitialState } from "#lib/components/niko-table/types.js"
  import { columns, people, type Person } from "../helpers"
  import PersonMenu from "./PersonMenu.svelte"

  let {
    data = people(3),
    has = true,
    enabledFor,
    isGrouped = false,
    initialState,
    onEdit,
  }: {
    data?: Person[]
    has?: boolean
    enabledFor?: (person: Person) => boolean
    isGrouped?: boolean
    initialState?: DataTableInitialState
    onEdit?: (id: string) => void
  } = $props()
</script>

{#snippet rowMenu()}<PersonMenu {onEdit} />{/snippet}

<DataTableRoot {data} columns={[...columns, { id: "actions" }]} {initialState}>
  {#snippet actionsCell({ row })}
    <button type="button" oncontextmenu={event => event.preventDefault()}>
      Own
    </button>
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DataTableRowMenuScope row={row.original} surface="dropdown">
          {@render rowMenu()}
        </DataTableRowMenuScope>
      </DropdownMenuContent>
    </DropdownMenu>
  {/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      {#if isGrouped}<DataTableGroupedRows />{/if}
      {#if has}
        <DataTableRowContextMenuSlot {enabledFor}>
          {@render rowMenu()}
        </DataTableRowContextMenuSlot>
      {/if}
    </DataTableBody>
  </DataTable>
</DataTableRoot>
