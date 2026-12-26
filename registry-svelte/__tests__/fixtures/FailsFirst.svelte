<script lang="ts">
  import { columns, people } from "../helpers"
  import NeedsRows from "./NeedsRows.svelte"
  import Table from "./Table.svelte"
</script>

<Table root={{ data: people(3), columns }}><NeedsRows /></Table>
