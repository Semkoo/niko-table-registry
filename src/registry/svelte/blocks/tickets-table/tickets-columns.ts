import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  agents,
  priorityOptions,
  slaOptions,
  slaState,
  statusOptions,
  type Ticket,
  type TicketPriority,
} from "./tickets-data.js"

const priorityRank: Record<TicketPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
}

const assigneeOptions = [...agents, "Unassigned"].map(name => ({
  label: name,
  value: name,
}))

/** In the order shown. tickets-table.svelte draws the cells, in snippets by id. */
export const columns: DataTableColumns<Ticket> = [
  { id: "select", size: 40, enableSorting: false, enableHiding: false },
  { accessorKey: "subject", meta: { label: "Ticket" } },
  { accessorKey: "requester", meta: { label: "Requester" } },
  {
    accessorKey: "priority",
    meta: {
      label: "Priority",
      options: priorityOptions,
      mergeStrategy: "augment",
    },
    // Most urgent first, not A to Z.
    sortFn: (a, b) =>
      priorityRank[a.original.priority] - priorityRank[b.original.priority],
  },
  {
    accessorKey: "status",
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
  },
  {
    id: "assignee",
    accessorFn: ticket => ticket.assignee ?? "Unassigned",
    meta: {
      label: "Assignee",
      options: assigneeOptions,
      mergeStrategy: "augment",
    },
  },
  {
    id: "sla",
    // Solved tickets have none, and sort last.
    accessorFn: ticket => ticket.slaMinutes ?? Number.MAX_SAFE_INTEGER,
    meta: { label: "SLA" },
  },
  {
    // Never shown: the "At risk" view filters by it.
    id: "slaState",
    accessorFn: slaState,
    meta: { label: "SLA status", options: slaOptions },
    enableHiding: false,
  },
  { accessorKey: "updatedAt", meta: { label: "Updated" } },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
