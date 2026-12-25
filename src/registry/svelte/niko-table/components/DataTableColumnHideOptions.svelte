<script lang="ts">
  /** The "Hide Column" choice, for `DataTableColumnActions`. */
  import TableColumnHideOptions from "../filters/TableColumnHideOptions.svelte"
  import { useColumnHeader } from "../lib/use-column-header.svelte.js"

  let props: { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnHideOptions {...props} column={header.column} />
