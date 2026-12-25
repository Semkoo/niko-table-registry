<script setup lang="ts">
import { h } from "vue"
import { Inbox } from "@lucide/vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableSkeleton from "@/components/niko-table/core/DataTableSkeleton.vue"
import type { DataTableColumns } from "@/components/niko-table/types"

type User = {
  id: string
  name: string
  email: string
  status: "active" | "inactive"
}

const columns: DataTableColumns<User> = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "email", header: "Email" },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) =>
      h(
        "span",
        {
          class:
            row.original.status === "active"
              ? "text-success"
              : "text-muted-foreground",
        },
        row.original.status,
      ),
  },
]

const data: User[] = [
  { id: "1", name: "John Doe", email: "john@example.com", status: "active" },
  { id: "2", name: "Jane Smith", email: "jane@example.com", status: "active" },
  {
    id: "3",
    name: "Bob Johnson",
    email: "bob@example.com",
    status: "inactive",
  },
]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <!-- Shows while DataTableRoot has is-loading. -->
        <DataTableSkeleton />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No users found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >There are no users to display at this
              time.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
  </DataTableRoot>
</template>
