<script setup lang="ts">
import { h, reactive, ref, type Component, type VNode } from "vue"
import { Check, PackageSearch, Pencil, SearchX, X } from "@lucide/vue"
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
import DataTable from "@/components/niko-table/core/DataTable.vue"
import DataTableBody from "@/components/niko-table/core/DataTableBody.vue"
import DataTableEmptyBody from "@/components/niko-table/core/DataTableEmptyBody.vue"
import DataTableHeader from "@/components/niko-table/core/DataTableHeader.vue"
import DataTableRoot from "@/components/niko-table/core/DataTableRoot.vue"
import {
  FILTER_VARIANTS,
  SYSTEM_COLUMN_IDS,
} from "@/components/niko-table/lib/constants"
import type { DataTableColumns } from "@/components/niko-table/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Product = {
  id: string
  name: string
  category: string
  price: number
  stock: number
}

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

// ---- The row being edited ----

type Field = "name" | "price"

const editingId = ref<string>()
const draft = reactive({ name: "", price: "" })
const errors = reactive({ name: "", price: "" })

function edit({ id, name, price }: Product) {
  editingId.value = id
  Object.assign(draft, { name, price: String(price) })
  Object.assign(errors, { name: "", price: "" })
}

function cancel() {
  editingId.value = undefined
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
  cancel()
}

const field = (name: Field, props: Record<string, unknown>) =>
  h("div", [
    h(Input, {
      ...props,
      modelValue: draft[name],
      "onUpdate:modelValue": value => {
        draft[name] = String(value)
        errors[name] = ""
      },
      "aria-label": name === "name" ? "Name" : "Price in dollars",
      "aria-invalid": !!errors[name],
      onKeydown: (event: KeyboardEvent) => {
        if (event.key === "Enter") save()
        if (event.key === "Escape") cancel()
      },
    }),
    errors[name] &&
      h(
        "p",
        { class: "mt-1 text-xs text-destructive", role: "alert" },
        errors[name],
      ),
  ])

const iconButton = (label: string, icon: Component, onClick: () => void) =>
  h(
    Button,
    {
      size: "icon",
      variant: "ghost",
      class: "size-7",
      "aria-label": label,
      onClick,
    },
    () => h(icon),
  )

// ---- Columns ----

const sortHeader = () =>
  h(DataTableColumnHeader, () => [
    h(DataTableColumnTitle),
    h(DataTableColumnSortMenu),
  ])

const columns: DataTableColumns<Product> = [
  {
    accessorKey: "name",
    header: sortHeader,
    cell: ({ row }) =>
      row.id === editingId.value
        ? field("name", {
            class: "h-7 w-48",
            onVnodeMounted: ({ el }: VNode) => (el as HTMLElement).focus(),
          })
        : h("span", { class: "font-medium" }, row.original.name),
  },
  {
    accessorKey: "category",
    header: sortHeader,
    cell: ({ row }) =>
      h(Badge, { variant: "secondary" }, () => row.original.category),
  },
  {
    accessorKey: "price",
    header: sortHeader,
    meta: { variant: FILTER_VARIANTS.NUMBER },
    cell: ({ row }) =>
      row.id === editingId.value
        ? field("price", {
            class: "h-7 w-28",
            type: "number",
            min: 0,
            step: 0.01,
          })
        : h(
            "span",
            { class: "tabular-nums" },
            `$${row.original.price.toFixed(2)}`,
          ),
  },
  {
    accessorKey: "stock",
    header: sortHeader,
    meta: { variant: FILTER_VARIANTS.NUMBER },
  },
  {
    id: SYSTEM_COLUMN_IDS.ACTIONS,
    size: 88,
    cell: ({ row }) =>
      h(
        "div",
        { class: "flex justify-end gap-1" },
        row.id === editingId.value
          ? [iconButton("Save", Check, save), iconButton("Cancel", X, cancel)]
          : iconButton(`Edit ${row.original.name}`, Pencil, () =>
              edit(row.original),
            ),
      ),
  },
]
</script>

<template>
  <DataTableRoot :data="data" :columns="columns">
    <DataTableToolbarSection>
      <DataTableSearchFilter placeholder="Search products..." />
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
  </DataTableRoot>
</template>
