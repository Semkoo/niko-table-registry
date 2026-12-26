<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { players, type Player } from "./row-context-menu/players.js"
  import RemovePlayerItem from "./row-context-menu/remove-player-item.svelte"
  import ViewProfileItem from "./row-context-menu/view-profile-item.svelte"

  const columns: DataTableColumns<Player> = [
    { accessorKey: "name" },
    { accessorKey: "team" },
    { accessorKey: "status" },
    { id: "actions", size: 56, enableSorting: false, enableHiding: false },
  ]

  let lastAction = $state("Right-click a row, or use the ⋯ menu.")
  const view = (player: Player) => (lastAction = `Viewing ${player.name}`)
  const remove = (player: Player) => (lastAction = `Removed ${player.name}`)
</script>

<!-- The actions, put together once. Each menu shows the same ones. -->
{#snippet rowMenu()}
  <ViewProfileItem onSelect={view} />
  <RowMenuSeparator />
  <RemovePlayerItem onSelect={remove} />
{/snippet}

<DataTableRoot data={players} {columns}>
  {#snippet header()}
    <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
  {/snippet}
  {#snippet nameCell({ row })}
    <span class="font-medium">{row.original.name}</span>
  {/snippet}
  {#snippet actionsHeader()}<span class="sr-only">Actions</span>{/snippet}
  {#snippet actionsCell({ row })}
    <div class="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger>
          {#snippet child({ props })}
            <Button
              {...props}
              type="button"
              variant="ghost"
              size="icon"
              class="size-8"
              aria-label={`Open actions for ${row.original.name}`}
            >
              <Ellipsis />
            </Button>
          {/snippet}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DataTableRowMenuScope row={row.original} surface="dropdown">
            {@render rowMenu()}
          </DataTableRowMenuScope>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  {/snippet}

  <p class="text-sm text-muted-foreground" aria-live="polite">{lastAction}</p>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <!-- The same menu as behind the ⋯ button, on right-click. -->
      <DataTableRowContextMenuSlot>
        {@render rowMenu()}
      </DataTableRowContextMenuSlot>
    </DataTableBody>
  </DataTable>
</DataTableRoot>
