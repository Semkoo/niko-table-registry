<script lang="ts" generics="TData extends RowData">
  /** Hands the root's table to the test, with its own row type. */
  import type { RowData } from "@tanstack/svelte-table"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { DataTableInstance } from "#lib/components/niko-table/types.js"

  let { onTable }: { onTable?: (table: DataTableInstance<TData>) => void } =
    $props()

  // svelte-ignore state_referenced_locally
  onTable?.(useDataTable<TData>().table)
</script>
