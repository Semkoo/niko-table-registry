<script lang="ts">
  /**
   * A panel beside the table, for filters or a row's details. It draws nothing
   * itself. A button far from its panel gets its own `DataTableAside`: give
   * both the same `bind:open`.
   *
   * @example
   * <DataTableAside bind:open side="left">
   *   <DataTableAsideContent width="w-80">
   *     <DataTableAsideHeader>
   *       <DataTableAsideTitle>Filters</DataTableAsideTitle>
   *       <DataTableAsideClose />
   *     </DataTableAsideHeader>
   *   </DataTableAsideContent>
   * </DataTableAside>
   */
  import { setContext, type Snippet } from "svelte"
  import {
    dataTableAsideKey,
    type DataTableAsideContext,
  } from "../hooks/use-data-table-aside.svelte.js"

  let {
    open = $bindable(),
    side = "right",
    onOpenChange,
    children,
  }: {
    /** Without `bind:`, the panel starts as this says and keeps it itself. */
    open?: boolean
    /** The side it slides in from. */
    side?: "left" | "right"
    onOpenChange?: (open: boolean) => void
    children?: Snippet
  } = $props()

  setContext<DataTableAsideContext>(dataTableAsideKey, {
    get open() {
      return open ?? false
    },
    set open(next) {
      open = next
      onOpenChange?.(next)
    },
    get side() {
      return side
    },
  })
</script>

{@render children?.()}
