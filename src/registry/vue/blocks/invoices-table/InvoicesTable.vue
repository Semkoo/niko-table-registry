<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import { FileText, MoreHorizontal, SearchX } from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnActions from "@/components/niko-table/components/DataTableColumnActions.vue"
import DataTableColumnGroupOptions from "@/components/niko-table/components/DataTableColumnGroupOptions.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnSortOptions from "@/components/niko-table/components/DataTableColumnSortOptions.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableDateFilter from "@/components/niko-table/components/DataTableDateFilter.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableGroupedRows from "@/components/niko-table/components/DataTableGroupedRows.vue"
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import InvoiceGroupRow from "./InvoiceGroupRow.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import CopyInvoiceLinkItem from "./row-actions/CopyInvoiceLinkItem.vue"
import MarkInvoicePaidItem from "./row-actions/MarkInvoicePaidItem.vue"
import SendReminderItem from "./row-actions/SendReminderItem.vue"
import VoidInvoiceItem from "./row-actions/VoidInvoiceItem.vue"
import InvoicesGroupToggle from "./InvoicesGroupToggle.vue"
import InvoicesSelectionBar from "./InvoicesSelectionBar.vue"
import InvoicesSummary from "./InvoicesSummary.vue"
import { columns } from "./invoices-columns"
import {
  invoices as sampleInvoices,
  TODAY,
  type Invoice,
} from "./invoices-data"
import {
  dueStyle,
  formatDate,
  formatDue,
  formatMoney,
  invoiceLink,
  statusStyle,
} from "./invoices-format"

const invoices = ref([...sampleInvoices])
const lastAction = ref("")

/** Change some invoices, by id. */
function update(ids: string[], change: Partial<Invoice>) {
  invoices.value = invoices.value.map(invoice =>
    ids.includes(invoice.id) ? { ...invoice, ...change } : invoice,
  )
}

function markPaid(list: Invoice[]) {
  update(
    list.map(invoice => invoice.id),
    { status: "paid", paidAt: TODAY },
  )
  const what = list.length === 1 ? list[0]?.number : `${list.length} invoices`
  lastAction.value = `${what} marked as paid`
}

function remind({ email, number }: Invoice) {
  lastAction.value = `Reminder sent to ${email} for ${number}`
}

function copyLink({ number }: Invoice) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(invoiceLink(number)).catch(() => {})
  lastAction.value = `Copied ${invoiceLink(number)}`
}

// The invoice stays, in the "void" group, so its number is never used again.
function voidInvoice({ id, number }: Invoice) {
  update([id], { status: "void" })
  lastAction.value = `${number} voided`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <MarkInvoicePaidItem @select="markPaid([$event])" />
      <SendReminderItem @select="remind" />
      <CopyInvoiceLinkItem @select="copyLink" />
      <RowMenuSeparator />
      <VoidInvoiceItem @select="voidInvoice" />
    </DefineRowMenu>
    <!-- 50 a page, and group rows count too. `remove` hides the Status column
      while the rows are grouped by it. -->
    <DataTableRoot
      :data="invoices"
      :columns="columns"
      :config="{ initialPageSize: 50, groupedColumnMode: 'remove' }"
      :initial-state="{
        grouping: ['status'],
        expanded: true,
        sorting: [{ id: 'status', desc: false }],
      }"
    >
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #status-header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnActions>
            <DataTableColumnSortOptions />
            <DataTableColumnGroupOptions />
          </DataTableColumnActions>
        </DataTableColumnHeader>
      </template>
      <template #select-header="{ table }">
        <Checkbox
          :model-value="
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          "
          aria-label="Select all invoices on this page"
          @update:model-value="table.toggleAllPageRowsSelected($event === true)"
        />
      </template>
      <template #select-cell="{ row }">
        <Checkbox
          :model-value="row.getIsSelected()"
          :aria-label="`Select invoice ${row.original.number}`"
          @update:model-value="row.toggleSelected($event === true)"
        />
      </template>
      <template #number-cell="{ row }">
        <div class="flex min-w-0 flex-col">
          <span class="font-mono text-xs">{{ row.original.number }}</span>
          <span class="truncate text-sm text-muted-foreground">{{
            row.original.customer
          }}</span>
        </div>
      </template>
      <template #issuedAt-cell="{ row }">
        <span class="whitespace-nowrap tabular-nums">{{
          formatDate(row.original.issuedAt)
        }}</span>
      </template>
      <template #dueAt-cell="{ row }">
        <div class="flex flex-col whitespace-nowrap">
          <span class="tabular-nums">{{ formatDate(row.original.dueAt) }}</span>
          <span :class="['text-xs', dueStyle(row.original)]">{{
            formatDue(row.original)
          }}</span>
        </div>
      </template>
      <template #amount-header>
        <DataTableColumnHeader class="justify-end">
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #amount-cell="{ row }">
        <div class="text-right font-medium tabular-nums">
          {{ formatMoney(row.original.amount) }}
        </div>
      </template>
      <template #status-cell="{ row }">
        <Badge
          variant="outline"
          :class="['capitalize', statusStyle[row.original.status]]"
          >{{ row.original.status }}</Badge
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
                :aria-label="`Open actions for invoice ${row.original.number}`"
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

      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-0.5">
          <h2 class="text-base font-semibold">Invoices</h2>
          <p class="text-sm text-muted-foreground">
            Amounts are in USD. Figures follow the filters.
          </p>
        </div>
        <InvoicesSummary />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search invoices..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableDateFilter accessor-key="dueAt" multiple />
          <!-- The table starts sorted, so Reset only clears the filters. -->
          <DataTableClearFilter :enable-reset-sorting="false" />
          <div class="ml-auto flex items-center gap-2">
            <InvoicesGroupToggle />
            <DataTableViewMenu />
          </div>
        </DataTableToolbarSection>
        <InvoicesSelectionBar @mark-paid="markPaid" />
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <!-- Turns grouping on. Its child draws the row of each group. -->
            <DataTableGroupedRows><InvoiceGroupRow /></DataTableGroupedRows>
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <FileText class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No invoices yet</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  New invoices show up here.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matching invoices</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try a different search or clear the filters.
                </DataTableEmptyDescription>
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableBody>
        </DataTable>
        <DataTablePagination :default-page-size="50" />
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
