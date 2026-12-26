<script lang="ts">
  /** A button in the header that hides its column. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnHideMenu from "../filters/table-column-hide-menu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue } = $props()

  const header = useColumnHeader()
</script>

<TableColumnHideMenu {...props} column={header.column} />
