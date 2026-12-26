<script lang="ts">
  /**
   * The grip an issue is dragged by. Off while a search or a filter hides rows:
   * you could not see where among them the issue lands.
   */
  import GripVertical from "@lucide/svelte/icons/grip-vertical"
  import DataTableRowDragHandle from "#lib/components/niko-table/components/data-table-row-drag-handle.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import type { Issue } from "./backlog-data.js"

  let { issue }: { issue: Issue } = $props()

  const REASON = "Clear the search and filters to reorder"
  const { table } = useDataTable<Issue>()
  const isFiltered = $derived(
    !!table.atoms.globalFilter.get() ||
      table.atoms.columnFilters.get().length > 0,
  )
</script>

{#if isFiltered}
  <span title={REASON}>
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="size-8"
      disabled
      aria-label={`Reordering ${issue.key} is off. ${REASON}`}
    >
      <GripVertical class="size-4 text-muted-foreground" />
    </Button>
  </span>
{:else}
  <DataTableRowDragHandle />
{/if}
