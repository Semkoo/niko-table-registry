<script lang="ts">
  import DataTableAsideClose from "#lib/components/niko-table/components/data-table-aside-close.svelte"
  import DataTableAsideContent from "#lib/components/niko-table/components/data-table-aside-content.svelte"
  import DataTableAsideDescription from "#lib/components/niko-table/components/data-table-aside-description.svelte"
  import DataTableAsideHeader from "#lib/components/niko-table/components/data-table-aside-header.svelte"
  import DataTableAsideTitle from "#lib/components/niko-table/components/data-table-aside-title.svelte"
</script>

<DataTableAsideContent width="w-80" class="p-4" sticky aria-label="Details">
  <DataTableAsideHeader>
    <DataTableAsideTitle>Details</DataTableAsideTitle>
    <DataTableAsideDescription>One row</DataTableAsideDescription>
    <DataTableAsideClose />
  </DataTableAsideHeader>
</DataTableAsideContent>
