<script lang="ts">
  import DataTableAside from "#lib/components/niko-table/components/data-table-aside.svelte"
  import DataTableAsideTrigger from "#lib/components/niko-table/components/data-table-aside-trigger.svelte"
  import AsidePanel from "./AsidePanel.svelte"

  let { open = false, side }: { open?: boolean; side?: "left" | "right" } =
    $props()
</script>

<DataTableAside {open} {side}>
  <DataTableAsideTrigger>Show</DataTableAsideTrigger>
  <AsidePanel />
</DataTableAside>
