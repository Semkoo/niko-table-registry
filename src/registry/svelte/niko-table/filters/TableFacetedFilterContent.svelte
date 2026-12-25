<script lang="ts">
  /** The searchable list of a faceted filter. */
  import type { HTMLAttributes } from "svelte/elements"
  import Check from "@lucide/svelte/icons/check"
  import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
  } from "#lib/components/ui/command/index.js"
  import { cn } from "#lib/utils.js"
  import { matchesSearch } from "../lib/matches-search.js"
  import { uniqueBy } from "../lib/unique.js"
  import type { Option } from "../types.js"

  const CLEAR = "Clear filters"

  let {
    title,
    options,
    selectedValues,
    hasFilter = false,
    multiple = false,
    search = $bindable(""),
    onSelect,
    onReset,
    ...props
  }: Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
    title: string
    options: Option[]
    selectedValues: Set<string>
    hasFilter?: boolean
    /** Shows "Select one or more" under the list. */
    multiple?: boolean
    search?: string
    onSelect: (option: Option) => void
    /** Drops every pick, by the choice that `hasFilter` shows. */
    onReset?: () => void
  } = $props()

  const uid = $props.id()
  const listId = `${uid}-list`

  const found = $derived(
    uniqueBy(options, ({ value }) => value).filter(({ label }) =>
      matchesSearch(label, search),
    ),
  )
  const canClear = $derived(hasFilter && matchesSearch(CLEAR, search))
</script>

<div {...props}>
  <!-- Searched here: Bits UI also looks in the values, and leaves the list in another order. -->
  <!-- `disableInitialScroll`: the popover has no place yet, so the page would jump. -->
  <Command
    shouldFilter={false}
    disableInitialScroll
    label={title}
    class="h-auto"
  >
    <CommandInput
      bind:value={search}
      aria-controls={listId}
      placeholder={title}
      class="pl-2"
    />
    <CommandList id={listId} class="max-h-full" aria-label={title}>
      {#if found.length}
        <CommandGroup class="max-h-75 overflow-x-hidden overflow-y-auto">
          {#each found as option (option.value)}
            <CommandItem value={option.value} onSelect={() => onSelect(option)}>
              {#snippet child({ props })}
                <!-- Bits UI says `aria-selected` for the highlighted one: here, it is picked. -->
                <div
                  {...props}
                  aria-selected={selectedValues.has(option.value)}
                >
                  <div
                    class={cn(
                      "mr-2 flex size-4 items-center justify-center rounded-sm border border-primary",
                      selectedValues.has(option.value)
                        ? "bg-primary text-primary-foreground"
                        : "opacity-50 [&_svg]:invisible",
                    )}
                  >
                    <Check class="size-4" />
                  </div>
                  {#if option.icon}<option.icon class="mr-2 size-4" />{/if}
                  <span class="truncate">{option.label}</span>
                  {#if option.count !== undefined}
                    <span class="ml-auto font-mono text-xs">
                      {option.count}
                    </span>
                  {/if}
                </div>
              {/snippet}
            </CommandItem>
          {/each}
        </CommandGroup>
      {:else if !canClear}
        <CommandEmpty forceMount>No results found.</CommandEmpty>
      {/if}
      {#if canClear}
        {#if found.length}<CommandSeparator />{/if}
        <CommandGroup>
          <!-- A value of its own: an option may be called the same. -->
          <CommandItem value={`${uid}-clear`} onSelect={() => onReset?.()}>
            {#snippet child({ props })}
              <div
                {...props}
                aria-selected="false"
                class={cn(props.class as string, "justify-center text-center")}
              >
                {CLEAR}
              </div>
            {/snippet}
          </CommandItem>
        </CommandGroup>
      {/if}
    </CommandList>
  </Command>
  {#if multiple}
    <p class="border-t px-3 py-2 text-xs text-muted-foreground">
      Select one or more.
    </p>
  {/if}
</div>
