<script setup lang="ts">
import { ref } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import { MoreHorizontal, ScrollText, SearchX } from "@lucide/vue"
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
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableSliderFilter from "@/components/niko-table/components/DataTableSliderFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import CopyRequestIdItem from "./row-actions/CopyRequestIdItem.vue"
import FilterByPathItem from "./row-actions/FilterByPathItem.vue"
import ViewLogItem from "./row-actions/ViewLogItem.vue"
import LogSheet from "./LogSheet.vue"
import LogsSummary from "./LogsSummary.vue"
import { columns } from "./logs-columns"
import { requestLogs, type RequestLog } from "./logs-data"
import { formatTime, methodStyle, statusStyle } from "./logs-format"

/** Every row is this tall, in pixels. Change it with the padding or the text. */
const ROW_HEIGHT = 41
/** From here on the bar in the latency column is full. */
const BAR_MAX_MS = 1000

const viewing = ref<RequestLog>()
const isSheetOpen = ref(false)
const lastAction = ref("")

function view(log: RequestLog) {
  viewing.value = log
  isSheetOpen.value = true
}

function copyId({ id }: RequestLog) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(id).catch(() => {})
  lastAction.value = `Copied ${id}`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <ViewLogItem @select="view" />
      <CopyRequestIdItem @select="copyId" />
      <FilterByPathItem @select="lastAction = `Filtered to ${$event.path}`" />
    </DefineRowMenu>
    <DataTableRoot
      :data="requestLogs"
      :columns="columns"
      :initial-state="{ columnVisibility: { id: false, statusClass: false } }"
    >
      <template #header>
        <DataTableColumnHeader>
          <DataTableColumnTitle />
          <DataTableColumnSortMenu />
        </DataTableColumnHeader>
      </template>
      <template #timestamp-cell="{ row }">
        <span
          class="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
          >{{ formatTime(row.original.timestamp) }}</span
        >
      </template>
      <template #method-cell="{ row }">
        <Badge
          variant="outline"
          :class="[
            'border-0 font-mono text-[11px]',
            methodStyle[row.original.method],
          ]"
          >{{ row.original.method }}</Badge
        >
      </template>
      <template #path-cell="{ row }">
        <span class="block max-w-xs truncate font-mono text-xs">{{
          row.original.path
        }}</span>
      </template>
      <template #status-cell="{ row }">
        <span
          :class="[
            'font-mono text-xs font-medium tabular-nums',
            statusStyle(row.original.status),
          ]"
          >{{ row.original.status }}</span
        >
      </template>
      <template #latencyMs-cell="{ row }">
        <span class="flex items-center gap-2">
          <span class="w-14 text-right font-mono text-xs tabular-nums"
            >{{ row.original.latencyMs }} ms</span
          >
          <span
            class="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
            aria-hidden="true"
          >
            <span
              :class="[
                'block h-full rounded-full',
                row.original.latencyMs > 500 ? 'bg-warning' : 'bg-primary',
              ]"
              :style="{
                width: `${Math.min(100, (row.original.latencyMs / BAR_MAX_MS) * 100)}%`,
              }"
            />
          </span>
        </span>
      </template>
      <template #region-cell="{ row }">
        <span class="font-mono text-xs text-muted-foreground">{{
          row.original.region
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
                class="size-6"
                :aria-label="`Open actions for request ${row.original.id}`"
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
          <h2 class="text-base font-semibold">Request logs</h2>
          <p class="text-sm text-muted-foreground">
            The last 24 hours, newest first. Click a request for details.
          </p>
        </div>
        <LogsSummary />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search path or request ID..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="method" multiple />
          <DataTableFacetedFilter accessor-key="statusClass" multiple />
          <DataTableFacetedFilter accessor-key="region" multiple />
          <DataTableSliderFilter accessor-key="latencyMs" />
          <DataTableClearFilter />
          <div class="ml-auto"><DataTableViewMenu /></div>
        </DataTableToolbarSection>
        <!-- 5,000 rows, and only those in view are on the page. -->
        <DataTable :height="520" class="rounded-lg border">
          <DataTableHeader />
          <DataTableVirtualizedBody
            :estimate-size="ROW_HEIGHT"
            fixed-row-height
            @row-click="view"
          >
            <DataTableRowContextMenuSlot>
              <RowMenu />
            </DataTableRowContextMenuSlot>
            <DataTableEmptyBody>
              <DataTableEmptyMessage>
                <DataTableEmptyIcon>
                  <ScrollText class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No requests yet</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Requests to your API show up here.
                </DataTableEmptyDescription>
              </DataTableEmptyMessage>
              <DataTableEmptyFilteredMessage>
                <DataTableEmptyIcon>
                  <SearchX class="size-12" />
                </DataTableEmptyIcon>
                <DataTableEmptyTitle>No matching requests</DataTableEmptyTitle>
                <DataTableEmptyDescription>
                  Try a different search or clear the filters.
                </DataTableEmptyDescription>
              </DataTableEmptyFilteredMessage>
            </DataTableEmptyBody>
          </DataTableVirtualizedBody>
        </DataTable>

        <p
          v-if="lastAction"
          class="text-xs text-muted-foreground"
          aria-live="polite"
        >
          {{ lastAction }}
        </p>
      </div>
    </DataTableRoot>
    <LogSheet v-model:open="isSheetOpen" :log="viewing" />
  </div>
</template>
