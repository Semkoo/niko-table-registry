<script lang="ts">
  /**
   * Says how many rows are selected. Hidden at 0. Your buttons go inside.
   *
   * @example
   * <DataTableSelectionBar selectedCount={count} onClear={() => (rowSelection = {})}>
   *   <Button type="button" size="sm">Delete</Button>
   * </DataTableSelectionBar>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"

  let {
    class: className,
    selectedCount,
    onClear,
    children,
  }: {
    class?: ClassValue
    selectedCount: number
    /** Shows a Clear button. */
    onClear?: () => void
    children?: Snippet
  } = $props()

  useTableFeature({ enableRowSelection: true })
</script>

{#if selectedCount > 0}
  <div class={className}>
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-4 py-3"
    >
      <div class="flex items-center gap-2">
        <Badge variant="secondary">{selectedCount}</Badge>
        <span class="text-sm text-muted-foreground">
          {selectedCount === 1 ? "row selected" : "rows selected"}
        </span>
        {#if onClear}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-7 px-2 text-xs"
            onclick={() => onClear()}
          >
            Clear
          </Button>
        {/if}
      </div>
      {#if children}
        <div class="flex flex-wrap items-center gap-2">
          {@render children()}
        </div>
      {/if}
    </div>
  </div>
{/if}
