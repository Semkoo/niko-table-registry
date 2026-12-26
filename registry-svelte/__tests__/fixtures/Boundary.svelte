<script lang="ts">
  import DataTableErrorBoundary from "#lib/components/niko-table/core/data-table-error-boundary.svelte"
  import Bomb from "./Bomb.svelte"

  let {
    isBroken,
    onError,
    withOwnMessage = false,
  }: {
    isBroken: () => boolean
    onError?: (error: Error) => void
    withOwnMessage?: boolean
  } = $props()
</script>

{#if withOwnMessage}
  <DataTableErrorBoundary {onError}>
    {#snippet fallback({ error, reset })}
      <button type="button" onclick={reset}>Mine: {error.message}</button>
    {/snippet}
    <Bomb {isBroken} />
  </DataTableErrorBoundary>
{:else}
  <DataTableErrorBoundary {onError}><Bomb {isBroken} /></DataTableErrorBoundary>
{/if}
