<script lang="ts">
  import { columns, people, type Person } from "../helpers"
  import Table from "./Table.svelte"
  import Toggles from "./Toggles.svelte"

  let { onRowSelection }: { onRowSelection: (rows: Person[]) => void } =
    $props()
</script>

<Table
  root={{
    data: people(5),
    columns,
    onRowSelection,
    enableRowSelection: row => row.id !== "p2",
  }}
  needs={{ enableRowSelection: true, enableSorting: true }}
>
  <Toggles />
</Table>
