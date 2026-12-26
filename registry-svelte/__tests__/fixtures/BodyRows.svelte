<script lang="ts">
  /** The other rows a body can hold. */
  import type { ComponentProps } from "svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableLoading from "#lib/components/niko-table/core/data-table-loading.svelte"
  import DataTableLoadingMore from "#lib/components/niko-table/core/data-table-loading-more.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/data-table-skeleton.svelte"
  import type { Person } from "../helpers"

  let {
    root,
    more = false,
    withLoading = false,
  }: {
    root: ComponentProps<typeof DataTableRoot<Person>>
    more?: boolean
    withLoading?: boolean
  } = $props()
</script>

<DataTableRoot {...root}>
  <DataTable>
    <DataTableBody>
      {#if withLoading}
        <DataTableLoading />
        <DataTableLoading>Hold on</DataTableLoading>
      {:else}
        <DataTableSkeleton rows={2} />
      {/if}
      <DataTableEmptyBody>
        <DataTableEmptyMessage>Nothing yet</DataTableEmptyMessage>
        <DataTableEmptyFilteredMessage>
          No matches
        </DataTableEmptyFilteredMessage>
      </DataTableEmptyBody>
      <DataTableLoadingMore isFetching={more} />
    </DataTableBody>
  </DataTable>
</DataTableRoot>
