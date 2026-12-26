<script lang="ts" generics="TData extends RowData">
  /**
   * A menu of the table's columns, to show and hide them. Put your own button
   * in the `trigger` snippet to replace the default one.
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw"
  import Settings2 from "@lucide/svelte/icons/settings-2"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandList,
  } from "#lib/components/ui/command/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { cn } from "#lib/utils.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { columnTitle } from "../lib/column-title.js"
  import { matchesSearch } from "../lib/matches-search.js"
  import type {
    DataTableColumn,
    DataTableInstance,
    TableViewMenuProps,
  } from "../types.js"
  import TableViewMenuItem from "./table-view-menu-item.svelte"

  let {
    class: className,
    table,
    lockedColumnIds = [],
    resetLabel = "Reset to defaults",
    onReset,
    onColumnVisibilityChange,
    trigger,
    list,
  }: TableViewMenuProps & {
    class?: ClassValue
    table: DataTableInstance<TData>
    /** Your own list of the columns that the search leaves. */
    list?: Snippet<
      [
        {
          columns: DataTableColumn<TData>[]
          isLocked: (id: string) => boolean
          toggle: (id: string) => void
        },
      ]
    >
  } = $props()

  const uid = $props.id()
  const listId = `${uid}-list`
  let search = $state("")

  const columns = $derived(
    table
      .getAllLeafColumns()
      .filter(
        column =>
          column.accessorFn !== undefined &&
          (column.getCanHide() || isLocked(column.id)) &&
          matchesSearch(columnTitle(column, column.id), search),
      ),
  )

  const isLocked = (id: string) => lockedColumnIds.includes(id)

  function toggle(id: string) {
    const column = table.getColumn(id)
    if (!column) return
    const isVisible = !column.getIsVisible()
    column.toggleVisibility(isVisible)
    onColumnVisibilityChange?.(id, isVisible)
  }
</script>

<Popover
  onOpenChange={open => {
    // Not on close: the whole list would come back while it fades out.
    if (open) search = ""
  }}
>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props })}
      {#if trigger}
        {@render trigger({ props })}
      {:else}
        <Button
          {...props}
          type="button"
          aria-label="Toggle columns"
          role="combobox"
          variant="outline"
          size="sm"
          class={cn("ml-auto h-8", className)}
        >
          <Settings2 />
          View
          <ChevronsUpDown class="ml-auto opacity-50" />
        </Button>
      {/if}
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="end" class="w-fit p-0">
    <!-- Searched here: Bits UI also looks in the ids, and leaves the list in another order. -->
    <!-- `disableInitialScroll`: the popover has no place yet, so the page would jump. -->
    <Command
      shouldFilter={false}
      disableInitialScroll
      label="Search columns..."
    >
      <CommandInput
        bind:value={search}
        aria-controls={listId}
        placeholder="Search columns..."
      />
      <CommandList id={listId} aria-label="Columns">
        {#if columns.length}
          <CommandGroup>
            {#if list}
              {@render list({ columns, isLocked, toggle })}
            {:else}
              {#each columns as column (column.id)}
                <TableViewMenuItem
                  {column}
                  isLocked={isLocked(column.id)}
                  onToggle={() => toggle(column.id)}
                />
              {/each}
            {/if}
          </CommandGroup>
        {:else}
          <CommandEmpty forceMount>No columns found.</CommandEmpty>
        {/if}
      </CommandList>
    </Command>
    {#if onReset}
      <div class="-mt-4 border-t">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="w-full justify-start gap-2 rounded-none text-muted-foreground"
          onclick={() => onReset()}
        >
          <RotateCcw class="size-4" />
          {resetLabel}
        </Button>
      </div>
    {/if}
  </PopoverContent>
</Popover>
