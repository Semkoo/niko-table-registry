<script setup lang="ts">
import { computed, ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import {
  ArrowDownRight,
  ArrowUpRight,
  Globe2,
  MoreHorizontal,
  SearchX,
  UserPlus,
  Users,
} from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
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
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import AddCustomerSheet, { type NewCustomer } from "./AddCustomerSheet.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import CancelSubscriptionItem from "./row-actions/CancelSubscriptionItem.vue"
import CopyEmailItem from "./row-actions/CopyEmailItem.vue"
import ViewCustomerItem from "./row-actions/ViewCustomerItem.vue"
import CustomerSheet from "./CustomerSheet.vue"
import CustomersHeader from "./CustomersHeader.vue"
import CustomersSelectionBar from "./CustomersSelectionBar.vue"
import { columns } from "./customers-columns"
import { customers as sampleCustomers, type Customer } from "./customers-data"
import { formatDate, initials, money, statusDot } from "./customers-format"

const customers = ref([...sampleCustomers])
const adding = ref(false)
const lastAction = ref("")

const viewOpen = ref(false)
// By id, so the open panel follows a change to its customer.
const viewingId = ref<string>()
const viewing = computed(() =>
  customers.value.find(({ id }) => id === viewingId.value),
)

function view(customer: Customer) {
  viewingId.value = customer.id
  viewOpen.value = true
}

function copyEmail({ email }: Customer) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(email).catch(() => {})
  lastAction.value = `Copied ${email}`
}

function cancelSubscription({ id, name }: Customer) {
  customers.value = customers.value.map(customer =>
    customer.id === id
      ? { ...customer, status: "churned", mrr: 0, mrrChange: 0, seatsUsed: 0 }
      : customer,
  )
  lastAction.value = `Cancelled ${name}'s subscription`
}

function addCustomer(customer: NewCustomer) {
  const number = customers.value.length + 1
  customers.value.unshift({
    ...customer,
    id: `cus_${String(number).padStart(3, "0")}`,
    status: "trial",
    mrr: 0,
    mrrChange: 0,
    seatsUsed: 1,
    signedUp: new Date(),
  })
  lastAction.value = `Added ${customer.name} on a trial`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <ViewCustomerItem @select="view" />
      <CopyEmailItem @select="copyEmail" />
      <RowMenuSeparator />
      <CancelSubscriptionItem @select="cancelSubscription" />
    </DefineRowMenu>
    <DataTableRoot
      :data="customers"
      :columns="columns"
      :initial-state="{ columnVisibility: { email: false } }"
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
          aria-label="Select all customers on this page"
          @update:model-value="table.toggleAllPageRowsSelected($event === true)"
        />
      </template>
      <template #select-cell="{ row }">
        <Checkbox
          :model-value="row.getIsSelected()"
          :aria-label="`Select ${row.original.name}`"
          @update:model-value="row.toggleSelected($event === true)"
        />
      </template>
      <template #name-cell="{ row }">
        <div class="flex items-center gap-3">
          <Avatar class="size-8">
            <AvatarFallback class="text-xs">{{
              initials(row.original.name)
            }}</AvatarFallback>
          </Avatar>
          <div class="flex min-w-0 flex-col">
            <span class="truncate font-medium">{{ row.original.name }}</span>
            <span class="truncate text-xs text-muted-foreground">{{
              row.original.email
            }}</span>
          </div>
        </div>
      </template>
      <template #plan-cell="{ row }">
        <Badge variant="secondary" class="capitalize">{{
          row.original.plan
        }}</Badge>
      </template>
      <template #status-cell="{ row }">
        <span class="flex items-center gap-2 capitalize">
          <span
            :class="['size-2 rounded-full', statusDot[row.original.status]]"
            aria-hidden="true"
          />
          {{ row.original.status }}
        </span>
      </template>
      <template #mrr-cell="{ row: { original: customer } }">
        <div
          v-if="customer.status === 'active'"
          class="flex items-center gap-2 tabular-nums"
        >
          <span class="font-medium">{{ money.format(customer.mrr) }}</span>
          <span
            v-if="customer.mrrChange >= 0"
            class="flex items-center text-xs text-success"
          >
            <ArrowUpRight class="size-3.5" aria-hidden="true" />
            <span class="sr-only">Up</span>{{ customer.mrrChange }}%
          </span>
          <span v-else class="flex items-center text-xs text-destructive">
            <ArrowDownRight class="size-3.5" aria-hidden="true" />
            <span class="sr-only">Down</span>{{ -customer.mrrChange }}%
          </span>
        </div>
        <span v-else class="text-muted-foreground">—</span>
      </template>
      <template #seatsUsed-cell="{ row: { original: customer } }">
        <div class="flex w-28 flex-col gap-1">
          <span class="text-xs text-muted-foreground tabular-nums">
            {{ customer.seatsUsed }} of {{ customer.seatsTotal }}
          </span>
          <Progress
            :model-value="(customer.seatsUsed / customer.seatsTotal) * 100"
            :aria-label="`${customer.seatsUsed} of ${customer.seatsTotal} seats used`"
          />
        </div>
      </template>
      <template #signedUp-cell="{ row }">
        <span class="text-muted-foreground tabular-nums">{{
          formatDate(row.original.signedUp)
        }}</span>
      </template>
      <template #region-cell="{ row }">
        <span class="flex items-center gap-2">
          <Globe2 class="size-4 text-muted-foreground" aria-hidden="true" />
          {{ row.original.region }}
        </span>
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
                :aria-label="`Open actions for ${row.original.name}`"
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
        <CustomersHeader>
          <DataTableExportButton filename="customers" use-header-labels />
          <Button type="button" size="sm" @click="adding = true">
            <UserPlus class="size-4" aria-hidden="true" />
            Add customer
          </Button>
        </CustomersHeader>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search customers..."
            class="min-w-48 flex-none sm:w-72"
          />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableFacetedFilter accessor-key="plan" multiple />
          <DataTableClearFilter />
          <div class="ml-auto"><DataTableViewMenu /></div>
        </DataTableToolbarSection>
        <CustomersSelectionBar
          @email="lastAction = `Emailed ${$event.length} customers`"
        />
        <DataTable>
          <DataTableHeader />
          <DataTableBody @row-click="view">
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <Users class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No customers yet</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Add your first customer to see them here.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matching customers</DataTableEmptyTitle>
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

    <CustomerSheet
      v-model:open="viewOpen"
      :customer="viewing"
      @cancel-subscription="cancelSubscription"
    />
    <AddCustomerSheet v-model:open="adding" @add="addCustomer" />
  </div>
</template>
