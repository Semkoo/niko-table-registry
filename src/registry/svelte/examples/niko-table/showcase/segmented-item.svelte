<script lang="ts">
  import type { Snippet } from "svelte"
  import { getSegmented } from "./segmented.js"

  let { value, children }: { value: string; children: Snippet } = $props()

  const picked = getSegmented()
</script>

<button
  type="button"
  aria-pressed={picked.value === value}
  onclick={() => (picked.value = value)}
>
  {@render children()}
</button>
