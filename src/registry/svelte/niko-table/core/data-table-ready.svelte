<script lang="ts">
  /** The last thing in the root: when this is set up, every piece has been. */
  let { onReady }: { onReady: () => void } = $props()

  // svelte-ignore state_referenced_locally
  onReady()
</script>
