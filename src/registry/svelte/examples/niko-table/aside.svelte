<script lang="ts">
  import Eye from "@lucide/svelte/icons/eye"
  import Funnel from "@lucide/svelte/icons/funnel"
  import SearchX from "@lucide/svelte/icons/search-x"
  import UserSearch from "@lucide/svelte/icons/user-search"
  import type { ColumnFiltersState } from "@tanstack/svelte-table"
  import DataTableAside from "#lib/components/niko-table/components/data-table-aside.svelte"
  import DataTableAsideClose from "#lib/components/niko-table/components/data-table-aside-close.svelte"
  import DataTableAsideContent from "#lib/components/niko-table/components/data-table-aside-content.svelte"
  import DataTableAsideHeader from "#lib/components/niko-table/components/data-table-aside-header.svelte"
  import DataTableAsideTitle from "#lib/components/niko-table/components/data-table-aside-title.svelte"
  import DataTableAsideTrigger from "#lib/components/niko-table/components/data-table-aside-trigger.svelte"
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
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import { ScrollArea } from "#lib/components/ui/scroll-area/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type Customer = {
    id: string
    name: string
    email: string
    company: string
    phone: string
    status: "active" | "pending" | "inactive"
    orders: number
    revenue: number
  }

  const data: Customer[] = [
    {
      id: "1",
      name: "John Doe",
      email: "john@example.com",
      company: "Acme Corp",
      phone: "555-0100",
      status: "active",
      orders: 42,
      revenue: 15600,
    },
    {
      id: "2",
      name: "Jane Smith",
      email: "jane@techco.com",
      company: "TechCo",
      phone: "555-0101",
      status: "active",
      orders: 28,
      revenue: 12300,
    },
    {
      id: "3",
      name: "Bob Johnson",
      email: "bob@startup.io",
      company: "StartUp Inc",
      phone: "555-0102",
      status: "pending",
      orders: 15,
      revenue: 8900,
    },
    {
      id: "4",
      name: "Alice Williams",
      email: "alice@designco.com",
      company: "DesignCo",
      phone: "555-0103",
      status: "active",
      orders: 67,
      revenue: 23400,
    },
    {
      id: "5",
      name: "Charlie Brown",
      email: "charlie@consulting.com",
      company: "Consulting LLC",
      phone: "555-0104",
      status: "inactive",
      orders: 3,
      revenue: 1200,
    },
    {
      id: "6",
      name: "Diana Prince",
      email: "diana@enterprise.com",
      company: "Enterprise Inc",
      phone: "555-0105",
      status: "active",
      orders: 89,
      revenue: 34500,
    },
    {
      id: "7",
      name: "Ethan Hunt",
      email: "ethan@mission.io",
      company: "Mission Impossible",
      phone: "555-0106",
      status: "pending",
      orders: 12,
      revenue: 5600,
    },
    {
      id: "8",
      name: "Fiona Green",
      email: "fiona@greentech.com",
      company: "GreenTech",
      phone: "555-0107",
      status: "active",
      orders: 55,
      revenue: 19800,
    },
    {
      id: "9",
      name: "George Miller",
      email: "george@media.com",
      company: "Media Corp",
      phone: "555-0108",
      status: "active",
      orders: 31,
      revenue: 14200,
    },
    {
      id: "10",
      name: "Hannah Lee",
      email: "hannah@innovation.io",
      company: "Innovation Labs",
      phone: "555-0109",
      status: "inactive",
      orders: 7,
      revenue: 2800,
    },
  ]

  // One value for both panels, so opening one closes the other.
  let panel = $state.raw<"filters" | Customer>()
  const customer = $derived(panel === "filters" ? undefined : panel)
  const isFiltersOpen = () => panel === "filters"
  const setFiltersOpen = (open: boolean | undefined) =>
    (panel = open ? "filters" : undefined)

  const companies = [...new Set(data.map(({ company }) => company))].sort()
  let columnFilters = $state.raw<ColumnFiltersState>([])
  const picked = $derived(
    (columnFilters[0]?.value as string[] | undefined) ?? [],
  )
  function toggleCompany(company: string, isOn: boolean) {
    const others = picked.filter(name => name !== company)
    const value = isOn ? [...others, company] : others
    columnFilters = value.length ? [{ id: "company", value }] : []
  }

  const STATUS_VARIANT = {
    active: "default",
    pending: "secondary",
    inactive: "outline",
  } as const
  const usd = (amount: number) => `$${amount.toLocaleString("en-US")}`

  const columns: DataTableColumns<Customer> = [
    { accessorKey: "name" },
    { accessorKey: "email" },
    { accessorKey: "company" },
    { accessorKey: "phone" },
    { accessorKey: "status" },
    { accessorKey: "orders", meta: { variant: "number" } },
    { accessorKey: "revenue", meta: { variant: "number" } },
    { id: "actions" },
  ]
</script>

<DataTableRoot
  bind:columnFilters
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
  {#snippet statusCell({ row })}
    <Badge variant={STATUS_VARIANT[row.original.status]}>
      {row.original.status}
    </Badge>
  {/snippet}
  {#snippet revenueCell({ row })}
    <span class="font-medium">{usd(row.original.revenue)}</span>
  {/snippet}
  {#snippet actionsHeader()}
    <div class="text-right">Actions</div>
  {/snippet}
  {#snippet actionsCell({ row })}
    <div class="flex justify-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={`View ${row.original.name}`}
        onclick={() => (panel = row.original)}
      >
        <Eye class="mr-2 h-4 w-4" />
        View
      </Button>
    </div>
  {/snippet}
  <DataTableToolbarSection class="justify-between">
    <div class="flex items-center gap-2">
      <DataTableAside bind:open={isFiltersOpen, setFiltersOpen}>
        <DataTableAsideTrigger>
          {#snippet child({ props })}
            <Button {...props} type="button" variant="outline" size="sm">
              <Funnel class="mr-2 h-4 w-4" />
              Filters
            </Button>
          {/snippet}
        </DataTableAsideTrigger>
      </DataTableAside>
      <DataTableSearchFilter placeholder="Search anything..." />
    </div>
    <DataTableViewMenu />
  </DataTableToolbarSection>

  <!-- Beside each other, or on a phone below each other. -->
  <div class="flex flex-col gap-4 sm:min-h-[600px] sm:flex-row">
    <DataTableAside bind:open={isFiltersOpen, setFiltersOpen} side="left">
      <DataTableAsideContent width="w-full sm:w-64" aria-label="Filters">
        <DataTableAsideHeader>
          <div class="flex items-center justify-between">
            <DataTableAsideTitle>Filters</DataTableAsideTitle>
            <DataTableAsideClose />
          </div>
        </DataTableAsideHeader>
        <h4 class="my-4 text-sm font-medium">Company</h4>
        <ScrollArea class="h-[400px]">
          <div class="flex flex-col gap-4 pr-4">
            {#each companies as company (company)}
              <label
                class="flex items-center gap-2 text-sm leading-none font-medium"
              >
                <Checkbox
                  bind:checked={
                    () => picked.includes(company),
                    isOn => toggleCompany(company, isOn)
                  }
                />
                {company}
              </label>
            {/each}
          </div>
        </ScrollArea>
      </DataTableAsideContent>
    </DataTableAside>

    <DataTable class="flex-1" height="100%">
      <DataTableHeader />
      <DataTableBody onRowClick={(row: Customer) => (panel = row)}>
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

    <DataTableAside bind:open={() => !!customer, () => (panel = undefined)}>
      <DataTableAsideContent width="w-full sm:w-64" aria-label="Customer">
        {#if customer}
          <DataTableAsideHeader>
            <div class="flex items-center justify-between">
              <DataTableAsideTitle>{customer.name}</DataTableAsideTitle>
              <DataTableAsideClose />
            </div>
            <div class="mt-2 flex gap-2">
              <Badge>Customer ID: {customer.id}</Badge>
              <Badge variant={STATUS_VARIANT[customer.status]}>
                {customer.status}
              </Badge>
            </div>
          </DataTableAsideHeader>
          <dl class="mt-4 space-y-3 text-sm">
            <div>
              <dt class="font-medium text-muted-foreground">Email</dt>
              <dd>{customer.email}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Company</dt>
              <dd>{customer.company}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Phone</dt>
              <dd>{customer.phone}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Orders</dt>
              <dd>{customer.orders}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">Revenue</dt>
              <dd>{usd(customer.revenue)}</dd>
            </div>
            <div>
              <dt class="font-medium text-muted-foreground">
                Average order value
              </dt>
              <dd>{usd(Math.round(customer.revenue / customer.orders))}</dd>
            </div>
          </dl>
        {/if}
      </DataTableAsideContent>
    </DataTableAside>
  </div>
  <DataTablePagination pageSizeOptions={[5, 10, 20]} />
  <TableStateCard onReset={() => (panel = undefined)}>
    <dt>Open customer:</dt>
    <dd>{customer?.name ?? "None"}</dd>
  </TableStateCard>
</DataTableRoot>
