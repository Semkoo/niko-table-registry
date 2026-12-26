<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Transaction } from "../transactions-data.js"

  let { onSelect }: { onSelect?: (transaction: Transaction) => void } = $props()

  const transaction = useDataTableRow<Transaction>()
</script>

<RowMenuItem onSelect={() => onSelect?.(transaction.current)}>
  Copy transaction ID
</RowMenuItem>
