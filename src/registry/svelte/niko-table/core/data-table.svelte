<script lang="ts">
  /**
   * The scroll box and the `<table>` in it. Give it a height to scroll the rows
   * and to use `DataTableBody`'s scroll events.
   *
   * @example
   * <DataTable height={600}>
   *   <DataTableHeader />
   *   <DataTableBody onScrolledBottom={loadMore} />
   * </DataTable>
   */
  import type { Snippet } from "svelte"
  import { cn } from "#lib/utils.js"
  import { toStyle } from "../lib/styles.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableColumnResizeLine from "./data-table-column-resize-line.svelte"

  let {
    class: className = "",
    height,
    maxHeight,
    children,
  }: {
    class?: string
    /** Pixels, or any CSS length. Wins over `h-[…]` in `class`. */
    height?: number | string
    /** Defaults to `height`. Wins over `max-h-[…]` in `class`. */
    maxHeight?: number | string
    children?: Snippet
  } = $props()

  const context = useDataTable()

  const toLength = (value: number | string | undefined) =>
    typeof value === "number" ? `${value}px` : value

  /** `h-[600px]` and `max-h-[400px]` become inline styles; the rest stays. */
  const parsed = $derived.by(() => {
    let height: string | undefined
    let maxHeight: string | undefined
    const rest: string[] = []
    for (const name of className.split(/\s+/)) {
      const match = /^(max-)?h-\[([^\]]+)\]$/.exec(name)
      if (!match) rest.push(name)
      else if (match[1]) maxHeight = match[2]
      else height = match[2]
    }
    return { height, maxHeight, class: rest.join(" ") }
  })

  const style = $derived.by(() => {
    const boxHeight = toLength(height) ?? parsed.height
    return toStyle({
      height: boxHeight,
      "max-height": toLength(maxHeight) ?? parsed.maxHeight ?? boxHeight,
    })
  })
</script>

<!-- Without a tab stop the keyboard cannot scroll a table that has no control
     in it. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  bind:this={context.scrollContainer}
  data-slot="table-container"
  tabindex="0"
  class={cn(
    "relative w-full overflow-auto rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
    "[&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar]:w-2.5",
    "[&::-webkit-scrollbar-track]:bg-transparent",
    "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/40",
    "hover:[&::-webkit-scrollbar-thumb]:bg-border",
    "[&::-webkit-scrollbar-thumb:hover]:bg-border/80!",
    parsed.class,
  )}
  {style}
>
  <table
    data-slot="table"
    class="w-full caption-bottom text-sm"
    style={context.layout.tableStyle}
  >
    {@render children?.()}
  </table>
  <DataTableColumnResizeLine />
</div>
