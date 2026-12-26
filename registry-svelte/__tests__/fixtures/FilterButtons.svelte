<script lang="ts">
  /** The two filter buttons, as they come and with a look of your own. */
  import TableColumnFilterTrigger from "#lib/components/niko-table/filters/table-column-filter-trigger.svelte"
  import TableFilterButton from "#lib/components/niko-table/filters/table-filter-button.svelte"
  import type {
    ButtonSize,
    ButtonVariant,
  } from "#lib/components/ui/button/index.js"
  import { captured, columns, people } from "../helpers"
  import Capture from "./Capture.svelte"
  import Table from "./Table.svelte"

  let { variant, size }: { variant?: ButtonVariant; size?: ButtonSize } =
    $props()
</script>

<Table root={{ data: people(1), columns }}>
  <Capture />
  {#each captured.table.getAllLeafColumns().slice(0, 1) as column (column.id)}
    <TableColumnFilterTrigger {column} {variant} {size} data-testid="column" />
  {/each}
  <TableFilterButton
    title="Name"
    isActive={false}
    onClear={() => {}}
    {variant}
    {size}
    data-testid="toolbar"
  />
</Table>
