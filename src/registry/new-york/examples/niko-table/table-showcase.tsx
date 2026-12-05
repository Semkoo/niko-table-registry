"use client"

import * as React from "react"
import type {
  ColumnFiltersState,
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableEmptyBody,
  DataTableSkeleton,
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
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableFacetedFilter } from "@/components/niko-table/components/data-table-faceted-filter"
import { DataTableSliderFilter } from "@/components/niko-table/components/data-table-slider-filter"
import { DataTableDateFilter } from "@/components/niko-table/components/data-table-date-filter"
import { DataTableClearFilter } from "@/components/niko-table/components/data-table-clear-filter"
import { DataTablePagination } from "@/components/niko-table/components/data-table-pagination"
import { daysAgo } from "@/components/niko-table/lib/format"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import {
  dateRangeFilter,
  extendedFilter,
  globalFilter as globalFilterFn,
  numberRangeFilter,
} from "@/components/niko-table/lib/filter-functions"
import type {
  DataTableColumnDef,
  GlobalFilter,
} from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  FileText,
  Laptop,
  ListFilter,
  SearchX,
  Server,
  TextCursorInput,
  UserSearch,
} from "lucide-react"

type Product = {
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

const ROW_COUNT_OPTIONS = [500, 10_000, 100_000, 500_000, 1_000_000] as const
const DEFAULT_ROW_COUNT = 500
const COMPACT = new Intl.NumberFormat("en-US", { notation: "compact" })
const MAX_PRICE = 2000
const MAX_STOCK = 250
const MAX_RATING = 5
const RELEASE_SPAN_DAYS = 730
/** Mock server round trip; also batches quick filter clicks into one query. */
const SERVER_DELAY_MS = 300

// [name, category, brand]: rows cycle through these, so names match brands.
const CATALOG = [
  ["iPhone 15 Pro", "electronics", "apple"],
  ["Galaxy S24 Ultra", "electronics", "samsung"],
  ["Air Jordan 1", "sports", "nike"],
  ["Ultraboost 23", "sports", "adidas"],
  ["PlayStation 5", "electronics", "sony"],
  ["OLED C3 TV", "electronics", "lg"],
  ["XPS 15 Laptop", "electronics", "dell"],
  ["Spectre x360", "electronics", "hp"],
  ["MacBook Pro 16", "electronics", "apple"],
  ["Galaxy Book3", "electronics", "samsung"],
  ["Running Shorts", "clothing", "nike"],
  ["Training Jacket", "clothing", "adidas"],
  ["Garden Tools Set", "home-garden", "hp"],
  ["Programming Book", "books", "dell"],
  ["Wireless Mouse", "electronics", "lg"],
] as const

const categoryOptions = [
  { label: "Electronics", value: "electronics" },
  { label: "Clothing", value: "clothing" },
  { label: "Home & Garden", value: "home-garden" },
  { label: "Sports", value: "sports" },
  { label: "Books", value: "books" },
]
const brandOptions = [
  "apple",
  "samsung",
  "nike",
  "adidas",
  "sony",
  "lg",
  "dell",
  "hp",
].map(value => ({ label: value, value }))
const inStockOptions = [
  { label: "Yes", value: "true" },
  { label: "No", value: "false" },
]

// Deterministic (no Math.random), so a row count always builds the same rows.
function makeProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, i) => {
    const [name, category, brand] = CATALOG[i % CATALOG.length]!
    const copy = Math.floor(i / CATALOG.length)
    return {
      id: String(i + 1),
      name: copy ? `${name} #${copy + 1}` : name,
      category,
      brand,
      price: 5 + ((i * 37) % MAX_PRICE),
      stock: (i * 13) % MAX_STOCK,
      rating: 1 + (i % MAX_RATING),
      inStock: i % 7 !== 0,
      releaseDate: daysAgo(i % RELEASE_SPAN_DAYS),
    }
  })
}

// Options are static (not built from rows): in server mode the table only
// holds one page, so options built from its rows would be wrong.
const columns: DataTableColumnDef<Product>[] = [
  {
    accessorKey: "name",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    ),
    meta: { label: "Product Name", variant: FILTER_VARIANTS.TEXT },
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
      options: categoryOptions,
      autoOptions: false,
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
      autoOptions: false,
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
      range: [0, MAX_PRICE + 5],
    },
    cell: ({ row }) => {
      const price = Number(row.getValue("price"))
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
    meta: { label: "Stock", variant: FILTER_VARIANTS.NUMBER },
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
    meta: { label: "Rating", variant: FILTER_VARIANTS.NUMBER },
    cell: ({ row }) => (
      <div className="flex items-center gap-1">
        <span>{Number(row.getValue("rating"))}</span>
        <span className="text-warning">★</span>
      </div>
    ),
    enableColumnFilter: true,
  },
  {
    accessorKey: "inStock",
    header: () => (
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
        <DataTableColumnFacetedFilterMenu options={inStockOptions} />
      </DataTableColumnHeader>
    ),
    meta: {
      label: "In Stock",
      variant: FILTER_VARIANTS.BOOLEAN,
      options: inStockOptions,
      autoOptions: false,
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
    meta: { label: "Release Date", variant: FILTER_VARIANTS.DATE },
    cell: ({ row }) => (
      <span>
        {(row.getValue("releaseDate") as Date).toLocaleDateString("en-US")}
      </span>
    ),
    enableColumnFilter: true,
  },
]

/* -------------------------------------------------------------------------
 * Mock server. It runs in the browser (the docs site has no backend) and
 * filters with the same functions the table uses on the client. Swap
 * `queryProducts` for a fetch to your API; the query shape stays the same.
 * ---------------------------------------------------------------------- */

type ProductQuery = {
  pagination: PaginationState
  sorting: SortingState
  columnFilters: ColumnFiltersState
  globalFilter: GlobalFilter
}

const FILTER_FNS: Record<string, typeof extendedFilter> = {
  price: numberRangeFilter,
  stock: numberRangeFilter,
  rating: numberRangeFilter,
  releaseDate: dateRangeFilter,
}
const noMeta = () => {}
const TEXT_ORDER = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
})

function queryProducts(rows: Product[], query: ProductQuery) {
  const { pagination, sorting, columnFilters, globalFilter } = query
  const search =
    typeof globalFilter === "string" ? globalFilter.trim().toLowerCase() : ""
  // The advanced menu puts OR / mixed rules in globalFilter as an object
  const ruleSet = typeof globalFilter === "object" ? globalFilter : null

  let result = rows
  if (search || ruleSet || columnFilters.length > 0) {
    result = rows.filter(product => {
      if (
        search &&
        !product.name.toLowerCase().includes(search) &&
        !product.brand.includes(search) &&
        !product.category.includes(search)
      )
        return false
      // The filter functions take a TanStack row; this one reads the product.
      const row = {
        getValue: (id: string) => product[id as keyof Product],
      } as never
      if (ruleSet && !globalFilterFn(row, "name", ruleSet, noMeta)) return false
      return columnFilters.every(({ id, value }) =>
        (FILTER_FNS[id] ?? extendedFilter)(row, id, value, noMeta),
      )
    })
  }

  if (sorting.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { id, desc } of sorting) {
        // valueOf: dates compare as numbers (two equal Dates are never ===)
        const av = a[id as keyof Product].valueOf()
        const bv = b[id as keyof Product].valueOf()
        if (av === bv) continue
        // Text like client mode: case-insensitive, "#2" before "#10"
        const order =
          typeof av === "string" && typeof bv === "string"
            ? TEXT_ORDER.compare(av, bv)
            : av < bv
              ? -1
              : 1
        if (order === 0) continue
        return order * (desc ? -1 : 1)
      }
      return 0
    })
  }

  const start = pagination.pageIndex * pagination.pageSize
  return {
    data: result.slice(start, start + pagination.pageSize),
    total: result.length,
  }
}

/** Server-mode table state: every change goes to the mock server. */
function useMockServer(rows: Product[]) {
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  )
  const [globalFilter, setGlobalFilter] = React.useState<GlobalFilter>("")
  const [result, setResult] = React.useState<{
    data: Product[]
    total: number
  } | null>(null)
  const [isFetching, setIsFetching] = React.useState(true)

  React.useEffect(() => {
    setIsFetching(true)
    const timer = setTimeout(() => {
      setResult(
        queryProducts(rows, {
          pagination,
          sorting,
          columnFilters,
          globalFilter,
        }),
      )
      setIsFetching(false)
    }, SERVER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [rows, pagination, sorting, columnFilters, globalFilter])

  // A new sort or filter starts from page 1: the old page may not exist.
  const toFirstPage = () => setPagination(prev => ({ ...prev, pageIndex: 0 }))
  const total = result?.total ?? 0

  return {
    rootProps: {
      data: result?.data ?? [],
      columns,
      isLoading: result === null,
      config: {
        manualPagination: true,
        manualSorting: true,
        manualFiltering: true,
        pageCount: Math.max(1, Math.ceil(total / pagination.pageSize)),
      },
      state: { pagination, sorting, columnFilters, globalFilter },
      onPaginationChange: setPagination,
      onSortingChange: (updater: Updater<SortingState>) => {
        setSorting(updater)
        toFirstPage()
      },
      onColumnFiltersChange: (updater: Updater<ColumnFiltersState>) => {
        setColumnFilters(updater)
        toFirstPage()
      },
      onGlobalFilterChange: (value: GlobalFilter) => {
        setGlobalFilter(value)
        toFirstPage()
      },
    },
    total,
    isLoading: result === null,
    isFetching,
    pageSize: pagination.pageSize,
  }
}

/* -------------------------------------------------------------------------
 * Pieces
 * ---------------------------------------------------------------------- */

const SegmentedContext = React.createContext<{
  value: string
  onChange: (value: string) => void
} | null>(null)

/** A labelled row of pressed/unpressed buttons; nest one `SegmentedItem` per choice. */
function Segmented<T extends string>({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  children: React.ReactNode
}) {
  const ctx = React.useMemo(
    () => ({ value, onChange: (v: string) => onChange(v as T) }),
    [value, onChange],
  )
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex rounded-md border border-border">
        <SegmentedContext.Provider value={ctx}>
          {children}
        </SegmentedContext.Provider>
      </div>
    </div>
  )
}

function SegmentedItem({
  value,
  children,
}: {
  value: string
  children: React.ReactNode
}) {
  const ctx = React.useContext(SegmentedContext)
  if (!ctx) throw new Error("SegmentedItem must be used inside <Segmented>")
  const pressed = ctx.value === value
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => ctx.onChange(value)}
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1 text-sm transition-colors not-first:border-l not-first:border-border first:rounded-l-md last:rounded-r-md [&_svg]:size-3.5 max-sm:[&_svg]:hidden",
        pressed ? "bg-muted font-medium" : "hover:bg-muted/50",
      )}
    >
      {children}
    </button>
  )
}

/**
 * Option count props for every filter piece. Client mode counts options from
 * its rows; server mode holds one page, so its counts would be wrong: none.
 */
type MenuFilterProps = {
  dynamicCounts?: boolean
  showCounts?: boolean
}
const CLIENT_MENU: MenuFilterProps = { dynamicCounts: true, showCounts: true }
const SERVER_MENU: MenuFilterProps = { dynamicCounts: false, showCounts: false }

const MenuFilterContext = React.createContext<MenuFilterProps | null>(null)

function useMenuFilterProps() {
  const ctx = React.useContext(MenuFilterContext)
  if (!ctx) throw new Error("Use inside ClientShowcase or ServerShowcase")
  return ctx
}

/** Plain: a search box and one filter button per column. */
function PlainFilters() {
  const counts = useMenuFilterProps()
  return (
    <>
      <DataTableSearchFilter placeholder="Search products..." />
      <DataTableFacetedFilter accessorKey="category" multiple {...counts} />
      <DataTableFacetedFilter accessorKey="brand" multiple {...counts} />
      {/* Yes/No columns build options from loaded rows (one page on the
          server), so pass them; keep "No" listed after picking "Yes" */}
      <DataTableFacetedFilter
        accessorKey="inStock"
        options={inStockOptions}
        limitToFilteredRows={false}
        {...counts}
      />
      <DataTableSliderFilter accessorKey="price" />
      <DataTableDateFilter accessorKey="releaseDate" multiple />
      <DataTableClearFilter />
    </>
  )
}

/** Advanced: the filter menu with AND / OR rules. */
function AdvancedFilters() {
  return <DataTableFilterMenu {...useMenuFilterProps()} />
}

/** Inline: filter chips with a searchable field picker. */
function InlineFilters() {
  return (
    <DataTableInlineFilter
      className="w-auto flex-1 p-0"
      {...useMenuFilterProps()}
    />
  )
}

/** The toolbar shell: nest the filter pieces; Sort and View sit on the right. */
function FilterToolbar({ children }: { children: React.ReactNode }) {
  return (
    <DataTableToolbarSection>
      <DataTableToolbarSection className="flex-wrap px-0">
        {children}
        <div className="ml-auto flex items-center gap-2">
          <DataTableSortMenu />
          <DataTableViewMenu />
        </div>
      </DataTableToolbarSection>
    </DataTableToolbarSection>
  )
}

/** The table and its empty states; nest extra body pieces (a skeleton) as children. */
function ShowcaseTable({ children }: { children?: React.ReactNode }) {
  return (
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        {children}
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon>
              <UserSearch className="size-12" />
            </DataTableEmptyIcon>
            <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
            <DataTableEmptyDescription>
              There are no products to display at this time.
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
  )
}

/**
 * Client mode: every row is in the browser; TanStack filters, sorts, pages.
 * Nest the filter pieces as children.
 */
function ClientShowcase({
  rows,
  children,
}: {
  rows: Product[]
  children: React.ReactNode
}) {
  return (
    <MenuFilterContext.Provider value={CLIENT_MENU}>
      <DataTableRoot data={rows} columns={columns}>
        <FilterToolbar>{children}</FilterToolbar>
        <ShowcaseTable />
        <DataTablePagination />
      </DataTableRoot>
    </MenuFilterContext.Provider>
  )
}

/**
 * Server mode: the table holds one page and sends every change to the mock
 * server. Nest the filter pieces as children.
 */
function ServerShowcase({
  rows,
  children,
}: {
  rows: Product[]
  children: React.ReactNode
}) {
  const { rootProps, total, isLoading, isFetching, pageSize } =
    useMockServer(rows)

  return (
    <MenuFilterContext.Provider value={SERVER_MENU}>
      <DataTableRoot {...rootProps}>
        <FilterToolbar>{children}</FilterToolbar>
        <ShowcaseTable>
          <DataTableSkeleton rows={pageSize} />
        </ShowcaseTable>
        <DataTablePagination
          totalCount={total}
          isLoading={isLoading}
          isFetching={isFetching}
        />
      </DataTableRoot>
    </MenuFilterContext.Provider>
  )
}

type Mode = "server" | "client"
type FilterMode = "plain" | "advanced" | "inline"

/**
 * Home page showcase: server or client mode, three filter styles, and a
 * stress test row count.
 */
export function TableShowcase() {
  const [rows, setRows] = React.useState(() => makeProducts(DEFAULT_ROW_COUNT))
  const [genMs, setGenMs] = React.useState<number | null>(null)
  const [mode, setMode] = React.useState<Mode>("server")
  const [filterMode, setFilterMode] = React.useState<FilterMode>("advanced")
  const regenerate = React.useCallback((count: number) => {
    const t0 = performance.now()
    const next = makeProducts(count)
    setGenMs(Math.round(performance.now() - t0))
    setRows(next)
  }, [])

  const filters =
    filterMode === "plain" ? (
      <PlainFilters />
    ) : filterMode === "advanced" ? (
      <AdvancedFilters />
    ) : (
      <InlineFilters />
    )
  // A new mode, filter style or row count starts from a clean table, page 1
  const key = `${mode}-${filterMode}-${rows.length}`

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented label="Mode" value={mode} onChange={setMode}>
          <SegmentedItem value="server">
            <Server />
            Server
          </SegmentedItem>
          <SegmentedItem value="client">
            <Laptop />
            Client
          </SegmentedItem>
        </Segmented>
        <Segmented label="Filter" value={filterMode} onChange={setFilterMode}>
          <SegmentedItem value="plain">
            <ListFilter />
            Plain
          </SegmentedItem>
          <SegmentedItem value="advanced">
            <FileText />
            Advanced
          </SegmentedItem>
          <SegmentedItem value="inline">
            <TextCursorInput />
            Inline
          </SegmentedItem>
        </Segmented>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Stress test:</span>
        {ROW_COUNT_OPTIONS.map(count => (
          <button
            key={count}
            type="button"
            onClick={() => regenerate(count)}
            className={cn(
              "rounded-md border border-border px-3 py-1.5 text-sm tabular-nums transition-colors",
              count === rows.length
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted",
            )}
          >
            {COMPACT.format(count)} rows
          </button>
        ))}
        {genMs != null && (
          <span className="text-xs text-muted-foreground tabular-nums">
            built {rows.length.toLocaleString("en-US")} rows in {genMs}ms
          </span>
        )}
      </div>
      {mode === "server" ? (
        <ServerShowcase key={key} rows={rows}>
          {filters}
        </ServerShowcase>
      ) : (
        <ClientShowcase key={key} rows={rows}>
          {filters}
        </ClientShowcase>
      )}
    </div>
  )
}
