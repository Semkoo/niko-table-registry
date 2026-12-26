<script lang="ts">
  import GridSave from "./grid-save.svelte"
  import GridStateCard from "./grid-basic-state/grid-state-card.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so everything starts over. -->
{#key version}
  <GridSave>
    {#snippet children({ grid, changes })}
      <GridStateCard
        {grid}
        more={{
          "Is Dirty": changes.isDirty,
          "Dirty Row Ids": [...changes.dirtyRowIds],
          "Failed Row Ids": [...changes.failedRowIds],
        }}
        onReset={() => version++}
      />
    {/snippet}
  </GridSave>
{/key}
