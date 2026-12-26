<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Player } from "./players.js"

  let { onSelect }: { onSelect?: (player: Player) => void } = $props()

  const player = useDataTableRow<Player>()
</script>

<RowMenuItem variant="destructive" onSelect={() => onSelect?.(player.current)}>
  Remove player
</RowMenuItem>
