<script lang="ts">
  /** Stands in for a piece that needs a feature, like the pagination bar. */
  import type { FeatureRequirements } from "#lib/components/niko-table/config/feature-detection.js"
  import { useTableFeature } from "#lib/components/niko-table/hooks/use-table-feature.svelte.js"

  let { needs }: { needs: FeatureRequirements } = $props()

  // svelte-ignore state_referenced_locally
  useTableFeature(needs)
</script>
