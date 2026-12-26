<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down"
  import ChevronUp from "@lucide/svelte/icons/chevron-up"
  import ChevronsUp from "@lucide/svelte/icons/chevrons-up"
  import Clock from "@lucide/svelte/icons/clock"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import Inbox from "@lucide/svelte/icons/inbox"
  import Minus from "@lucide/svelte/icons/minus"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableClearFilter from "#lib/components/niko-table/components/DataTableClearFilter.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/DataTableColumnHeader.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/DataTableColumnSortMenu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/DataTableColumnTitle.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/DataTableEmptyDescription.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/DataTableEmptyFilteredMessage.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/DataTableEmptyIcon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/DataTableEmptyTitle.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/DataTableFacetedFilter.svelte"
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
  import AssignToMeItem from "./row-actions/AssignToMeItem.svelte"
  import SolveTicketItem from "./row-actions/SolveTicketItem.svelte"
  import TicketPrioritySub from "./row-actions/TicketPrioritySub.svelte"
  import TicketPerson from "./TicketPerson.svelte"
  import { columns } from "./tickets-columns.js"
  import {
    CURRENT_AGENT,
    slaState,
    tickets as sampleTickets,
    type Ticket,
  } from "./tickets-data.js"
  import {
    formatSla,
    formatUpdated,
    priorityStyle,
    slaStyle,
  } from "./tickets-format.js"
  import TicketsHeader from "./TicketsHeader.svelte"
  import TicketsSelectionBar from "./TicketsSelectionBar.svelte"
  import TicketViews from "./TicketViews.svelte"

  const priorityIcon = {
    urgent: ChevronsUp,
    high: ChevronUp,
    normal: Minus,
    low: ChevronDown,
  }

  let tickets = $state.raw(sampleTickets)
  let lastAction = $state("")

  /** Change some tickets, and get a name for them. */
  function update(list: Ticket[], change: Partial<Ticket>) {
    const ids = list.map(({ id }) => id)
    tickets = tickets.map(ticket =>
      ids.includes(ticket.id) ? { ...ticket, ...change } : ticket,
    )
    return ids.length === 1 ? ids[0] : `${ids.length} tickets`
  }

  function assignToMe(list: Ticket[]) {
    const what = update(list, { assignee: CURRENT_AGENT })
    lastAction = `Assigned ${what} to ${CURRENT_AGENT}`
  }

  function setPriority(ticket: Ticket, priority: Ticket["priority"]) {
    update([ticket], { priority })
    lastAction = `${ticket.id} is now ${priority} priority`
  }

  function solve(list: Ticket[]) {
    const what = update(list, { status: "solved", slaMinutes: null })
    lastAction = `Solved ${what}`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <AssignToMeItem onSelect={ticket => assignToMe([ticket])} />
  <TicketPrioritySub onSelect={setPriority} />
  <RowMenuSeparator />
  <SolveTicketItem onSelect={ticket => solve([ticket])} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    data={tickets}
    {columns}
    initialState={{
      columnVisibility: { slaState: false },
      sorting: [{ id: "sla", desc: false }],
    }}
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
        aria-label="Select all tickets on this page"
      />
    {/snippet}
    {#snippet selectCell({ row })}
      <Checkbox
        bind:checked={
          () => row.getIsSelected(), checked => row.toggleSelected(checked)
        }
        aria-label={`Select ticket ${row.original.id}`}
      />
    {/snippet}
    {#snippet subjectCell({ row })}
      <div class="flex max-w-md min-w-0 flex-col">
        <span class="flex items-center gap-2">
          <span class="font-mono text-xs text-muted-foreground">
            {row.original.id}
          </span>
          <span class="truncate font-medium">{row.original.subject}</span>
        </span>
        <span class="truncate text-xs text-muted-foreground">
          {row.original.preview}
        </span>
      </div>
    {/snippet}
    {#snippet requesterCell({ row })}
      <TicketPerson name={row.original.requester} />
    {/snippet}
    {#snippet priorityCell({ row })}
      {const Icon = $derived(priorityIcon[row.original.priority])}
      <span
        class={[
          "flex items-center gap-1.5 capitalize",
          priorityStyle[row.original.priority],
        ]}
      >
        <Icon class="size-4" aria-hidden="true" />
        <span class="text-foreground">{row.original.priority}</span>
      </span>
    {/snippet}
    {#snippet statusCell({ row })}
      <Badge
        variant={row.original.status === "open" ? "default" : "secondary"}
        class="capitalize"
      >
        {row.original.status}
      </Badge>
    {/snippet}
    {#snippet assigneeCell({ row })}
      {#if row.original.assignee}
        <TicketPerson name={row.original.assignee} />
      {:else}
        <span class="text-muted-foreground italic">Unassigned</span>
      {/if}
    {/snippet}
    {#snippet slaCell({ row })}
      <span
        class={[
          "flex items-center gap-1.5 text-sm whitespace-nowrap tabular-nums",
          slaStyle[slaState(row.original)],
        ]}
      >
        <Clock class="size-3.5" aria-hidden="true" />
        {formatSla(row.original.slaMinutes)}
      </span>
    {/snippet}
    {#snippet updatedAtCell({ row })}
      <span class="whitespace-nowrap text-muted-foreground tabular-nums">
        {formatUpdated(row.original.updatedAt)}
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
                aria-label={`Open actions for ticket ${row.original.id}`}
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
      <div class="flex flex-wrap items-start justify-between gap-3">
        <TicketsHeader {tickets} />
        <TicketViews />
      </div>
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search tickets..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="priority" multiple />
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableFacetedFilter accessorKey="assignee" multiple />
        <!-- The table starts sorted, so Reset only clears the filters. -->
        <DataTableClearFilter enableResetSorting={false} />
        <div class="ml-auto"><DataTableViewMenu /></div>
      </DataTableToolbarSection>
      <TicketsSelectionBar onAssignToMe={assignToMe} onSolve={solve} />
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon><Inbox class="size-12" /></DataTableEmptyIcon>
              <DataTableEmptyTitle>Inbox zero</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                No tickets right now. New ones land here.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching tickets</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try another view, or clear the filters.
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
