<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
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
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

  type OrderItem = {
    id: string
    productName: string
    category: string
    price: number
    quantity: number
  }

  type Order = {
    id: string
    orderNumber: string
    customer: string
    email: string
    total: number
    status: "pending" | "processing" | "shipped" | "delivered" | "cancelled"
    date: string
    items: OrderItem[]
  }

  const usd = (amount: number) => `$${amount.toFixed(2)}`

  const STATUS_VARIANT = {
    delivered: "default",
    shipped: "secondary",
    processing: "outline",
    pending: "destructive",
    cancelled: "destructive",
  } as const

  const day = (date: string) =>
    new Date(date).toLocaleDateString("en-US", { timeZone: "UTC" })

  const columns: DataTableColumns<Order> = [
    { id: "expand", size: 50, enableSorting: false, enableHiding: false },
    { accessorKey: "orderNumber", meta: { label: "Order #" } },
    { accessorKey: "customer", meta: { variant: "text" } },
    {
      id: "items",
      accessorFn: order => order.items.length,
      meta: { variant: "number" },
    },
    { accessorKey: "date", meta: { variant: "date" } },
    { accessorKey: "total", meta: { variant: "number" } },
    { accessorKey: "status", meta: { variant: "text" } },
  ]

  const data: Order[] = [
    {
      id: "1",
      orderNumber: "ORD-001",
      customer: "John Smith",
      email: "john@example.com",
      total: 459.97,
      status: "shipped",
      date: "2024-01-15",
      items: [
        {
          id: "1-1",
          productName: "Wireless Headphones",
          category: "Electronics",
          price: 199.99,
          quantity: 1,
        },
        {
          id: "1-2",
          productName: "Phone Case",
          category: "Accessories",
          price: 29.99,
          quantity: 2,
        },
        {
          id: "1-3",
          productName: "Screen Protector",
          category: "Accessories",
          price: 19.99,
          quantity: 1,
        },
      ],
    },
    {
      id: "2",
      orderNumber: "ORD-002",
      customer: "Sarah Johnson",
      email: "sarah@example.com",
      total: 249.48,
      status: "processing",
      date: "2024-01-16",
      items: [
        {
          id: "2-1",
          productName: "Running Shoes",
          category: "Sports",
          price: 89.99,
          quantity: 1,
        },
        {
          id: "2-2",
          productName: "Sports Socks",
          category: "Sports",
          price: 19.99,
          quantity: 3,
        },
        {
          id: "2-3",
          productName: "Water Bottle",
          category: "Sports",
          price: 24.99,
          quantity: 1,
        },
      ],
    },
    {
      id: "3",
      orderNumber: "ORD-003",
      customer: "Mike Davis",
      email: "mike@example.com",
      total: 189.97,
      status: "delivered",
      date: "2024-01-14",
      items: [
        {
          id: "3-1",
          productName: "Coffee Maker",
          category: "Home",
          price: 129.99,
          quantity: 1,
        },
        {
          id: "3-2",
          productName: "Coffee Beans",
          category: "Food",
          price: 24.99,
          quantity: 1,
        },
        {
          id: "3-3",
          productName: "Coffee Grinder",
          category: "Home",
          price: 49.99,
          quantity: 1,
        },
      ],
    },
    {
      id: "4",
      orderNumber: "ORD-004",
      customer: "Emily Wilson",
      email: "emily@example.com",
      total: 299.97,
      status: "cancelled",
      date: "2024-01-13",
      items: [
        {
          id: "4-1",
          productName: "Laptop Stand",
          category: "Electronics",
          price: 99.99,
          quantity: 1,
        },
        {
          id: "4-2",
          productName: "Wireless Mouse",
          category: "Electronics",
          price: 49.99,
          quantity: 1,
        },
        {
          id: "4-3",
          productName: "Keyboard",
          category: "Electronics",
          price: 79.99,
          quantity: 1,
        },
      ],
    },
  ]
</script>

<!-- Leave getRowCanExpand out and every row can open. -->
<DataTableRoot
  {data}
  {columns}
  getRowCanExpand={row => row.original.items.length > 0}
>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet expandHeader()}<span class="sr-only">Details</span>{/snippet}
  {#snippet expandCell({ row })}
    {#if row.getCanExpand()}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-expanded={row.getIsExpanded()}
        aria-label={`Details of ${row.original.orderNumber}`}
        onclick={() => row.toggleExpanded()}
      >
        {#if row.getIsExpanded()}<ChevronDown />{:else}<ChevronRight />{/if}
      </Button>
    {/if}
  {/snippet}
  {#snippet orderNumberCell({ row })}
    <span class="font-mono font-medium">{row.original.orderNumber}</span>
  {/snippet}
  {#snippet customerCell({ row })}
    <div class="font-medium">{row.original.customer}</div>
    <div class="text-sm text-muted-foreground">{row.original.email}</div>
  {/snippet}
  {#snippet dateCell({ row })}{day(row.original.date)}{/snippet}
  {#snippet totalCell({ row })}
    <span class="font-mono">{usd(row.original.total)}</span>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant={STATUS_VARIANT[row.original.status]}>
      {row.original.status}
    </Badge>
  {/snippet}

  <!-- What an open row shows. This snippet turns row expansion on. -->
  {#snippet expandedRow({ row })}
    <div class="space-y-2 bg-muted/30 p-6">
      <h3 class="font-semibold">Order Items</h3>
      {#each row.original.items as item (item.id)}
        <div
          class="flex items-center justify-between gap-4 rounded-lg border bg-card p-3"
        >
          <div>
            <div class="font-medium">{item.productName}</div>
            <div class="text-sm text-muted-foreground">
              {item.category}, qty {item.quantity}
            </div>
          </div>
          <span class="font-mono font-medium">{usd(item.price)}</span>
        </div>
      {/each}
      <div class="flex justify-between pt-2 font-medium">
        <span>Total</span>
        <span class="font-mono">{usd(row.original.total)}</span>
      </div>
    </div>
  {/snippet}

  <DataTableToolbarSection class="justify-between">
    <DataTableSearchFilter placeholder="Search orders..." />
    <DataTableViewMenu />
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon>
            <UserSearch class="size-12" />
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
