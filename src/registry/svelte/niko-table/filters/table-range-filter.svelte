<script lang="ts" generics="TData extends RowData">
  /** Two number fields for the value of an "is between" filter rule. */
  import type { ClassValue } from "svelte/elements"
  import type { RowData } from "@tanstack/svelte-table"
  import { Input } from "#lib/components/ui/input/index.js"
  import { cn } from "#lib/utils.js"
  import { useRuleEditor } from "../hooks/use-rule-editor.svelte.js"
  import type { ExtendedColumnFilter } from "../types.js"

  const ENDS = ["minimum", "maximum"] as const

  let {
    rule,
    title,
    class: className,
  }: {
    rule: ExtendedColumnFilter<TData>
    /** The column's title. */
    title: string
    class?: ClassValue
  } = $props()

  const editor = useRuleEditor<TData>()

  /** What the fields accept: `meta.range`, else what the rows have. */
  const limits = $derived.by(() => {
    const column = editor.table.getColumn(rule.id)
    const [min, max] =
      column?.columnDef.meta?.range ?? column?.getFacetedMinMaxValues?.() ?? []
    return min == null || max == null ? [0, 100] : [Number(min), Number(max)]
  })
  const stored = $derived.by(() => {
    const [min = "", max = ""] = [rule.value].flat()
    return [min, max]
  })
  const toNumber = (text: string) =>
    text === "" || Number.isNaN(Number(text)) ? null : Number(text)

  // What the fields show. A number that is no valid end yet stays only here.
  // svelte-ignore state_referenced_locally
  const typed = $state(stored.map(toNumber))
  // svelte-ignore state_referenced_locally
  let last = stored
  $effect.pre(() => {
    stored.forEach((value, end) => {
      if (value !== last[end]) typed[end] = toNumber(value)
    })
    last = stored
  })

  function type(end: number, value: number | null) {
    typed[end] = value
    const text = String(value ?? "")
    const next = stored.map((other, i) => (i === end ? text : other))
    const [min = 0, max = 0] = next.map((other, i) =>
      other === "" ? limits[i] : Number(other),
    )
    const [lowest = 0, highest = 0] = limits
    if (text === "" || (min >= lowest && max <= highest && min <= max)) {
      editor.update(rule, { value: next })
    }
  }
</script>

<div data-slot="range" class={cn("flex items-center gap-2", className)}>
  {#each ENDS as name, end (name)}
    <Input
      type="number"
      inputmode="decimal"
      step="any"
      aria-label={`${title} ${name} value`}
      placeholder={String(limits[end])}
      min={limits[0]}
      max={limits[1]}
      bind:value={() => typed[end], value => type(end, value ?? null)}
      class="h-8 min-w-0 rounded-[inherit]"
    />
  {/each}
</div>
