<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import FileText from "@lucide/svelte/icons/file-text"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableClearFilter from "#lib/components/niko-table/components/DataTableClearFilter.svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/DataTableColumnActions.svelte"
  import DataTableColumnGroupOptions from "#lib/components/niko-table/components/DataTableColumnGroupOptions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/DataTableColumnSortOptions.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableDateFilter from "#lib/components/niko-table/components/DataTableDateFilter.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/DataTableEmptyFilteredMessage.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/DataTableFacetedFilter.svelte"
  import DataTableGroupedRows from "#lib/components/niko-table/components/DataTableGroupedRows.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/DataTablePagination.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/DataTableRowMenuScope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/DataTableSearchFilter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/DataTableToolbarSection.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/DataTableViewMenu.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/RowMenuSeparator.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import InvoiceGroupRow from "./InvoiceGroupRow.svelte"
  import { columns } from "./invoices-columns.js"
  import {
    invoices as sampleInvoices,
    TODAY,
    type Invoice,
  } from "./invoices-data.js"
  import {
    dueStyle,
    formatDate,
    formatDue,
    formatMoney,
    invoiceLink,
    statusStyle,
  } from "./invoices-format.js"
  import InvoicesGroupToggle from "./InvoicesGroupToggle.svelte"
  import InvoicesSelectionBar from "./InvoicesSelectionBar.svelte"
  import InvoicesSummary from "./InvoicesSummary.svelte"
  import CopyInvoiceLinkItem from "./row-actions/CopyInvoiceLinkItem.svelte"
  import MarkInvoicePaidItem from "./row-actions/MarkInvoicePaidItem.svelte"
  import SendReminderItem from "./row-actions/SendReminderItem.svelte"
  import VoidInvoiceItem from "./row-actions/VoidInvoiceItem.svelte"

  let invoices = $state.raw(sampleInvoices)
  let lastAction = $state("")

  /** Change some invoices, by id. */
  function update(ids: string[], change: Partial<Invoice>) {
    invoices = invoices.map(invoice =>
      ids.includes(invoice.id) ? { ...invoice, ...change } : invoice,
    )
  }

  function markPaid(list: Invoice[]) {
    update(
      list.map(invoice => invoice.id),
      { status: "paid", paidAt: TODAY },
    )
    const what = list.length === 1 ? list[0]?.number : `${list.length} invoices`
    lastAction = `${what} marked as paid`
  }

  function remind({ email, number }: Invoice) {
    lastAction = `Reminder sent to ${email} for ${number}`
  }

  function copyLink({ number }: Invoice) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(invoiceLink(number)).catch(() => {})
    lastAction = `Copied ${invoiceLink(number)}`
  }

  // The invoice stays, in the "void" group, so its number is never used again.
  function voidInvoice({ id, number }: Invoice) {
    update([id], { status: "void" })
    lastAction = `${number} voided`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <MarkInvoicePaidItem onSelect={invoice => markPaid([invoice])} />
  <SendReminderItem onSelect={remind} />
  <CopyInvoiceLinkItem onSelect={copyLink} />
  <RowMenuSeparator />
  <VoidInvoiceItem onSelect={voidInvoice} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <!-- 50 a page, and group rows count too. `remove` hides the Status column
       while the rows are grouped by it. -->
  <DataTableRoot
    data={invoices}
    {columns}
    config={{ initialPageSize: 50, groupedColumnMode: "remove" }}
    initialState={{
      grouping: ["status"],
      expanded: true,
      sorting: [{ id: "status", desc: false }],
    }}
  >
    {#snippet header()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet statusHeader()}
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnGroupOptions />
        </DataTableColumnActions>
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
        aria-label="Select all invoices on this page"
      />
    {/snippet}
    {#snippet selectCell({ row })}
      <Checkbox
        bind:checked={
          () => row.getIsSelected(), checked => row.toggleSelected(checked)
        }
        aria-label={`Select invoice ${row.original.number}`}
      />
    {/snippet}
    {#snippet numberCell({ row })}
      <div class="flex min-w-0 flex-col">
        <span class="font-mono text-xs">{row.original.number}</span>
        <span class="truncate text-sm text-muted-foreground">
          {row.original.customer}
        </span>
      </div>
    {/snippet}
    {#snippet issuedAtCell({ row })}
      <span class="whitespace-nowrap tabular-nums">
        {formatDate(row.original.issuedAt)}
      </span>
    {/snippet}
    {#snippet dueAtCell({ row })}
      <div class="flex flex-col whitespace-nowrap">
        <span class="tabular-nums">{formatDate(row.original.dueAt)}</span>
        <span class={["text-xs", dueStyle(row.original)]}>
          {formatDue(row.original)}
        </span>
      </div>
    {/snippet}
    {#snippet amountHeader()}
      <DataTableColumnHeader class="justify-end">
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    {/snippet}
    {#snippet amountCell({ row })}
      <div class="text-right font-medium tabular-nums">
        {formatMoney(row.original.amount)}
      </div>
    {/snippet}
    {#snippet statusCell({ row })}
      <Badge
        variant="outline"
        class={["capitalize", statusStyle[row.original.status]]}
      >
        {row.original.status}
      </Badge>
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
                aria-label={`Open actions for invoice ${row.original.number}`}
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
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableDateFilter accessorKey="dueAt" multiple />
        <!-- The table starts sorted, so Reset only clears the filters. -->
        <DataTableClearFilter enableResetSorting={false} />
        <div class="ml-auto flex items-center gap-2">
          <InvoicesGroupToggle />
          <DataTableViewMenu />
        </div>
      </DataTableToolbarSection>
      <InvoicesSelectionBar onMarkPaid={markPaid} />
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <!-- Turns grouping on. Its child draws the row of each group. -->
          <DataTableGroupedRows><InvoiceGroupRow /></DataTableGroupedRows>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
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
      <DataTablePagination defaultPageSize={50} />
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
</div>
