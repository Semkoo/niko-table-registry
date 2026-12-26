import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import { categoryOptions } from "./inventory-data.js"
import { rawOf } from "./inventory-format.js"

/** In the order shown. inventory-grid.svelte draws the cells, in snippets by id. */
export const columns: DataTableColumns<GridRow> = [
  {
    id: "sku",
    accessorFn: row => rawOf(row, "sku"),
    header: "SKU",
    size: 110,
  },
  {
    id: "name",
    accessorFn: row => rawOf(row, "name"),
    header: "Product",
    size: 220,
  },
  {
    id: "category",
    accessorFn: row => rawOf(row, "category"),
    header: "Category",
    size: 130,
    meta: {
      label: "Category",
      options: categoryOptions,
      mergeStrategy: "augment",
    },
    enableGlobalFilter: false,
  },
  {
    id: "price",
    accessorFn: row => rawOf(row, "price"),
    header: "Price",
    size: 110,
    enableGlobalFilter: false,
  },
  {
    id: "stock",
    accessorFn: row => rawOf(row, "stock"),
    header: "In stock",
    size: 120,
    enableGlobalFilter: false,
  },
  {
    id: "reorderAt",
    accessorFn: row => rawOf(row, "reorderAt"),
    header: "Reorder at",
    size: 120,
    enableGlobalFilter: false,
  },
  {
    id: "active",
    accessorFn: row => rawOf(row, "active"),
    header: "Active",
    size: 90,
    enableGlobalFilter: false,
  },
  {
    id: "restockDate",
    accessorFn: row => rawOf(row, "restockDate"),
    header: "Restock date",
    size: 150,
    enableGlobalFilter: false,
  },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
