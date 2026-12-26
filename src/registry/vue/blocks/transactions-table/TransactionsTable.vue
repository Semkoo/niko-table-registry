<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue"
import { createReusableTemplate, refAutoReset } from "@vueuse/core"
import { Landmark, MoreHorizontal, SearchX } from "@lucide/vue"
import type { ColumnFiltersState } from "@tanstack/vue-table"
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
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import type { GlobalFilter } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import CopyTransactionIdItem from "./row-actions/CopyTransactionIdItem.vue"
import ShowOnlyCategoryItem from "./row-actions/ShowOnlyCategoryItem.vue"
import ViewTransactionItem from "./row-actions/ViewTransactionItem.vue"
import TransactionSheet from "./TransactionSheet.vue"
import TransactionsSummary from "./TransactionsSummary.vue"
import { columns } from "./transactions-columns"
import {
  categoryOptions,
  typeOptions,
  type Transaction,
} from "./transactions-data"
import { categoryFilter, pickedValues } from "./transactions-filters"
import {
  amountStyle,
  formatClock,
  formatDay,
  formatMoney,
  formatSigned,
  sameDay,
} from "./transactions-format"
import { useTransactions } from "./use-transactions"

/** Every row is this tall, in pixels. Change it with the padding or the text. */
const ROW_HEIGHT = 53

const search = ref<GlobalFilter>("")
const columnFilters = ref<ColumnFiltersState>([])
const { page, rows, loading, hasFailed, loadMore } = useTransactions(() => ({
  search: typeof search.value === "string" ? search.value : "",
  category: pickedValues(columnFilters.value, "category"),
  type: pickedValues(columnFilters.value, "type"),
}))
const isAtEnd = computed(() => page.value.nextCursor === null)
const progress = computed(() => {
  if (loading.value === "more") return "Loading more…"
  if (loading.value === "filters") return "Updating…"
  if (hasFailed.value) return "Could not load transactions"
  return isAtEnd.value ? "End of list" : ""
})

// Another list starts at the top.
const tableBox = useTemplateRef("tableBox")
watch(
  () => rows.value[0]?.id,
  () => {
    const scroller = tableBox.value?.querySelector(
      "[data-slot=table-container]",
    )
    if (scroller) scroller.scrollTop = 0
  },
)

const viewing = ref<Transaction>()
const isSheetOpen = ref(false)
const lastAction = ref("")
const copied = refAutoReset(false, 1500)

function view(transaction: Transaction) {
  viewing.value = transaction
  isSheetOpen.value = true
}

function copyId({ id }: Transaction) {
  // A browser may refuse; the note below the table still shows it.
  void navigator.clipboard?.writeText(id).catch(() => {})
  copied.value = true
  lastAction.value = `Copied ${id}`
}

function showOnlyCategory({ category }: Transaction) {
  columnFilters.value = [
    ...columnFilters.value.filter(({ id }) => id !== "category"),
    categoryFilter(category),
  ]
  lastAction.value = `Showing only ${category}`
}

/** The day is bold once, on the first of its rows. */
function isFirstOfDay(index: number) {
  const [previous, current] = [rows.value[index - 1], rows.value[index]]
  return !previous || !current || !sameDay(previous, current)
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <ViewTransactionItem @select="view" />
      <CopyTransactionIdItem @select="copyId" />
      <ShowOnlyCategoryItem @select="showOnlyCategory" />
    </DefineRowMenu>
    <!-- The server searches and filters; the table only shows its answer. -->
    <DataTableRoot
      v-model:global-filter="search"
      v-model:column-filters="columnFilters"
      :data="rows"
      :columns="columns"
      :config="{ manualFiltering: true }"
      :initial-state="{ columnVisibility: { type: false } }"
    >
      <template #header="{ column }">
        <DataTableColumnHeader
          :class="column.columnDef.meta?.variant === 'number' && 'justify-end'"
        >
          <DataTableColumnTitle />
        </DataTableColumnHeader>
      </template>
      <template #date-cell="{ row }">
        <span class="flex flex-col leading-tight whitespace-nowrap">
          <span
            :class="[
              'text-sm',
              isFirstOfDay(row.index) ? 'font-medium' : 'text-muted-foreground',
            ]"
            >{{ formatDay(row.original.date) }}</span
          >
          <span class="text-xs text-muted-foreground tabular-nums"
            >{{ formatClock(row.original.date) }} UTC</span
          >
        </span>
      </template>
      <template #description-cell="{ row }">
        <span class="flex max-w-72 flex-col">
          <span class="truncate text-sm">{{ row.original.description }}</span>
          <span class="truncate text-xs text-muted-foreground">{{
            row.original.account
          }}</span>
        </span>
      </template>
      <template #category-cell="{ row }">
        <Badge variant="secondary">{{ row.original.category }}</Badge>
      </template>
      <template #amount-cell="{ row }">
        <span
          :class="[
            'block text-right text-sm font-medium whitespace-nowrap tabular-nums',
            amountStyle(row.original),
          ]"
          >{{ formatSigned(row.original.amount) }}</span
        >
      </template>
      <template #balance-cell="{ row }">
        <span
          class="block text-right text-sm whitespace-nowrap text-muted-foreground tabular-nums"
          >{{ formatMoney(row.original.balance) }}</span
        >
      </template>
      <template #status-cell="{ row }">
        <Badge
          v-if="row.original.status === 'pending'"
          variant="outline"
          class="border-warning/40 text-warning"
          >Pending</Badge
        >
        <span v-else class="text-xs text-muted-foreground">Posted</span>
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
                :aria-label="`Open actions for transaction ${row.original.id}`"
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
          <h2 class="text-base font-semibold">Transactions</h2>
          <p class="text-sm text-muted-foreground">
            Loaded {{ rows.length.toLocaleString("en-US") }} of
            {{ page.total.toLocaleString("en-US") }}. More load as you scroll.
          </p>
        </div>
        <TransactionsSummary :page="page" />
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search description, ID or account..."
            class="min-w-48 flex-none sm:w-72"
          />
          <!-- Every option and no counts: the table knows only the rows it has loaded. -->
          <DataTableFacetedFilter
            accessor-key="category"
            :options="categoryOptions"
            multiple
            :show-counts="false"
          />
          <DataTableFacetedFilter
            accessor-key="type"
            :options="typeOptions"
            multiple
            :show-counts="false"
          />
          <DataTableClearFilter />
        </DataTableToolbarSection>
        <!-- 20,000 on the server, 100 at a time, and only those in view on the page. -->
        <div ref="tableBox">
          <DataTable
            :height="560"
            :class="[
              'rounded-lg border',
              loading === 'filters' && 'opacity-60',
            ]"
          >
            <DataTableHeader />
            <DataTableVirtualizedBody
              :estimate-size="ROW_HEIGHT"
              fixed-row-height
              :prefetch-threshold="15"
              @near-end="loadMore"
              @row-click="view"
            >
              <DataTableRowContextMenuSlot>
                <RowMenu />
              </DataTableRowContextMenuSlot>
              <DataTableEmptyBody>
                <DataTableEmptyMessage>
                  <DataTableEmptyIcon>
                    <Landmark class="size-12" />
                  </DataTableEmptyIcon>
                  <DataTableEmptyTitle>No transactions yet</DataTableEmptyTitle>
                  <DataTableEmptyDescription>
                    Money in and out shows up here.
                  </DataTableEmptyDescription>
                </DataTableEmptyMessage>
                <DataTableEmptyFilteredMessage>
                  <DataTableEmptyIcon>
                    <SearchX class="size-12" />
                  </DataTableEmptyIcon>
                  <DataTableEmptyTitle
                    >No matching transactions</DataTableEmptyTitle
                  >
                  <DataTableEmptyDescription>
                    Try a different search or clear the filters.
                  </DataTableEmptyDescription>
                </DataTableEmptyFilteredMessage>
              </DataTableEmptyBody>
            </DataTableVirtualizedBody>
          </DataTable>
        </div>
        <div
          class="flex items-center justify-between gap-2 text-xs text-muted-foreground"
        >
          <p aria-live="polite">{{ progress }}</p>
          <Button
            v-if="(!isAtEnd || hasFailed) && !loading"
            type="button"
            variant="ghost"
            size="sm"
            @click="loadMore"
          >
            {{ hasFailed ? "Try again" : "Load more" }}
          </Button>
        </div>
        <p
          v-if="lastAction"
          class="text-xs text-muted-foreground"
          aria-live="polite"
        >
          {{ lastAction }}
        </p>
      </div>
    </DataTableRoot>
    <TransactionSheet
      v-model:open="isSheetOpen"
      :transaction="viewing"
      :is-copied="copied"
      @copy-id="copyId"
    />
  </div>
</template>
