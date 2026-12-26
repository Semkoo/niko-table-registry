<script lang="ts">
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { useColumnSizingPersistence } from "#lib/components/niko-table/hooks/use-column-sizing-persistence.svelte.js"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"

  type Order = {
    id: string
    customer: string
    email: string
    product: string
    amount: number
    status: "pending" | "shipped" | "delivered"
  }

  const columns: DataTableColumns<Order> = [
    { accessorKey: "id", size: 110, meta: { label: "Order ID" } },
    { accessorKey: "customer", size: 160 },
    { accessorKey: "email", size: 220 },
    { accessorKey: "product", size: 180 },
    { accessorKey: "status", size: 120 },
  ]

  const data: Order[] = [
    {
      id: "ORD-001",
      customer: "John Doe",
      email: "john.doe@example.com",
      product: "Premium Widget",
      amount: 299.99,
      status: "delivered",
    },
    {
      id: "ORD-002",
      customer: "Jane Smith",
      email: "jane.smith@example.com",
      product: "Basic Kit",
      amount: 149.5,
      status: "shipped",
    },
    {
      id: "ORD-003",
      customer: "Bob Johnson",
      email: "bob.johnson@example.com",
      product: "Pro Bundle",
      amount: 599.0,
      status: "pending",
    },
    {
      id: "ORD-004",
      customer: "Alice Williams",
      email: "alice.williams@example.com",
      product: "Starter Pack",
      amount: 79.99,
      status: "delivered",
    },
    {
      id: "ORD-005",
      customer: "Charlie Brown",
      email: "charlie.brown@example.com",
      product: "Enterprise Suite",
      amount: 1299.0,
      status: "shipped",
    },
  ]

  const saved = useColumnSizingPersistence(
    "niko-table:svelte-column-resize-demo",
  )
  const savedCount = $derived(Object.keys(saved.columnSizing).length)
</script>

<DataTableRoot bind:columnSizing={saved.columnSizing} {data} {columns}>
  {#snippet header()}
    <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant="secondary">{row.original.status}</Badge>
  {/snippet}

  <DataTableColumnResize />
  <div class="flex items-center justify-between gap-4">
    <p class="text-sm text-muted-foreground">
      {savedCount
        ? `${savedCount} saved. Reload the page: they stay.`
        : "Resize a column, then reload the page."}
    </p>
    <Button
      type="button"
      size="sm"
      variant="outline"
      onclick={saved.resetColumnSizing}
    >
      Reset widths
    </Button>
  </div>
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
