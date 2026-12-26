<script lang="ts">
  /** One menu, for the "…" button and the right-click. */
  import RowMenuGroup from "#lib/components/niko-table/components/RowMenuGroup.svelte"
  import RowMenuItem from "#lib/components/niko-table/components/RowMenuItem.svelte"
  import RowMenuLabel from "#lib/components/niko-table/components/RowMenuLabel.svelte"
  import RowMenuSeparator from "#lib/components/niko-table/components/RowMenuSeparator.svelte"
  import RowMenuSub from "#lib/components/niko-table/components/RowMenuSub.svelte"
  import RowMenuSubContent from "#lib/components/niko-table/components/RowMenuSubContent.svelte"
  import RowMenuSubTrigger from "#lib/components/niko-table/components/RowMenuSubTrigger.svelte"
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
