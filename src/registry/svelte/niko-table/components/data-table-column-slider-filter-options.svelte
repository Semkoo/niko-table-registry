<script lang="ts">
  /** A slider for the column's range, for `DataTableColumnActions`. */
  import TableColumnSliderFilterOptions from "../filters/table-column-slider-filter-options.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import type { SliderFilterProps } from "../types.js"

  let props: SliderFilterProps & { withSeparator?: boolean } = $props()

  const header = useColumnHeader()
</script>

<TableColumnSliderFilterOptions {...props} column={header.column} />
