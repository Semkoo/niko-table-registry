<script lang="ts" generics="TData extends RowData">
  /**
   * `TableViewMenu` with a grip on each column, to put the columns in another
   * order.
   */
  import type { ClassValue } from "svelte/elements"
  import GripVertical from "@lucide/svelte/icons/grip-vertical"
  import type { RowData } from "@tanstack/svelte-table"
  import { columnTitle } from "../lib/column-title.js"
  import type {
    DataTableColumn,
    DataTableInstance,
    TableViewMenuProps,
  } from "../types.js"
  import TableDndList from "./table-dnd-list.svelte"
  import TableDndListHandle from "./table-dnd-list-handle.svelte"
  import TableDndListItem from "./table-dnd-list-item.svelte"
  import TableViewMenu from "./table-view-menu.svelte"
  import TableViewMenuItem from "./table-view-menu-item.svelte"

  let {
    table,
    ...props
  }: TableViewMenuProps & {
    class?: ClassValue
    table: DataTableInstance<TData>
  } = $props()

  /** The other columns, such as the checkboxes, keep their place. */
  function setOrder(listed: DataTableColumn<TData>[]) {
    const ids = listed.map(column => column.id)
    const isListed = new Set(ids)
    let i = 0
    table.setColumnOrder(
      table
        .getAllLeafColumns()
        .map(({ id }) => (isListed.has(id) ? (ids[i++] ?? id) : id)),
    )
  }

  /** These are options of the menu's list, not a list in it. */
  const asOptions = (element: HTMLElement) =>
    element.setAttribute("role", "presentation")
</script>

<TableViewMenu {...props} {table}>
  {#snippet list({ columns, isLocked, toggle })}
    <TableDndList bind:items={() => columns, setOrder} {@attach asOptions}>
      {#snippet children({ items })}
        {#each items as column, index (column.id)}
          <TableDndListItem
            rowId={column.id}
            {index}
            class="flex items-center [&_[role=option]]:flex-1"
            {@attach asOptions}
          >
            <TableDndListHandle
              aria-label={`Reorder ${columnTitle(column, column.id)}`}
              class="size-7 border-0 bg-transparent text-muted-foreground shadow-none"
            >
              <GripVertical />
            </TableDndListHandle>
            <TableViewMenuItem
              {column}
              isLocked={isLocked(column.id)}
              onToggle={() => toggle(column.id)}
            />
          </TableDndListItem>
        {/each}
      {/snippet}
    </TableDndList>
  {/snippet}
</TableViewMenu>
