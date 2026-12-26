<script lang="ts">
  import DataTableRowContextMenu from "#lib/components/niko-table/components/data-table-row-context-menu.svelte"
  import {
    ContextMenuContent,
    ContextMenuTrigger,
  } from "#lib/components/ui/context-menu/index.js"
  import type { Person } from "../helpers"
  import PersonMenu from "./PersonMenu.svelte"

  let { person }: { person: Person } = $props()
</script>

<DataTableRowContextMenu row={person}>
  <ContextMenuTrigger>Card</ContextMenuTrigger>
  <ContextMenuContent><PersonMenu /></ContextMenuContent>
</DataTableRowContextMenu>
