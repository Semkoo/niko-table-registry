"use client"

import * as React from "react"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { GridAllFeatures } from "./grid-all-features"
import { Segmented, SegmentedItem, type FilterMode } from "./showcase/segmented"

/** Faceted: a search box and one faceted filter button per column. */
function FacetedFilters() {
  return (
    <>
      <DataTableSearchFilter
        placeholder="Search rows..."
        className="max-sm:basis-full"
      />
      <DataTableFacetedFilter
        accessorKey="homeTeam"
        title="Home Team"
        multiple
      />
      <DataTableFacetedFilter accessorKey="status" title="Status" multiple />
      <DataTableClearFilter />
    </>
  )
}

/** Menu: the filter menu with AND / OR rules. */
function MenuFilters() {
  return <DataTableFilterMenu />
}

/** Inline: filter chips with a searchable field picker. */
function InlineFilters() {
  return <DataTableInlineFilter className="w-auto flex-1 p-0" />
}

/**
 * Each style writes filters in its own shape, so a new style starts clean:
 * clear first, then render the pieces (they read the filters as they mount
 * and would write the old ones back). Keyed by style; rows and edits stay.
 */
function FreshFilters({ children }: { children: React.ReactNode }) {
  const { table } = useDataTable()
  const tableRef = React.useRef(table)
  const [cleared, setCleared] = React.useState(false)
  React.useEffect(() => {
    tableRef.current.resetColumnFilters()
    tableRef.current.setGlobalFilter("")
    setCleared(true)
  }, [])
  return cleared ? children : null
}

/** The filter toolbar shell: nest the filter pieces; Sort sits on the right. */
function GridFilterToolbar({ children }: { children: React.ReactNode }) {
  return (
    <DataTableToolbarSection className="flex-wrap px-0">
      <FreshFilters>{children}</FreshFilters>
      <DataTableSortMenu className="ml-auto" />
    </DataTableToolbarSection>
  )
}

/**
 * Home page showcase: the composed grid without the docs-only state card,
 * with a switch between the three filter styles.
 */
export function GridShowcase() {
  const [filterMode, setFilterMode] = React.useState<FilterMode>("menu")
  const filters =
    filterMode === "faceted" ? (
      <FacetedFilters />
    ) : filterMode === "menu" ? (
      <MenuFilters />
    ) : (
      <InlineFilters />
    )

  return (
    <div className="w-full min-w-0 space-y-4">
      <Segmented label="Filters" value={filterMode} onChange={setFilterMode}>
        <SegmentedItem value="faceted">Faceted</SegmentedItem>
        <SegmentedItem value="menu">Menu</SegmentedItem>
        <SegmentedItem value="inline">Inline</SegmentedItem>
      </Segmented>
      <GridAllFeatures showStatePanel={false}>
        <GridFilterToolbar key={filterMode}>{filters}</GridFilterToolbar>
      </GridAllFeatures>
    </div>
  )
}
