<script lang="ts" generics="TData extends RowData, TValue">
  /** A slider for a column's range, for the column actions menu. */
  import type { RowData } from "@tanstack/svelte-table"
  import { DropdownMenuSeparator } from "#lib/components/ui/dropdown-menu/index.js"
  import { columnTitle } from "../lib/column-title.js"
  import { useTableFeature } from "../hooks/use-table-feature.svelte.js"
  import type { DataTableColumn, SliderFilterProps } from "../types.js"
  import TableColumnOptionsLabel from "./table-column-options-label.svelte"
  import TableSliderFilterFields from "./table-slider-filter-fields.svelte"

  let {
    class: className,
    withSeparator = true,
    ...props
  }: SliderFilterProps & {
    column: DataTableColumn<TData, TValue>
    withSeparator?: boolean
  } = $props()

  useTableFeature({ enableFilters: true })

  const title = $derived(
    columnTitle(props.column, props.column.id, props.title),
  )
</script>

{#if withSeparator}<DropdownMenuSeparator />{/if}
<!-- Not `DropdownMenuGroup`: in a popover, there is no menu around this. -->
<div role="group" aria-label="Range Filter" class={className}>
  <TableColumnOptionsLabel>
    <span>Range Filter</span>
    {#snippet help()}Set a range to filter values - {title}{/snippet}
  </TableColumnOptionsLabel>
  <!-- The fields handle their own keys. Escape still closes the menu. -->
  <div
    role="presentation"
    class="p-2"
    onkeydown={event => event.key === "Escape" || event.stopPropagation()}
  >
    <TableSliderFilterFields {...props} />
  </div>
</div>
