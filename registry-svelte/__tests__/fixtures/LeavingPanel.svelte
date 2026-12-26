<script lang="ts">
  /** A panel that moves the focus when it closes. */
  import { onDestroy, untrack } from "svelte"

  let { onLeave }: { onLeave: () => void } = $props()
  const leave = untrack(() => onLeave)
  onDestroy(() => leave())
</script>
