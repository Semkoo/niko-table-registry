<script lang="ts">
  import { useDataTable } from "#lib/components/niko-table/lib/use-data-table.svelte.js"
  import { captured, type Person } from "../helpers"

  captured.table = useDataTable<Person>().table
</script>
