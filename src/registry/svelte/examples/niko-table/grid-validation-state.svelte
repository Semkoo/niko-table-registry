<script lang="ts">
  import GridValidation from "./grid-validation.svelte"
  import GridStateCard from "./grid-basic-state/grid-state-card.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so everything starts over. -->
{#key version}
  <GridValidation>
    {#snippet children({ grid, invalidCount })}
      <GridStateCard
        {grid}
        more={{ "Invalid Rows": invalidCount }}
        onReset={() => version++}
      />
    {/snippet}
  </GridValidation>
{/key}
