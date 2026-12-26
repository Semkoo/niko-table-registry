<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { Issue } from "../backlog-data.js"

  let { onSelect }: { onSelect?: (issue: Issue) => void } = $props()

  const issue = useDataTableRow<Issue>()
  const { table } = useDataTable<Issue>()

  // The last of all issues, not of those the filters leave.
  const isLast = $derived(
    table.getCoreRowModel().rows.at(-1)?.id === issue.current.key,
  )
</script>

<RowMenuItem disabled={isLast} onSelect={() => onSelect?.(issue.current)}>
  Move to bottom
</RowMenuItem>
