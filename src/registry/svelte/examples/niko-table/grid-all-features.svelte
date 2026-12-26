<script lang="ts">
  import SchedulesGrid from "./grid-all-features/schedules-grid.svelte"
  import TableStateCard from "./grid-all-features/table-state-card.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so "Reset" starts everything over. -->
{#key version}
  <SchedulesGrid>
    {#snippet children({ grid, columnCount })}
      <!-- Only to look at: what the grid holds. Not needed. -->
      <TableStateCard {grid} {columnCount} onReset={() => version++} />
    {/snippet}
  </SchedulesGrid>
{/key}
