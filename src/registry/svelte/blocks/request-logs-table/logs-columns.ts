import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  methodOptions,
  regionOptions,
  statusClassOptions,
  type RequestLog,
} from "./logs-data.js"

/** In the order shown. request-logs-table.svelte draws the cells, in snippets by id. */
export const columns: DataTableColumns<RequestLog> = [
  {
    // Never shown: it lets the search box find request IDs too.
    accessorKey: "id",
    meta: { label: "Request ID" },
    enableHiding: false,
  },
  {
    accessorKey: "timestamp",
    size: 130,
    meta: { label: "Time" },
    enableGlobalFilter: false,
  },
  {
    accessorKey: "method",
    size: 90,
    meta: { label: "Method", options: methodOptions, mergeStrategy: "augment" },
    enableGlobalFilter: false,
  },
  { accessorKey: "path", size: 320, meta: { label: "Path" } },
  {
    accessorKey: "status",
    size: 80,
    meta: { label: "Status" },
    enableGlobalFilter: false,
  },
  {
    // Never shown: the "Status class" filter needs it.
    accessorKey: "statusClass",
    meta: {
      label: "Status class",
      options: statusClassOptions,
      mergeStrategy: "augment",
    },
    enableHiding: false,
    enableGlobalFilter: false,
  },
  {
    accessorKey: "latencyMs",
    size: 170,
    meta: { label: "Latency", unit: "ms", variant: "range" },
    enableGlobalFilter: false,
  },
  {
    accessorKey: "region",
    size: 90,
    meta: { label: "Region", options: regionOptions, mergeStrategy: "augment" },
    enableGlobalFilter: false,
  },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
