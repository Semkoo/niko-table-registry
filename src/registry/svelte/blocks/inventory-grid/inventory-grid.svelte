<script lang="ts">
  import { tick } from "svelte"
  import Ellipsis from "@lucide/svelte/icons/ellipsis"
  import PackageSearch from "@lucide/svelte/icons/package-search"
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert"
  import DataTableClearFilter from "#lib/components/niko-table/components/data-table-clear-filter.svelte"
  import DataTableColumnResize from "#lib/components/niko-table/components/data-table-column-resize.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTableFacetedFilter from "#lib/components/niko-table/components/data-table-faceted-filter.svelte"
  import DataTableRowContextMenuSlot from "#lib/components/niko-table/components/data-table-row-context-menu-slot.svelte"
  import DataTableRowMenuScope from "#lib/components/niko-table/components/data-table-row-menu-scope.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import DataTableVirtualizedBody from "#lib/components/niko-table/core/data-table-virtualized-body.svelte"
  import GridCheckboxCell from "#lib/components/niko-table/grid/cells/grid-checkbox-cell.svelte"
  import GridDateCell from "#lib/components/niko-table/grid/cells/grid-date-cell.svelte"
  import GridNumberCell from "#lib/components/niko-table/grid/cells/grid-number-cell.svelte"
  import GridSelectCell from "#lib/components/niko-table/grid/cells/grid-select-cell.svelte"
  import GridTextCell from "#lib/components/niko-table/grid/cells/grid-text-cell.svelte"
  import DataGridAddRows from "#lib/components/niko-table/grid/components/data-grid-add-rows.svelte"
  import DataGridClipboard from "#lib/components/niko-table/grid/components/data-grid-clipboard.svelte"
  import DataGridFillHandle from "#lib/components/niko-table/grid/components/data-grid-fill-handle.svelte"
  import DataGridRedo from "#lib/components/niko-table/grid/components/data-grid-redo.svelte"
  import DataGridStatusBar from "#lib/components/niko-table/grid/components/data-grid-status-bar.svelte"
  import DataGridToolbar from "#lib/components/niko-table/grid/components/data-grid-toolbar.svelte"
  import DataGridUndo from "#lib/components/niko-table/grid/components/data-grid-undo.svelte"
  import DataGrid from "#lib/components/niko-table/grid/core/data-grid.svelte"
  import DataGridCell from "#lib/components/niko-table/grid/core/data-grid-cell.svelte"
  import { useDataGrid } from "#lib/components/niko-table/grid/hooks/use-data-grid.svelte.js"
  import { useGridChanges } from "#lib/components/niko-table/grid/hooks/use-grid-changes.svelte.js"
  import type { GridRow } from "#lib/components/niko-table/grid/types/grid-cell.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { columns } from "./inventory-columns.js"
  import { categoryOptions, products } from "./inventory-data.js"
  import {
    COLUMN_IDS,
    countInvalid,
    createEmptyRow,
    isLowStock,
    rawOf,
    resolveCell,
    rowsEqual,
    toRow,
    usd,
  } from "./inventory-format.js"
  import InventorySaveBar from "./inventory-save-bar.svelte"
  import InventorySummary from "./inventory-summary.svelte"
  import DeleteProductItem from "./row-actions/delete-product-item.svelte"
  import DuplicateProductItem from "./row-actions/duplicate-product-item.svelte"
  import { saveProducts } from "./save-products.js"

  /** Every row is this tall, in pixels: a cell of 36 and its border. */
  const ROW_HEIGHT = 37
  const cellClass = () =>
    "border-r border-border p-0 align-middle last:border-r-0"

  let added = 0
  const makeSku = () => `NEW-${String(++added).padStart(3, "0")}`

  const initialRows = products.map(toRow)
  /** The products as the server has them: "Discard" goes back to these. */
  let savedRows = initialRows
  const grid = useDataGrid<GridRow>({
    // Not the SKU: that cell only shows text, so typing and pasting skip it.
    columnIds: COLUMN_IDS.filter(id => id !== "sku"),
    createEmptyRow,
    initialRows,
    makeId: makeSku,
  })
  const changes = useGridChanges(grid, {
    initialRows,
    // Typing the old value back is no change.
    isEqual: rowsEqual,
  })
  const invalid = $derived(
    grid.rows.reduce((sum, row) => sum + countInvalid(row), 0),
  )

  let isSaving = $state(false)
  let lastAction = $state("")
  let page = $state<HTMLElement>()

  async function save() {
    const sent = changes.getChangeSet()
    const sentRows = grid.rows
    const ids = [...changes.dirtyRowIds]
    const count = `${ids.length} ${ids.length === 1 ? "change" : "changes"}`
    isSaving = true
    lastAction = `Saving ${count}…`
    try {
      await saveProducts(sent)
      savedRows = sentRows
      // With `sent`, an edit made while this ran stays unsaved.
      changes.reconcile({ succeededIds: ids, sent })
      lastAction = `Saved ${count}`
    } catch {
      lastAction = "Save failed. Your changes are still here."
    } finally {
      isSaving = false
    }
    // The button that had the focus is gone: keep the keyboard in the grid.
    await tick()
    if (document.activeElement === document.body)
      page?.querySelector<HTMLElement>("[data-slot=data-grid]")?.focus()
  }

  function discard() {
    grid.updateRows(() => savedRows)
    lastAction = "Discarded unsaved changes"
  }

  function duplicate(product: GridRow) {
    const sku = makeSku()
    const name = rawOf(product, "name")
    const copy: GridRow = {
      ...product,
      id: sku,
      sku: resolveCell("sku", sku),
      name: resolveCell("name", name && `${name} (copy)`),
    }
    grid.updateRows(rows =>
      rows.flatMap(row => (row.id === product.id ? [row, copy] : row)),
    )
    lastAction = `Duplicated ${name} as ${sku}`
  }

  function remove(product: GridRow) {
    grid.removeRow(product.id)
    lastAction = `Deleted ${rawOf(product, "name") || product.id}`
  }
</script>

<!-- The row's actions, put together once, for the "…" button and right-click. -->
{#snippet rowMenu()}
  <DuplicateProductItem onSelect={duplicate} />
  <DeleteProductItem onSelect={remove} />
{/snippet}

<div
  bind:this={page}
  class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
>
  <DataTableRoot data={grid.rows} {columns}>
    {#snippet skuCell({ row })}
      <span
        class="flex h-9 items-center px-2 font-mono text-xs text-muted-foreground"
      >
        {rawOf(row.original, "sku")}
      </span>
    {/snippet}
    {#snippet nameCell({ row })}
      <DataGridCell row={row.original} columnId="name">
        <GridTextCell {resolveCell} placeholder="Product" />
      </DataGridCell>
    {/snippet}
    {#snippet categoryCell({ row })}
      <DataGridCell row={row.original} columnId="category">
        <GridSelectCell options={categoryOptions} placeholder="Category" />
      </DataGridCell>
    {/snippet}
    {#snippet priceCell({ row })}
      <DataGridCell row={row.original} columnId="price">
        <GridNumberCell
          {resolveCell}
          placeholder="Price"
          format={raw => usd.format(Number(raw))}
        />
      </DataGridCell>
    {/snippet}
    {#snippet stockCell({ row })}
      <DataGridCell row={row.original} columnId="stock">
        <div class="relative">
          <GridNumberCell {resolveCell} placeholder="In stock" />
          {#if isLowStock(row.original)}
            <span
              class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-warning"
            >
              <TriangleAlert class="size-3.5" aria-hidden="true" />
              <span class="sr-only">Low stock</span>
            </span>
          {/if}
        </div>
      </DataGridCell>
    {/snippet}
    {#snippet reorderAtCell({ row })}
      <DataGridCell row={row.original} columnId="reorderAt">
        <GridNumberCell {resolveCell} placeholder="Reorder at" />
      </DataGridCell>
    {/snippet}
    {#snippet activeCell({ row })}
      <DataGridCell row={row.original} columnId="active">
        <GridCheckboxCell label="Active" />
      </DataGridCell>
    {/snippet}
    {#snippet restockDateCell({ row })}
      <DataGridCell row={row.original} columnId="restockDate">
        <GridDateCell placeholder="No date" />
      </DataGridCell>
    {/snippet}
    {#snippet actionsHeader()}
      <span class="sr-only">Actions</span>
    {/snippet}
    {#snippet actionsCell({ row })}
      <div class="flex justify-center">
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

    <DataGrid {grid} class="flex flex-col gap-4">
      <DataTableColumnResize />
      <DataGridClipboard {resolveCell} />
      <DataGridFillHandle />
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-base font-semibold">Inventory</h2>
        <InventorySummary rows={grid.rows} />
      </div>
      <DataTableToolbarSection class="flex-wrap px-0">
        <DataTableSearchFilter
          placeholder="Search by name or SKU..."
          class="min-w-48 flex-none sm:w-64"
        />
        <DataTableFacetedFilter accessorKey="category" multiple />
        <DataTableClearFilter />
        <DataGridToolbar class="ml-auto">
          <DataGridUndo />
          <DataGridRedo />
          <DataGridAddRows count={1}>Add product</DataGridAddRows>
        </DataGridToolbar>
      </DataTableToolbarSection>
      <InventorySaveBar
        unsaved={changes.dirtyRowIds.size}
        {invalid}
        {isSaving}
        onSave={save}
        onDiscard={discard}
      />
      <DataTable maxHeight={520}>
        <DataTableHeader />
        <DataTableVirtualizedBody
          estimateSize={ROW_HEIGHT}
          fixedRowHeight
          {cellClass}
        >
          <DataTableRowContextMenuSlot>
            {@render rowMenu()}
          </DataTableRowContextMenuSlot>
          <DataTableEmptyBody>
            <DataTableEmptyMessage>
              <DataTableEmptyIcon>
                <PackageSearch class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No products yet</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Add a product to get started.
              </DataTableEmptyDescription>
            </DataTableEmptyMessage>
            <DataTableEmptyFilteredMessage>
              <DataTableEmptyIcon>
                <PackageSearch class="size-12" />
              </DataTableEmptyIcon>
              <DataTableEmptyTitle>No matching products</DataTableEmptyTitle>
              <DataTableEmptyDescription>
                Try another search, or clear the filters.
              </DataTableEmptyDescription>
            </DataTableEmptyFilteredMessage>
          </DataTableEmptyBody>
        </DataTableVirtualizedBody>
      </DataTable>
      <DataGridStatusBar />
      <p class="text-xs text-muted-foreground" aria-live="polite">
        {lastAction}
      </p>
    </DataGrid>
  </DataTableRoot>
</div>
