<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import {
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Clock,
  Inbox,
  Minus,
  MoreHorizontal,
  SearchX,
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import TicketPerson from "./TicketPerson.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import AssignToMeItem from "./row-actions/AssignToMeItem.vue"
import SolveTicketItem from "./row-actions/SolveTicketItem.vue"
import TicketPrioritySub from "./row-actions/TicketPrioritySub.vue"
import TicketsHeader from "./TicketsHeader.vue"
import TicketsSelectionBar from "./TicketsSelectionBar.vue"
import TicketViews from "./TicketViews.vue"
import { columns } from "./tickets-columns"
import {
  CURRENT_AGENT,
  slaState,
  tickets as sampleTickets,
  type Ticket,
} from "./tickets-data"
import {
  formatSla,
  formatUpdated,
  priorityStyle,
  slaStyle,
} from "./tickets-format"

const priorityIcon = {
  urgent: ChevronsUp,
  high: ChevronUp,
  normal: Minus,
  low: ChevronDown,
}

const tickets = ref([...sampleTickets])
const lastAction = ref("")

/** Change some tickets, and get a name for them. */
function update(list: Ticket[], change: Partial<Ticket>) {
  const ids = list.map(({ id }) => id)
  tickets.value = tickets.value.map(ticket =>
    ids.includes(ticket.id) ? { ...ticket, ...change } : ticket,
  )
  return ids.length === 1 ? ids[0] : `${ids.length} tickets`
}

function assignToMe(list: Ticket[]) {
  const what = update(list, { assignee: CURRENT_AGENT })
  lastAction.value = `Assigned ${what} to ${CURRENT_AGENT}`
}

function setPriority(ticket: Ticket, priority: Ticket["priority"]) {
  update([ticket], { priority })
  lastAction.value = `${ticket.id} is now ${priority} priority`
}

function solve(list: Ticket[]) {
  const what = update(list, { status: "solved", slaMinutes: null })
  lastAction.value = `Solved ${what}`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <AssignToMeItem @select="assignToMe([$event])" />
      <TicketPrioritySub @select="setPriority" />
      <RowMenuSeparator />
      <SolveTicketItem @select="solve([$event])" />
    </DefineRowMenu>
    <DataTableRoot
      :data="tickets"
      :columns="columns"
      :initial-state="{
        columnVisibility: { slaState: false },
        sorting: [{ id: 'sla', desc: false }],
      }"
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
          aria-label="Select all tickets on this page"
          @update:model-value="table.toggleAllPageRowsSelected($event === true)"
        />
      </template>
      <template #select-cell="{ row }">
        <Checkbox
          :model-value="row.getIsSelected()"
          :aria-label="`Select ticket ${row.original.id}`"
          @update:model-value="row.toggleSelected($event === true)"
        />
      </template>

      <template #subject-cell="{ row }">
        <div class="flex max-w-md min-w-0 flex-col">
          <span class="flex items-center gap-2">
            <span class="font-mono text-xs text-muted-foreground">{{
              row.original.id
            }}</span>
            <span class="truncate font-medium">{{ row.original.subject }}</span>
          </span>
          <span class="truncate text-xs text-muted-foreground">{{
            row.original.preview
          }}</span>
        </div>
      </template>
      <template #requester-cell="{ row }">
        <TicketPerson :name="row.original.requester" />
      </template>
      <template #priority-cell="{ row }">
        <span
          :class="[
            'flex items-center gap-1.5 capitalize',
            priorityStyle[row.original.priority],
          ]"
        >
          <component
            :is="priorityIcon[row.original.priority]"
            class="size-4"
            aria-hidden="true"
          />
          <span class="text-foreground">{{ row.original.priority }}</span>
        </span>
      </template>
      <template #status-cell="{ row }">
        <Badge
          :variant="row.original.status === 'open' ? 'default' : 'secondary'"
          class="capitalize"
          >{{ row.original.status }}</Badge
        >
      </template>
      <template #assignee-cell="{ row }">
        <TicketPerson
          v-if="row.original.assignee"
          :name="row.original.assignee"
        />
        <span v-else class="text-muted-foreground italic">Unassigned</span>
      </template>
      <template #sla-cell="{ row }">
        <span
          :class="[
            'flex items-center gap-1.5 text-sm whitespace-nowrap tabular-nums',
            slaStyle[slaState(row.original)],
          ]"
        >
          <Clock class="size-3.5" aria-hidden="true" />
          {{ formatSla(row.original.slaMinutes) }}
        </span>
      </template>
      <template #updatedAt-cell="{ row }">
        <span class="whitespace-nowrap text-muted-foreground tabular-nums">{{
          formatUpdated(row.original.updatedAt)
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
                :aria-label="`Open actions for ticket ${row.original.id}`"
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
        <div class="flex flex-wrap items-start justify-between gap-3">
          <TicketsHeader :tickets="tickets" />
          <TicketViews />
        </div>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search tickets..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="priority" multiple />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableFacetedFilter accessor-key="assignee" multiple />
          <!-- The table starts sorted, so Reset only clears the filters. -->
          <DataTableClearFilter :enable-reset-sorting="false" />
          <div class="ml-auto"><DataTableViewMenu /></div>
        </DataTableToolbarSection>
        <TicketsSelectionBar @assign-to-me="assignToMe" @solve="solve" />
        <DataTable>
          <DataTableHeader />
          <DataTableBody>
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <Inbox class="size-12" />
                </DataTableEmptyIcon>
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
