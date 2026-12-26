<script lang="ts">
  /** A button in the header that groups the rows by its column. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnGroupMenu from "../filters/TableColumnGroupMenu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue } = $props()

  const header = useColumnHeader()
</script>

<TableColumnGroupMenu {...props} column={header.column} />
