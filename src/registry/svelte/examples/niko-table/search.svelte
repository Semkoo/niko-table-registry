<script lang="ts">
  import { onMount } from "svelte"
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type Customer = {
    id: string
    name: string
    email: string
    company: string
    phone: string
  }

  const columns: DataTableColumns<Customer> = [
    { accessorKey: "name" },
    { accessorKey: "email" },
    { accessorKey: "company" },
    { accessorKey: "phone" },
  ]

  const mockData: Customer[] = [
    {
      id: "1",
      name: "John Doe",
      email: "john@example.com",
      company: "Acme Corp",
      phone: "555-0100",
    },
    {
      id: "2",
      name: "Jane Smith",
      email: "jane@techco.com",
      company: "TechCo",
      phone: "555-0101",
    },
    {
      id: "3",
      name: "Bob Johnson",
      email: "bob@startup.io",
      company: "StartUp Inc",
      phone: "555-0102",
    },
    {
      id: "4",
      name: "Alice Williams",
      email: "alice@designco.com",
      company: "DesignCo",
      phone: "555-0103",
    },
    {
      id: "5",
      name: "Charlie Brown",
      email: "charlie@consulting.com",
      company: "Consulting LLC",
      phone: "555-0104",
    },
    {
      id: "6",
      name: "Diana Prince",
      email: "diana@enterprise.com",
      company: "Enterprise Inc",
      phone: "555-0105",
    },
    {
      id: "7",
      name: "Ethan Hunt",
      email: "ethan@mission.io",
      company: "Mission Impossible",
      phone: "555-0106",
    },
    {
      id: "8",
      name: "Fiona Green",
      email: "fiona@greentech.com",
      company: "GreenTech",
      phone: "555-0107",
    },
    {
      id: "9",
      name: "George Miller",
      email: "george@media.com",
      company: "Media Corp",
      phone: "555-0108",
    },
    {
      id: "10",
      name: "Hannah Lee",
      email: "hannah@innovation.io",
      company: "Innovation Labs",
      phone: "555-0109",
    },
  ]

  let data = $state.raw<Customer[]>([])
  let isLoading = $state(true)

  // Stands in for a request to your server.
  async function load(delay = 1500) {
    isLoading = true
    await new Promise(resolve => setTimeout(resolve, delay))
    data = mockData
    isLoading = false
  }
  onMount(() => void load())
</script>

<div class="w-full space-y-4">
  <div class="flex items-center justify-between">
    <div class="text-sm text-muted-foreground">
      {isLoading ? "Loading data..." : `Showing ${data.length} customers`}
    </div>
    <Button
      type="button"
      size="sm"
      disabled={isLoading}
      onclick={() => load(1000)}
    >
      {isLoading ? "Loading..." : "Refresh Data"}
    </Button>
  </div>

  <DataTableRoot {data} {columns} config={{ initialPageSize: 5 }} {isLoading}>
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    <DataTableToolbarSection class="justify-between">
      <DataTableSearchFilter placeholder="Search anything..." />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableSkeleton rows={5} />
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon>
              <UserSearch class="size-12" />
            </DataTableEmptyIcon>
            <DataTableEmptyTitle>No customers found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              There are no customers to display at this time.
            </DataTableEmptyDescription>
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              Try adjusting your search to find what you're looking for.
            </DataTableEmptyDescription>
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination pageSizeOptions={[5, 10, 20]} />
    <TableStateCard />
  </DataTableRoot>
</div>
