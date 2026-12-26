<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import PackageX from "@lucide/svelte/icons/package-x"
  import SearchX from "@lucide/svelte/icons/search-x"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnActions from "#lib/components/niko-table/components/data-table-column-actions.svelte"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnHideOptions from "#lib/components/niko-table/components/data-table-column-hide-options.svelte"
  import DataTableColumnPinOptions from "#lib/components/niko-table/components/data-table-column-pin-options.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableColumnSortOptions from "#lib/components/niko-table/components/data-table-column-sort-options.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import CopyTrackingIdItem from "./row-actions/copy-tracking-id-item.svelte"
  import FlagExceptionItem from "./row-actions/flag-exception-item.svelte"
  import MarkDeliveredItem from "./row-actions/mark-delivered-item.svelte"
  import { columns } from "./shipments-columns.js"
  import {
    isLate,
    NOW,
    shipments as sampleShipments,
    type Shipment,
  } from "./shipments-data.js"
  import {
    formatCost,
    formatDay,
    formatWeight,
    statusDot,
    statusLabel,
  } from "./shipments-format.js"
  import ShipmentsHeader from "./shipments-header.svelte"
  import { useShipmentsLayout } from "./use-shipments-layout.svelte.js"

  let shipments = $state.raw(sampleShipments)
  let lastAction = $state("")
  const layout = useShipmentsLayout()

  function update(id: string, change: Partial<Shipment>) {
    shipments = shipments.map(shipment =>
      shipment.id === id ? { ...shipment, ...change } : shipment,
    )
  }

  function copyId({ id }: Shipment) {
    // A browser may refuse; the note below the table still shows it.
    void navigator.clipboard?.writeText(id).catch(() => {})
    lastAction = `Copied ${id}`
  }

  function deliver({ id }: Shipment) {
    update(id, { status: "delivered", deliveredAt: NOW })
    lastAction = `${id} marked delivered`
  }

  function flag({ id }: Shipment) {
    update(id, { status: "exception" })
    lastAction = `${id} flagged as an exception`
  }

  function reset() {
    layout.resetLayout()
    lastAction = "Layout reset"
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <CopyTrackingIdItem onSelect={copyId} />
  <MarkDeliveredItem onSelect={deliver} />
  <FlagExceptionItem onSelect={flag} />
{/snippet}

<div
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot
    bind:columnSizing={layout.columnSizing}
    bind:columnPinning={layout.columnPinning}
    bind:columnVisibility={layout.columnVisibility}
    data={shipments}
    {columns}
  >
    <!-- Every column can be sorted, pinned and hidden. Numbers align right. -->
    {#snippet header({ column })}
      <DataTableColumnHeader
        class={[column.columnDef.meta?.variant === "number" && "justify-end"]}
      >
        <DataTableColumnTitle />
        <DataTableColumnActions>
          <DataTableColumnSortOptions />
          <DataTableColumnPinOptions />
          <DataTableColumnHideOptions />
        </DataTableColumnActions>
      </DataTableColumnHeader>
    {/snippet}
    {#snippet trackingCell({ row })}
      <span class="font-medium whitespace-nowrap tabular-nums">
        {row.original.id}
      </span>
    {/snippet}
    {#snippet routeCell({ row })}
      <span class="flex min-w-0 items-center gap-1.5">
        <span class="truncate">{row.original.origin}</span>
        <ArrowRight
          class="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span class="sr-only">to</span>
        <span class="truncate">{row.original.destination}</span>
      </span>
    {/snippet}
    {#snippet carrierCell({ row })}
      <span class="truncate">{row.original.carrier}</span>
    {/snippet}
    {#snippet serviceCell({ row })}
      <Badge variant="outline" class="capitalize">{row.original.service}</Badge>
    {/snippet}
    {#snippet statusCell({ row })}
      <Badge variant="secondary" class="gap-1.5 whitespace-nowrap">
        <span
          class={["size-2 rounded-full", statusDot[row.original.status]]}
          aria-hidden="true"
        ></span>
        {statusLabel[row.original.status]}
      </Badge>
    {/snippet}
    {#snippet shippedAtCell({ row })}
      <span class="whitespace-nowrap text-muted-foreground tabular-nums">
        {formatDay(row.original.shippedAt)}
      </span>
    {/snippet}
    {#snippet etaCell({ row })}
      <span
        class={[
          "whitespace-nowrap tabular-nums",
          isLate(row.original) && "font-medium text-destructive",
        ]}
      >
        {formatDay(row.original.eta)}
        {#if isLate(row.original)}
          <span class="sr-only">(late)</span>
        {/if}
      </span>
    {/snippet}
    {#snippet weightKgCell({ row })}
      <div class="text-right whitespace-nowrap tabular-nums">
        {formatWeight(row.original.weightKg)}
      </div>
    {/snippet}
    {#snippet piecesCell({ row })}
      <div class="text-right tabular-nums">{row.original.pieces}</div>
    {/snippet}
    {#snippet costUsdCell({ row })}
      <div class="text-right whitespace-nowrap tabular-nums">
        {formatCost(row.original.costUsd)}
      </div>
    {/snippet}
    {#snippet recipientCell({ row })}
      <span class="truncate">{row.original.recipient}</span>
    {/snippet}
    {#snippet referenceCell({ row })}
      <span class="whitespace-nowrap text-muted-foreground tabular-nums">
        {row.original.reference}
      </span>
    {/snippet}
    {#snippet actionsHeader()}
      <span class="sr-only">Actions</span>
    {/snippet}
    {#snippet actionsCell({ row })}
      <div class="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger>
            {#snippet child({ props })}
              <Button
                {...props}
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                aria-label={`Open actions for ${row.original.id}`}
              >
                <Ellipsis />
              </Button>
            {/snippet}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DataTableRowMenuScope row={row.original} surface="dropdown">
              {@render rowMenu()}
            </DataTableRowMenuScope>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    {/snippet}
    <DataTableColumnResize />

    <div class="flex flex-col gap-4">
      <ShipmentsHeader {shipments} />
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search shipments..."
          class="min-w-48 flex-none sm:w-72"
        />
        <DataTableFacetedFilter accessorKey="status" multiple />
        <DataTableFacetedFilter accessorKey="carrier" multiple />
        <DataTableClearFilter />
        <div class="ml-auto flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onclick={reset}>
            Reset layout
          </Button>
          <DataTableViewMenu />
        </div>
      </DataTableToolbarSection>
      <DataTable>
        <DataTableHeader />
        <DataTableBody>
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <PackageX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No shipments</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                New shipments show up here.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <SearchX class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching shipments</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try another search, or clear the filters.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableBody>
      </DataTable>
      <DataTablePagination />
      <p class="text-xs text-muted-foreground empty:sr-only" aria-live="polite">
        {lastAction}
      </p>
    </div>
  </DataTableRoot>
</div>
