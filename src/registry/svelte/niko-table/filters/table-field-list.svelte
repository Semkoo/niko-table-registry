<script lang="ts" generics="TData extends RowData">
  /** A searchable list of columns, to pick one from. */
  import Check from "@lucide/svelte/icons/check"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
  } from "#lib/components/ui/command/index.js"
  import { columnTitle } from "../lib/column-title.js"
  import { matchesSearch } from "../lib/matches-search.js"
  import type { DataTableColumn } from "../types.js"

  let {
    columns,
    selectedId,
    onSelect,
  }: {
    columns: DataTableColumn<TData>[]
    /** The column with the check mark. */
    selectedId?: string
    onSelect: (column: DataTableColumn<TData>) => void
  } = $props()

  const uid = $props.id()
  const listId = `${uid}-list`
  let search = $state("")
  const found = $derived(
    columns.filter(column =>
      matchesSearch(columnTitle(column, column.id), search),
    ),
  )
</script>

<!-- Searched here: Bits UI also looks in the ids, and leaves the list in another order. -->
<!-- `disableInitialScroll`: the popover has no place yet, so the page would jump. -->
<Command
  value={selectedId}
  shouldFilter={false}
  disableInitialScroll
  label="Search fields..."
>
  <CommandInput
    bind:value={search}
    aria-controls={listId}
    placeholder="Search fields..."
  />
  <CommandList id={listId} aria-label="Fields">
    {#if found.length}
      <CommandGroup>
        {#each found as column (column.id)}
          <CommandItem value={column.id} onSelect={() => onSelect(column)}>
            {#snippet child({ props })}
              <!-- Bits UI says `aria-selected` for the highlighted one: here, it is picked. -->
              <div {...props} aria-selected={column.id === selectedId}>
                {#if column.columnDef.meta?.icon}<column.columnDef.meta.icon
                  />{/if}
                <span class="truncate">{columnTitle(column, column.id)}</span>
                {#if column.id === selectedId}<Check class="ml-auto" />{/if}
              </div>
            {/snippet}
          </CommandItem>
        {/each}
      </CommandGroup>
    {:else}
      <CommandEmpty forceMount>No fields found.</CommandEmpty>
    {/if}
  </CommandList>
</Command>
