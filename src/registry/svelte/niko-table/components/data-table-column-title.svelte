<script lang="ts">
  /** The title of the column this header is for. */
  import type { Snippet } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import TableColumnTitle from "../filters/table-column-title.svelte"
  import { useColumnHeader } from "../hooks/use-column-header.svelte.js"

  let props: { class?: ClassValue; title?: string; children?: Snippet } =
    $props()

  const header = useColumnHeader()
</script>

<TableColumnTitle {...props} column={header.column} />
