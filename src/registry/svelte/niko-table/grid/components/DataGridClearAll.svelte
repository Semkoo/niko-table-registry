<script lang="ts">
  /** Replaces every row by a blank one. One can undo it. */
  import X from "@lucide/svelte/icons/x"
  import { Button } from "#lib/components/ui/button/index.js"
  import { useDataGridContext } from "../lib/use-data-grid-context.js"

  const { grid } = useDataGridContext()
</script>

<Button type="button" variant="outline" onclick={() => grid.clearAll()}>
  <X />
  Clear all
</Button>
