<script lang="ts">
  /** A button in the header that opens a slider for the column's range. */
  import TableColumnSliderFilterMenu from "../filters/TableColumnSliderFilterMenu.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"
  import type { SliderFilterProps } from "../types.js"

  let props: SliderFilterProps = $props()

  const header = useColumnHeader()
</script>

<TableColumnSliderFilterMenu {...props} column={header.column} />
