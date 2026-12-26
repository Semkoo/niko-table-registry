<script lang="ts">
  /** A piece that wrongly counts on `isReady`. */
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"

  if (!useDataTable().isReady) throw new Error("not ready")
</script>
