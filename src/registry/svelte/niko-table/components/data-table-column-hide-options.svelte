<script lang="ts">
  /** The "Hide Column" choice, for `DataTableColumnActions`. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnHideOptions from "../filters/table-column-hide-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue; withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnHideOptions {...props} column={header.column} />
