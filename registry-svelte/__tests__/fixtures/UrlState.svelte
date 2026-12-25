<script lang="ts">
  /** Hands the state in the address to the test. */
  import { columnIds } from "../../../src/registry/svelte/examples/niko-table/shared/products"
  import { useUrlQuery } from "../../../src/registry/svelte/examples/niko-table/shared/use-url-query.svelte"
  import { useUrlTableState } from "../../../src/registry/svelte/examples/niko-table/shared/use-url-table-state.svelte"

  let {
    mode,
    prefix,
    setLater,
    onState,
  }: {
    mode?: "push" | "replace"
    prefix?: string
    /** Runs in an effect of the page's own. */
    setLater?: (state: ReturnType<typeof useUrlTableState>) => void
    onState: (state: ReturnType<typeof useUrlTableState>) => void
  } = $props()

  // svelte-ignore state_referenced_locally
  const state = useUrlTableState(useUrlQuery(mode), columnIds, prefix)
  // svelte-ignore state_referenced_locally
  onState(state)
  $effect(() => setLater?.(state))
</script>
