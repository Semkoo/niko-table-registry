<script lang="ts" generics="TData extends RowData">
  /** How a filter rule compares: "contains", "is", "is between". */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
  } from "#lib/components/ui/select/index.js"
  import { cn } from "#lib/utils.js"
  import {
    getCompatibleFilterValueForOperator,
    getFilterOperators,
  } from "../lib/data-table.js"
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
  const operators = $derived(getFilterOperators(rule.variant))

  function pick(value: string) {
    const operator = operators.find(o => o.value === value)?.value
    if (!operator) return
    editor.update(rule, {
      operator,
      value: getCompatibleFilterValueForOperator(operator, rule.value),
    })
  }
</script>

<Select type="single" bind:value={() => rule.operator, pick}>
  <SelectTrigger
    aria-label="Select operator"
    title="Change operator"
    size="sm"
    class={cn("lowercase", className)}
    onmousedown={focusTrigger}
  >
    <span class="truncate">
      {operators.find(({ value }) => value === rule.operator)?.label}
    </span>
  </SelectTrigger>
  <SelectContent aria-label="Select operator">
    {#each operators as operator (operator.value)}
      <SelectItem
        value={operator.value}
        label={operator.label}
        class="lowercase"
      />
    {/each}
  </SelectContent>
</Select>
