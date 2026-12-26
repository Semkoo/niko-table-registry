<script lang="ts" generics="TData extends RowData">
  /** "and" or "or", between a filter rule and the one before it. */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { cn } from "#lib/utils.js"
  import { dataTableConfig } from "../config/data-table.js"
  import { JOIN_OPERATORS } from "../lib/constants.js"
  import { focusTrigger } from "../lib/focus-trigger.js"
  import { useRuleEditor } from "../hooks/use-rule-editor.svelte.js"
  import type { ExtendedColumnFilter } from "../types.js"

  let {
    rule,
    class: className,
  }: {
    rule: ExtendedColumnFilter<TData>
    class?: ClassValue
  } = $props()

  const editor = useRuleEditor<TData>()
  const join = $derived(rule.joinOperator ?? JOIN_OPERATORS.AND)

  function pick(value: string) {
    const joinOperator = dataTableConfig.joinOperators.find(o => o === value)
    if (joinOperator) editor.update(rule, { joinOperator })
  }
</script>

<Select type="single" bind:value={() => join, pick}>
  <SelectTrigger
    aria-label="Select join operator"
    size="sm"
    class={cn(className)}
    onmousedown={focusTrigger}
  >
    {join}
  </SelectTrigger>
  <SelectContent aria-label="Select join operator">
    {#each dataTableConfig.joinOperators as operator (operator)}
      <SelectItem value={operator} label={operator} />
    {/each}
  </SelectContent>
</Select>
