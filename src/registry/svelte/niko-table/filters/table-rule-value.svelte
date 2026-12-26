<script lang="ts" generics="TData extends RowData">
  /** The value of a filter rule, with the control its column needs. */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { Input } from "#lib/components/ui/input/index.js"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { cn } from "#lib/utils.js"
  import { dataTableConfig } from "../config/data-table.js"
  import { columnTitle } from "../lib/column-title.js"
  import { FILTER_OPERATORS, FILTER_VARIANTS } from "../lib/constants.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useRuleEditor } from "../hooks/use-rule-editor.svelte.js"
  import type { ExtendedColumnFilter } from "../types.js"
  import TableRangeFilter from "./table-range-filter.svelte"
  import TableRuleDate from "./table-rule-date.svelte"
  import TableRuleOptions from "./table-rule-options.svelte"

  let {
    rule,
    class: className,
  }: {
    rule: ExtendedColumnFilter<TData>
    class?: ClassValue
  } = $props()

  const editor = useRuleEditor<TData>()

  const column = $derived(editor.table.getColumn(rule.id))
  const title = $derived(columnTitle(column, rule.id))
  const placeholder = $derived(column?.columnDef.meta?.placeholder)

  const kind = $derived.by(() => {
    const { operator, variant } = rule
    if (operator === FILTER_OPERATORS.EMPTY) return "empty"
    if (operator === FILTER_OPERATORS.NOT_EMPTY) return "not empty"
    switch (variant) {
      case FILTER_VARIANTS.DATE:
      case FILTER_VARIANTS.DATE_RANGE:
        return "date"
      case FILTER_VARIANTS.SELECT:
      case FILTER_VARIANTS.MULTI_SELECT:
        return "options"
      case FILTER_VARIANTS.BOOLEAN:
        return "boolean"
      default:
        if (operator === FILTER_OPERATORS.BETWEEN) return "between"
        return variant === FILTER_VARIANTS.TEXT ? "text" : "number"
    }
  })
  const single = $derived(typeof rule.value === "string" ? rule.value : "")
  // A field gives it `null` while its text is no number, and must get that
  // back: any other value wipes a "-" that is only the start of one.
  const amount = $derived(
    single === "" || Number.isNaN(Number(single)) ? null : Number(single),
  )

  const set = (value: unknown) =>
    editor.update(rule, { value: String(value ?? "") })
</script>

{#if kind === "empty" || kind === "not empty"}
  <div
    role="status"
    aria-label={`${title} filter is ${kind}`}
    class={cn("h-8 border bg-transparent dark:bg-input/30", className)}
  ></div>
{:else if kind === "date"}
  <TableRuleDate
    {rule}
    {title}
    class={cn("justify-start font-normal", className)}
  />
{:else if kind === "options"}
  <TableRuleOptions
    {rule}
    {title}
    {placeholder}
    class={cn("font-normal", className)}
  />
{:else if kind === "boolean"}
  <Select type="single" bind:value={() => single, set}>
    <SelectTrigger
      aria-label={`${title} boolean filter`}
      size="sm"
      class={cn(className)}
      onmousedown={focusTrigger}
    >
      {dataTableConfig.booleanValues.find(({ value }) => value === single)
        ?.label ?? "Select a value..."}
    </SelectTrigger>
    <SelectContent aria-label={`${title} boolean filter`}>
      {#each dataTableConfig.booleanValues as option (option.value)}
        <SelectItem value={option.value} label={option.label} />
      {/each}
    </SelectContent>
  </Select>
{:else if kind === "between"}
  <TableRangeFilter {rule} {title} class={className} />
{:else if kind === "number"}
  <Input
    type="number"
    inputmode="decimal"
    step="any"
    aria-label={`${title} filter value`}
    placeholder={placeholder ?? "Enter a value..."}
    bind:value={() => amount, set}
    class={cn("h-8", className)}
  />
{:else}
  <Input
    type="text"
    aria-label={`${title} filter value`}
    placeholder={placeholder ?? "Enter a value..."}
    bind:value={() => single, set}
    class={cn("h-8", className)}
  />
{/if}
