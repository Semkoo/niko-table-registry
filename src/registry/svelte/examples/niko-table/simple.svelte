<script lang="ts">
  import Inbox from "@lucide/svelte/icons/inbox"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/DataTableSkeleton.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"

  type User = {
    id: string
    name: string
    email: string
    status: "active" | "inactive"
  }

  const columns: DataTableColumns<User> = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "email", header: "Email" },
    { accessorKey: "status", header: "Status" },
  ]

  const data: User[] = [
    { id: "1", name: "John Doe", email: "john@example.com", status: "active" },
    {
      id: "2",
      name: "Jane Smith",
      email: "jane@example.com",
      status: "active",
    },
    {
      id: "3",
      name: "Bob Johnson",
      email: "bob@example.com",
      status: "inactive",
    },
  ]
</script>

<DataTableRoot {data} {columns}>
  {#snippet statusCell({ row })}
    <span
      class={row.original.status === "active"
        ? "text-success"
        : "text-muted-foreground"}
    >
      {row.original.status}
    </span>
  {/snippet}
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <!-- Shows while DataTableRoot has isLoading. -->
      <DataTableSkeleton />
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
          <DataTableEmptyTitle>No users found</DataTableEmptyTitle>
          <DataTableEmptyDescription>
            There are no users to display at this time.
          </DataTableEmptyDescription>
        </DataTableEmptyMessage>
      </DataTableEmptyBody>
    </DataTableBody>
  </DataTable>
</DataTableRoot>
