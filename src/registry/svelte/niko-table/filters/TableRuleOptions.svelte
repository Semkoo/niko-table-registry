<script lang="ts" generics="TData extends RowData">
  /** The value of a filter rule on a select column, picked from its options. */
  import type { ClassValue } from "svelte/elements"
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down"
  import type { RowData } from "@tanstack/svelte-table"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    Popover,
    PopoverContent,
    PopoverTrigger,
  } from "#lib/components/ui/popover/index.js"
  import { cn } from "#lib/utils.js"
  import { FILTER_VARIANTS } from "../lib/constants.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useRuleEditor } from "../lib/use-rule-editor.svelte.js"
  import type { ExtendedColumnFilter, Option } from "../types.js"
  import TableFacetedFilterContent from "./TableFacetedFilterContent.svelte"

  let {
    rule,
    title,
    placeholder,
    class: className,
  }: {
    rule: ExtendedColumnFilter<TData>
    /** The column's title. */
    title: string
    placeholder?: string
    class?: ClassValue
  } = $props()

  const editor = useRuleEditor<TData>()
  let open = $state(false)

  const multiple = $derived(rule.variant === FILTER_VARIANTS.MULTI_SELECT)
  // Each once: a rule from a link may name one twice.
  const values = $derived([...new Set([rule.value].flat().filter(Boolean))])
  const picked = $derived(values.map(value => editor.optionOf(rule.id, value)))

  // Walks every row, so only while the options are on screen. After closing,
  // the last ones stay for the fade-out.
  let last: Option[] = []
  const options = $derived.by(() => {
    if (!open) return last
    // Options with no rows left are hidden, but never a picked one.
    last = editor
      .optionsFor(rule.id)
      .filter(({ count, value }) => count !== 0 || values.includes(value))
    return last
  })

  function pick({ value }: Option) {
    const isOn = values.includes(value)
    if (multiple) {
      editor.update(rule, {
        value: isOn
          ? values.filter(other => other !== value)
          : [...values, value],
      })
      return
    }
    editor.update(rule, { value: isOn ? "" : value })
    open = false
  }
</script>

<Popover bind:open>
  <PopoverTrigger onmousedown={focusTrigger}>
    {#snippet child({ props })}
      <Button
        {...props}
        type="button"
        aria-label={`${title} filter value${multiple ? "s" : ""}`}
        variant="outline"
        size="sm"
        class={cn(className)}
      >
        {#if picked.length === 0}
          <span class="truncate text-muted-foreground">
            {placeholder ?? `Select option${multiple ? "s" : ""}...`}
          </span>
        {:else if picked.length > 2}
          <Badge variant="secondary" class="rounded-sm px-1 font-normal">
            {picked.length} selected
          </Badge>
        {:else}
          {#each picked as option (option.value)}
            <Badge
              variant="secondary"
              class="min-w-0 rounded-sm px-1 font-normal"
            >
              {#if option.icon}<option.icon />{/if}
              <span class="truncate">{option.label}</span>
            </Badge>
          {/each}
        {/if}
        <ChevronsUpDown class="ml-auto opacity-50" />
      </Button>
    {/snippet}
  </PopoverTrigger>
  <PopoverContent align="start" class="w-52 p-0">
    <TableFacetedFilterContent
      title={`Search ${title} options`}
      {options}
      selectedValues={new Set(values)}
      {multiple}
      onSelect={pick}
    />
  </PopoverContent>
</Popover>
