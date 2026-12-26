<script lang="ts">
  /** Search and a filter, and the commands both the table and the grid take. */
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import {
    FILTER_OPERATORS,
    FILTER_VARIANTS,
    JOIN_OPERATORS,
  } from "#lib/components/niko-table/lib/constants.js"
  import BenchmarkTarget from "./benchmark-target.svelte"
  import type { BenchmarkCommands } from "./rows.js"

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

<BenchmarkTarget {commands} />
<DataTableToolbarSection class="px-0">
  <DataTableSearchFilter placeholder="Search people..." />
  <DataTableFacetedFilter accessorKey="status" title="Status" multiple />
</DataTableToolbarSection>
