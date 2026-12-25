<script lang="ts">
  /** The "Group by" choice, for `DataTableColumnActions`. */
  import TableColumnGroupOptions from "../filters/TableColumnGroupOptions.svelte"
  import { useColumnHeader } from "../lib/use-column-header.svelte.js"

  let props: { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnGroupOptions {...props} column={header.column} />
