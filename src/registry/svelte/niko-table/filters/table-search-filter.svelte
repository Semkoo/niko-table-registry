<script lang="ts" generics="TData extends RowData">
  /**
   * The search box. The table holds the search; `bind:value` keeps a variable
   * of yours equal to it, both ways.
   */
  import { onDestroy, untrack } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import LoaderCircle from "@lucide/svelte/icons/loader-circle"
  import Search from "@lucide/svelte/icons/search"
  import X from "@lucide/svelte/icons/x"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import { cn } from "#lib/utils.js"
  import { getSearchText, withSearchText } from "../lib/data-table.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableInstance, TableSearchFilterProps } from "../types.js"

  let {
    class: className,
    table,
    value = $bindable(),
    placeholder = "Search...",
    showClearButton = true,
    debounceMs = 0,
    isSearching,
    onValueChange,
  }: TableSearchFilterProps & {
    class?: ClassValue
    table: DataTableInstance<TData>
  } = $props()

  useTableFeature({ enableFilters: true })

  const tableText = $derived(getSearchText(table.atoms.globalFilter?.get()))
  // What was typed, until the table has it: searching many rows takes a moment,
  // and the letter should not wait for that.
  let typed = $state<string>()
  const text = $derived(typed ?? tableText)

  let timer: ReturnType<typeof setTimeout> | undefined
  let sent = ""
  function stopWaiting() {
    clearTimeout(timer)
    timer = undefined
  }
  onDestroy(stopWaiting)

  function search(next: string) {
    stopWaiting()
    sent = next
    // The filter now, not when the letter was typed: its rules may be new.
    const filter = table.atoms.globalFilter?.get()
    table.setGlobalFilter(withSearchText(filter, next))
  }

  function type(letters: string) {
    typed = letters
    stopWaiting()
    timer = setTimeout(() => search(letters), debounceMs)
  }

  function clear() {
    typed = ""
    search("")
  }

  function follow(owner: string) {
    typed = undefined
    search(owner)
  }

  /** The owner's text, unless it got it from here. */
  let given: string | undefined
  /** The text the owner got from here. */
  let told: string | undefined
  function followOwner() {
    // Never set, or Svelte shows `undefined` because a spread changed.
    if (value === undefined && given === undefined) return
    given = value === told ? undefined : value
    // Not `tableText`: read here, before the search is set, it would stay empty
    // while the page takes over the server's HTML.
    const current = getSearchText(table.atoms.globalFilter?.get())
    if ((value ?? "") !== current) follow(value ?? "")
  }
  // Now, so it is in the server's HTML too.
  untrack(followOwner)
  $effect.pre(() => {
    void value
    untrack(followOwner)
  })

  // The table has a new search: show it, also when it was set elsewhere (the
  // URL, a reset button). Not when it is our last one and a letter came since.
  let last = untrack(() => tableText)
  function followTable() {
    if (tableText === last) return
    const next = (last = tableText)
    if (next !== (value ?? "")) {
      told = next
      value = next
      onValueChange?.(next)
      // An owner that keeps another text wins. Not over a letter typed since:
      // that one is sent, and compared, next.
      if (value !== undefined && value !== next && timer === undefined) {
        follow(value)
        return
      }
    }
    if (timer !== undefined && next === sent) return
    stopWaiting()
    typed = undefined
  }
  $effect.pre(() => {
    void tableText
    untrack(followTable)
  })
</script>

<div class={cn("relative flex flex-1 items-center", className)} role="search">
  {#if isSearching}
    <LoaderCircle
      class="absolute left-3 h-4 w-4 text-muted-foreground motion-safe:animate-spin"
      aria-hidden="true"
    />
  {:else}
    <Search
      class="absolute left-3 h-4 w-4 text-muted-foreground"
      aria-hidden="true"
    />
  {/if}
  {#if isSearching !== undefined}
    <span role="status" class="sr-only">{isSearching ? "Searching" : ""}</span>
  {/if}
  <Input
    {placeholder}
    bind:value={() => text, letters => type(String(letters ?? ""))}
    class="pr-9 pl-9"
    aria-label="Search table"
  />
  {#if text && showClearButton}
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="absolute right-1 h-7 w-7 p-0 hover:bg-muted"
      aria-label="Clear search"
      onclick={clear}
    >
      <X class="h-3 w-3" aria-hidden="true" />
    </Button>
  {/if}
</div>
