<script lang="ts" generics="TData extends RowData">
  /** The list behind "Add filter": pick a column, then a value for it. */
  import { tick, untrack } from "svelte"
  import BadgeCheck from "@lucide/svelte/icons/badge-check"
  import type { RowData } from "@tanstack/svelte-table"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import { dataTableConfig } from "../config/data-table.js"
  import { columnTitle } from "../lib/column-title.js"
  import { FILTER_VARIANTS } from "../lib/constants.js"
  import {
    isRemoveKey,
    useRuleEditor,
    withNewRule,
  } from "../hooks/use-rule-editor.svelte.js"
  import type { DataTableColumn } from "../types.js"
  import TableDateCalendar from "./table-date-calendar.svelte"
  import TableFacetedFilterContent from "./table-faceted-filter-content.svelte"
  import TableFieldList from "./table-field-list.svelte"

  let {
    open,
    onAdd,
  }: {
    /** Whether the popover around it is open. */
    open: boolean
    onAdd: () => void
  } = $props()

  const editor = useRuleEditor<TData>()

  let column = $state.raw<DataTableColumn<TData>>()
  let value = $state<string | number | null>(null)
  let box = $state<HTMLElement>()

  const title = $derived(column ? columnTitle(column, column.id) : "")
  const text = $derived(String(value ?? ""))
  const isBlank = $derived(text.trim() === "")
  const variant = $derived(column?.columnDef.meta?.variant)
  const isDate = $derived(
    variant === FILTER_VARIANTS.DATE || variant === FILTER_VARIANTS.DATE_RANGE,
  )
  const isNumber = $derived(
    variant === FILTER_VARIANTS.NUMBER || variant === FILTER_VARIANTS.RANGE,
  )
  /** What there is to pick from, for a column that has a list. */
  const options = $derived.by(() => {
    if (!column) return undefined
    if (variant === FILTER_VARIANTS.BOOLEAN) {
      return [...dataTableConfig.booleanValues]
    }
    return variant === FILTER_VARIANTS.SELECT ||
      variant === FILTER_VARIANTS.MULTI_SELECT
      ? editor.optionsFor(column.id).filter(({ count }) => count !== 0)
      : undefined
  })

  async function show(next: DataTableColumn<TData> | undefined) {
    column = next
    value = null
    await tick()
    box?.querySelector<HTMLElement>("input, button")?.focus()
  }
  // Opened again before it faded out: still on the last column.
  $effect.pre(() => {
    if (open && untrack(() => column)) untrack(() => void show(undefined))
  })
  /** Backspace in an empty field goes back to the columns. */
  function goBack(event: KeyboardEvent) {
    if (!column || !isRemoveKey(event, true)) return
    event.preventDefault()
    void show(undefined)
  }
  function add(picked: string) {
    if (!column || picked.trim() === "") return
    editor.rules = withNewRule(editor.rules, column, picked)
    onAdd()
  }
</script>

<div bind:this={box} role="presentation" onkeydown={goBack}>
  {#if !column}
    <TableFieldList columns={editor.columns} onSelect={show} />
  {:else if options}
    <TableFacetedFilterContent
      {title}
      {options}
      selectedValues={new Set()}
      onSelect={option => add(option.value)}
    />
  {:else if isDate}
    <TableDateCalendar
      dates={[]}
      label={title}
      onSelect={([day]) => add(String(day))}
    />
  {:else}
    <form
      class="flex flex-col gap-2 p-2"
      onsubmit={event => {
        event.preventDefault()
        add(text)
      }}
    >
      <Input
        bind:value
        type={isNumber ? "number" : "text"}
        step={isNumber ? "any" : undefined}
        aria-label={title}
        placeholder={title}
        class="h-8"
      />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        class="w-full min-w-0 justify-start font-normal"
        disabled={isBlank}
      >
        <BadgeCheck />
        <span class="truncate">
          {isBlank ? "Type to add filter..." : `Filter by "${text}"`}
        </span>
      </Button>
    </form>
  {/if}
</div>
