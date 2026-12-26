<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import { ArrowRight, MoreHorizontal, PackageX, SearchX } from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnHideOptions from "@/components/niko-table/components/DataTableColumnHideOptions.vue"
import DataTableColumnPinOptions from "@/components/niko-table/components/DataTableColumnPinOptions.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import CopyTrackingIdItem from "./row-actions/CopyTrackingIdItem.vue"
import FlagExceptionItem from "./row-actions/FlagExceptionItem.vue"
import MarkDeliveredItem from "./row-actions/MarkDeliveredItem.vue"
import ShipmentsHeader from "./ShipmentsHeader.vue"
import { columns } from "./shipments-columns"
import {
  isLate,
  NOW,
  shipments as sampleShipments,
  type Shipment,
} from "./shipments-data"
import {
  formatCost,
  formatDay,
  formatWeight,
  statusDot,
  statusLabel,
} from "./shipments-format"
import { useShipmentsLayout } from "./use-shipments-layout"

const shipments = ref([...sampleShipments])
const lastAction = ref("")
const { columnSizing, columnPinning, columnVisibility, resetLayout } =
  useShipmentsLayout()

function update(id: string, change: Partial<Shipment>) {
  shipments.value = shipments.value.map(shipment =>
    shipment.id === id ? { ...shipment, ...change } : shipment,
  )
}

function copyId({ id }: Shipment) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(id).catch(() => {})
  lastAction.value = `Copied ${id}`
}

function deliver({ id }: Shipment) {
  update(id, { status: "delivered", deliveredAt: NOW })
  lastAction.value = `${id} marked delivered`
}

function flag({ id }: Shipment) {
  update(id, { status: "exception" })
  lastAction.value = `${id} flagged as an exception`
}

function reset() {
  resetLayout()
  lastAction.value = "Layout reset"
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <CopyTrackingIdItem @select="copyId" />
      <MarkDeliveredItem @select="deliver" />
      <FlagExceptionItem @select="flag" />
    </DefineRowMenu>
    <DataTableRoot
      v-model:column-sizing="columnSizing"
      v-model:column-pinning="columnPinning"
      v-model:column-visibility="columnVisibility"
      :data="shipments"
      :columns="columns"
    >
      <!-- Every column can be sorted, pinned and hidden. Numbers align right. -->
      <template #header="{ column }">
        <DataTableColumnHeader
          :class="column.columnDef.meta?.variant === 'number' && 'justify-end'"
        >
          <DataTableColumnTitle />
          <DataTableColumnActions>
            <DataTableColumnSortOptions />
            <DataTableColumnPinOptions />
            <DataTableColumnHideOptions />
          </DataTableColumnActions>
        </DataTableColumnHeader>
      </template>
      <template #tracking-cell="{ row }">
        <span class="font-medium whitespace-nowrap tabular-nums">{{
          row.original.id
        }}</span>
      </template>
      <template #route-cell="{ row }">
        <span class="flex min-w-0 items-center gap-1.5">
          <span class="truncate">{{ row.original.origin }}</span>
          <ArrowRight
            class="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span class="sr-only">to</span>
          <span class="truncate">{{ row.original.destination }}</span>
        </span>
      </template>
      <template #carrier-cell="{ row }">
        <span class="truncate">{{ row.original.carrier }}</span>
      </template>
      <template #service-cell="{ row }">
        <Badge variant="outline" class="capitalize">{{
          row.original.service
        }}</Badge>
      </template>
      <template #status-cell="{ row }">
        <Badge variant="secondary" class="gap-1.5 whitespace-nowrap">
          <span
            :class="['size-2 rounded-full', statusDot[row.original.status]]"
            aria-hidden="true"
          />
          {{ statusLabel[row.original.status] }}
        </Badge>
      </template>
      <template #shippedAt-cell="{ row }">
        <span class="whitespace-nowrap text-muted-foreground tabular-nums">{{
          formatDay(row.original.shippedAt)
        }}</span>
      </template>
      <template #eta-cell="{ row }">
        <span
          :class="[
            'whitespace-nowrap tabular-nums',
            isLate(row.original) && 'font-medium text-destructive',
          ]"
        >
          {{ formatDay(row.original.eta) }}
          <span v-if="isLate(row.original)" class="sr-only">(late)</span>
        </span>
      </template>
      <template #weightKg-cell="{ row }">
        <div class="text-right whitespace-nowrap tabular-nums">
          {{ formatWeight(row.original.weightKg) }}
        </div>
      </template>
      <template #pieces-cell="{ row }">
        <div class="text-right tabular-nums">{{ row.original.pieces }}</div>
      </template>
      <template #costUsd-cell="{ row }">
        <div class="text-right whitespace-nowrap tabular-nums">
          {{ formatCost(row.original.costUsd) }}
        </div>
      </template>
      <template #recipient-cell="{ row }">
        <span class="truncate">{{ row.original.recipient }}</span>
      </template>
      <template #reference-cell="{ row }">
        <span class="whitespace-nowrap text-muted-foreground tabular-nums">{{
          row.original.reference
        }}</span>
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
                :aria-label="`Open actions for ${row.original.id}`"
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

      <DataTableColumnResize />
      <div class="flex flex-col gap-4">
        <ShipmentsHeader :shipments="shipments" />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search shipments..."
            class="min-w-48 flex-none sm:w-72"
          />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableFacetedFilter accessor-key="carrier" multiple />
          <DataTableClearFilter />
          <div class="ml-auto flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" @click="reset"
              >Reset layout</Button
            >
            <DataTableViewMenu />
          </div>
        </DataTableToolbarSection>
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <PackageX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No shipments</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  New shipments show up here.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matching shipments</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try another search, or clear the filters.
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
