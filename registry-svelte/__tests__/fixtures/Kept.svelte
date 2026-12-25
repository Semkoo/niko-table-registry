<script lang="ts">
  /** What `useRowVirtualizer` says to draw, for a body that keeps a row. */
  import {
    useRowVirtualizer,
    type RowVirtualizerOptions,
  } from "#lib/components/niko-table/lib/use-row-virtualizer.svelte.js"

  let { options }: { options: RowVirtualizerOptions } = $props()

  const virtual = useRowVirtualizer(
    () => null,
    () => options,
  )
</script>

<output>{JSON.stringify(virtual.rows)}</output>
