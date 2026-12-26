<script lang="ts">
  /** A header title that selects the cells of its column. */
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import { useDataGridContext } from "#lib/components/niko-table/grid/hooks/use-data-grid-context.js"
  import { useColumnHeader } from "#lib/components/niko-table/hooks/use-column-header.svelte.js"

  const header = useColumnHeader()
  const { selectColumn } = useDataGridContext()
</script>

<button
  type="button"
  title="Select column"
  class="-mx-1 block max-w-full min-w-0 cursor-pointer rounded px-1 text-left transition-colors hover:bg-muted"
  onclick={() => selectColumn(header.column.id)}
>
  <DataTableColumnTitle />
</button>
