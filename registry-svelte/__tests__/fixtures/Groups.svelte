<script lang="ts">
  /** Sales by region, with one of the ways to draw a group. */
  import type { ExpandedState, GroupingState } from "@tanstack/svelte-table"
  import DataTableGroupedRows from "#lib/components/niko-table/components/data-table-grouped-rows.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { box } from "../state.svelte"
  import MyGroup from "./MyGroup.svelte"

  type Sale = { id: string; region: string; city: string; total: number }

  const regions = box<GroupingState>(["region"])
  const closed = box<ExpandedState>({})
  let {
    draw = "row",
    grouping = regions,
    expanded = closed,
    onRowClick,
  }: {
    /** The built-in row, a snippet, a component, or none: in the cells. */
    draw?: "row" | "snippet" | "component" | "cells"
    grouping?: { value: GroupingState }
    expanded?: { value: ExpandedState }
    onRowClick?: (sale: Sale) => void
  } = $props()

  const data: Sale[] = [
    { id: "1", region: "EU", city: "Paris", total: 1 },
    { id: "2", region: "EU", city: "Paris", total: 2 },
    { id: "3", region: "EU", city: "Rome", total: 4 },
    { id: "4", region: "US", city: "Reno", total: 8 },
  ]
  const columns: DataTableColumns<Sale> = [
    { accessorKey: "region" },
    { accessorKey: "city" },
    { accessorKey: "total", aggregationFn: "sum" },
  ]
</script>

<DataTableRoot
  bind:grouping={grouping.value}
  bind:expanded={expanded.value}
  {data}
  {columns}
  config={draw === "cells" ? { enableGrouping: true } : undefined}
>
  {#snippet totalAggregated({ getValue })}sum {getValue()}{/snippet}
  <DataTable>
    <DataTableBody {onRowClick}>
      {#if draw === "row"}
        <DataTableGroupedRows />
      {:else if draw === "snippet"}
        <DataTableGroupedRows enabledFor={row => row.id !== "region:US"}>
          {#snippet children({ groupLabel, count, isExpanded, toggle })}
            <td>
              <button type="button" onclick={toggle}>
                {groupLabel}
                {count}
                {isExpanded}
              </button>
            </td>
          {/snippet}
        </DataTableGroupedRows>
      {:else if draw === "component"}
        <DataTableGroupedRows enabledFor={row => row.groupingValue !== "US"}>
          <MyGroup />
        </DataTableGroupedRows>
      {/if}
    </DataTableBody>
  </DataTable>
</DataTableRoot>
