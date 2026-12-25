<script lang="ts">
  import GridBasic from "./grid-basic.svelte"
  import GridStateCard from "./grid-basic-state/GridStateCard.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so everything starts over. -->
{#key version}
  <GridBasic>
    {#snippet children({ grid })}
      <GridStateCard {grid} onReset={() => version++} />
    {/snippet}
  </GridBasic>
{/key}
