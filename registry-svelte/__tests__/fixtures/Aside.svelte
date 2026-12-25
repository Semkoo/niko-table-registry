<script lang="ts">
  import DataTableAside from "#lib/components/niko-table/components/DataTableAside.svelte"
  import DataTableAsideTrigger from "#lib/components/niko-table/components/DataTableAsideTrigger.svelte"
  import AsidePanel from "./AsidePanel.svelte"

  let { open = false, side }: { open?: boolean; side?: "left" | "right" } =
    $props()
</script>

<DataTableAside {open} {side}>
  <DataTableAsideTrigger>Show</DataTableAsideTrigger>
  <AsidePanel />
</DataTableAside>
