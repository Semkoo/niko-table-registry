<script lang="ts">
  /** A button in the header that opens a calendar to filter the column. */
  import TableColumnDateFilterMenu from "../filters/table-column-date-filter-menu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import type { DateFilterProps } from "../types.js"

  let props: DateFilterProps = $props()

  const header = useColumnHeader()
</script>

<TableColumnDateFilterMenu {...props} column={header.column} />
