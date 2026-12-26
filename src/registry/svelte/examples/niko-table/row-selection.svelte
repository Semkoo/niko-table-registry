<script lang="ts">
  import SearchX from "@lucide/svelte/icons/search-x"
  import Trash2 from "@lucide/svelte/icons/trash-2"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import type { RowSelectionState } from "@tanstack/svelte-table"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableExportButton from "#lib/components/niko-table/components/data-table-export-button.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { SYSTEM_COLUMN_IDS } from "#lib/components/niko-table/lib/constants.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type Customer = {
    id: string
    name: string
    email: string
    company: string
    phone: string
  }

  const columns: DataTableColumns<Customer> = [
    {
      id: SYSTEM_COLUMN_IDS.SELECT, // turns row selection on
      size: 40,
      enableSorting: false,
      enableHiding: false,
    },
    { accessorKey: "name" },
    { accessorKey: "email" },
    { accessorKey: "company" },
    { accessorKey: "phone" },
  ]

  let data = $state.raw<Customer[]>([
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
  ])

  let rowSelection = $state.raw<RowSelectionState>({})
  const selectedCount = $derived(Object.keys(rowSelection).length)

  const selectedCompanies = $derived(
    data
      .filter(({ id }) => rowSelection[id])
      .map(({ company }) => company)
      .join(", "),
  )

  /** Every row, also those on other pages. */
  function selectAll() {
    rowSelection = Object.fromEntries(data.map(({ id }) => [id, true]))
  }

  function deleteSelected() {
    data = data.filter(({ id }) => !rowSelection[id])
    rowSelection = {}
  }
</script>

<DataTableRoot
  bind:rowSelection
  {data}
  {columns}
  config={{ initialPageSize: 5 }}
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet selectHeader({ table })}
    <Checkbox
      bind:checked={
        () => table.getIsAllPageRowsSelected(),
        checked => table.toggleAllPageRowsSelected(checked)
      }
      bind:indeterminate={
        () =>
          table.getIsSomePageRowsSelected() &&
          !table.getIsAllPageRowsSelected(),
        () => {}
      }
      aria-label="Select all"
    />
  {/snippet}
  {#snippet selectCell({ row })}
    <Checkbox
      bind:checked={
        () => row.getIsSelected(), checked => row.toggleSelected(checked)
      }
      aria-label={`Select ${row.original.name}`}
    />
  {/snippet}
  <DataTableToolbarSection class="justify-between">
    <DataTableSearchFilter placeholder="Search anything..." />
    <div class="flex items-center gap-2">
      <Button type="button" variant="outline" size="sm" onclick={selectAll}>
        Select All
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onclick={() => (rowSelection = {})}
      >
        Select None
      </Button>
      <DataTableViewMenu />
    </div>
  </DataTableToolbarSection>
  <DataTableSelectionBar {selectedCount} onClear={() => (rowSelection = {})}>
    <DataTableExportButton filename="selected-customers" onlySelected>
      Export Selected
    </DataTableExportButton>
    <Button
      type="button"
      size="sm"
      variant="destructive"
      onclick={deleteSelected}
    >
      <Trash2 class="mr-2 h-4 w-4" />
      Delete Selected
    </Button>
  </DataTableSelectionBar>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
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
  <TableStateCard>
    <dt>Selected companies:</dt>
    <dd>{selectedCompanies || "None"}</dd>
  </TableStateCard>
</DataTableRoot>
