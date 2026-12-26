<script lang="ts">
  /** A button in the header that pins its column. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnPinMenu from "../filters/table-column-pin-menu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue } = $props()

  const header = useColumnHeader()
</script>

<TableColumnPinMenu {...props} column={header.column} />
