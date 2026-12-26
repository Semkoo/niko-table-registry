<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import {
  ChevronRight,
  MoreHorizontal,
  PackageSearch,
  SearchX,
} from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableDateFilter from "@/components/niko-table/components/DataTableDateFilter.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableExportButton from "@/components/niko-table/components/DataTableExportButton.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSliderFilter from "@/components/niko-table/components/DataTableSliderFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import OrderDetails from "./OrderDetails.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import CopyOrderIdItem from "./row-actions/CopyOrderIdItem.vue"
import RefundOrderItem from "./row-actions/RefundOrderItem.vue"
import ShipOrderItem from "./row-actions/ShipOrderItem.vue"
import OrdersSelectionBar from "./OrdersSelectionBar.vue"
import OrdersSummary from "./OrdersSummary.vue"
import { columns } from "./orders-columns"
import {
  channelLabels,
  orders as sampleOrders,
  type Order,
} from "./orders-data"
import {
  formatPlacedAt,
  fulfillmentStyle,
  money,
  paymentDot,
} from "./orders-format"

const orders = ref([...sampleOrders])
const lastAction = ref("")

/** Change some orders, by id. */
function update(ids: string[], change: Partial<Order>) {
  orders.value = orders.value.map(order =>
    ids.includes(order.id) ? { ...order, ...change } : order,
  )
}

function ship(list: Order[]) {
  update(
    list.map(order => order.id),
    { fulfillment: "shipped" },
  )
  lastAction.value =
    list.length === 1
      ? `Order ${list[0]?.id} marked as shipped`
      : `${list.length} orders marked as shipped`
}

function copyId({ id }: Order) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(id).catch(() => {})
  lastAction.value = `Copied ${id}`
}

function refund({ id, total }: Order) {
  update([id], { payment: "refunded" })
  lastAction.value = `Refunded ${money.format(total)} for ${id}`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <ShipOrderItem @select="ship([$event])" />
      <CopyOrderIdItem @select="copyId" />
      <RowMenuSeparator />
      <RefundOrderItem @select="refund" />
    </DefineRowMenu>
    <DataTableRoot
      :data="orders"
      :columns="columns"
      :get-row-can-expand="row => row.original.items.length > 0"
    >
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #select-header="{ table }">
        <Checkbox
          :model-value="
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          "
          aria-label="Select all orders on this page"
          @update:model-value="table.toggleAllPageRowsSelected($event === true)"
        />
      </template>
      <template #select-cell="{ row }">
        <Checkbox
          :model-value="row.getIsSelected()"
          :aria-label="`Select order ${row.original.id}`"
          @update:model-value="row.toggleSelected($event === true)"
        />
      </template>
      <template #expand-header><span class="sr-only">Items</span></template>
      <template #expand-cell="{ row }">
        <Button
          v-if="row.getCanExpand()"
          type="button"
          variant="ghost"
          size="icon"
          class="size-7"
          :aria-expanded="row.getIsExpanded()"
          :aria-label="`${row.getIsExpanded() ? 'Hide' : 'Show'} items in order ${row.original.id}`"
          @click="row.toggleExpanded()"
        >
          <ChevronRight
            :class="[
              'size-4 transition-transform',
              row.getIsExpanded() && 'rotate-90',
            ]"
          />
        </Button>
      </template>
      <template #id-cell="{ row }">
        <div class="flex flex-col">
          <span class="font-mono font-medium">{{ row.original.id }}</span>
          <span class="text-xs text-muted-foreground">{{
            channelLabels[row.original.channel]
          }}</span>
        </div>
      </template>
      <template #customer-cell="{ row }">
        <div class="flex flex-col">
          <span class="font-medium">{{ row.original.customer }}</span>
          <span class="text-xs text-muted-foreground">{{
            row.original.city
          }}</span>
        </div>
      </template>
      <template #placedAt-cell="{ row }">
        <div class="flex flex-col tabular-nums">
          <span>{{ formatPlacedAt(row.original.placedAt).date }}</span>
          <span class="text-xs text-muted-foreground">{{
            formatPlacedAt(row.original.placedAt).time
          }}</span>
        </div>
      </template>
      <template #payment-cell="{ row }">
        <span class="flex items-center gap-2 capitalize">
          <span
            :class="['size-2 rounded-full', paymentDot[row.original.payment]]"
            aria-hidden="true"
          />
          {{ row.original.payment }}
        </span>
      </template>
      <template #fulfillment-cell="{ row }">
        <Badge
          variant="outline"
          :class="['capitalize', fulfillmentStyle[row.original.fulfillment]]"
        >
          {{ row.original.fulfillment }}
        </Badge>
      </template>
      <template #items-cell="{ getValue }">
        <span class="text-muted-foreground tabular-nums">{{ getValue() }}</span>
      </template>
      <template #total-cell="{ row }">
        <span
          :class="[
            'font-medium tabular-nums',
            row.original.payment === 'refunded' &&
              'text-muted-foreground line-through',
          ]"
          >{{ money.format(row.original.total) }}</span
        >
      </template>
      <template #actions-header><span class="sr-only">Actions</span></template>
      <template #actions-cell="{ row }">
        <div class="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                :aria-label="`Open actions for order ${row.original.id}`"
              >
                <MoreHorizontal class="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DataTableRowMenuScope :row="row.original" surface="dropdown">
                <RowMenu />
              </DataTableRowMenuScope>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </template>

      <!-- What an open row shows. This slot turns row expansion on. -->
      <template #expanded="{ row }">
        <OrderDetails :order="row.original" />
      </template>

      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex flex-col gap-0.5">
            <h2 class="text-base font-semibold">Orders</h2>
            <p class="text-sm text-muted-foreground">
              Last 60 days, newest first. Expand a row to see its items.
            </p>
          </div>
          <DataTableExportButton filename="orders" use-header-labels />
        </div>
        <OrdersSummary />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search orders..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="payment" multiple />
          <DataTableFacetedFilter accessor-key="fulfillment" multiple />
          <DataTableSliderFilter accessor-key="total" />
          <DataTableDateFilter accessor-key="placedAt" multiple />
          <DataTableClearFilter />
          <div class="ml-auto"><DataTableViewMenu /></div>
        </DataTableToolbarSection>
        <OrdersSelectionBar @ship="ship" />
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableRowContextMenuSlot>
              <RowMenu />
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
        <p
          v-if="lastAction"
          class="text-xs text-muted-foreground"
          aria-live="polite"
        >
          {{ lastAction }}
        </p>
      </div>
    </DataTableRoot>
  </div>
</template>
