<script lang="ts">
  import type { ComponentProps } from "svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { Person } from "../helpers"
  import Capture from "./Capture.svelte"
  import RulesProbe from "./RulesProbe.svelte"

  let {
    root,
    filters = $bindable(),
    onRules,
  }: {
    root: ComponentProps<typeof DataTableRoot<Person>>
  } & ComponentProps<typeof RulesProbe> = $props()
</script>

<DataTableRoot {...root}>
  <Capture />
  <RulesProbe bind:filters {onRules} />
</DataTableRoot>
