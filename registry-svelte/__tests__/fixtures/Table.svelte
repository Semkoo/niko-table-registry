<script lang="ts">
  /** A table with markers for the features it needs. */
  import type { ComponentProps, Snippet } from "svelte"
  import type { FeatureRequirements } from "#lib/components/niko-table/config/feature-detection.js"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableBody from "#lib/components/niko-table/core/DataTableBody.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import Marker from "./Marker.svelte"

  let {
    root,
    box = {},
    body = {},
    needs,
    children,
  }: {
    root: ComponentProps<typeof DataTableRoot<Person>>
    box?: ComponentProps<typeof DataTable>
    body?: ComponentProps<typeof DataTableBody<Person>>
    needs?: FeatureRequirements
    children?: Snippet
  } = $props()
</script>

<DataTableRoot {...root}>
  <Capture />
  <DataTable {...box}>
    <DataTableHeader />
    <DataTableBody {...body} />
  </DataTable>
  <!-- After the body, the hard side: the rows are drawn before it is known. -->
  {#if needs}<Marker {needs} />{/if}
  {@render children?.()}
</DataTableRoot>
