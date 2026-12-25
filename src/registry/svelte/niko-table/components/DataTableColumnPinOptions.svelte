<script lang="ts">
  /** The pin choices, for `DataTableColumnActions`. */
  import TableColumnPinOptions from "../filters/TableColumnPinOptions.svelte"
  import { useColumnHeader } from "../lib/use-column-header.svelte.js"

  let props: { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnPinOptions {...props} column={header.column} />
