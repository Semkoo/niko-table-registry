<script lang="ts">
  /**
   * 1,000,000 rows, far taller than a browser lets an element be: the page of
   * `scripts/test-svelte-scaled-scroll.mjs`. `?measured` measures the rows.
   */
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/DataTableRowContextMenuSlot.svelte"
  import RowMenuItem from "#lib/components/niko-table/components/RowMenuItem.svelte"
  import DataTable from "#lib/components/niko-table/core/DataTable.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/DataTableHeader.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/DataTableRoot.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/DataTableVirtualizedBody.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import MillionButtons from "./MillionButtons.svelte"

  type Person = { id: number; name: string; age: number }

  const data = Array.from({ length: 1_000_000 }, (_, i): Person => ({
    id: i + 1,
    name: `Person ${i + 1}`,
    age: 20 + ((i * 7) % 50),
  }))
  const columns: DataTableColumns<Person> = [
    { id: "select", size: 60 },
    { accessorKey: "name" },
    { accessorKey: "age" },
  ]
  const isMeasured = new URLSearchParams(location.search).has("measured")
</script>

<DataTableRoot {data} {columns} enableRowSelection>
  {#snippet selectCell({ row })}
    <Button
      type="button"
      variant="outline"
      size="xs"
      aria-label={`Select row ${row.original.id}`}
      aria-pressed={row.getIsSelected()}
      onclick={() => row.toggleSelected()}
    >
      {row.getIsSelected() ? "on" : "off"}
    </Button>
  {/snippet}
  {#snippet expandedRow({ row })}
    <p class="p-4">About {row.original.name}</p>
  {/snippet}
  <MillionButtons />
  <DataTable height={500}>
    <DataTableHeader />
    <DataTableVirtualizedBody
      estimateSize={37}
      fixedRowHeight={!isMeasured}
      rowClass={() => "h-[37px] [&>td]:py-0"}
    >
      <DataTableRowContextMenuSlot>
        <RowMenuItem>Edit</RowMenuItem>
      </DataTableRowContextMenuSlot>
    </DataTableVirtualizedBody>
  </DataTable>
</DataTableRoot>
