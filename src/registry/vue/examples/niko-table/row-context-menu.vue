<script setup lang="ts">
import { h, ref } from "vue"
import { MoreHorizontal } from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import RowMenuItem from "@/components/niko-table/components/RowMenuItem.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { useDataTableRow } from "@/components/niko-table/lib/row-menu"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type Player = {
  id: string
  name: string
  team: string
  status: "Active" | "Injured"
}

const data: Player[] = [
  { id: "1", name: "Alex Morgan", team: "Thunder", status: "Active" },
  { id: "2", name: "Jordan Lee", team: "Phoenix", status: "Injured" },
  { id: "3", name: "Sam Rivera", team: "Dragons", status: "Active" },
  { id: "4", name: "Casey Kim", team: "Wolves", status: "Active" },
]

const lastAction = ref("Right-click a row, or use the ⋯ menu.")

/**
 * The row's actions, written once. It finds its row by itself, and its pieces
 * become a dropdown or a right-click menu, whichever they are in.
 */
const PlayerRowMenu = () => {
  const player = useDataTableRow<Player>()
  return [
    h(
      RowMenuItem,
      { onSelect: () => (lastAction.value = `Viewing ${player.value.name}`) },
      () => "View profile",
    ),
    h(RowMenuSeparator),
    h(
      RowMenuItem,
      {
        variant: "destructive",
        onSelect: () => (lastAction.value = `Removed ${player.value.name}`),
      },
      () => "Remove player",
    ),
  ]
}

const titleHeader = () =>
  h(DataTableColumnHeader, () => h(DataTableColumnTitle))

const columns: DataTableColumns<Player> = [
  {
    accessorKey: "name",
    header: titleHeader,
    cell: ({ row }) => h("span", { class: "font-medium" }, row.original.name),
  },
  { accessorKey: "team", header: titleHeader },
  { accessorKey: "status", header: titleHeader },
  {
    id: "actions",
    size: 56,
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) =>
      h("div", { class: "flex justify-end" }, [
        h(DropdownMenu, () => [
          h(DropdownMenuTrigger, { asChild: true }, () =>
            h(
              Button,
              {
                variant: "ghost",
                size: "icon",
                class: "size-8",
                "aria-label": `Open actions for ${row.original.name}`,
              },
              () => h(MoreHorizontal),
            ),
          ),
          h(DropdownMenuContent, { align: "end" }, () =>
            h(
              DataTableRowMenuScope,
              { row: row.original, surface: "dropdown" },
              () => h(PlayerRowMenu),
            ),
          ),
        ]),
      ]),
  },
]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <p class="text-sm text-muted-foreground" aria-live="polite">
      {{ lastAction }}
    </p>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <!-- The same menu as behind the ⋯ button, on right-click. -->
        <DataTableRowContextMenuSlot>
          <PlayerRowMenu />
        </DataTableRowContextMenuSlot>
      </DataTableBody>
    </DataTable>
  </DataTableRoot>
</template>
