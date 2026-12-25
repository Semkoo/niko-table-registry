<script setup lang="ts">
import { h } from "vue"
import DataTableColumnAutoFit from "@/components/niko-table/components/DataTableColumnAutoFit.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"

type Team = {
  id: string
  name: string
  city: string
  wins: number
  status: "active" | "inactive"
}

const titleHeader = () =>
  h(DataTableColumnHeader, () => h(DataTableColumnTitle))

// Together narrower than the table, so there is width to share.
const columns: DataTableColumns<Team> = [
  {
    accessorKey: "name",
    size: 180,
    header: titleHeader,
    meta: { label: "Team" },
  },
  { accessorKey: "city", size: 120, header: titleHeader },
  { accessorKey: "wins", size: 80, header: titleHeader },
  {
    accessorKey: "status",
    size: 100,
    header: titleHeader,
    cell: ({ row }) =>
      h(Badge, { variant: "secondary" }, () => row.original.status),
  },
]

const data: Team[] = [
  {
    id: "1",
    name: "Fountain Valley Hornets",
    city: "Halifax",
    wins: 21,
    status: "active",
  },
  {
    id: "2",
    name: "Darefield Lightning",
    city: "Halifax",
    wins: 9,
    status: "active",
  },
  {
    id: "3",
    name: "South Jordan Cougars",
    city: "Halifax",
    wins: 11,
    status: "active",
  },
  {
    id: "4",
    name: "Treutelside Phoenix",
    city: "Halifax",
    wins: 18,
    status: "active",
  },
  {
    id: "5",
    name: "West Lila Grizzlies",
    city: "Halifax",
    wins: 7,
    status: "inactive",
  },
]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <DataTableColumnResize />
    <DataTableColumnAutoFit />
    <DataTable>
      <DataTableHeader />
      <DataTableBody />
    </DataTable>
  </DataTableRoot>
</template>
