<script lang="ts" generics="TData extends RowData">
  /**
   * A menu of the table's sorts: add, change, remove, and drag to change which
   * one comes first. S opens it, Shift+S resets the sorting.
   */
  import { tick } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import ArrowDownUp from "@lucide/svelte/icons/arrow-down-up"
  import CircleHelp from "@lucide/svelte/icons/circle-question-mark"
  import type { ColumnSort, RowData } from "@tanstack/svelte-table"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from "#lib/components/ui/tooltip/index.js"
  import { cn } from "#lib/utils.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { uniqueBy } from "../lib/unique.js"
  import { useKeyboardShortcuts } from "../hooks/use-keyboard-shortcuts.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance } from "../types.js"
  import TableDndList from "./table-dnd-list.svelte"
  import TableDndListItem from "./table-dnd-list-item.svelte"
  import TableSortMenuItem from "./table-sort-menu-item.svelte"

  let {
    class: className,
    table,
    onSortingChange,
  }: {
    class?: ClassValue
    table: DataTableInstance<TData>
    onSortingChange?: (sorting: ColumnSort[]) => void
  } = $props()

  useTableFeature({ enableSorting: true })

  const uid = $props.id()
  let open = $state(false)
  let addButton = $state<HTMLElement | null>(null)
  let list = $state<HTMLDivElement | null>(null)

  const sorting = $derived(
    uniqueBy(table.atoms.sorting?.get() ?? [], ({ id }) => id),
  )
  function setSorting(next: ColumnSort[]) {
    table.setSorting(next)
    onSortingChange?.(next)
  }
  const columns = $derived.by(() => {
    const used = new Set(sorting.map(sort => sort.id))
    return table
      .getAllLeafColumns()
      .filter(column => column.getCanSort() && !used.has(column.id))
  })
  // Without multi-sort, a second sort would only replace the first.
  const canAdd = $derived(
    table.options.enableMultiSort !== false || sorting.length === 0,
  )

  function add() {
    const [column] = columns
    if (column) setSorting([...sorting, { id: column.id, desc: false }])
  }
  async function change(index: number, next: ColumnSort) {
    const isNewField = sorting[index]?.id !== next.id
    setSorting(sorting.map((sort, i) => (i === index ? next : sort)))
    if (!isNewField) return
    // The row is keyed by its field, so it is a new one: focus goes along. Not
    // before the old row's list has closed, which moves focus too.
    await tick()
    requestAnimationFrame(() =>
      list
        ?.querySelectorAll<HTMLElement>('[data-slot="sort-field"]')
        [index]?.focus(),
    )
  }
  async function remove(index: number) {
    setSorting(sorting.filter((_, i) => i !== index))
    await tick()
    addButton?.focus()
  }
  const reset = () => setSorting(table.initialState.sorting ?? [])

  const isDeleteKey = ({ key }: KeyboardEvent) =>
    key === "Delete" || key === "Backspace"

  useKeyboardShortcuts(() => [
    { key: "s", onTrigger: () => (open = !open) },
    {
      key: "s",
      requireShift: true,
      onTrigger: reset,
      condition: () => sorting.length > 0,
    },
  ])
</script>

<Popover bind:open>
  <PopoverTrigger
    onmousedown={focusTrigger}
    onkeydown={event => {
      if (!isDeleteKey(event)) return
      event.preventDefault()
      if (sorting.length > 0) reset()
    }}
  >
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        variant="outline"
        size="sm"
        class={cn(className)}
      >
        <ArrowDownUp />
        Sort
        {#if sorting.length > 0}
          <Badge
            variant="secondary"
            class="h-[18.24px] rounded-[3.2px] px-[5.12px] font-mono text-[10.4px] font-normal"
          >
            {sorting.length}
          </Badge>
        {/if}
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent
    aria-labelledby={`${uid}-title`}
    aria-describedby={`${uid}-description`}
    collisionPadding={5}
    class="flex w-fit max-w-(--bits-popover-content-available-width) flex-col gap-3.5 p-4 sm:min-w-[380px]"
  >
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <h4 id={`${uid}-title`} class="leading-none font-medium">
          {sorting.length > 0 ? "Sort by" : "No sorting applied"}
        </h4>
        {#if sorting.length > 1}
          <Tooltip>
            <TooltipTrigger>
              {#snippet child({ props })}
                <span {...props} tabindex="-1">
                  <CircleHelp
                    class="size-3.5 cursor-help text-muted-foreground"
                  />
                </span>
              {/snippet}
            </TooltipTrigger>
            <TooltipContent side="right">
              The order of fields determines sort priority
            </TooltipContent>
          </Tooltip>
        {/if}
      </div>
      <p
        id={`${uid}-description`}
        class={cn(
          "text-sm text-muted-foreground",
          sorting.length > 0 && "sr-only",
        )}
      >
        {sorting.length > 0
          ? "Modify sorting to organize your rows. The order of fields determines sort priority."
          : "Add sorting to organize your rows."}
      </p>
    </div>
    {#if sorting.length > 0}
      <TableDndList
        bind:ref={list}
        bind:items={() => sorting, setSorting}
        class="flex max-h-[300px] flex-col gap-2 overflow-y-auto p-1"
      >
        {#snippet children({ items })}
          {#each items as sort, index (sort.id)}
            <TableDndListItem
              rowId={sort.id}
              {index}
              class="flex items-center gap-2"
              onkeydown={event => {
                if (!isDeleteKey(event)) return
                event.preventDefault()
                remove(index)
              }}
            >
              <TableSortMenuItem
                {table}
                {sort}
                {columns}
                onChange={next => change(index, next)}
                onRemove={() => remove(index)}
              />
            </TableDndListItem>
          {/each}
        {/snippet}
      </TableDndList>
    {/if}
    <div class="flex w-full items-center gap-2">
      {#if canAdd}
        <Button
          bind:ref={addButton}
          type="button"
          size="sm"
          class="rounded"
          disabled={columns.length === 0}
          onclick={add}
        >
          Add sort
        </Button>
      {/if}
      {#if sorting.length > 0}
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="rounded"
          onclick={reset}
        >
          Reset sorting
        </Button>
      {/if}
    </div>
  </PopoverContent>
</Popover>
