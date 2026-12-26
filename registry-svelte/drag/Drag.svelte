<script lang="ts">
  /**
   * What a page may have next to dragging, for `scripts/test-svelte-drag.mjs`:
   * controls of every kind in headers to drag, and rows that go away.
   * `?rows` drags rows, `?long` in a virtual table and `?box` in a plain one that
   * scrolls. `?count` says how many. `?wide` has more columns than fit.
   * `?list` has a list to drag instead, and `?scroll` puts it in a box that scrolls.
   */
  import DataTableColumnFacetedFilterMenu from "#lib/components/niko-table/components/data-table-column-faceted-filter-menu.svelte"
  import DataTableColumnDndProvider from "#lib/components/niko-table/components/data-table-column-dnd-provider.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableRowDndProvider from "#lib/components/niko-table/components/data-table-row-dnd-provider.svelte"
  import DataTableRowDragHandle from "#lib/components/niko-table/components/data-table-row-drag-handle.svelte"
  import DataTableViewDndMenu from "#lib/components/niko-table/components/data-table-view-dnd-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import TableDndList from "#lib/components/niko-table/filters/table-dnd-list.svelte"
  import TableDndListHandle from "#lib/components/niko-table/filters/table-dnd-list-handle.svelte"
  import TableDndListItem from "#lib/components/niko-table/filters/table-dnd-list-item.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Checkbox } from "#lib/components/ui/checkbox/index.js"

  type Person = { id: string; name: string; city: string; age: number }

  const search = new URLSearchParams(location.search)
  const isLong = search.has("long")
  const isBox = search.has("box")
  const hasRows = search.has("rows") || isLong || isBox
  const count = Number(search.get("count") ?? (isLong || isBox ? 500 : 5))
  const all = Array.from({ length: count }, (_, i): Person => ({
    id: `${i + 1}`,
    name: `Person ${i + 1}`,
    city: i % 2 ? "Oslo" : "Rome",
    age: 30 + i,
  }))
  const allColumns: DataTableColumns<Person> = [
    { id: "select", size: 100 },
    { accessorKey: "name", size: 200 },
    { accessorKey: "city", size: 200 },
    { accessorKey: "age", size: 200 },
    ...Array.from({ length: search.has("wide") ? 30 : 0 }, (_, i) => ({
      id: `extra-${i}`,
      header: `Extra ${i}`,
      size: 120,
    })),
  ]

  let data = $state.raw(all)
  let columns = $state.raw(allColumns)
  let columnOrder = $state<string[]>([])
  let clicks = $state(0)

  // The test takes a row or a column away while it is dragged.
  Object.assign(window, {
    without: (id: string) => {
      data = data.filter(row => row.id !== id)
      columns = columns.filter(
        column => !("accessorKey" in column) || column.accessorKey !== id,
      )
    },
    reset: () => {
      data = all
      columns = allColumns
    },
    // The same ones in new arrays, as when a page loads its data again.
    reload: () => {
      data = [...data]
      columns = columns.map(column => ({ ...column }))
    },
    order: () => [...columnOrder],
  })
</script>

{#snippet table()}
  <DataTable height={isLong || isBox ? 300 : undefined}>
    <DataTableHeader />
    {#if isLong}<DataTableVirtualizedBody estimateSize={49} />
    {:else}<DataTableBody />{/if}
  </DataTable>
{/snippet}

<input aria-label="Outside" />
<output>{clicks}</output>
{#if search.has("list")}
  <div
    data-scroll
    class={search.has("scroll") ? "h-40 overflow-auto" : undefined}
  >
    <TableDndList bind:items={data}>
      {#snippet children({ items })}
        {#each items as item, index (item.id)}
          <TableDndListItem rowId={item.id} {index} class="flex h-10">
            {item.name}
            <TableDndListHandle aria-label="Move {item.id}">
              =
            </TableDndListHandle>
          </TableDndListItem>
        {/each}
      {/snippet}
    </TableDndList>
  </div>
{/if}
<DataTableRoot {data} {columns} bind:columnOrder enableRowSelection>
  {#snippet selectHeader({ table })}
    <Checkbox
      aria-label="Select all"
      bind:checked={
        () => table.getIsAllRowsSelected(),
        checked => table.toggleAllRowsSelected(checked)
      }
    />
  {/snippet}
  {#snippet selectCell()}
    {#if hasRows}<DataTableRowDragHandle />{/if}
  {/snippet}
  {#snippet nameHeader()}
    <button type="button" onclick={() => clicks++}>Plain</button>
  {/snippet}
  {#snippet cityHeader()}
    <DataTableColumnHeader>
      <DataTableColumnFacetedFilterMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet ageHeader()}
    <input aria-label="Age" value="some text to select" class="w-32" />
  {/snippet}
  <DataTableColumnResize />
  <DataTableViewDndMenu />
  {#if hasRows}
    <DataTableRowDndProvider bind:data>
      {@render table()}
    </DataTableRowDndProvider>
  {:else}
    <DataTableColumnDndProvider>{@render table()}</DataTableColumnDndProvider>
  {/if}
</DataTableRoot>
<!-- A page to scroll. -->
<div class="h-[2000px]"></div>
