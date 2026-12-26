<script lang="ts">
  import GridCellTypes from "./grid-cell-types.svelte"
  import GridStateCard from "./grid-basic-state/grid-state-card.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so everything starts over. -->
{#key version}
  <GridCellTypes>
    {#snippet children({ grid })}
      <GridStateCard {grid} onReset={() => version++} />
    {/snippet}
  </GridCellTypes>
{/key}
