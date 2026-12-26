<script lang="ts" generics="TData extends RowData, TValue">
  /** A column's values to pick, for the column actions menu. */
  import type { RowData } from "@tanstack/svelte-table"
  import {
    DropdownMenuGroup,
    DropdownMenuSeparator,
  } from "#lib/components/ui/dropdown-menu/index.js"
  import { columnTitle } from "../lib/column-title.js"
  import { facetedOptions } from "../lib/faceted-options.js"
  import { useTableFacetedFilter } from "../hooks/use-table-faceted-filter.svelte.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type {
    DataTableColumn,
    DataTableInstance,
    FacetedFilterProps,
  } from "../types.js"
  import TableColumnOptionsLabel from "./table-column-options-label.svelte"
  import TableFacetedFilterContent from "./table-faceted-filter-content.svelte"

  let {
    class: className,
    column,
    table,
    title: ownTitle,
    multiple = true,
    withSeparator = true,
    onValueChange,
    ...optionProps
  }: FacetedFilterProps & {
    column: DataTableColumn<TData, TValue>
    table: DataTableInstance<TData>
    withSeparator?: boolean
  } = $props()

  useTableFeature({ enableFilters: true })

  const title = $derived(columnTitle(column, column.id, ownTitle))
  const options = $derived(
    facetedOptions(table, column.id, { ...optionProps, multiple }),
  )
  const filter = useTableFacetedFilter({
    column: () => column,
    multiple: () => multiple,
    onChange: value => onValueChange?.(value),
  })

  // The list handles its own keys. The menu blocks Tab, so Tab moves to the
  // menu's first choice.
  function onkeydown(event: KeyboardEvent) {
    if (event.key === "Escape") return
    event.stopPropagation()
    if (event.key !== "Tab") return
    event.preventDefault()
    ;(event.currentTarget as Element)
      .closest('[role="menu"]')
      ?.querySelector<HTMLElement>('[role="menuitem"]')
      ?.focus()
  }
</script>

{#if withSeparator}<DropdownMenuSeparator />{/if}
<DropdownMenuGroup class={className}>
  <TableColumnOptionsLabel>
    <span>{multiple ? "Column Multi Select" : "Column Select"}</span>
    {#snippet help()}
      {multiple
        ? "Select multiple options to filter"
        : "Select a single option to filter"} - {title}
    {/snippet}
  </TableColumnOptionsLabel>
  <TableFacetedFilterContent
    {title}
    {options}
    selectedValues={filter.selectedValues}
    hasFilter={filter.hasFilter}
    {multiple}
    onSelect={filter.toggle}
    onReset={filter.clear}
    {onkeydown}
  />
</DropdownMenuGroup>
