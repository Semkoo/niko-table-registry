<script lang="ts" generics="TData extends RowData">
  /**
   * What a column draws in one cell. Not `<FlexRender {cell}>`: that takes a
   * parent in a tree for a group, and leaves its own cells out.
   */
  import type { ComponentProps } from "svelte"
  import { FlexRender, type RowData } from "@tanstack/svelte-table"
  import type { DataTableFeatures } from "../lib/data-table-features.js"
  import type { DataTableCell } from "../types.js"

  /** `FlexRender` takes a cell's `cell` only as what a header takes too. */
  type Content = ComponentProps<
    typeof FlexRender<DataTableFeatures, TData, unknown>
  >["content"]

  let {
    cell,
    isAggregated = false,
  }: {
    cell: DataTableCell<TData>
    /** Draws the group's own value, such as a sum. */
    isAggregated?: boolean
  } = $props()

  const content = $derived.by(() => {
    const { cell: own, aggregatedCell } = cell.column.columnDef
    return ((isAggregated && aggregatedCell) || own) as Content
  })
</script>

<FlexRender {content} context={cell.getContext()} />
