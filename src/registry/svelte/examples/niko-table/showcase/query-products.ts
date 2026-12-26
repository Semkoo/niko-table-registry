/**
 * MOCK SERVER. It runs in the browser, for this site has no backend, and filters
 * with the functions the table uses itself. Send the same query to your own API.
 */
import {
  getSearchText,
  withSearchText,
} from "#lib/components/niko-table/lib/data-table.js"
import {
  dateRangeFilter,
  extendedFilter,
  globalFilter,
  numberRangeFilter,
} from "#lib/components/niko-table/lib/filter-functions.js"
import type { Product } from "../shared/products.js"
import type { ProductQuery } from "../shared/products-api.js"

/** How long an answer takes. */
const DELAY_MS = 300

const FILTERS: Record<string, typeof extendedFilter> = {
  price: numberRangeFilter,
  stock: numberRangeFilter,
  rating: numberRangeFilter,
  releaseDate: dateRangeFilter,
}
const noMeta = () => {}
// As the table sorts text: "a" is "A", and "#2" goes before "#10".
const { compare: compareText } = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
})

function answer(rows: Product[], query: ProductQuery) {
  const { page, pageSize, sorting, search, columnFilters } = query
  const text = getSearchText(search).trim().toLowerCase()
  // While the filter menu joins rules with "or", they come with the search.
  const rules = typeof search === "object" ? withSearchText(search, "") : null

  let found = rows
  if (text || rules || columnFilters.length) {
    found = rows.filter(product => {
      const { name, brand, category } = product
      if (
        text &&
        ![name, brand, category].some(value =>
          value.toLowerCase().includes(text),
        )
      )
        return false
      // The filter functions take a row of the table. They only read values.
      const row = {
        getValue: (id: string) => product[id as keyof Product],
      } as never
      return (
        (!rules || globalFilter(row, "name", rules, noMeta)) &&
        columnFilters.every(({ id, value }) =>
          (FILTERS[id] ?? extendedFilter)(row, id, value, noMeta),
        )
      )
    })
  }
  if (sorting.length) {
    found = [...found].sort((a, b) => {
      for (const { id, desc } of sorting) {
        // A date as a number: two equal dates are never `===`.
        const x = a[id as keyof Product].valueOf()
        const y = b[id as keyof Product].valueOf()
        const order =
          typeof x === "string" && typeof y === "string"
            ? compareText(x, y)
            : Number(x) - Number(y)
        if (order) return desc ? -order : order
      }
      return 0
    })
  }
  const start = page * pageSize
  return { data: found.slice(start, start + pageSize), total: found.length }
}

export const queryProducts = (
  rows: Product[],
  query: ProductQuery,
  signal: AbortSignal,
) =>
  new Promise<ReturnType<typeof answer>>(resolve => {
    const timer = setTimeout(() => resolve(answer(rows, query)), DELAY_MS)
    signal.addEventListener("abort", () => clearTimeout(timer))
  })
