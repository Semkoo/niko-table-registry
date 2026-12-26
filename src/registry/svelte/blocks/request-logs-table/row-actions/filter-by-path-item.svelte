<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { RequestLog } from "../logs-data.js"

  let { onSelect }: { onSelect?: (log: RequestLog) => void } = $props()

  const log = useDataTableRow<RequestLog>()
  const { table } = useDataTable<RequestLog>()

  function filter() {
    table.setGlobalFilter(log.current.path)
    onSelect?.(log.current)
  }
</script>

<RowMenuItem
  disabled={table.atoms.globalFilter.get() === log.current.path}
  onSelect={filter}
>
  Filter by this path
</RowMenuItem>
