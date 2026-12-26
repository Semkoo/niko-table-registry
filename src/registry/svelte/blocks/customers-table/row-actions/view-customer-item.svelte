<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Customer } from "../customers-data.js"

  let { onSelect }: { onSelect?: (customer: Customer) => void } = $props()

  const customer = useDataTableRow<Customer>()
</script>

<RowMenuItem onSelect={() => onSelect?.(customer.current)}>
  View customer
</RowMenuItem>
