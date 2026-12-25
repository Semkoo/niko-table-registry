<script lang="ts">
  /** One table with pages, and one without. */
  import { columns, type Person } from "../helpers"
  import Table from "./Table.svelte"

  let { data }: { data: Person[] } = $props()
</script>

<div id="paged">
  <Table root={{ data, columns }} needs={{ enablePagination: true }} />
</div>
<div id="all"><Table root={{ data, columns }} /></div>
