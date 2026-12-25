<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from "vue"
import { createReusableTemplate } from "@vueuse/core"
import { MoreHorizontal, PackageSearch, TriangleAlert } from "@lucide/vue"
import DataTableClearFilter from "@/components/niko-table/components/DataTableClearFilter.vue"
import DataTableColumnResize from "@/components/niko-table/components/DataTableColumnResize.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTableFacetedFilter from "@/components/niko-table/components/DataTableFacetedFilter.vue"
import DataTableRowContextMenuSlot from "@/components/niko-table/components/DataTableRowContextMenuSlot.vue"
import DataTableRowMenuScope from "@/components/niko-table/components/DataTableRowMenuScope.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import DataTableVirtualizedBody from "@/components/niko-table/core/DataTableVirtualizedBody.vue"
import GridCheckboxCell from "@/components/niko-table/grid/cells/GridCheckboxCell.vue"
import GridDateCell from "@/components/niko-table/grid/cells/GridDateCell.vue"
import GridNumberCell from "@/components/niko-table/grid/cells/GridNumberCell.vue"
import GridSelectCell from "@/components/niko-table/grid/cells/GridSelectCell.vue"
import GridTextCell from "@/components/niko-table/grid/cells/GridTextCell.vue"
import DataGridAddRows from "@/components/niko-table/grid/components/DataGridAddRows.vue"
import DataGridClipboard from "@/components/niko-table/grid/components/DataGridClipboard.vue"
import DataGridFillHandle from "@/components/niko-table/grid/components/DataGridFillHandle.vue"
import DataGridRedo from "@/components/niko-table/grid/components/DataGridRedo.vue"
import DataGridStatusBar from "@/components/niko-table/grid/components/DataGridStatusBar.vue"
import DataGridToolbar from "@/components/niko-table/grid/components/DataGridToolbar.vue"
import DataGridUndo from "@/components/niko-table/grid/components/DataGridUndo.vue"
import DataGrid from "@/components/niko-table/grid/core/DataGrid.vue"
import DataGridCell from "@/components/niko-table/grid/core/DataGridCell.vue"
import { useDataGrid } from "@/components/niko-table/grid/lib/use-data-grid"
import { useGridChanges } from "@/components/niko-table/grid/lib/use-grid-changes"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import InventorySaveBar from "./InventorySaveBar.vue"
import InventorySummary from "./InventorySummary.vue"
import DeleteProductItem from "./row-actions/DeleteProductItem.vue"
import DuplicateProductItem from "./row-actions/DuplicateProductItem.vue"
import { columns } from "./inventory-columns"
import { categoryOptions, products } from "./inventory-data"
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
} from "./inventory-format"
import { saveProducts } from "./save-products"

/** Every row is this tall, in pixels: a cell of 36 and its border. */
const ROW_HEIGHT = 37
const cellClass = () =>
  "border-r border-border p-0 align-middle last:border-r-0"

let added = 0
const makeSku = () => `NEW-${String(++added).padStart(3, "0")}`

/** The products as the server has them: "Discard" goes back to these. */
let savedRows = products.map(toRow)
const grid = useDataGrid<GridRow>({
  // Not the SKU: that cell only shows text, so typing and pasting skip it.
  columnIds: COLUMN_IDS.filter(id => id !== "sku"),
  createEmptyRow,
  initialRows: savedRows,
  makeId: makeSku,
})
const changes = useGridChanges(grid, {
  initialRows: savedRows,
  // Typing the old value back is no change.
  isEqual: rowsEqual,
})
const invalid = computed(() =>
  grid.rows.reduce((sum, row) => sum + countInvalid(row), 0),
)

const isSaving = ref(false)
const lastAction = ref("")
const page = useTemplateRef("page")

async function save() {
  const sent = changes.getChangeSet()
  const sentRows = grid.rows
  const ids = [...changes.dirtyRowIds]
  const count = `${ids.length} ${ids.length === 1 ? "change" : "changes"}`
  isSaving.value = true
  lastAction.value = `Saving ${count}…`
  try {
    await saveProducts(sent)
    savedRows = sentRows
    // With `sent`, an edit made while this ran stays unsaved.
    changes.reconcile({ succeededIds: ids, sent })
    lastAction.value = `Saved ${count}`
  } catch {
    lastAction.value = "Save failed. Your changes are still here."
  } finally {
    isSaving.value = false
  }
  // The button that had the focus is gone: keep the keyboard in the grid.
  await nextTick()
  if (document.activeElement === document.body)
    page.value?.querySelector<HTMLElement>("[role=grid]")?.focus()
}

function discard() {
  grid.updateRows(() => savedRows)
  lastAction.value = "Discarded unsaved changes"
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
  lastAction.value = `Duplicated ${name} as ${sku}`
}

function remove(product: GridRow) {
  grid.removeRow(product.id)
  lastAction.value = `Deleted ${rawOf(product, "name") || product.id}`
}

// The row's actions, put together once, for the "…" button and right-click.
const [DefineRowMenu, RowMenu] = createReusableTemplate()
</script>

<template>
  <div
    ref="page"
    class="w-full rounded-xl border bg-card p-4 text-card-foreground shadow-sm"
  >
    <DefineRowMenu>
      <DuplicateProductItem @select="duplicate" />
      <DeleteProductItem @select="remove" />
    </DefineRowMenu>
    <DataTableRoot :data="grid.rows" :columns="columns">
      <template #sku-cell="{ row }">
        <span
          class="flex h-9 items-center px-2 font-mono text-xs text-muted-foreground"
          >{{ rawOf(row.original, "sku") }}</span
        >
      </template>
      <template #name-cell="{ row }">
        <DataGridCell :row="row.original" column-id="name">
          <GridTextCell :resolve-cell="resolveCell" placeholder="Product" />
        </DataGridCell>
      </template>
      <template #category-cell="{ row }">
        <DataGridCell :row="row.original" column-id="category">
          <GridSelectCell :options="categoryOptions" placeholder="Category" />
        </DataGridCell>
      </template>
      <template #price-cell="{ row }">
        <DataGridCell :row="row.original" column-id="price">
          <GridNumberCell
            :resolve-cell="resolveCell"
            placeholder="Price"
            :format="raw => usd.format(Number(raw))"
          />
        </DataGridCell>
      </template>
      <template #stock-cell="{ row }">
        <DataGridCell :row="row.original" column-id="stock">
          <div class="relative">
            <GridNumberCell
              :resolve-cell="resolveCell"
              placeholder="In stock"
            />
            <span
              v-if="isLowStock(row.original)"
              class="pointer-events-none absolute inset-y-0 left-2 flex items-center text-warning"
            >
              <TriangleAlert class="size-3.5" aria-hidden="true" />
              <span class="sr-only">Low stock</span>
            </span>
          </div>
        </DataGridCell>
      </template>
      <template #reorderAt-cell="{ row }">
        <DataGridCell :row="row.original" column-id="reorderAt">
          <GridNumberCell
            :resolve-cell="resolveCell"
            placeholder="Reorder at"
          />
        </DataGridCell>
      </template>
      <template #active-cell="{ row }">
        <DataGridCell :row="row.original" column-id="active">
          <GridCheckboxCell label="Active" />
        </DataGridCell>
      </template>
      <template #restockDate-cell="{ row }">
        <DataGridCell :row="row.original" column-id="restockDate">
          <GridDateCell placeholder="No date" />
        </DataGridCell>
      </template>
      <template #actions-header><span class="sr-only">Actions</span></template>
      <template #actions-cell="{ row }">
        <div class="flex justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                class="size-8"
                :aria-label="`Open actions for ${row.original.id}`"
              >
                <MoreHorizontal class="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DataTableRowMenuScope :row="row.original" surface="dropdown">
                <RowMenu />
              </DataTableRowMenuScope>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </template>

      <DataGrid :grid="grid" class="flex flex-col gap-4">
        <DataTableColumnResize />
        <DataGridClipboard :resolve-cell="resolveCell" />
        <DataGridFillHandle />
        <div class="flex flex-wrap items-end justify-between gap-3">
          <h2 class="text-base font-semibold">Inventory</h2>
          <InventorySummary :rows="grid.rows" />
        </div>
        <DataTableToolbarSection class="flex-wrap px-0">
          <DataTableSearchFilter
            placeholder="Search by name or SKU..."
            class="min-w-48 flex-none sm:w-64"
          />
          <DataTableFacetedFilter accessor-key="category" multiple />
          <DataTableClearFilter />
          <DataGridToolbar class="ml-auto">
            <DataGridUndo />
            <DataGridRedo />
            <DataGridAddRows :count="1">Add product</DataGridAddRows>
          </DataGridToolbar>
        </DataTableToolbarSection>
        <InventorySaveBar
          :unsaved="changes.dirtyRowIds.size"
          :invalid="invalid"
          :is-saving="isSaving"
          @save="save"
          @discard="discard"
        />
        <DataTable :max-height="520">
          <DataTableHeader />
          <DataTableVirtualizedBody
            :estimate-size="ROW_HEIGHT"
            fixed-row-height
            :cell-class="cellClass"
          >
            <DataTableRowContextMenuSlot>
              <RowMenu />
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
          {{ lastAction }}
        </p>
      </DataGrid>
    </DataTableRoot>
  </div>
</template>
