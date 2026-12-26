<script lang="ts">
  /** Actions for the selected members. Hidden while none are selected. */
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import type { Member } from "./team-data.js"

  let { onRemove }: { onRemove?: (members: Member[]) => void } = $props()

  const { table } = useDataTable<Member>()
  const selected = $derived(
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )
  // The owner stays.
  const removable = $derived(selected.filter(({ role }) => role !== "owner"))

  function remove() {
    onRemove?.(removable)
    table.resetRowSelection()
  }
</script>

<DataTableSelectionBar
  selectedCount={selected.length}
  onClear={() => table.resetRowSelection()}
>
  <Button
    type="button"
    size="sm"
    variant="outline"
    disabled={removable.length === 0}
    onclick={remove}
  >
    Remove selected
  </Button>
</DataTableSelectionBar>
