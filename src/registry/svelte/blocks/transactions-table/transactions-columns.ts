import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  categoryOptions,
  typeOptions,
  type Transaction,
} from "./transactions-data.js"

/**
 * In the order shown. transactions-table.svelte draws the cells, in snippets by id.
 * The server sends newest first, so nothing sorts.
 */
export const columns: DataTableColumns<Transaction> = [
  {
    accessorKey: "date",
    size: 130,
    meta: { label: "Date" },
    enableSorting: false,
  },
  {
    accessorKey: "description",
    size: 300,
    meta: { label: "Description" },
    enableSorting: false,
  },
  {
    accessorKey: "category",
    size: 120,
    meta: { label: "Category", options: categoryOptions },
    enableSorting: false,
  },
  {
    // Never shown: the "Type" filter needs it.
    accessorKey: "type",
    meta: { label: "Type", options: typeOptions },
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "amount",
    size: 130,
    meta: { label: "Amount", variant: "number" },
    enableSorting: false,
  },
  {
    accessorKey: "balance",
    size: 130,
    meta: { label: "Balance", variant: "number" },
    enableSorting: false,
  },
  {
    accessorKey: "status",
    size: 100,
    meta: { label: "Status" },
    enableSorting: false,
  },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
