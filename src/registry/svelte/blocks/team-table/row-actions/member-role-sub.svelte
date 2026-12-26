<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/row-menu-sub.svelte"
  import RowMenuSubContent from "#lib/components/niko-table/components/row-menu-sub-content.svelte"
  import RowMenuSubTrigger from "#lib/components/niko-table/components/row-menu-sub-trigger.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { assignableRoles, type Member } from "../team-data.js"

  let {
    onSelect,
  }: { onSelect?: (member: Member, role: Member["role"]) => void } = $props()

  const member = useDataTableRow<Member>()
</script>

<RowMenuSub>
  <RowMenuSubTrigger disabled={member.current.role === "owner"}>
    Role
  </RowMenuSubTrigger>
  <RowMenuSubContent>
    {#each assignableRoles as { label, value } (value)}
      <RowMenuItem
        disabled={value === member.current.role}
        onSelect={() => onSelect?.(member.current, value as Member["role"])}
      >
        {label}
      </RowMenuItem>
    {/each}
  </RowMenuSubContent>
</RowMenuSub>
