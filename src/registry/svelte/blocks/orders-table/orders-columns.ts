import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  fulfillmentOptions,
  paymentOptions,
  type Order,
} from "./orders-data.js"

/** In the order shown. orders-table.svelte draws the cells, in snippets by id. */
export const columns: DataTableColumns<Order> = [
  { id: "select", size: 40, enableSorting: false, enableHiding: false },
  { id: "expand", size: 40, enableSorting: false, enableHiding: false },
  { accessorKey: "id", meta: { label: "Order" } },
  { accessorKey: "customer", meta: { label: "Customer" } },
  {
    accessorKey: "placedAt",
    meta: { label: "Placed", variant: "dateRange" },
    // The cell shows the UTC day; the picker gives local midnights.
    filterFn: (row, id, [from, to]: [number?, number?]) => {
      const at = row.getValue<Date>(id)
      const day = new Date(
        at.getUTCFullYear(),
        at.getUTCMonth(),
        at.getUTCDate(),
      ).getTime()
      return (from == null || day >= from) && (to == null || day <= to)
    },
  },
  {
    accessorKey: "payment",
    meta: {
      label: "Payment",
      options: paymentOptions,
      mergeStrategy: "augment",
    },
  },
  {
    accessorKey: "fulfillment",
    meta: {
      label: "Fulfillment",
      options: fulfillmentOptions,
      mergeStrategy: "augment",
    },
  },
  {
    id: "items",
    accessorFn: order =>
      order.items.reduce((sum, item) => sum + item.quantity, 0),
    meta: { label: "Items" },
  },
  {
    accessorKey: "total",
    meta: { label: "Total", unit: "$", variant: "range" },
  },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
