<script lang="ts">
  /** The open list of `GridComboboxCell` and `GridSelectCell`. */
  import { untrack } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
  } from "#lib/components/ui/command/index.js"
  import { Popover, PopoverContent } from "#lib/components/ui/popover/index.js"
  import { matchesSearch } from "../../lib/matches-search.js"
  import { uniqueBy } from "../../lib/unique.js"
  import { useGridCell } from "../hooks/use-grid-cell.js"
  import type { GridOption } from "./grid-option.svelte.js"
  import GridEditorTrigger from "./grid-editor-trigger.svelte"

  let {
    class: className,
    options,
    text,
    searchPlaceholder,
    searchable,
  }: {
    class?: ClassValue
    options: readonly GridOption[]
    text: string
    searchPlaceholder: string
    searchable: boolean
  } = $props()

  const grid = useGridCell()
  const uid = $props.id()
  const listId = `${uid}-list`

  /** The key that opened the editor is the start of the search. */
  let search = $state(untrack(() => (searchable && grid.editSeed) || ""))
  const found = $derived(
    // Two options with the same value are one choice: the first.
    uniqueBy(options, option => option.value).filter(({ label }) =>
      matchesSearch(label, search),
    ),
  )
  /** The option the keys are on. */
  let highlighted = $state(
    untrack(() => (search ? found[0]?.value : grid.cell.value) ?? ""),
  )
  const highlightedIndex = $derived(
    found.findIndex(({ value }) => value === highlighted),
  )

  let list = $state<HTMLElement | null>(null)

  function pick({ label, value }: GridOption) {
    // The same choice again is no edit, and no undo step.
    const now = grid.cell
    if (now.value !== value || now.raw !== label || now.status !== "valid") {
      grid.commit({ raw: label, value, status: "valid" })
    }
    grid.stopEditing()
  }
</script>

<Popover bind:open={() => true, open => open || grid.stopEditing()}>
  <GridEditorTrigger class={className}>{text}</GridEditorTrigger>
  <PopoverContent
    data-grid-cell-editor
    align="start"
    class="w-(--bits-popover-anchor-width) min-w-48 p-0"
    onOpenAutoFocus={event => {
      if (searchable) return
      // The keys go to the list, which says which option is highlighted.
      event.preventDefault()
      list?.focus({ preventScroll: true })
    }}
  >
    <!-- Searched here: Bits UI also looks in the values, and leaves the list in another order. -->
    <!-- `disableInitialScroll`: the popover has no place yet, so the page would jump. -->
    <Command
      bind:value={highlighted}
      shouldFilter={false}
      disableInitialScroll
      label={searchPlaceholder}
    >
      {#if searchable}
        <CommandInput
          bind:value={search}
          aria-controls={listId}
          aria-required={grid.required || undefined}
          placeholder={searchPlaceholder}
        />
      {/if}
      <CommandList
        bind:ref={list}
        id={listId}
        aria-label={text}
        tabindex={searchable ? undefined : 0}
        aria-activedescendant={searchable || highlightedIndex < 0
          ? undefined
          : `${uid}-${highlightedIndex}`}
      >
        {#if found.length}
          <CommandGroup>
            {#each found as option, index (option.value)}
              <CommandItem value={option.value} onSelect={() => pick(option)}>
                {#snippet child({ props })}
                  <!-- Bits UI says `aria-selected` for the highlighted one: here, it is picked. -->
                  <div
                    {...props}
                    id="{uid}-{index}"
                    aria-selected={option.value === grid.cell.value}
                  >
                    <span class="truncate">{option.label}</span>
                  </div>
                {/snippet}
              </CommandItem>
            {/each}
          </CommandGroup>
        {:else}
          <CommandEmpty forceMount>No match found.</CommandEmpty>
        {/if}
      </CommandList>
    </Command>
  </PopoverContent>
</Popover>
