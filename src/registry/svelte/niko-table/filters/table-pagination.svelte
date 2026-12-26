<script lang="ts" generics="TData extends RowData">
  /** Pagination for a table you pass in. In a root, use `DataTablePagination`. */
  import { onMount, untrack } from "svelte"
  import ChevronLeft from "@lucide/svelte/icons/chevron-left"
  import ChevronRight from "@lucide/svelte/icons/chevron-right"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { Skeleton } from "#lib/components/ui/skeleton/index.js"
  import { cn } from "#lib/utils.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance, TablePaginationProps } from "../types.js"

  let {
    class: className,
    table,
    pageSizeOptions = [10, 25, 50, 100],
    defaultPageSize,
    isLoading = false,
    isFetching = false,
    disableNextPage = false,
    disablePreviousPage = false,
    totalCount,
    onPageSizeChange,
    onPageChange,
    onNextPage,
    onPreviousPage,
    onPaginationReady,
  }: TablePaginationProps & { table: DataTableInstance<TData> } = $props()

  useTableFeature({ enablePagination: true })

  const uid = $props.id()
  const pageInputId = `${uid}-page`
  const pageSizeLabelId = `${uid}-size`

  const pageIndex = $derived(table.atoms.pagination.get().pageIndex)
  const pageSize = $derived(table.atoms.pagination.get().pageSize)
  const totalRows = $derived(
    totalCount ?? table.getFilteredRowModel().rows.length,
  )
  const totalPages = $derived(table.getPageCount())
  /** Not past the last one, such as after a search that finds nothing. */
  const page = $derived(Math.min(pageIndex + 1, Math.max(1, totalPages)))
  const range = $derived.by(() => {
    if (totalRows === 0) return "0 items"
    const first = pageIndex * pageSize + 1
    const last = Math.min(first + pageSize - 1, totalRows)
    return `${first}-${last} of ${totalRows} items`
  })

  // No moving while a page is on its way.
  const isBusy = $derived(isLoading || isFetching)
  const canGoNext = $derived(
    !disableNextPage && !isBusy && table.getCanNextPage(),
  )
  const canGoPrevious = $derived(
    !disablePreviousPage && !isBusy && table.getCanPreviousPage(),
  )

  // A disabled control loses the focus, so the one that has it says
  // `aria-disabled` in its place, and does nothing, until the focus leaves.
  let focused = $state<HTMLElement>()
  let previousButton = $state<HTMLElement | null>(null)
  let nextButton = $state<HTMLElement | null>(null)

  function leave(event: FocusEvent) {
    // Still the active one: only the window went to the background.
    if (document.activeElement !== event.target) focused = undefined
  }

  const LOOKS_DISABLED =
    "aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-transparent aria-disabled:active:not-aria-[haspopup]:translate-y-0 dark:aria-disabled:hover:bg-transparent"

  onMount(() => {
    // A given `defaultPageSize` wins. Without one, keep the size the table has
    // (it may come from the URL) if it is an option, so the select can show it.
    const start =
      defaultPageSize ??
      (pageSizeOptions.includes(pageSize) ? pageSize : pageSizeOptions[0])
    if (start !== undefined && start !== pageSize) table.setPageSize(start)
    onPaginationReady?.()
  })

  // Rows went away and the page with them: go to the last one there is.
  const outside = $derived(
    table.options.manualPagination ||
      isBusy ||
      totalRows === 0 ||
      pageIndex === 0 ||
      pageIndex < totalPages
      ? undefined
      : `${pageIndex}/${totalPages}`,
  )
  // A page that holds its own number may put it back. `outside` is then the
  // same again, and the effect does not run twice for it.
  $effect(() => {
    if (outside === undefined) return
    untrack(() => table.setPageIndex(Math.max(0, totalPages - 1)))
  })

  let isSizeOpen = $state(false)

  function changePageSize(value: string) {
    if (isBusy) return
    const size = Number(value)
    const index = Math.floor((pageIndex * pageSize) / size)
    table.setPageSize(size)
    onPageSizeChange?.(size, index)
  }

  /** What is being typed, until it is left. */
  let typed = $state<string>()

  function goToTyped() {
    const page = Number.parseInt(typed ?? "", 10)
    if (!isBusy && page >= 1 && page <= totalPages) {
      table.setPageIndex(page - 1)
      onPageChange?.(page - 1)
    }
    typed = undefined
  }

  function goPrevious() {
    if (!canGoPrevious) return
    const index = pageIndex - 1
    table.previousPage()
    onPreviousPage?.(index)
  }

  function goNext() {
    if (!canGoNext) return
    const index = pageIndex + 1
    table.nextPage()
    onNextPage?.(index)
  }
</script>

{#if isLoading}
  <div
    class={cn(
      "flex flex-wrap items-center justify-between gap-4 px-4 py-2",
      className,
    )}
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
{:else}
  <nav
    class={cn(
      "flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2",
      className,
    )}
    aria-label="Table pagination"
    onfocusin={event => (focused = event.target as HTMLElement)}
    onfocusout={leave}
  >
    <div class="flex items-center space-x-2">
      <span
        id={pageSizeLabelId}
        class="text-sm whitespace-nowrap text-muted-foreground"
      >
        Items per page
      </span>
      <Select
        type="single"
        bind:value={() => String(pageSize), changePageSize}
        bind:open={() => isSizeOpen, open => (isSizeOpen = open && !isBusy)}
      >
        <SelectTrigger
          size="sm"
          class="w-auto min-w-16 focus:ring-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          aria-disabled={isBusy || undefined}
          aria-labelledby={pageSizeLabelId}
          onmousedown={focusTrigger}
        >
          {pageSize}
        </SelectTrigger>
        <SelectContent aria-label="Select page size">
          {#each new Set(pageSizeOptions) as size (size)}
            <SelectItem value={String(size)} label={String(size)} />
          {/each}
        </SelectContent>
      </Select>
    </div>

    <div
      class="flex-1 text-right text-sm whitespace-nowrap text-muted-foreground md:text-center"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {range}
    </div>

    <div class="ml-auto flex items-center space-x-4">
      <div class="flex items-center space-x-2 text-sm text-muted-foreground">
        <label for={pageInputId} class="sr-only">Page number</label>
        <Input
          id={pageInputId}
          type="number"
          min="1"
          max={totalPages}
          bind:value={
            () => typed ?? String(page), value => (typed = String(value ?? ""))
          }
          class="h-8 min-w-12 text-center aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          style={`width:${Math.max(String(totalPages).length, 2) + 1}ch`}
          disabled={totalPages === 0}
          readonly={isBusy}
          aria-disabled={isBusy || undefined}
          aria-label={`Page ${page} of ${Math.max(1, totalPages)}`}
          onblur={goToTyped}
          onkeydown={event => {
            // Not the Enter that confirms Japanese or Chinese digits. Safari
            // sends that one as keyCode 229.
            if (event.isComposing || event.keyCode === 229) return
            if (event.key === "Enter") goToTyped()
          }}
        />
        <span class="whitespace-nowrap" aria-hidden="true">
          of {Math.max(1, totalPages)} pages
        </span>
      </div>

      <div class="flex items-center space-x-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          bind:ref={previousButton}
          class={cn("h-8 w-8 p-0", LOOKS_DISABLED)}
          disabled={!canGoPrevious && !isBusy && focused !== previousButton}
          aria-disabled={!canGoPrevious || undefined}
          aria-label={`Go to previous page${table.getCanPreviousPage() ? `, page ${pageIndex}` : ""}`}
          title="Go to previous page"
          onclick={goPrevious}
        >
          <ChevronLeft class="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          bind:ref={nextButton}
          class={cn("h-8 w-8 p-0", LOOKS_DISABLED)}
          disabled={!canGoNext && !isBusy && focused !== nextButton}
          aria-disabled={!canGoNext || undefined}
          aria-label={`Go to next page${table.getCanNextPage() ? `, page ${pageIndex + 2}` : ""}`}
          title="Go to next page"
          onclick={goNext}
        >
          <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </nav>
{/if}
