<script lang="ts">
  /** Says that Shift adds a column to the sort. Hidden when it cannot. */
  import type { ClassValue } from "svelte/elements"
  import { Kbd } from "#lib/components/ui/kbd/index.js"
  import { cn } from "#lib/utils.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let { class: className }: { class?: ClassValue } = $props()

  const { table } = useDataTable()
</script>

{#if table.options.enableMultiSort !== false}
  <p class={cn("text-sm text-muted-foreground", className)}>
    Hold <Kbd>Shift</Kbd> and click a column's sort to sort by more than one column.
  </p>
{/if}
