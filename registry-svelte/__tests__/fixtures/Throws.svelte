<script lang="ts">
  /** A boundary around errors that come after it is drawn. */
  import DataTableErrorBoundary from "#lib/components/niko-table/core/data-table-error-boundary.svelte"
  import ThrowsInside from "./ThrowsInside.svelte"

  let {
    save,
    onError,
  }: { save: () => Promise<void>; onError: (error: Error) => void } = $props()
</script>

<DataTableErrorBoundary {onError}>
  <ThrowsInside {save} />
</DataTableErrorBoundary>
