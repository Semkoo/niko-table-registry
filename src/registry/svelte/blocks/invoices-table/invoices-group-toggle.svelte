<script lang="ts">
  /** Groups the invoices by status, or lists them one by one. */
  import Layers from "@lucide/svelte/icons/layers"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"

  const { table } = useDataTable()
  const isGrouped = $derived(table.atoms.grouping.get().length > 0)
</script>

<Button
  type="button"
  variant="outline"
  size="sm"
  class="h-8"
  aria-pressed={isGrouped}
  onclick={() => table.setGrouping(isGrouped ? [] : ["status"])}
>
  <Layers class="size-4" aria-hidden="true" />
  Group by status
</Button>
