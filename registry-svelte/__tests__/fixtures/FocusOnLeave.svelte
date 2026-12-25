<script lang="ts">
  /** A panel that hands the focus on when it closes. */
  import { onDestroy, untrack } from "svelte"

  let { to }: { to: HTMLElement } = $props()
  const target = untrack(() => to)
  onDestroy(() => target.focus())
</script>
