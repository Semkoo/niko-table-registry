import type { DataTableColumns } from "@/components/niko-table/types"
import { planOptions, statusOptions, type Customer } from "./customers-data"

/** In the order shown. CustomersTable.vue draws the cells, in slots by id. */
export const columns: DataTableColumns<Customer> = [
  { id: "select", size: 40, enableSorting: false, enableHiding: false },
  { accessorKey: "name", meta: { label: "Customer" } },
  // Searched and exported, but shown under the name instead.
  { accessorKey: "email", meta: { label: "Email" }, enableHiding: false },
  {
    accessorKey: "plan",
    meta: { label: "Plan", options: planOptions, mergeStrategy: "augment" },
  },
  {
    accessorKey: "status",
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
  },
  { accessorKey: "mrr", meta: { label: "MRR" } },
  { accessorKey: "seatsUsed", meta: { label: "Seats" } },
  { accessorKey: "signedUp", meta: { label: "Signed up" } },
  { accessorKey: "region", meta: { label: "Region" } },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
