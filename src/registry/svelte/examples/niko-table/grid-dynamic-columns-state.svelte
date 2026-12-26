<script lang="ts">
  import GridDynamicColumns from "./grid-dynamic-columns.svelte"
  import GridStateCard from "./grid-basic-state/grid-state-card.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so everything starts over. -->
{#key version}
  <GridDynamicColumns>
    {#snippet children({ grid, columns })}
      <GridStateCard
        {grid}
        more={{
          "Column Count": columns.columnIds.length,
          "Column Ids": columns.columnIds,
          Columns: columns.columns,
        }}
        onReset={() => version++}
      />
    {/snippet}
  </GridDynamicColumns>
{/key}
