<script lang="ts">
  /** One line of the details panel: a label, and its value inside. */
  import type { Snippet } from "svelte"

  let { label, children }: { label: string; children: Snippet } = $props()
</script>

<div class="flex items-center justify-between gap-4 py-2 text-sm">
  <dt class="text-muted-foreground">{label}</dt>
  <dd class="min-w-0 text-right">{@render children()}</dd>
</div>
