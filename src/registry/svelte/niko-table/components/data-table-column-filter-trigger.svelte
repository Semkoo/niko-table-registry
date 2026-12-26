<script lang="ts">
  /** The funnel button of the column this header is for. */
  import type { ComponentProps } from "svelte"
  import type { Button } from "#lib/components/ui/button/index.js"
  import TableColumnFilterTrigger from "../filters/table-column-filter-trigger.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: ComponentProps<typeof Button> = $props()

  const header = useColumnHeader()
</script>

<TableColumnFilterTrigger {...props} column={header.column} />
