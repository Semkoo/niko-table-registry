<script lang="ts">
  /** Actions for the selected tickets. Hidden while none are selected. */
  import DataTableSelectionBar from "#lib/components/niko-table/components/data-table-selection-bar.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import type { Ticket } from "./tickets-data.js"

  let {
    onAssignToMe,
    onSolve,
  }: {
    onAssignToMe?: (tickets: Ticket[]) => void
    onSolve?: (tickets: Ticket[]) => void
  } = $props()

  const { table } = useDataTable<Ticket>()
  const selected = $derived(
    table.getFilteredSelectedRowModel().rows.map(row => row.original),
  )
  const open = $derived(selected.filter(({ status }) => status !== "solved"))

  function assignToMe() {
    onAssignToMe?.(open)
    table.resetRowSelection()
  }

  function solve() {
    onSolve?.(open)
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
    disabled={open.length === 0}
    onclick={assignToMe}
  >
    Assign to me
  </Button>
  <Button
    type="button"
    size="sm"
    variant="outline"
    disabled={open.length === 0}
    onclick={solve}
  >
    Mark solved
  </Button>
</DataTableSelectionBar>
