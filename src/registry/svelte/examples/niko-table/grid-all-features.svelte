<script lang="ts">
  import SchedulesGrid from "./grid-all-features/SchedulesGrid.svelte"

  let version = $state(0)
</script>

<!-- With another key it is another grid, so "Reset" starts everything over. -->
{#key version}
  <SchedulesGrid onReset={() => version++} />
{/key}
