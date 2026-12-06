"use client"

import * as React from "react"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { GridAllFeatures } from "./grid-all-features"
import { Segmented, SegmentedItem, type FilterMode } from "./showcase/segmented"

/** Faceted: one faceted filter button per column. */
function FacetedFilters() {
  return (
    <>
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

/** Inline: filter chips with a searchable field picker, on their own row. */
function InlineFilters() {
  return <DataTableInlineFilter className="order-last basis-full p-0" />
}

/**
 * The filter toolbar shell: search, then the nested filter pieces; Sort sits
 * on the right. Search is in every style, so a search never hides in one.
 */
function GridFilterToolbar({ children }: { children: React.ReactNode }) {
  return (
    <DataTableToolbarSection className="flex-wrap px-0">
      <DataTableSearchFilter
        placeholder="Search rows..."
        className="max-sm:basis-full"
      />
      {children}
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
