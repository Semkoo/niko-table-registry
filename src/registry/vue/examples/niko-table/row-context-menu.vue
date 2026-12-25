<script setup lang="ts">
import { ref } from "vue"
import { MoreHorizontal } from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import PlayerRowMenu, {
  type Player,
} from "./row-context-menu/PlayerRowMenu.vue"

const columns: DataTableColumns<Player> = [
  { accessorKey: "name" },
  { accessorKey: "team" },
  { accessorKey: "status" },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]

const data: Player[] = [
  { id: "1", name: "Alex Morgan", team: "Thunder", status: "Active" },
  { id: "2", name: "Jordan Lee", team: "Phoenix", status: "Injured" },
  { id: "3", name: "Sam Rivera", team: "Dragons", status: "Active" },
  { id: "4", name: "Casey Kim", team: "Wolves", status: "Active" },
]

const lastAction = ref("Right-click a row, or use the ⋯ menu.")
const view = (player: Player) => (lastAction.value = `Viewing ${player.name}`)
const remove = (player: Player) => (lastAction.value = `Removed ${player.name}`)
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <template #header>
      <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
    </template>
    <template #name-cell="{ row }"
      ><span class="font-medium">{{ row.original.name }}</span></template
    >
    <template #actions-header><span class="sr-only">Actions</span></template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon"
              class="size-8"
              :aria-label="`Open actions for ${row.original.name}`"
              ><MoreHorizontal
            /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DataTableRowMenuScope :row="row.original" surface="dropdown">
              <PlayerRowMenu @view="view" @remove="remove" />
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </template>

    <p class="text-sm text-muted-foreground" aria-live="polite">
      {{ lastAction }}
    </p>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <!-- The same menu as behind the ⋯ button, on right-click. -->
        <DataTableRowContextMenuSlot>
          <PlayerRowMenu @view="view" @remove="remove" />
        </DataTableRowContextMenuSlot>
      </DataTableBody>
    </DataTable>
  </DataTableRoot>
</template>
