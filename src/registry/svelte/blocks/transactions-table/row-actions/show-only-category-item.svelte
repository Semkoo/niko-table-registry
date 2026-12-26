<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import { useDataTable } from "#lib/components/niko-table/hooks/use-data-table.svelte.js"
  import type { Transaction } from "../transactions-data.js"
  import { pickedValues } from "../transactions-filters.js"

  let { onSelect }: { onSelect?: (transaction: Transaction) => void } = $props()

  const transaction = useDataTableRow<Transaction>()
  const { table } = useDataTable<Transaction>()

  const isOnlyCategory = $derived.by(() => {
    const picked = pickedValues(table.atoms.columnFilters.get(), "category")
    return picked.length === 1 && picked[0] === transaction.current.category
  })
</script>

<RowMenuItem
  disabled={isOnlyCategory}
  onSelect={() => onSelect?.(transaction.current)}
>
  Show only {transaction.current.category}
</RowMenuItem>
