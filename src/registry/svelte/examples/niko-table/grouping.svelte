<script lang="ts">
  import type { ExpandedState, GroupingState } from "@tanstack/svelte-table"
  import ChevronsDownUp from "@lucide/svelte/icons/chevrons-down-up"
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import PackageSearch from "@lucide/svelte/icons/package-search"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnGroupOptions from "#lib/components/niko-table/components/data-table-column-group-options.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/data-table-grouped-rows.svelte"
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
  import TableStateCard from "./shared/table-state-card.svelte"

  type Order = {
    id: string
    customer: string
    product: string
    amount: number
    status: "pending" | "shipped" | "delivered" | "cancelled"
    date: string
    region: string
  }

  const STATUS_VARIANT = {
    delivered: "default",
    shipped: "secondary",
    pending: "outline",
    cancelled: "destructive",
  } as const

  const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  })
  const inUTC = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", ...options })

  const columns: DataTableColumns<Order> = [
    {
      accessorKey: "id",
      size: 110,
      enableGrouping: false,
      meta: { label: "Order ID" },
    },
    { accessorKey: "customer", size: 160, enableGrouping: false },
    { accessorKey: "region", size: 200 },
    { accessorKey: "status", size: 120 },
    {
      accessorKey: "date",
      size: 140,
      // Group by month, not by day.
      getGroupingValue: order => order.date.slice(0, 7),
      meta: { variant: "date" },
    },
    { accessorKey: "product", size: 180, enableGrouping: false },
    {
      accessorKey: "amount",
      size: 120,
      enableGrouping: false,
      // What a group's own row shows: the sum of its orders.
      aggregationFn: "sum",
      meta: { variant: "number" },
    },
  ]

  const data: Order[] = [
    {
      id: "ORD-001",
      customer: "John Doe",
      product: "Premium Widget",
      amount: 299.99,
      status: "delivered",
      date: "2024-01-15",
      region: "North America",
    },
    {
      id: "ORD-002",
      customer: "Jane Smith",
      product: "Basic Kit",
      amount: 149.5,
      status: "shipped",
      date: "2024-01-18",
      region: "Europe",
    },
    {
      id: "ORD-003",
      customer: "Bob Johnson",
      product: "Pro Bundle",
      amount: 599.0,
      status: "pending",
      date: "2024-01-20",
      region: "Asia Pacific",
    },
    {
      id: "ORD-004",
      customer: "Alice Williams",
      product: "Starter Pack",
      amount: 79.99,
      status: "delivered",
      date: "2024-01-22",
      region: "North America",
    },
    {
      id: "ORD-005",
      customer: "Charlie Brown",
      product: "Enterprise Suite",
      amount: 1299.0,
      status: "shipped",
      date: "2024-01-25",
      region: "Europe",
    },
    {
      id: "ORD-006",
      customer: "Diana Prince",
      product: "Premium Widget",
      amount: 299.99,
      status: "cancelled",
      date: "2024-01-28",
      region: "Asia Pacific",
    },
    {
      id: "ORD-007",
      customer: "Ethan Hunt",
      product: "Basic Kit",
      amount: 149.5,
      status: "pending",
      date: "2024-02-01",
      region: "North America",
    },
    {
      id: "ORD-008",
      customer: "Fiona Green",
      product: "Pro Bundle",
      amount: 599.0,
      status: "delivered",
      date: "2024-02-05",
      region: "Europe",
    },
    {
      id: "ORD-009",
      customer: "George Miller",
      product: "Starter Pack",
      amount: 79.99,
      status: "shipped",
      date: "2024-02-08",
      region: "Asia Pacific",
    },
    {
      id: "ORD-010",
      customer: "Hannah Lee",
      product: "Enterprise Suite",
      amount: 1299.0,
      status: "delivered",
      date: "2024-02-12",
      region: "North America",
    },
    {
      id: "ORD-011",
      customer: "Ivan Petrov",
      product: "Premium Widget",
      amount: 299.99,
      status: "shipped",
      date: "2024-02-14",
      region: "Europe",
    },
    {
      id: "ORD-012",
      customer: "Julia Ross",
      product: "Basic Kit",
      amount: 149.5,
      status: "delivered",
      date: "2024-03-01",
      region: "North America",
    },
  ]

  let grouping = $state.raw<GroupingState>(["region"])
  let expanded = $state.raw<ExpandedState>(true)
</script>

<DataTableRoot bind:grouping bind:expanded {data} {columns}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle />
      <DataTableColumnActions>
        <DataTableColumnSortOptions />
        <DataTableColumnGroupOptions />
      </DataTableColumnActions>
    </DataTableColumnHeader>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS_VARIANT[row.original.status]}>
      {row.original.status}
    </Badge>
  {/snippet}
  {#snippet dateCell({ row })}
    {row.getIsGrouped()
      ? inUTC(row.original.date, { year: "numeric", month: "long" })
      : inUTC(row.original.date, { dateStyle: "medium" })}
  {/snippet}
  {#snippet amountCell({ row })}{usd.format(row.original.amount)}{/snippet}
  {#snippet amountAggregated({ getValue })}
    <span class="font-medium tabular-nums">
      {usd.format(Number(getValue()))}
    </span>
  {/snippet}

  <DataTableToolbarSection class="justify-between">
    <DataTableSearchFilter placeholder="Search orders..." />
    <div class="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!grouping.length}
        onclick={() => (expanded = true)}
      >
        <ChevronsUpDown class="mr-2 size-4" />
        Expand All
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!grouping.length}
        onclick={() => (expanded = {})}
      >
        <ChevronsDownUp class="mr-2 size-4" />
        Collapse All
      </Button>
      <DataTableViewMenu />
    </div>
  </DataTableToolbarSection>
  <!-- Open groups scroll in here instead of making the page longer. -->
  <DataTable maxHeight={420}>
    <DataTableHeader />
    <DataTableBody>
      <!-- Turns grouping on and draws a row for each group. -->
      <DataTableGroupedRows />
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon>
            <PackageSearch class="size-12" />
          </DataTableEmptyIcon>
          <DataTableEmptyTitle>No orders found</DataTableEmptyTitle>
          <DataTableEmptyDescription>
            There are no orders to display at this time.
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
  <DataTablePagination />
  <TableStateCard />
</DataTableRoot>
