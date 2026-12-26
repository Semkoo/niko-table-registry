<script lang="ts">
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import { captured, type Person } from "../helpers"

  captured.context = useDataTable<Person>()
  captured.table = captured.context.table
</script>
