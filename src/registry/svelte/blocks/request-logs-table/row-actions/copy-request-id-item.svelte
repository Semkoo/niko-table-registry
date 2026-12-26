<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { RequestLog } from "../logs-data.js"

  let { onSelect }: { onSelect?: (log: RequestLog) => void } = $props()

  const log = useDataTableRow<RequestLog>()
</script>

<RowMenuItem onSelect={() => onSelect?.(log.current)}>
  Copy request ID
</RowMenuItem>
