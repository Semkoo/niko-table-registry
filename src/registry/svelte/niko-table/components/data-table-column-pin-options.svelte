<script lang="ts">
  /** The pin choices, for `DataTableColumnActions`. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnPinOptions from "../filters/table-column-pin-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue; withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnPinOptions {...props} column={header.column} />
