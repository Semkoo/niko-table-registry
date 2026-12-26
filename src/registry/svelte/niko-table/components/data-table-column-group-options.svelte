<script lang="ts">
  /** The "Group by" choice, for `DataTableColumnActions`. */
  import type { ClassValue } from "svelte/elements"
  import TableColumnGroupOptions from "../filters/table-column-group-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue; withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnGroupOptions {...props} column={header.column} />
