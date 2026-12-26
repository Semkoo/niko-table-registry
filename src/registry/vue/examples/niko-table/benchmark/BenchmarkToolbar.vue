<script setup lang="ts">
/** Search and a filter, and the commands both the table and the grid take. */
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"
import { useDataTable } from "@/components/niko-table/lib/use-data-table"
import BenchmarkTarget from "./BenchmarkTarget.vue"
import type { BenchmarkCommands } from "./rows"

const { table } = useDataTable()
const commands: BenchmarkCommands = {
  sort: value =>
    table.setSorting(value ? [{ id: "name", desc: value === "desc" }] : []),
  // The same value the Status filter button sets.
  filter: value =>
    table.getColumn("status")?.setFilterValue(
      value
        ? {
            id: "status",
            value: [value],
            variant: FILTER_VARIANTS.MULTI_SELECT,
            operator: FILTER_OPERATORS.IN,
            filterId: "faceted-status",
            joinOperator: JOIN_OPERATORS.AND,
          }
        : undefined,
    ),
  search: value => table.setGlobalFilter(value),
  select: value => table.toggleAllRowsSelected(value === true),
}
</script>

<template>
  <BenchmarkTarget :commands="commands" />
  <DataTableToolbarSection class="px-0">
    <DataTableSearchFilter placeholder="Search people..." />
    <DataTableFacetedFilter accessor-key="status" title="Status" multiple />
  </DataTableToolbarSection>
</template>
