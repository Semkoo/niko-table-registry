import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  statusOptions,
  statusRank,
  type Invoice,
  type InvoiceStatus,
} from "./invoices-data.js"

/**
 * In the order shown. invoices-table.svelte draws the cells, in snippets by id. Only
 * the status column can be grouped.
 */
export const columns: DataTableColumns<Invoice> = [
  {
    id: "select",
    size: 40,
    enableSorting: false,
    enableHiding: false,
    enableGrouping: false,
  },
  {
    id: "number",
    // Search reads this value, so it matches the number, customer and email.
    accessorFn: ({ number, customer, email }) =>
      `${number} ${customer} ${email}`,
    meta: { label: "Invoice" },
    enableGrouping: false,
  },
  {
    accessorKey: "issuedAt",
    meta: { label: "Issued" },
    enableGrouping: false,
  },
  {
    accessorKey: "dueAt",
    meta: { label: "Due", variant: "dateRange" },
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
    enableGrouping: false,
  },
  {
    accessorKey: "amount",
    size: 130,
    meta: { label: "Amount" },
    enableGrouping: false,
    // invoice-group-row.svelte shows the sum of each group.
    aggregationFn: "sum",
  },
  {
    accessorKey: "status",
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
    // By what needs attention first, not A to Z. A group row has no `original`.
    sortFn: (a, b) =>
      statusRank[a.getValue<InvoiceStatus>("status")] -
      statusRank[b.getValue<InvoiceStatus>("status")],
  },
  {
    id: "actions",
    size: 56,
    enableSorting: false,
    enableHiding: false,
    enableGrouping: false,
  },
]
