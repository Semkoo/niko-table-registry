<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableSelectionBar from "#lib/components/niko-table/components/DataTableSelectionBar.svelte"

  let { bar }: { bar: ComponentProps<typeof DataTableSelectionBar> } = $props()
</script>

<DataTableSelectionBar {...bar}>
  <button type="button">Delete</button>
</DataTableSelectionBar>
