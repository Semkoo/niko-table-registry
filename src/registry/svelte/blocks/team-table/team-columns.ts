import type { DataTableColumns } from "#lib/components/niko-table/types.js"
import {
  roleOptions,
  statusOptions,
  type Member,
  type MemberRole,
} from "./team-data.js"

const roleRank: Record<MemberRole, number> = {
  owner: 0,
  admin: 1,
  member: 2,
  viewer: 3,
}

/** In the order shown. team-table.svelte draws the cells, in snippets by id. */
export const columns: DataTableColumns<Member> = [
  { id: "select", size: 40, enableSorting: false, enableHiding: false },
  {
    id: "member",
    // Name and email, so search finds either.
    accessorFn: ({ name, email }) => `${name} ${email}`,
    size: 260,
    meta: { label: "Member" },
    enableHiding: false,
  },
  {
    accessorKey: "role",
    size: 120,
    meta: { label: "Role", options: roleOptions, mergeStrategy: "augment" },
    // Most powerful first, not A to Z.
    sortFn: (a, b) => roleRank[a.original.role] - roleRank[b.original.role],
  },
  {
    accessorKey: "status",
    size: 140,
    meta: { label: "Status", options: statusOptions, mergeStrategy: "augment" },
  },
  {
    accessorKey: "teams",
    size: 200,
    meta: { label: "Teams" },
    enableSorting: false,
  },
  { accessorKey: "twoFactor", size: 90, meta: { label: "2FA" } },
  { accessorKey: "lastActive", size: 150, meta: { label: "Last active" } },
  { accessorKey: "joinedAt", size: 130, meta: { label: "Joined" } },
  { id: "actions", size: 56, enableSorting: false, enableHiding: false },
]
