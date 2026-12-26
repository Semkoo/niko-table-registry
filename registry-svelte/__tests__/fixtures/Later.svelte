<script lang="ts">
  import { columns, type Person } from "../helpers"
  import Marker from "./Marker.svelte"
  import Table from "./Table.svelte"

  let { data, show }: { data: Person[]; show: boolean } = $props()
</script>

<Table root={{ data, columns }}>
  {#if show}<Marker needs={{ enablePagination: true }} />{/if}
</Table>
