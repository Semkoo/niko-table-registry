<script lang="ts">
  import { tick } from "svelte"
  import Check from "@lucide/svelte/icons/check"
  import CircleAlert from "@lucide/svelte/icons/circle-alert"
  import PackageSearch from "@lucide/svelte/icons/package-search"
  import Pencil from "@lucide/svelte/icons/pencil"
  import SearchX from "@lucide/svelte/icons/search-x"
  import X from "@lucide/svelte/icons/x"
  import DataTableColumnHeader from "#lib/components/niko-table/components/data-table-column-header.svelte"
  import DataTableColumnSortMenu from "#lib/components/niko-table/components/data-table-column-sort-menu.svelte"
  import DataTableColumnTitle from "#lib/components/niko-table/components/data-table-column-title.svelte"
  import DataTableEmptyDescription from "#lib/components/niko-table/components/data-table-empty-description.svelte"
  import DataTableEmptyFilteredMessage from "#lib/components/niko-table/components/data-table-empty-filtered-message.svelte"
  import DataTableEmptyIcon from "#lib/components/niko-table/components/data-table-empty-icon.svelte"
  import DataTableEmptyMessage from "#lib/components/niko-table/components/data-table-empty-message.svelte"
  import DataTableEmptyTitle from "#lib/components/niko-table/components/data-table-empty-title.svelte"
  import DataTablePagination from "#lib/components/niko-table/components/data-table-pagination.svelte"
  import DataTableSearchFilter from "#lib/components/niko-table/components/data-table-search-filter.svelte"
  import DataTableToolbarSection from "#lib/components/niko-table/components/data-table-toolbar-section.svelte"
  import DataTableViewMenu from "#lib/components/niko-table/components/data-table-view-menu.svelte"
  import DataTable from "#lib/components/niko-table/core/data-table.svelte"
  import DataTableBody from "#lib/components/niko-table/core/data-table-body.svelte"
  import DataTableEmptyBody from "#lib/components/niko-table/core/data-table-empty-body.svelte"
  import DataTableHeader from "#lib/components/niko-table/core/data-table-header.svelte"
  import DataTableRoot from "#lib/components/niko-table/core/data-table-root.svelte"
  import type { DataTableColumns } from "#lib/components/niko-table/types.js"
  import { Badge } from "#lib/components/ui/badge/index.js"
  import { Button } from "#lib/components/ui/button/index.js"
  import { Input } from "#lib/components/ui/input/index.js"
  import TableStateCard from "./shared/table-state-card.svelte"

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

  let data = $state.raw<Product[]>([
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
  ])

  const uid = $props.id()
  let editingId = $state<string>()
  // Kept next to the table: the row stays as it was until you save.
  const draft = $state<{ name: string; price: number | null }>({
    name: "",
    price: null,
  })
  const errors = $state({ name: "", price: "" })

  function edit({ id, name, price }: Product) {
    editingId = id
    Object.assign(draft, { name, price })
    Object.assign(errors, { name: "", price: "" })
  }

  async function close() {
    const button = `${uid}-edit-${editingId}`
    editingId = undefined
    // The field is gone: keep the focus in its row.
    await tick()
    document.getElementById(button)?.focus()
  }

  function save() {
    const name = draft.name.trim()
    const price = draft.price ?? 0
    errors.name = name ? "" : "Name is required"
    errors.price = price > 0 ? "" : "Enter a positive price"
    if (errors.name || errors.price) return
    data = data.map(product =>
      product.id === editingId ? { ...product, name, price } : product,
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
</script>

<DataTableRoot {data} {columns}>
  {#snippet header()}
    <DataTableColumnHeader>
      <DataTableColumnTitle /><DataTableColumnSortMenu />
    </DataTableColumnHeader>
  {/snippet}
  {#snippet nameCell({ row })}
    {#if row.id === editingId}
      <Input
        bind:value={draft.name}
        {@attach input => input.focus()}
        class="h-7 w-36"
        aria-label="Name"
        aria-invalid={!!errors.name}
        onkeydown={handleKeydown}
      />
      {#if errors.name}
        <p
          role="alert"
          class="mt-1 flex items-center gap-1 text-xs text-destructive"
        >
          <CircleAlert class="size-3" />
          {errors.name}
        </p>
      {/if}
    {:else}
      <span class="font-medium">{row.original.name}</span>
    {/if}
  {/snippet}
  {#snippet categoryCell({ row })}
    <Badge variant="secondary">{row.original.category}</Badge>
  {/snippet}
  {#snippet priceCell({ row })}
    {#if row.id === editingId}
      <Input
        bind:value={draft.price}
        type="number"
        min="0"
        step="0.01"
        class="h-7 w-20"
        aria-label="Price in dollars"
        aria-invalid={!!errors.price}
        onkeydown={handleKeydown}
      />
      {#if errors.price}
        <p
          role="alert"
          class="mt-1 flex items-center gap-1 text-xs text-destructive"
        >
          <CircleAlert class="size-3" />
          {errors.price}
        </p>
      {/if}
    {:else}
      <span class="tabular-nums">${row.original.price.toFixed(2)}</span>
    {/if}
  {/snippet}
  {#snippet actionsHeader()}<span class="sr-only">Actions</span>{/snippet}
  {#snippet actionsCell({ row })}
    <div class="flex justify-end gap-1">
      {#if row.id === editingId}
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Save"
          onclick={save}
        >
          <Check />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Cancel"
          onclick={close}
        >
          <X />
        </Button>
      {:else}
        <Button
          id={`${uid}-edit-${row.id}`}
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={`Edit ${row.original.name}`}
          onclick={() => edit(row.original)}
        >
          <Pencil />
        </Button>
      {/if}
    </div>
  {/snippet}

  <DataTableToolbarSection class="justify-between">
    <DataTableSearchFilter placeholder="Search products..." />
    <DataTableViewMenu />
  </DataTableToolbarSection>
  <DataTable>
    <DataTableHeader />
    <DataTableBody>
      <DataTableEmptyBody>
        <DataTableEmptyMessage>
          <DataTableEmptyIcon>
            <PackageSearch class="size-12" />
          </DataTableEmptyIcon>
          <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
          <DataTableEmptyDescription>
            There are no products to display at this time.
          </DataTableEmptyDescription>
        </DataTableEmptyMessage>
        <DataTableEmptyFilteredMessage>
          <DataTableEmptyIcon><SearchX class="size-12" /></DataTableEmptyIcon>
          <DataTableEmptyTitle>No matches found</DataTableEmptyTitle>
          <DataTableEmptyDescription>
            Try adjusting your search to find what you're looking for.
          </DataTableEmptyDescription>
        </DataTableEmptyFilteredMessage>
      </DataTableEmptyBody>
    </DataTableBody>
  </DataTable>
  <DataTablePagination />
  <TableStateCard onReset={() => (editingId = undefined)}>
    <dt>Editing row:</dt>
    <dd>{editingId ?? "None"}</dd>
  </TableStateCard>
</DataTableRoot>
