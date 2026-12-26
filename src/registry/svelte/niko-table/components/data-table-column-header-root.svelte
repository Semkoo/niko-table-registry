<script lang="ts" generics="TData extends RowData">
  /** Tells the header pieces inside it which column they are for. */
  import type { Snippet } from "svelte"
  import type { RowData } from "@tanstack/svelte-table"
  import { setColumnHeader } from "../hooks/use-column-header.svelte.js"
  import type { DataTableColumn } from "../types.js"

  let {
    column,
    children,
  }: { column: DataTableColumn<TData>; children?: Snippet } = $props()

  setColumnHeader<TData, unknown>({
    get column() {
      return column
    },
  })
</script>

{@render children?.()}
