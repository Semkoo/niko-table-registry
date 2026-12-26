<script lang="ts">
  /** Says that one can paste a spreadsheet. */
  import type { ClassValue } from "svelte/elements"
  import { cn } from "#lib/utils.js"

  let { class: className }: { class?: ClassValue } = $props()
</script>

<span class={cn("text-sm text-muted-foreground", className)}>
  Paste a spreadsheet (Ctrl/Cmd+V) to fill rows
</span>
