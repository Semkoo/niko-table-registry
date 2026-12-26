<script lang="ts" module>
  export type Swatch = { name: string; hex: string }
</script>

<script lang="ts">
  /** A cell of your own: a colour, picked from a palette. */
  import GridCellDisplay from "#lib/components/niko-table/grid/cells/grid-cell-display.svelte"
  import { useGridCell } from "#lib/components/niko-table/grid/hooks/use-grid-cell.js"
  import SwatchEditor from "./swatch-editor.svelte"

  let { palette }: { palette: Swatch[] } = $props()

  const grid = useGridCell()
  const picked = $derived(palette.find(({ name }) => name === grid.cell.value))
</script>

{#if grid.isEditing}
  <!-- The popover is only there while this one cell is open. -->
  <SwatchEditor {palette} {picked} />
{:else}
  <GridCellDisplay>
    {#if picked}
      <span class="flex items-center gap-2">
        <span
          class="size-3 shrink-0 rounded-full border"
          style:background-color={picked.hex}
        ></span>
        {picked.name}
      </span>
    {:else}
      <span class="text-muted-foreground">
        {grid.cell.raw || "Pick a color"}
      </span>
    {/if}
  </GridCellDisplay>
{/if}
