<script lang="ts" generics="T extends string">
  /**
   * A labelled switch in the look of this site (`.nt-switch`). Nest one
   * `SegmentedItem` per choice.
   */
  import type { Snippet } from "svelte"
  import { setSegmented } from "./segmented.js"

  let {
    label,
    value = $bindable(),
    children,
  }: { label: string; value: T; children: Snippet } = $props()

  setSegmented({
    get value() {
      return value
    },
    set value(picked) {
      value = picked as T
    },
  })
</script>

<div class="flex items-center gap-2">
  <span class="w-12 text-sm text-muted-foreground">{label}</span>
  <div class="nt-switch" role="group" aria-label={label}>
    {@render children()}
  </div>
</div>
