<script lang="ts">
  import RowMenuItem from "#lib/components/niko-table/components/row-menu-item.svelte"
  import { useDataTableRow } from "#lib/components/niko-table/hooks/row-menu.svelte.js"
  import type { Invoice } from "../invoices-data.js"

  let { onSelect }: { onSelect?: (invoice: Invoice) => void } = $props()

  const invoice = useDataTableRow<Invoice>()
</script>

<RowMenuItem onSelect={() => onSelect?.(invoice.current)}>
  Copy invoice link
</RowMenuItem>
