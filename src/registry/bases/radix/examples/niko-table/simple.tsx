"use client"

import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableHeader,
  DataTableBody,
  DataTableSkeleton,
  DataTableEmptyBody,
} from "@/components/niko-table/core/data-table-structure"
import {
  DataTableEmptyIcon,
  DataTableEmptyMessage,
  DataTableEmptyTitle,
  DataTableEmptyDescription,
} from "@/components/niko-table/components/data-table-empty-state"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import { Inbox } from "lucide-react"

type User = {
  id: string
  name: string
  email: string
  status: "active" | "inactive"
}

const columns: DataTableColumnDef<User>[] = [
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <span
        className={
          row.original.status === "active"
            ? "text-success"
            : "text-muted-foreground"
        }
      >
        {row.original.status}
      </span>
    ),
  },
]

const data: User[] = [
  { id: "1", name: "John Doe", email: "john@example.com", status: "active" },
  { id: "2", name: "Jane Smith", email: "jane@example.com", status: "active" },
  {
    id: "3",
    name: "Bob Johnson",
    email: "bob@example.com",
    status: "inactive",
  },
]

export default function SimpleTableExample() {
  // You can pass isLoading prop to show skeleton
  // const [isLoading, setIsLoading] = React.useState(false)

  return (
    <DataTableRoot data={data} columns={columns}>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableSkeleton />
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <Inbox className="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No users found</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                There are no users to display at this time.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
    </DataTableRoot>
  )
}
