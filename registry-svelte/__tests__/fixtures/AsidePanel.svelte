<script lang="ts">
  import DataTableAsideClose from "#lib/components/niko-table/components/DataTableAsideClose.svelte"
  import DataTableAsideContent from "#lib/components/niko-table/components/DataTableAsideContent.svelte"
  import DataTableAsideDescription from "#lib/components/niko-table/components/DataTableAsideDescription.svelte"
  import DataTableAsideHeader from "#lib/components/niko-table/components/DataTableAsideHeader.svelte"
  import DataTableAsideTitle from "#lib/components/niko-table/components/DataTableAsideTitle.svelte"
</script>

<DataTableAsideContent width="w-80" class="p-4" sticky aria-label="Details">
  <DataTableAsideHeader>
    <DataTableAsideTitle>Details</DataTableAsideTitle>
    <DataTableAsideDescription>One row</DataTableAsideDescription>
    <DataTableAsideClose />
  </DataTableAsideHeader>
</DataTableAsideContent>
