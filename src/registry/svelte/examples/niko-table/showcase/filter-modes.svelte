<script lang="ts">
  /** The switch between the three filter styles, for both demos. */
  import Segmented from "./segmented.svelte"
  import SegmentedItem from "./segmented-item.svelte"
  import type { FilterMode } from "./segmented.js"

  let { mode = $bindable() }: { mode: FilterMode } = $props()
</script>

<Segmented bind:value={mode} label="Filters">
  <SegmentedItem value="faceted">Faceted</SegmentedItem>
  <SegmentedItem value="menu">Menu</SegmentedItem>
  <SegmentedItem value="inline">Inline</SegmentedItem>
</Segmented>
