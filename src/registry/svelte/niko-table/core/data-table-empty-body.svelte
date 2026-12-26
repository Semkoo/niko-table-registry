<script lang="ts">
  /**
   * The row shown when there are no rows. Compose it from the
   * `DataTableEmpty*` pieces.
   *
   * @example
   * <DataTableEmptyBody>
   *   <DataTableEmptyIcon><PackageOpen class="size-12" /></DataTableEmptyIcon>
   *   <DataTableEmptyMessage>
   *     <DataTableEmptyTitle>No products found</DataTableEmptyTitle>
   *   </DataTableEmptyMessage>
   *   <DataTableEmptyFilteredMessage>No matches found</DataTableEmptyFilteredMessage>
   * </DataTableEmptyBody>
   */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { TableCell, TableRow } from "#lib/components/ui/table/index.js"
  import DataTableEmptyState from "../components/data-table-empty-state.svelte"
  import { isGlobalFilterActive } from "../lib/filter-functions.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  let {
    class: className,
    colSpan,
    children,
  }: { class?: ClassValue; colSpan?: number; children?: Snippet } = $props()

  const context = useDataTable()
  const { table } = context

  const isEmpty = $derived(
    context.isReady &&
      !context.isLoading &&
      table.getRowModel().rows.length === 0,
  )
  const isFiltered = $derived(
    isGlobalFilterActive(table.atoms.globalFilter?.get()) ||
      (table.atoms.columnFilters?.get().length ?? 0) > 0,
  )
  const span = $derived(
    colSpan ?? (table.getVisibleLeafColumns().length || context.columns.length),
  )
</script>

{#if isEmpty}
  <TableRow>
    <TableCell colspan={span} class={className}>
      <DataTableEmptyState {isFiltered}>
        {@render children?.()}
      </DataTableEmptyState>
    </TableCell>
  </TableRow>
{/if}
