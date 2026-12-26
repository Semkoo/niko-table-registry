<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/row-menu-sub.svelte"
  import RowMenuSubContent from "#lib/components/niko-table/components/row-menu-sub-content.svelte"
  import RowMenuSubTrigger from "#lib/components/niko-table/components/row-menu-sub-trigger.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { statusOptions, type Issue } from "../backlog-data.js"

  let {
    onSelect,
  }: { onSelect?: (issue: Issue, status: Issue["status"]) => void } = $props()

  const issue = useDataTableRow<Issue>()
</script>

<RowMenuSub>
  <RowMenuSubTrigger>Status</RowMenuSubTrigger>
  <RowMenuSubContent>
    {#each statusOptions as { label, value } (value)}
      <RowMenuItem
        disabled={value === issue.current.status}
        onSelect={() => onSelect?.(issue.current, value as Issue["status"])}
      >
        {label}
      </RowMenuItem>
    {/each}
  </RowMenuSubContent>
</RowMenuSub>
