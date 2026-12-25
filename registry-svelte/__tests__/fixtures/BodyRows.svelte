<script lang="ts">
  /** The other rows a body can hold. */
  import type { ComponentProps } from "svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/DataTableEmptyFilteredMessage.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/DataTableEmptyMessage.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/DataTableEmptyBody.svelte"
  import DataTableLoading from "#lib/components/niko-table/core/DataTableLoading.svelte"
  import DataTableLoadingMore from "#lib/components/niko-table/core/DataTableLoadingMore.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableSkeleton from "#lib/components/niko-table/core/DataTableSkeleton.svelte"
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
