<script lang="ts" module>
  export type Staff = {
    id: string
    dept: string
    name: string
    secret: string
    children?: Staff[]
  }
</script>

<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableExportButton from "#lib/components/niko-table/components/data-table-export-button.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import Marker from "./Marker.svelte"

  let {
    root,
    button = {},
    text,
  }: {
    root: ComponentProps<typeof DataTableRoot<Staff>>
    button?: ComponentProps<typeof DataTableExportButton>
    text?: string
  } = $props()
</script>

<DataTableRoot {...root}>
  {#if text}
    <DataTableExportButton {...button}>{text}</DataTableExportButton>
  {:else}
    <DataTableExportButton {...button} />
  {/if}
  <Marker needs={{ enableSorting: true, enablePagination: true }} />
</DataTableRoot>
