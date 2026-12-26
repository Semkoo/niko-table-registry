<script lang="ts">
  import DataTableColumnAutoFit from "#lib/components/niko-table/components/data-table-column-auto-fit.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"

  type Team = {
    id: string
    name: string
    city: string
    wins: number
    status: "active" | "inactive"
  }

  // Together narrower than the table, so there is width to share.
  const columns: DataTableColumns<Team> = [
    { accessorKey: "name", size: 180, meta: { label: "Team" } },
    { accessorKey: "city", size: 120 },
    { accessorKey: "wins", size: 80 },
    { accessorKey: "status", size: 100 },
  ]

  const data: Team[] = [
    {
      id: "1",
      name: "Fountain Valley Hornets",
      city: "Halifax",
      wins: 21,
      status: "active",
    },
    {
      id: "2",
      name: "Darefield Lightning",
      city: "Halifax",
      wins: 9,
      status: "active",
    },
    {
      id: "3",
      name: "South Jordan Cougars",
      city: "Halifax",
      wins: 11,
      status: "active",
    },
    {
      id: "4",
      name: "Treutelside Phoenix",
      city: "Halifax",
      wins: 18,
      status: "active",
    },
    {
      id: "5",
      name: "West Lila Grizzlies",
      city: "Halifax",
      wins: 7,
      status: "inactive",
    },
  ]
</script>

<DataTableRoot {data} {columns}>
  {#snippet header()}
    <DataTableColumnHeader><DataTableColumnTitle /></DataTableColumnHeader>
  {/snippet}
  {#snippet statusCell({ row })}
    <Badge variant="secondary">{row.original.status}</Badge>
  {/snippet}

  <DataTableColumnResize />
  <DataTableColumnAutoFit />
  <DataTable>
    <DataTableHeader />
    <DataTableBody />
  </DataTable>
</DataTableRoot>
