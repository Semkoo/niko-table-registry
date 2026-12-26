<script lang="ts">
  import { useDataTableGroupRow } from "#lib/components/niko-table/hooks/grouped-rows.svelte.js"

  const group = useDataTableGroupRow()
</script>

<td colspan="3">{group.groupLabel}/{group.count}/{group.isExpanded}</td>
