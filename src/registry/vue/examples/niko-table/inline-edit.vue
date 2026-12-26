<script setup lang="ts">
import { nextTick, reactive, ref, useId } from "vue"
import {
  AlertCircle,
  Check,
  PackageSearch,
  Pencil,
  SearchX,
  X,
} from "@lucide/vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableColumnSortMenu from "@/components/niko-table/components/DataTableColumnSortMenu.vue"
import DataTableColumnTitle from "@/components/niko-table/components/DataTableColumnTitle.vue"
import DataTableEmptyDescription from "@/components/niko-table/components/DataTableEmptyDescription.vue"
import DataTableEmptyFilteredMessage from "@/components/niko-table/components/DataTableEmptyFilteredMessage.vue"
import DataTableEmptyIcon from "@/components/niko-table/components/DataTableEmptyIcon.vue"
import DataTableEmptyMessage from "@/components/niko-table/components/DataTableEmptyMessage.vue"
import DataTableEmptyTitle from "@/components/niko-table/components/DataTableEmptyTitle.vue"
import DataTablePagination from "@/components/niko-table/components/DataTablePagination.vue"
import DataTableSearchFilter from "@/components/niko-table/components/DataTableSearchFilter.vue"
import DataTableToolbarSection from "@/components/niko-table/components/DataTableToolbarSection.vue"
import DataTableViewMenu from "@/components/niko-table/components/DataTableViewMenu.vue"
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import TableStateCard from "./shared/TableStateCard.vue"

type Product = {
  id: string
  name: string
  category: string
  price: number
  stock: number
}

const columns: DataTableColumns<Product> = [
  { accessorKey: "name" },
  { accessorKey: "category" },
  { accessorKey: "price", meta: { variant: "number" } },
  { accessorKey: "stock", meta: { variant: "number" } },
  { id: "actions", size: 88, enableSorting: false, enableHiding: false },
]

const initialData: Product[] = [
  {
    id: "1",
    name: "Wireless Headphones",
    category: "Electronics",
    price: 79.99,
    stock: 120,
  },
  {
    id: "2",
    name: "Running Shoes",
    category: "Sports",
    price: 59.99,
    stock: 85,
  },
  {
    id: "3",
    name: "Coffee Maker",
    category: "Appliances",
    price: 49.99,
    stock: 200,
  },
  { id: "4", name: "Yoga Mat", category: "Sports", price: 29.99, stock: 310 },
  {
    id: "5",
    name: "Desk Lamp",
    category: "Furniture",
    price: 39.99,
    stock: 150,
  },
  {
    id: "6",
    name: "Bluetooth Speaker",
    category: "Electronics",
    price: 89.99,
    stock: 65,
  },
  {
    id: "7",
    name: "Water Bottle",
    category: "Sports",
    price: 19.99,
    stock: 400,
  },
  {
    id: "8",
    name: "Air Purifier",
    category: "Appliances",
    price: 129.99,
    stock: 40,
  },
]

const data = ref(initialData)

const editingId = ref<string>()
const draft = reactive({ name: "", price: "" })
const errors = reactive({ name: "", price: "" })

function edit({ id, name, price }: Product) {
  editingId.value = id
  Object.assign(draft, { name, price: String(price) })
  Object.assign(errors, { name: "", price: "" })
}

const uid = useId()
async function close() {
  const button = `${uid}-edit-${editingId.value}`
  editingId.value = undefined
  // The field is gone: keep the focus in its row.
  await nextTick()
  document.getElementById(button)?.focus()
}

function save() {
  const name = draft.name.trim()
  const price = Number(draft.price)
  errors.name = name ? "" : "Name is required"
  errors.price = price > 0 ? "" : "Enter a positive price"
  if (errors.name || errors.price) return
  data.value = data.value.map(product =>
    product.id === editingId.value ? { ...product, name, price } : product,
  )
  void close()
}

function handleKeydown(event: KeyboardEvent) {
  // The keys that confirm Japanese or Chinese text are not ours. Safari sends
  // that Enter after the composition ends, as keyCode 229.
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === "Enter") {
    // Else the same key press also clicks the Edit button it goes back to.
    event.preventDefault()
    save()
  } else if (event.key === "Escape") void close()
}

const vFocus = { mounted: (el: HTMLElement) => el.focus() }
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <template #header>
      <DataTableColumnHeader>
        <DataTableColumnTitle />
        <DataTableColumnSortMenu />
      </DataTableColumnHeader>
    </template>
    <template #name-cell="{ row }">
      <template v-if="row.id === editingId">
        <Input
          v-model="draft.name"
          v-focus
          class="h-7 w-36"
          aria-label="Name"
          :aria-invalid="!!errors.name"
          @keydown="handleKeydown"
        />
        <p
          v-if="errors.name"
          role="alert"
          class="mt-1 flex items-center gap-1 text-xs text-destructive"
        >
          <AlertCircle class="size-3" />
          {{ errors.name }}
        </p>
      </template>
      <span v-else class="font-medium">{{ row.original.name }}</span>
    </template>
    <template #category-cell="{ row }"
      ><Badge variant="secondary">{{ row.original.category }}</Badge></template
    >
    <template #price-cell="{ row }">
      <template v-if="row.id === editingId">
        <Input
          v-model="draft.price"
          type="number"
          min="0"
          step="0.01"
          class="h-7 w-20"
          aria-label="Price in dollars"
          :aria-invalid="!!errors.price"
          @keydown="handleKeydown"
        />
        <p
          v-if="errors.price"
          role="alert"
          class="mt-1 flex items-center gap-1 text-xs text-destructive"
        >
          <AlertCircle class="size-3" />
          {{ errors.price }}
        </p>
      </template>
      <span v-else class="tabular-nums"
        >${{ row.original.price.toFixed(2) }}</span
      >
    </template>
    <template #actions-header><span class="sr-only">Actions</span></template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end gap-1">
        <template v-if="row.id === editingId">
          <Button size="icon-sm" variant="ghost" aria-label="Save" @click="save"
            ><Check
          /></Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Cancel"
            @click="close"
            ><X
          /></Button>
        </template>
        <Button
          v-else
          :id="`${uid}-edit-${row.id}`"
          size="icon-sm"
          variant="ghost"
          :aria-label="`Edit ${row.original.name}`"
          @click="edit(row.original)"
          ><Pencil
        /></Button>
      </div>
    </template>

    <DataTableToolbarSection>
      <DataTableSearchFilter placeholder="Search products..." />
      <DataTableViewMenu />
    </DataTableToolbarSection>
    <DataTable>
      <DataTableHeader />
      <DataTableBody>
        <DataTableEmptyBody>
          <DataTableEmptyMessage>
            <DataTableEmptyIcon
              ><PackageSearch class="size-12"
            /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >There are no products to display at this
              time.</DataTableEmptyDescription
            >
          </DataTableEmptyMessage>
          <DataTableEmptyFilteredMessage>
            <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
            <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
            <DataTableEmptyDescription
              >Try adjusting your search to find what you're looking
              for.</DataTableEmptyDescription
            >
          </DataTableEmptyFilteredMessage>
        </DataTableEmptyBody>
      </DataTableBody>
    </DataTable>
    <DataTablePagination />
    <TableStateCard @reset="editingId = undefined">
      <dt>Editing row:</dt>
      <dd>{{ editingId ?? "None" }}</dd>
    </TableStateCard>
  </DataTableRoot>
</template>
