<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Member } from "../team-data.js"

  let { onSelect }: { onSelect?: (member: Member) => void } = $props()

  const member = useDataTableRow<Member>()
</script>

<RowMenuItem
  disabled={member.current.role === "owner" ||
    member.current.status === "invited"}
  onSelect={() => onSelect?.(member.current)}
>
  {member.current.status === "suspended" ? "Reactivate" : "Suspend"}
</RowMenuItem>
