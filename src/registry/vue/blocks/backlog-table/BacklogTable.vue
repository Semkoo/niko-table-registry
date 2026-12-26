<script setup lang="ts">
import { computed, ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import {
  Bug,
  ListChecks,
  MoreHorizontal,
  SearchX,
  Sparkles,
  Wrench,
} from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowDndProvider from "@/components/niko-table/components/DataTableRowDndProvider.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewDndMenu from "@/components/niko-table/components/DataTableViewDndMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import BacklogHeader from "./BacklogHeader.vue"
import IssueDragHandle from "./IssueDragHandle.vue"
import RowMenuSeparator from "@/components/niko-table/components/RowMenuSeparator.vue"
import IssueStatusSub from "./row-actions/IssueStatusSub.vue"
import MoveToBottomItem from "./row-actions/MoveToBottomItem.vue"
import MoveToTopItem from "./row-actions/MoveToTopItem.vue"
import RemoveIssueItem from "./row-actions/RemoveIssueItem.vue"
import { columns } from "./backlog-columns"
import { issues as sampleIssues, type Issue } from "./backlog-data"
import {
  belowTheLine,
  initials,
  statusLabel,
  typeLabel,
} from "./backlog-format"

const typeIcon = { feature: Sparkles, bug: Bug, chore: Wrench }
const typeStyle = {
  feature: "text-primary",
  bug: "text-destructive",
  chore: "text-muted-foreground",
}
const statusStyle = {
  todo: "text-muted-foreground",
  "in-progress": "border-primary text-primary",
  "in-review": "border-warning text-warning",
  done: "border-success text-success",
}

/** In priority order: this order is the backlog. */
const issues = ref([...sampleIssues])
/** Empty is the order in backlog-columns.ts. */
const columnOrder = ref<string[]>([])
const lastAction = ref("")

/** The issues that do not fit in the sprint, and the first of them. */
const line = computed(() => belowTheLine(issues.value))
const dim = (issue: Issue) => line.value.keys.has(issue.key) && "opacity-60"

function sayMoved(key: string) {
  const position = issues.value.findIndex(issue => issue.key === key) + 1
  lastAction.value = `${key} moved to position ${position}`
}

function moveTo(issue: Issue, edge: "top" | "bottom") {
  const others = issues.value.filter(({ key }) => key !== issue.key)
  issues.value = edge === "top" ? [issue, ...others] : [...others, issue]
  sayMoved(issue.key)
}

function setStatus({ key }: Issue, status: Issue["status"]) {
  issues.value = issues.value.map(issue =>
    issue.key === key ? { ...issue, status } : issue,
  )
  lastAction.value = `${key} is now ${status.replace("-", " ")}`
}

function remove({ key }: Issue) {
  issues.value = issues.value.filter(issue => issue.key !== key)
  lastAction.value = `${key} removed from the sprint`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <MoveToTopItem @select="moveTo($event, 'top')" />
      <MoveToBottomItem @select="moveTo($event, 'bottom')" />
      <IssueStatusSub @select="setStatus" />
      <RowMenuSeparator />
      <RemoveIssueItem @select="remove" />
    </DefineRowMenu>
    <DataTableRoot
      v-model:column-order="columnOrder"
      :data="issues"
      :columns="columns"
      :get-row-id="issue => issue.key"
    >
      <template #header>
        <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
      </template>
      <template #rank-header>
        <DataTableColumnHeader
          ><DataTableColumnTitle title="#"
        /></DataTableColumnHeader>
      </template>
      <template #estimate-header>
        <DataTableColumnHeader
          ><DataTableColumnTitle title="Pts"
        /></DataTableColumnHeader>
      </template>
      <template #drag-header><span class="sr-only">Reorder</span></template>
      <template #drag-cell="{ row }">
        <IssueDragHandle :issue="row.original" />
      </template>
      <template #rank-cell="{ row }">
        <div :class="['text-muted-foreground tabular-nums', dim(row.original)]">
          {{ row.index + 1 }}
          <span v-if="line.keys.has(row.id)" class="sr-only"
            >, below the line</span
          >
        </div>
      </template>
      <template #issue-cell="{ row }">
        <div class="flex min-w-0 flex-col gap-0.5">
          <span
            v-if="line.first === row.id"
            class="text-xs font-medium tracking-wide text-warning uppercase"
            >Below the line</span
          >
          <div :class="['flex min-w-0 flex-col', dim(row.original)]">
            <span class="font-mono text-xs text-muted-foreground">{{
              row.original.key
            }}</span>
            <span class="truncate font-medium">{{ row.original.title }}</span>
          </div>
        </div>
      </template>
      <template #type-cell="{ row }">
        <div :class="['flex items-center gap-2', dim(row.original)]">
          <component
            :is="typeIcon[row.original.type]"
            :class="['size-4', typeStyle[row.original.type]]"
            aria-hidden="true"
          />
          {{ typeLabel[row.original.type] }}
        </div>
      </template>
      <template #estimate-cell="{ row }">
        <div :class="['text-right tabular-nums', dim(row.original)]">
          {{ row.original.estimate }}<span class="sr-only"> points</span>
        </div>
      </template>
      <template #assignee-cell="{ row }">
        <div :class="dim(row.original)">
          <Avatar
            v-if="row.original.assignee"
            class="size-7"
            :title="row.original.assignee"
          >
            <AvatarFallback class="text-xs">{{
              initials(row.original.assignee)
            }}</AvatarFallback>
            <span class="sr-only">{{ row.original.assignee }}</span>
          </Avatar>
          <span v-else class="text-sm text-muted-foreground italic"
            >Unassigned</span
          >
        </div>
      </template>
      <template #status-cell="{ row }">
        <div :class="dim(row.original)">
          <Badge variant="outline" :class="statusStyle[row.original.status]">{{
            statusLabel[row.original.status]
          }}</Badge>
        </div>
      </template>
      <template #labels-cell="{ row }">
        <div :class="['flex gap-1', dim(row.original)]">
          <Badge
            v-for="label in row.original.labels"
            :key="label"
            variant="secondary"
            >{{ label }}</Badge
          >
        </div>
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
                :aria-label="`Open actions for ${row.original.key}`"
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
        <BacklogHeader :issues="issues" :below="line.keys" />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search issues..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="type" multiple />
          <DataTableFacetedFilter accessor-key="status" multiple />
          <DataTableClearFilter />
          <div class="ml-auto">
            <DataTableViewDndMenu @reset="columnOrder = []" />
          </div>
        </DataTableToolbarSection>
        <DataTableRowDndProvider
          v-model="issues"
          @reorder="(_, { activeId }) => sayMoved(activeId)"
        >
          <DataTable>
            <DataTableHeader />
            <DataTableBody>
              <DataTableRowContextMenuSlot>
                <RowMenu />
              </DataTableRowContextMenuSlot>
              <DataTableEmptyBody>
                <DataTableEmptyMessage>
                  <DataTableEmptyIcon>
                    <ListChecks class="size-12" />
                  </DataTableEmptyIcon>
                  <DataTableEmptyTitle>The sprint is empty</DataTableEmptyTitle>
                  <DataTableEmptyDescription>
                    Every issue was removed from the sprint.
                  </DataTableEmptyDescription>
                </DataTableEmptyMessage>
                <DataTableEmptyFilteredMessage>
                  <DataTableEmptyIcon>
                    <SearchX class="size-12" />
                  </DataTableEmptyIcon>
                  <DataTableEmptyTitle>No matching issues</DataTableEmptyTitle>
                  <DataTableEmptyDescription>
                    Try another search, or clear the filters.
                  </DataTableEmptyDescription>
                </DataTableEmptyFilteredMessage>
              </DataTableEmptyBody>
            </DataTableBody>
          </DataTable>
        </DataTableRowDndProvider>
        <p class="text-xs text-muted-foreground" aria-live="polite">
          {{
            lastAction ||
            "Drag the handle, or focus it and press Space, to reorder."
          }}
        </p>
      </div>
    </DataTableRoot>
  </div>
</template>
