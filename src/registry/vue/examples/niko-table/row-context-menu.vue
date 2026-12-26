<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import { MoreHorizontal } from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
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
import { players, type Player } from "./row-context-menu/players"
import RemovePlayerItem from "./row-context-menu/RemovePlayerItem.vue"
import ViewProfileItem from "./row-context-menu/ViewProfileItem.vue"

const columns: DataTableColumns<Player> = [
  { accessorKey: "name" },
  { accessorKey: "team" },
  { accessorKey: "status" },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]

const lastAction = ref("Right-click a row, or use the ⋯ menu.")
const view = (player: Player) => (lastAction.value = `Viewing ${player.name}`)
const remove = (player: Player) => (lastAction.value = `Removed ${player.name}`)

// The actions, put together once. Each menu shows the same ones.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <DataTableRoot :data="players" :columns="columns">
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
              <RowMenu />
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </template>

    <DefineRowMenu>
      <ViewProfileItem @select="view" />
      <RowMenuSeparator />
      <RemovePlayerItem @select="remove" />
    </DefineRowMenu>
    <p class="text-sm text-muted-foreground" aria-live="polite">
      {{ lastAction }}
    </p>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <!-- The same menu as behind the ⋯ button, on right-click. -->
        <DataTableRowContextMenuSlot>
          <RowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableBody>
    </DataTable>
  </DataTableRoot>
</template>
