"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { ColumnFiltersState } from "@tanstack/react-table"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import {
  filtersFromTable,
  setTableFilters,
} from "@/components/niko-table/hooks/use-sync-filters-with-table"
import {
  getSearchText,
  processFiltersForLogic,
  withSearchText,
} from "@/components/niko-table/lib/data-table"
import { formatFilter } from "@/components/niko-table/lib/filter-prompt"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableEmptyBody,
} from "@/components/niko-table/core/data-table-structure"
import { DataTableColumnHeader } from "@/components/niko-table/components/data-table-column-header"
import { DataTableColumnTitle } from "@/components/niko-table/components/data-table-column-title"
import { DataTableColumnSortMenu } from "@/components/niko-table/components/data-table-column-sort"
import { DataTableColumnFacetedFilterMenu } from "@/components/niko-table/components/data-table-column-faceted-filter"
import { DataTableColumnSliderFilterMenu } from "@/components/niko-table/components/data-table-column-slider-filter-options"
import { DataTableColumnDateFilterMenu } from "@/components/niko-table/components/data-table-column-date-filter-options"
import { DataTableToolbarSection } from "@/components/niko-table/components/data-table-toolbar-section"
import {
  DataTableEmptyIcon,
  DataTableEmptyMessage,
  DataTableEmptyFilteredMessage,
  DataTableEmptyTitle,
  DataTableEmptyDescription,
} from "@/components/niko-table/components/data-table-empty-state"
import { DataTableSearchFilter } from "@/components/niko-table/components/data-table-search-filter"
import { DataTableViewMenu } from "@/components/niko-table/components/data-table-view-menu"
import { DataTableSortMenu } from "@/components/niko-table/components/data-table-sort-menu"
import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableFilterPrompt } from "@/components/niko-table/components/data-table-filter-prompt"
import {
  TableFilterPromptInput,
  TableFilterPromptSetup,
  TableFilterPromptStatus,
} from "@/components/niko-table/filters/table-filter-prompt"
import { builtInModel } from "@/components/niko-table/lib/filter-prompt-models"
import { webLlmModel } from "@/components/niko-table/lib/filter-prompt-web-llm"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { daysAgo } from "@/components/niko-table/lib/format"
import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"
import type {
  DataTableColumnDef,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { ChevronRight, SearchX, UserSearch, X } from "lucide-react"

export type Product = {
  id: string
  name: string
  category: string
  brand: string
  price: number
  stock: number
  rating: number
  inStock: boolean
  releaseDate: Date
}

// The browser's own model when it has one, else one that downloads on request.
// Outside the component, so every render shares them.
const models = [builtInModel(), webLlmModel()]

const categoryOptions = [
  { label: "Electronics", value: "electronics" },
  { label: "Clothing", value: "clothing" },
  { label: "Home & Garden", value: "home-garden" },
  { label: "Sports", value: "sports" },
  { label: "Books", value: "books" },
]

const brandOptions = [
  { label: "Apple", value: "apple" },
  { label: "Samsung", value: "samsung" },
  { label: "Nike", value: "nike" },
  { label: "Adidas", value: "adidas" },
  { label: "Sony", value: "sony" },
  { label: "LG", value: "lg" },
  { label: "Dell", value: "dell" },
  { label: "HP", value: "hp" },
]

const columns: DataTableColumnDef<Product>[] = [
  {
    accessorKey: "name",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Product Name",
      variant: FILTER_VARIANTS.TEXT,
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "category",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
        <DataTableColumnFacetedFilterMenu multiple />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Category",
      variant: FILTER_VARIANTS.SELECT,
      // Keep static options but augment with dynamic counts from data
      options: categoryOptions,
      mergeStrategy: "augment",
      dynamicCounts: true,
      showCounts: true,
    },
    cell: ({ row }) => {
      const category = row.getValue("category") as string
      const option = categoryOptions.find(opt => opt.value === category)
      return <span>{option?.label || category}</span>
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "brand",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.TEXT} />
        <DataTableColumnFacetedFilterMenu multiple />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Brand",
      variant: FILTER_VARIANTS.SELECT,
      options: brandOptions,
      mergeStrategy: "augment",
      dynamicCounts: true,
      showCounts: true,
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "price",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
        <DataTableColumnSliderFilterMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Price",
      unit: "$",
      variant: FILTER_VARIANTS.NUMBER,
    },
    cell: ({ row }) => {
      const price = parseFloat(row.getValue("price"))
      return <div className="font-medium">${price.toFixed(2)}</div>
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "stock",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Stock",
      variant: FILTER_VARIANTS.NUMBER,
    },
    cell: ({ row }) => {
      const stock = Number(row.getValue("stock"))
      return (
        <div className={stock < 10 ? "font-medium text-destructive" : ""}>
          {stock}
        </div>
      )
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "rating",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu variant={FILTER_VARIANTS.NUMBER} />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Rating",
      variant: FILTER_VARIANTS.NUMBER,
    },
    cell: ({ row }) => {
      const rating = Number(row.getValue("rating"))
      return (
        <div className="flex items-center gap-1">
          <span>{rating}</span>
          <span className="text-warning">★</span>
        </div>
      )
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "inStock",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        <DataTableColumnFacetedFilterMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "In Stock",
      variant: FILTER_VARIANTS.BOOLEAN,
    },
    cell: ({ row }) => {
      const inStock = Boolean(row.getValue("inStock"))
      return (
        <Badge variant={inStock ? "default" : "secondary"}>
          {inStock ? "Yes" : "No"}
        </Badge>
      )
    },
    enableColumnFilter: true,
  },
  {
    accessorKey: "releaseDate",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        <DataTableColumnDateFilterMenu />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "Release Date",
      variant: FILTER_VARIANTS.DATE,
    },
    cell: ({ row }) => {
      const date = row.getValue("releaseDate") as Date
      return <span>{date.toLocaleDateString("en-US")}</span>
    },
    enableColumnFilter: true,
  },
]

const products: Product[] = [
  {
    id: "1",
    name: "iPhone 15 Pro",
    category: "electronics",
    brand: "apple",
    price: 999,
    stock: 45,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(5),
  },
  {
    id: "2",
    name: "Galaxy S24 Ultra",
    category: "electronics",
    brand: "samsung",
    price: 1199,
    stock: 32,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(10),
  },
  {
    id: "3",
    name: "Air Jordan 1",
    category: "sports",
    brand: "nike",
    price: 170,
    stock: 8,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(25),
  },
  {
    id: "4",
    name: "Ultraboost 23",
    category: "sports",
    brand: "adidas",
    price: 190,
    stock: 15,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(50),
  },
  {
    id: "5",
    name: "PlayStation 5",
    category: "electronics",
    brand: "sony",
    price: 499,
    stock: 0,
    rating: 5,
    inStock: false,
    releaseDate: daysAgo(365),
  },
  {
    id: "6",
    name: "OLED C3 TV",
    category: "electronics",
    brand: "lg",
    price: 1499,
    stock: 12,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(90),
  },
  {
    id: "7",
    name: "XPS 15 Laptop",
    category: "electronics",
    brand: "dell",
    price: 1899,
    stock: 20,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(120),
  },
  {
    id: "8",
    name: "Spectre x360",
    category: "electronics",
    brand: "hp",
    price: 1599,
    stock: 18,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(15),
  },
  {
    id: "9",
    name: "MacBook Pro 16",
    category: "electronics",
    brand: "apple",
    price: 2499,
    stock: 25,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(30),
  },
  {
    id: "10",
    name: "Galaxy Book3",
    category: "electronics",
    brand: "samsung",
    price: 1399,
    stock: 14,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(180),
  },
  {
    id: "11",
    name: "Running Shorts",
    category: "clothing",
    brand: "nike",
    price: 45,
    stock: 120,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(60),
  },
  {
    id: "12",
    name: "Training Jacket",
    category: "clothing",
    brand: "adidas",
    price: 85,
    stock: 65,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(45),
  },
  {
    id: "13",
    name: "Garden Tools Set",
    category: "home-garden",
    brand: "hp",
    price: 120,
    stock: 30,
    rating: 4,
    inStock: true,
    releaseDate: daysAgo(75),
  },
  {
    id: "14",
    name: "Programming Book",
    category: "books",
    brand: "dell",
    price: 60,
    stock: 50,
    rating: 5,
    inStock: true,
    releaseDate: daysAgo(200),
  },
  {
    id: "15",
    name: "Wireless Mouse",
    category: "electronics",
    brand: "lg",
    price: 35,
    stock: 200,
    rating: 3,
    inStock: true,
    releaseDate: daysAgo(150),
  },
]

type ProductFilter = ExtendedColumnFilter<Product>
type Source = "prompt" | "hand"

/** What a filter matches, so an edit by hand counts as a new one. */
const keyOf = ({ id, operator, value }: ProductFilter) => {
  const values = [value].flat()
  // The filter menu writes a list with one choice as a plain "is".
  const isOne = operator === FILTER_OPERATORS.IN && values.length === 1
  return JSON.stringify([id, isOne ? FILTER_OPERATORS.EQ : operator, values])
}

/** The filters as the table stores them: "Nike or Adidas" becomes one. */
const keysOf = (filters: ProductFilter[]) =>
  processFiltersForLogic(filters).processedFilters.map(keyOf)

function FilterToolbar({
  sources,
  onSourcesChange,
}: {
  sources: Record<string, Source>
  onSourcesChange: (sources: Record<string, Source>) => void
}) {
  const { table } = useDataTable<Product>()
  // Every filter that is on, from the prompt, the menu or a column header.
  const filters = filtersFromTable(table)
  const { columnFilters, globalFilter } = table.state
  const beforePrompt = useRef<{
    keys: string
    columnFilters: ColumnFiltersState
    globalFilter: string | object
    sources: Record<string, Source>
  }>(undefined)

  const handlePromptChange = (next: ProductFilter[]) => {
    const last = beforePrompt.current
    // Undo: put the filters back, and keep the search as it is now.
    if (last && last.keys === String(keysOf(next))) {
      beforePrompt.current = undefined
      table.setColumnFilters(last.columnFilters)
      table.setGlobalFilter(
        withSearchText(last.globalFilter, getSearchText(globalFilter)),
      )
      onSourcesChange(last.sources)
      return
    }
    const before = keysOf(filters)
    beforePrompt.current = {
      keys: String(before),
      columnFilters,
      globalFilter,
      sources,
    }
    // Filters that were on already keep their source.
    onSourcesChange(
      Object.fromEntries(
        keysOf(next).map(key => [
          key,
          before.includes(key) ? (sources[key] ?? "hand") : "prompt",
        ]),
      ),
    )
    setTableFilters(table, next)
  }

  return (
    <DataTableToolbarSection>
      <DataTableFilterPrompt<Product>
        models={models}
        filters={filters}
        onFiltersChange={handlePromptChange}
      >
        <TableFilterPromptInput placeholder="Try: electronics under $1,500, in stock" />
        <TableFilterPromptSetup>
          <p>
            You can also{" "}
            <a
              href="https://niko-table.com/examples/filter-prompt-table#use-your-own-model"
              className="underline underline-offset-4 hover:text-foreground"
            >
              connect your own model
            </a>
            , such as Ollama or a hosted AI API.
          </p>
        </TableFilterPromptSetup>
        <TableFilterPromptStatus />
      </DataTableFilterPrompt>
      <DataTableToolbarSection className="px-0">
        <DataTableSearchFilter
          placeholder="Search products..."
          className="max-sm:basis-full"
        />
        <DataTableViewMenu />
        <DataTableSortMenu />
        <DataTableFilterMenu
          autoOptions
          dynamicCounts
          showCounts
          mergeStrategy="augment"
        />
      </DataTableToolbarSection>
    </DataTableToolbarSection>
  )
}

/** The filters that are on, in words, with where each came from. */
function ActiveFilters({
  sources,
  onSourcesChange,
  columnFilters,
  globalFilter,
  onClear,
}: {
  sources: Record<string, Source>
  onSourcesChange: (sources: Record<string, Source>) => void
  columnFilters: ColumnFiltersState
  globalFilter: string | object
  onClear: () => void
}) {
  const { table } = useDataTable<Product>()
  const filters = filtersFromTable(table)
  const listRef = useRef<HTMLDivElement>(null)

  // Forget a filter once it is off, so setting it again by hand says so.
  const isOn = new Set(keysOf(filters))
  const known = Object.entries(sources).filter(([key]) => isOn.has(key))
  const isStale = known.length < Object.keys(sources).length
  useEffect(() => {
    if (isStale) onSourcesChange(Object.fromEntries(known))
  })

  const removeFilter = (filterId: string) => {
    const index = filters.findIndex(f => f.filterId === filterId)
    const joinOperator = filters[index]?.joinOperator
    setTableFilters(
      table,
      filters.flatMap((filter, i) => {
        if (i === index) return []
        // The next filter takes over an "or", so the groups stay apart.
        const startsGroup =
          i === index + 1 && joinOperator === JOIN_OPERATORS.OR
        return startsGroup ? { ...filter, joinOperator } : filter
      }),
    )
    // The button is about to go: keep keyboard users in the list.
    listRef.current?.focus()
  }

  const described = useMemo(
    () =>
      columns.map(({ meta, ...column }) => ({
        id: "accessorKey" in column ? String(column.accessorKey) : "",
        label: meta?.label ?? "",
        variant: meta?.variant ?? FILTER_VARIANTS.TEXT,
        options: meta?.options,
      })),
    [],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Table State</CardTitle>
        <CardDescription>
          Every filter that is on. The next request builds on all of them.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={onClear}>
            Clear Filters
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          ref={listRef}
          tabIndex={-1}
          role="group"
          aria-label="Filters that are on"
          className="outline-none"
        >
          {filters.length > 0 ? (
            <ul aria-label="Active filters" className="space-y-2 text-sm">
              {filters.map((filter, index) => {
                const text = formatFilter(filter, described)
                const isPrompt = sources[keyOf(filter)] === "prompt"
                return (
                  <li key={filter.filterId} className="flex items-center gap-2">
                    <span className="w-10 shrink-0 text-xs text-muted-foreground">
                      {index === 0
                        ? "Where"
                        : filter.joinOperator === JOIN_OPERATORS.OR
                          ? "or"
                          : "and"}
                    </span>
                    <span className="min-w-0 break-words">{text}</span>
                    <Badge variant={isPrompt ? "default" : "secondary"}>
                      {isPrompt ? "Prompt" : "By hand"}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto size-7 shrink-0"
                      aria-label={`Remove ${text}`}
                      onClick={() => removeFilter(filter.filterId)}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No filters yet. Ask the prompt, or add one from the filter menu or
              a column header.
            </p>
          )}
        </div>

        <div className="grid gap-2 border-t pt-4 text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span className="font-medium">Search Query:</span>
            <span className="text-foreground">
              {getSearchText(globalFilter) || "None"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium">Rows Shown:</span>
            <span className="text-foreground">
              {table.getFilteredRowModel().rows.length} of{" "}
              {table.getCoreRowModel().rows.length}
            </span>
          </div>
        </div>

        {/* Detailed state (collapsible) */}
        <Collapsible className="border-t pt-4">
          <CollapsibleTrigger className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground aria-expanded:[&>svg]:rotate-90">
            <ChevronRight className="size-3.5 transition-transform" />
            View Full State Object
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <strong>Column Filters:</strong>
                <pre className="mt-1 overflow-auto rounded bg-muted p-2">
                  {JSON.stringify(columnFilters, null, 2)}
                </pre>
              </div>
              <div>
                <strong>
                  Global Filter (search, or filters joined with OR):
                </strong>
                <pre className="mt-1 overflow-auto rounded bg-muted p-2">
                  {JSON.stringify(globalFilter, null, 2)}
                </pre>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

export default function FilterPromptStateTableExample({
  data = products,
}: {
  data?: Product[]
}) {
  // The table keeps filters in two states: OR rows go to the global filter.
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [globalFilter, setGlobalFilter] = useState<string | object>("")
  // Who set each filter, for the labels in the list.
  const [sources, setSources] = useState<Record<string, Source>>({})

  const clearFilters = () => {
    setColumnFilters([])
    setGlobalFilter("")
    setSources({})
  }

  return (
    <DataTableRoot
      data={data}
      columns={columns}
      state={{ columnFilters, globalFilter }}
      onColumnFiltersChange={setColumnFilters}
      onGlobalFilterChange={setGlobalFilter}
    >
      <FilterToolbar sources={sources} onSourcesChange={setSources} />
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <UserSearch className="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Get started by adding your first product.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX className="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try adjusting your filters or search to find what you&apos;re
                looking for.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
      <ActiveFilters
        sources={sources}
        onSourcesChange={setSources}
        columnFilters={columnFilters}
        globalFilter={globalFilter}
        onClear={clearFilters}
      />
    </DataTableRoot>
  )
}
