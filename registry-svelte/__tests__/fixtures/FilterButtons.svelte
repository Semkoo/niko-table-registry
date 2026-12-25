<script lang="ts">
  /** The two filter buttons, as they come and with a look of your own. */
  import TableColumnFilterTrigger from "#lib/components/niko-table/filters/TableColumnFilterTrigger.svelte"
  import TableFilterButton from "#lib/components/niko-table/filters/TableFilterButton.svelte"
  import type { ButtonVariant } from "#lib/components/ui/button/index.js"
  import { captured, columns, people } from "../helpers"
  import Capture from "./Capture.svelte"
  import Table from "./Table.svelte"

  let { variant }: { variant?: ButtonVariant } = $props()
</script>

<Table root={{ data: people(1), columns }}>
  <Capture />
  {#each captured.table.getAllLeafColumns().slice(0, 1) as column (column.id)}
    <TableColumnFilterTrigger {column} {variant} data-testid="column" />
  {/each}
  <TableFilterButton
    title="Name"
    isActive={false}
    onClear={() => {}}
    {variant}
    data-testid="toolbar"
  />
</Table>
