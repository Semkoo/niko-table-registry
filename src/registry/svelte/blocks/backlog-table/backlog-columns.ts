import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import { statusOptions, typeOptions, type Issue } from "./backlog-data.js"

/**
 * In the order shown. backlog-table.svelte draws the cells, in snippets by id. You
 * set the order of the rows by hand, so nothing sorts.
 */
export const columns: DataTableColumns<Issue> = [
  { id: "drag", size: 48, enableSorting: false, enableHiding: false },
  {
    id: "rank",
    size: 56,
    meta: { label: "Rank" },
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "issue",
    // Key and title, so search finds either.
    accessorFn: ({ key, title }) => `${key} ${title}`,
    size: 320,
    meta: { label: "Issue" },
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "type",
    size: 120,
    meta: { label: "Type", options: typeOptions, mergeStrategy: "augment" },
    enableSorting: false,
  },
  {
    accessorKey: "estimate",
    size: 90,
    meta: { label: "Points" },
    enableSorting: false,
  },
  {
    accessorKey: "assignee",
    size: 120,
    meta: { label: "Assignee" },
    enableSorting: false,
  },
  {
    accessorKey: "status",
    size: 130,
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
    enableSorting: false,
  },
  {
    accessorKey: "labels",
    size: 190,
    meta: { label: "Labels" },
    enableSorting: false,
  },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
