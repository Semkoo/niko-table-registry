import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  carrierOptions,
  serviceOptions,
  statusOptions,
  type Shipment,
} from "./shipments-data.js"

/**
 * In the order shown. shipments-table.svelte draws the cells, in snippets by id. The
 * saved widths, pins and hidden columns use the ids too.
 */
export const columns: DataTableColumns<Shipment> = [
  {
    id: "tracking",
    accessorKey: "id",
    size: 130,
    meta: { label: "Tracking ID" },
  },
  {
    id: "route",
    // Both cities, so search finds either end.
    accessorFn: ({ origin, destination }) => `${origin} ${destination}`,
    size: 280,
    meta: { label: "Route" },
  },
  {
    accessorKey: "carrier",
    size: 180,
    meta: {
      label: "Carrier",
      options: carrierOptions,
      mergeStrategy: "augment",
    },
  },
  {
    accessorKey: "service",
    size: 110,
    meta: { label: "Service", options: serviceOptions },
  },
  {
    accessorKey: "status",
    size: 160,
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
  },
  {
    accessorKey: "shippedAt",
    size: 110,
    meta: { label: "Shipped", variant: "date" },
  },
  { accessorKey: "eta", size: 130, meta: { label: "ETA", variant: "date" } },
  {
    accessorKey: "weightKg",
    size: 100,
    meta: { label: "Weight", variant: "number" },
  },
  {
    accessorKey: "pieces",
    size: 80,
    meta: { label: "Pieces", variant: "number" },
  },
  {
    accessorKey: "costUsd",
    size: 110,
    meta: { label: "Cost", variant: "number" },
  },
  { accessorKey: "recipient", size: 190, meta: { label: "Recipient" } },
  { accessorKey: "reference", size: 130, meta: { label: "Reference" } },
  {
    id: "actions",
    size: 56,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
  },
]
