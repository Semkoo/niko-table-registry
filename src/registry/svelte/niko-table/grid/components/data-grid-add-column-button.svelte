<script lang="ts">
  /**
   * Adds a column at the end and asks for its name. Needs `DataGridColumns`. Nest
   * your own text to replace "Add column".
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import Columns3 from "@lucide/svelte/icons/columns-3"
  import { Button } from "#lib/components/ui/button/index.js"
  import { useDataGridColumns } from "../hooks/use-data-grid-columns.js"

  let {
    class: className,
    children,
  }: { class?: ClassValue; children?: Snippet } = $props()

  const context = useDataGridColumns()
</script>

<Button
  type="button"
  variant="outline"
  class={className}
  onclick={() => (context.renameTarget = context.columns.addColumn().id)}
>
  <Columns3 />
  {#if children}{@render children()}{:else}Add column{/if}
</Button>
