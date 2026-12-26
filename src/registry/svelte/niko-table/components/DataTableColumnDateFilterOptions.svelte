<script lang="ts">
  /** A calendar to filter the column, for `DataTableColumnActions`. */
  import TableColumnDateFilterOptions from "../filters/TableColumnDateFilterOptions.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import type { DateFilterProps } from "../types.js"

  let props: DateFilterProps & { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnDateFilterOptions {...props} column={header.column} />
