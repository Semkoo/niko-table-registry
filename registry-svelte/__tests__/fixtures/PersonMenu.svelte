<script lang="ts">
  /** One menu, for the "…" button and the right-click. */
  import RowMenuGroup from "#lib/components/niko-table/components/row-menu-group.svelte"
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import RowMenuLabel from "#lib/components/niko-table/components/row-menu-label.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/row-menu-separator.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/row-menu-sub.svelte"
  import RowMenuSubContent from "#lib/components/niko-table/components/row-menu-sub-content.svelte"
  import RowMenuSubTrigger from "#lib/components/niko-table/components/row-menu-sub-trigger.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Person } from "../helpers"

  let { onEdit }: { onEdit?: (id: string) => void } = $props()

  const person = useDataTableRow<Person>()
</script>

<RowMenuGroup>
  <RowMenuLabel>Actions</RowMenuLabel>
  <RowMenuItem onSelect={() => onEdit?.(person.current.id)}>
    Edit {person.current.name}
  </RowMenuItem>
</RowMenuGroup>
<RowMenuSeparator />
<RowMenuSub>
  <RowMenuSubTrigger>More</RowMenuSubTrigger>
  <RowMenuSubContent><RowMenuItem>Archive</RowMenuItem></RowMenuSubContent>
</RowMenuSub>
<RowMenuItem variant="destructive" disabled>Delete</RowMenuItem>
