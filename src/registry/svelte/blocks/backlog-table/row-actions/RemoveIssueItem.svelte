<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/RowMenuItem.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Issue } from "../backlog-data.js"

  let { onSelect }: { onSelect?: (issue: Issue) => void } = $props()

  const issue = useDataTableRow<Issue>()
</script>

<RowMenuItem variant="destructive" onSelect={() => onSelect?.(issue.current)}>
  Remove from sprint
</RowMenuItem>
