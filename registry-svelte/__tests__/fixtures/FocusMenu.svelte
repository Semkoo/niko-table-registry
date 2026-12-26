<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Person } from "../helpers"

  let { drop }: { drop: (id: string) => void } = $props()

  const person = useDataTableRow<Person>()
</script>

<RowMenuItem onSelect={() => drop(person.current.id)}>Delete</RowMenuItem>
