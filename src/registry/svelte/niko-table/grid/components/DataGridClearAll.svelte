<script lang="ts">
  /** Replaces every row by a blank one. One can undo it. */
  import type { ClassValue } from "svelte/elements"
  import X from "@lucide/svelte/icons/x"
  import { Button } from "#lib/components/ui/button/index.js"
  import { useDataGridContext } from "../hooks/use-data-grid-context.js"

  let { class: className }: { class?: ClassValue } = $props()

  const { grid } = useDataGridContext()
</script>

<Button
  type="button"
  variant="outline"
  class={className}
  onclick={() => grid.clearAll()}
>
  <X />
  Clear all
</Button>
