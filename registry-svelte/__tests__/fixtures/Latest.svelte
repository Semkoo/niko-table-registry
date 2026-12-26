<script lang="ts">
  /** Hands `useLatest` to the test. */
  import { useLatest } from "../../../src/registry/svelte/examples/niko-table/shared/use-latest.svelte"

  let {
    input,
    load,
    onState,
  }: {
    input: string
    load: (input: string, signal: AbortSignal) => Promise<string>
    onState: (state: ReturnType<typeof useLatest<string, string>>) => void
  } = $props()

  const state = useLatest(
    () => input,
    (value, signal) => load(value, signal),
  )
  // svelte-ignore state_referenced_locally
  onState(state)
</script>
