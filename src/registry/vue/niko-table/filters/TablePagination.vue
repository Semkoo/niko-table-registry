<script setup lang="ts" generic="TData extends RowData">
/** Pagination for a table you pass in. In a root, use `DataTablePagination`. */
import { computed, onMounted, ref, useId, watch } from "vue"
import { ChevronLeft, ChevronRight } from "@lucide/vue"
import type { RowData } from "@tanstack/vue-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useTableFeature } from "../lib/use-table-feature"
import type {
  DataTableInstance,
  TablePaginationEmits,
  TablePaginationProps,
} from "../types"

defineOptions({ tableFeatures: { enablePagination: true } })

const props = withDefaults(
  defineProps<TablePaginationProps & { table: DataTableInstance<TData> }>(),
  { pageSizeOptions: () => [10, 25, 50, 100] },
)

const emit = defineEmits<TablePaginationEmits>()

useTableFeature()

const pageInputId = useId()
const pageSizeLabelId = useId()

const pagination = computed(() => props.table.atoms.pagination.get())
const pageIndex = computed(() => pagination.value.pageIndex)
const pageSize = computed(() => pagination.value.pageSize)
const totalRows = computed(
  () => props.totalCount ?? props.table.getFilteredRowModel().rows.length,
)
const totalPages = computed(() => props.table.getPageCount())
/** Not past the last one, such as after a search that finds nothing. */
const page = computed(() =>
  Math.min(pageIndex.value + 1, Math.max(1, totalPages.value)),
)
const range = computed(() => {
  if (totalRows.value === 0) return "0 items"
  const first = pageIndex.value * pageSize.value + 1
  const last = Math.min(first + pageSize.value - 1, totalRows.value)
  return `${first}-${last} of ${totalRows.value} items`
})

// No moving while a page is on its way.
const isBusy = computed(() => props.isLoading || props.isFetching)
const canGoNext = computed(
  () => !props.disableNextPage && !isBusy.value && props.table.getCanNextPage(),
)
const canGoPrevious = computed(
  () =>
    !props.disablePreviousPage &&
    !isBusy.value &&
    props.table.getCanPreviousPage(),
)

// A disabled control loses the focus, so the one that has it says
// `aria-disabled` in its place, and does nothing, until the focus leaves.
const focused = ref<"previous" | "next" | "page">()
function leave(event: FocusEvent) {
  // Still the active one: only the window went to the background.
  if (document.activeElement !== event.target) focused.value = undefined
}
const LOOKS_DISABLED =
  "aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent dark:aria-disabled:hover:bg-transparent"

onMounted(() => {
  // A given `defaultPageSize` wins. Without one, keep the size the table has
  // (it may come from the URL) if it is an option, so the select can show it.
  const { pageSizeOptions, defaultPageSize } = props
  const start =
    defaultPageSize ??
    (pageSizeOptions.includes(pageSize.value)
      ? pageSize.value
      : pageSizeOptions[0])
  if (start !== undefined && start !== pageSize.value) {
    props.table.setPageSize(start)
  }

  // Rows went away and the page with them: go to the last one there is.
  let refused: string | undefined
  watch(
    () =>
      props.table.options.manualPagination ||
      isBusy.value ||
      totalRows.value === 0 ||
      pageIndex.value === 0 ||
      pageIndex.value < totalPages.value
        ? undefined
        : `${pageIndex.value}/${totalPages.value}`,
    async outside => {
      // A parent that holds the page puts it back: ask it once.
      if (outside === undefined || outside === refused) return
      props.table.setPageIndex(Math.max(0, totalPages.value - 1))
      refused = outside
      await new Promise(resolve => setTimeout(resolve))
      if (pageIndex.value < totalPages.value) refused = undefined
    },
    { immediate: true },
  )
  emit("paginationReady")
})

function changePageSize(value: unknown) {
  const size = Number(value)
  if (!size) return
  const index = Math.floor((pageIndex.value * pageSize.value) / size)
  props.table.setPageSize(size)
  emit("pageSizeChange", size, index)
}

/** What is being typed, until it is left. */
const typed = ref<string>()

function goToTyped() {
  const page = Number.parseInt(typed.value ?? "", 10)
  if (!isBusy.value && page >= 1 && page <= totalPages.value) {
    props.table.setPageIndex(page - 1)
    emit("pageChange", page - 1)
  }
  typed.value = undefined
}

function handlePageKey(event: KeyboardEvent) {
  // Not the Enter that confirms Japanese or Chinese digits. Safari sends that
  // one as keyCode 229.
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === "Enter") goToTyped()
}

function goPrevious() {
  if (!canGoPrevious.value) return
  const index = pageIndex.value - 1
  props.table.previousPage()
  emit("previousPage", index)
}

function goNext() {
  if (!canGoNext.value) return
  const index = pageIndex.value + 1
  props.table.nextPage()
  emit("nextPage", index)
}
</script>

<template>
  <div
    v-if="isLoading"
    class="flex flex-wrap items-center justify-between gap-4 px-4 py-2"
  >
    <div class="flex items-center space-x-2">
      <Skeleton class="h-8 w-24" />
      <Skeleton class="h-8 w-16" />
    </div>
    <Skeleton class="h-8 w-32" />
    <div class="flex items-center space-x-4">
      <div class="flex items-center space-x-2">
        <Skeleton class="h-8 w-12" />
        <Skeleton class="h-8 w-20" />
      </div>
      <div class="flex items-center space-x-1">
        <Skeleton class="h-8 w-8" />
        <Skeleton class="h-8 w-8" />
      </div>
    </div>
  </div>

  <nav
    v-else
    class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2"
    aria-label="Table pagination"
  >
    <div class="flex items-center space-x-2">
      <span
        :id="pageSizeLabelId"
        class="text-sm whitespace-nowrap text-muted-foreground"
      >
        Items per page
      </span>
      <Select
        :model-value="String(pageSize || (pageSizeOptions[0] ?? 10))"
        @update:model-value="changePageSize"
      >
        <SelectTrigger
          size="sm"
          class="w-auto min-w-16 focus:ring-0"
          aria-label="Select page size"
          :aria-labelledby="pageSizeLabelId"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent aria-label="Select page size">
          <SelectItem
            v-for="size in pageSizeOptions"
            :key="size"
            :value="String(size)"
          >
            {{ size }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div
      class="flex-1 text-right text-sm whitespace-nowrap text-muted-foreground md:text-center"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ range }}
    </div>

    <div class="ml-auto flex items-center space-x-4">
      <div class="flex items-center space-x-2 text-sm text-muted-foreground">
        <label :for="pageInputId" class="sr-only">Page number</label>
        <Input
          :id="pageInputId"
          type="number"
          min="1"
          :max="totalPages"
          :model-value="typed ?? String(page)"
          class="h-8 min-w-12 text-center aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          :style="{ width: `${Math.max(String(totalPages).length, 2) + 1}ch` }"
          :disabled="totalPages === 0 || (isBusy && focused !== 'page')"
          :readonly="isBusy"
          :aria-disabled="isBusy || undefined"
          :aria-label="`Page ${page} of ${Math.max(1, totalPages)}`"
          @update:model-value="typed = String($event)"
          @focus="focused = 'page'"
          @blur="(goToTyped(), leave($event))"
          @keydown="handlePageKey"
        />
        <span class="whitespace-nowrap" aria-hidden="true">
          of {{ Math.max(1, totalPages) }} pages
        </span>
      </div>

      <div class="flex items-center space-x-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :class="['h-8 w-8 p-0', LOOKS_DISABLED]"
          :disabled="!canGoPrevious && focused !== 'previous'"
          :aria-disabled="!canGoPrevious || undefined"
          :aria-label="`Go to previous page, page ${pageIndex}`"
          title="Go to previous page"
          @focus="focused = 'previous'"
          @blur="leave"
          @click="goPrevious"
        >
          <ChevronLeft class="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :class="['h-8 w-8 p-0', LOOKS_DISABLED]"
          :disabled="!canGoNext && focused !== 'next'"
          :aria-disabled="!canGoNext || undefined"
          :aria-label="`Go to next page, page ${pageIndex + 2}`"
          title="Go to next page"
          @focus="focused = 'next'"
          @blur="leave"
          @click="goNext"
        >
          <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </nav>
</template>
