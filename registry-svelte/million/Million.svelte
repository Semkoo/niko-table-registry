<script lang="ts">
  /**
   * 1,000,000 rows, far taller than a browser lets an element be: the page of
   * `scripts/test-svelte-scaled-scroll.mjs`. `?measured` measures the rows,
   * from a wrong estimate, and `?uneven` makes some taller. `?small` has 1,000 of
   * them. `?few` has 3, on a page that is taller than the window.
   */
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import MillionButtons from "./MillionButtons.svelte"

  type Person = { id: number; name: string; age: number }

  const search = new URLSearchParams(location.search)
  const isMeasured = search.has("measured")
  const isUneven = search.has("uneven")
  const isFew = search.has("few")
  const count = isFew ? 3 : search.has("small") ? 1000 : 1_000_000
  const all = Array.from({ length: count }, (_, i): Person => ({
    id: i + 1,
    name: `Person ${i + 1}`,
    age: 20 + ((i * 7) % 50),
  }))
  const columns: DataTableColumns<Person> = [
    { id: "select", size: 120 },
    { accessorKey: "name" },
    { accessorKey: "age" },
  ]

  let data = $state.raw(all)
  // A filter of the page's own. The test sets and clears it.
  Object.assign(window, {
    filter: (isOn: boolean) => {
      data = isOn ? all.filter(({ id }) => id % 2) : all
    },
  })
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
    <Button
      type="button"
      variant="outline"
      size="xs"
      aria-label={`Open row ${row.original.id}`}
      onclick={() => row.toggleExpanded()}
    >
      open
    </Button>
  {/snippet}
  {#snippet expandedRow({ row })}
    <p class="p-4">About {row.original.name}</p>
  {/snippet}
  <MillionButtons />
  <DataTable height={500}>
    <DataTableHeader />
    <DataTableVirtualizedBody
      estimateSize={isMeasured ? 34 : 37}
      fixedRowHeight={!isMeasured}
      rowClass={({ id }: Person) =>
        `${isUneven && id % 3 ? "h-[75px]" : "h-[37px]"} [&>td]:py-0`}
    >
      <DataTableRowContextMenuSlot>
        <RowMenuItem>Edit</RowMenuItem>
      </DataTableRowContextMenuSlot>
    </DataTableVirtualizedBody>
  </DataTable>
</DataTableRoot>
{#if isFew}<div class="h-[2000px]"></div>{/if}
