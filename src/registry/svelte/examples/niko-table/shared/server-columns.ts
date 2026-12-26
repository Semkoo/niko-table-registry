import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import { columns, type Product } from "./products.js"
import type { ProductPage } from "./products-api.js"

/**
 * The columns for a table with one page of the rows: it cannot work out the
 * choices of a filter from them, so they come with the server's counts.
 */
export const serverColumns = (
  facets?: ProductPage["facets"],
): DataTableColumns<Product> =>
  columns.map(column => {
    const { options } = column.meta ?? {}
    if (!options || !("accessorKey" in column)) return column
    const counted = facets?.select[column.accessorKey]
    const countOf = (value: string) =>
      counted && (counted.find(facet => facet.value === value)?.count ?? 0)
    return {
      ...column,
      meta: {
        ...column.meta,
        autoOptions: false,
        options: options.map(option => ({
          ...option,
          count: countOf(option.value),
        })),
      },
    }
  })
