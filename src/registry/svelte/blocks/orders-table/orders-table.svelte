<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import PackageSearch from "@lucide/svelte/icons/package-search"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/data-table-date-filter.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableExportButton from "#lib/components/niko-table/components/data-table-export-button.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableSliderFilter from "#lib/components/niko-table/components/data-table-slider-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import OrderDetails from "./order-details.svelte"
  import { columns } from "./orders-columns.js"
  import {
    channelLabels,
    orders as sampleOrders,
    type Order,
  } from "./orders-data.js"
  import {
    formatPlacedAt,
    fulfillmentStyle,
    money,
    paymentDot,
  } from "./orders-format.js"
  import OrdersSelectionBar from "./orders-selection-bar.svelte"
  import OrdersSummary from "./orders-summary.svelte"
  import CopyOrderIdItem from "./row-actions/copy-order-id-item.svelte"
  import RefundOrderItem from "./row-actions/refund-order-item.svelte"
  import ShipOrderItem from "./row-actions/ship-order-item.svelte"

  let orders = $state.raw(sampleOrders)
  let lastAction = $state("")

  /** Change some orders, by id. */
  function update(ids: string[], change: Partial<Order>) {
    orders = orders.map(order =>
      ids.includes(order.id) ? { ...order, ...change } : order,
    )
  }

  function ship(list: Order[]) {
    update(
      list.map(order => order.id),
      { fulfillment: "shipped" },
    )
    lastAction =
      list.length === 1
        ? `Order ${list[0]?.id} marked as shipped`
        : `${list.length} orders marked as shipped`
  }

  function copyId({ id }: Order) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(id).catch(() => {})
    lastAction = `Copied ${id}`
  }

  function refund({ id, total }: Order) {
    update([id], { payment: "refunded" })
    lastAction = `Refunded ${money.format(total)} for ${id}`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <ShipOrderItem onSelect={order => ship([order])} />
  <CopyOrderIdItem onSelect={copyId} />
  <RowMenuSeparator />
  <RefundOrderItem onSelect={refund} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    data={orders}
    {columns}
    getRowCanExpand={row => row.original.items.length > 0}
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
        aria-label="Select all orders on this page"
      />
    {/snippet}
    {#snippet selectCell({ row })}
      <Checkbox
        bind:checked={
          () => row.getIsSelected(), checked => row.toggleSelected(checked)
        }
        aria-label={`Select order ${row.original.id}`}
      />
    {/snippet}
    {#snippet expandHeader()}
      <span class="sr-only">Items</span>
    {/snippet}
    {#snippet expandCell({ row })}
      {#if row.getCanExpand()}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="size-7"
          aria-expanded={row.getIsExpanded()}
          aria-label={`${row.getIsExpanded() ? "Hide" : "Show"} items in order ${row.original.id}`}
          onclick={() => row.toggleExpanded()}
        >
          <ChevronRight
            class={[
              "size-4 transition-transform",
              row.getIsExpanded() && "rotate-90",
            ]}
          />
        </Button>
      {/if}
    {/snippet}
    {#snippet idCell({ row })}
      <div class="flex flex-col">
        <span class="font-mono font-medium">{row.original.id}</span>
        <span class="text-xs text-muted-foreground">
          {channelLabels[row.original.channel]}
        </span>
      </div>
    {/snippet}
    {#snippet customerCell({ row })}
      <div class="flex flex-col">
        <span class="font-medium">{row.original.customer}</span>
        <span class="text-xs text-muted-foreground">{row.original.city}</span>
      </div>
    {/snippet}
    {#snippet placedAtCell({ row })}
      <div class="flex flex-col tabular-nums">
        <span>{formatPlacedAt(row.original.placedAt).date}</span>
        <span class="text-xs text-muted-foreground">
          {formatPlacedAt(row.original.placedAt).time}
        </span>
      </div>
    {/snippet}
    {#snippet paymentCell({ row })}
      <span class="flex items-center gap-2 capitalize">
        <span
          class={["size-2 rounded-full", paymentDot[row.original.payment]]}
          aria-hidden="true"
        ></span>
        {row.original.payment}
      </span>
    {/snippet}
    {#snippet fulfillmentCell({ row })}
      <Badge
        variant="outline"
        class={["capitalize", fulfillmentStyle[row.original.fulfillment]]}
      >
        {row.original.fulfillment}
      </Badge>
    {/snippet}
    {#snippet itemsCell({ getValue })}
      <span class="text-muted-foreground tabular-nums">{getValue()}</span>
    {/snippet}
    {#snippet totalCell({ row })}
      <span
        class={[
          "font-medium tabular-nums",
          row.original.payment === "refunded" &&
            "text-muted-foreground line-through",
        ]}
      >
        {money.format(row.original.total)}
      </span>
    {/snippet}
    {#snippet actionsHeader()}
      <span class="sr-only">Actions</span>
    {/snippet}
    {#snippet actionsCell({ row })}
      <div class="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger>
            {#snippet child({ props })}
              <Button
                {...props}
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                aria-label={`Open actions for order ${row.original.id}`}
              >
                <Ellipsis />
              </Button>
            {/snippet}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DataTableRowMenuScope row={row.original} surface="dropdown">
              {@render rowMenu()}
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    {/snippet}
    <!-- What an open row shows. This slot turns row expansion on. -->
    {#snippet expandedRow({ row })}
      <OrderDetails order={row.original} />
    {/snippet}

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold">Orders</h2>
          <p class="text-sm text-muted-foreground">
            Last 60 days, newest first. Expand a row to see its items.
          </p>
        </div>
        <DataTableExportButton filename="orders" useHeaderLabels />
      </div>
      <OrdersSummary />
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search orders..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="payment" multiple />
        <DataTableFacetedFilter accessorKey="fulfillment" multiple />
        <DataTableSliderFilter accessorKey="total" />
        <DataTableDateFilter accessorKey="placedAt" multiple />
        <DataTableClearFilter />
        <div class="ml-auto"><DataTableViewMenu /></div>
      </DataTableToolbarSection>
      <OrdersSelectionBar onShip={ship} />
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <PackageSearch class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No orders yet</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                New orders show up here as soon as they are placed.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching orders</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try a different search or clear the filters.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
</div>
