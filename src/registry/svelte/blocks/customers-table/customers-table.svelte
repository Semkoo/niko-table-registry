<script lang="ts">
  import ArrowDownRight from "@lucide/svelte/icons/arrow-down-right"
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right"
  import Earth from "@lucide/svelte/icons/earth"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import SearchX from "@lucide/svelte/icons/search-x"
  import Users from "@lucide/svelte/icons/users"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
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
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { Avatar, AvatarFallback } from "#lib/components/ui/avatar/index.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { Progress } from "#lib/components/ui/progress/index.js"
  import AddCustomerSheet, {
    type NewCustomer,
  } from "./add-customer-sheet.svelte"
  import { columns } from "./customers-columns.js"
  import {
    customers as sampleCustomers,
    type Customer,
  } from "./customers-data.js"
  import { formatDate, initials, money, statusDot } from "./customers-format.js"
  import CustomersHeader from "./customers-header.svelte"
  import CustomerSheet from "./customer-sheet.svelte"
  import CustomersSelectionBar from "./customers-selection-bar.svelte"
  import CancelSubscriptionItem from "./row-actions/cancel-subscription-item.svelte"
  import CopyEmailItem from "./row-actions/copy-email-item.svelte"
  import ViewCustomerItem from "./row-actions/view-customer-item.svelte"

  let customers = $state.raw(sampleCustomers)
  let lastAction = $state("")

  let viewOpen = $state(false)
  // By id, so the open panel follows a change to its customer.
  let viewingId = $state<string>()
  const viewing = $derived(customers.find(({ id }) => id === viewingId))

  function view(customer: Customer) {
    viewingId = customer.id
    viewOpen = true
  }

  function copyEmail({ email }: Customer) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(email).catch(() => {})
    lastAction = `Copied ${email}`
  }

  function cancelSubscription({ id, name }: Customer) {
    customers = customers.map(customer =>
      customer.id === id
        ? { ...customer, status: "churned", mrr: 0, mrrChange: 0, seatsUsed: 0 }
        : customer,
    )
    lastAction = `Cancelled ${name}'s subscription`
  }

  function addCustomer(customer: NewCustomer) {
    const number = customers.length + 1
    customers = [
      {
        ...customer,
        id: `cus_${String(number).padStart(3, "0")}`,
        status: "trial",
        mrr: 0,
        mrrChange: 0,
        seatsUsed: 1,
        signedUp: new Date(),
      },
      ...customers,
    ]
    lastAction = `Added ${customer.name} on a trial`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <ViewCustomerItem onSelect={view} />
  <CopyEmailItem onSelect={copyEmail} />
  <RowMenuSeparator />
  <CancelSubscriptionItem onSelect={cancelSubscription} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    data={customers}
    {columns}
    initialState={{ columnVisibility: { email: false } }}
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
        aria-label="Select all customers on this page"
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
    {#snippet nameCell({ row })}
      <div class="flex items-center gap-3">
        <Avatar class="size-8">
          <AvatarFallback class="text-xs">
            {initials(row.original.name)}
          </AvatarFallback>
        </Avatar>
        <div class="flex min-w-0 flex-col">
          <span class="truncate font-medium">{row.original.name}</span>
          <span class="truncate text-xs text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      </div>
    {/snippet}
    {#snippet planCell({ row })}
      <Badge variant="secondary" class="capitalize">{row.original.plan}</Badge>
    {/snippet}
    {#snippet statusCell({ row })}
      <span class="flex items-center gap-2 capitalize">
        <span
          class={["size-2 rounded-full", statusDot[row.original.status]]}
          aria-hidden="true"
        ></span>
        {row.original.status}
      </span>
    {/snippet}
    {#snippet mrrCell({ row: { original: customer } })}
      {#if customer.status === "active"}
        <div class="flex items-center gap-2 tabular-nums">
          <span class="font-medium">{money.format(customer.mrr)}</span>
          {#if customer.mrrChange >= 0}
            <span class="flex items-center text-xs text-success">
              <ArrowUpRight class="size-3.5" aria-hidden="true" />
              <span class="sr-only">Up</span>{customer.mrrChange}%
            </span>
          {:else}
            <span class="flex items-center text-xs text-destructive">
              <ArrowDownRight class="size-3.5" aria-hidden="true" />
              <span class="sr-only">Down</span>{-customer.mrrChange}%
            </span>
          {/if}
        </div>
      {:else}
        <span class="text-muted-foreground">—</span>
      {/if}
    {/snippet}
    {#snippet seatsUsedCell({ row: { original: customer } })}
      <div class="flex w-28 flex-col gap-1">
        <span class="text-xs text-muted-foreground tabular-nums">
          {customer.seatsUsed} of {customer.seatsTotal}
        </span>
        <Progress
          value={(customer.seatsUsed / customer.seatsTotal) * 100}
          aria-label={`${customer.seatsUsed} of ${customer.seatsTotal} seats used`}
        />
      </div>
    {/snippet}
    {#snippet signedUpCell({ row })}
      <span class="text-muted-foreground tabular-nums">
        {formatDate(row.original.signedUp)}
      </span>
    {/snippet}
    {#snippet regionCell({ row })}
      <span class="flex items-center gap-2">
        <Earth class="size-4 text-muted-foreground" aria-hidden="true" />
        {row.original.region}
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
                aria-label={`Open actions for ${row.original.name}`}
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

    <div class="flex flex-col gap-4">
      <CustomersHeader>
        <DataTableExportButton filename="customers" useHeaderLabels />
        <AddCustomerSheet onAdd={addCustomer} />
      </CustomersHeader>
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search customers..."
          class="min-w-48 flex-none sm:w-72"
        />
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableFacetedFilter accessorKey="plan" multiple />
        <DataTableClearFilter />
        <div class="ml-auto"><DataTableViewMenu /></div>
      </DataTableToolbarSection>
      <CustomersSelectionBar
        onEmail={list => (lastAction = `Emailed ${list.length} customers`)}
      />
      <DataTable>
        <DataTableHeader />
        <DataTableBody onRowClick={view}>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon><Users class="size-12" /></DataTableEmptyIcon>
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
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
  <CustomerSheet
    bind:open={viewOpen}
    customer={viewing}
    onCancelSubscription={cancelSubscription}
  />
</div>
