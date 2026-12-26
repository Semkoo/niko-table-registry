<script lang="ts">
  import { getContext } from "svelte"
  import type { ClassValue } from "svelte/elements"
  import { FlexRender } from "@tanstack/svelte-table"
  import {
    TableHead,
    TableHeader,
    TableRow,
  } from "#lib/components/ui/table/index.js"
  import { cn } from "#lib/utils.js"
  import DataTableColumnHeaderRoot from "../components/data-table-column-header-root.svelte"
  import { dragHeadKey, type DragHead } from "../lib/drag.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
  import DataTableColumnResizeHandle from "./data-table-column-resize-handle.svelte"

  let {
    class: className,
    sticky = true,
  }: {
    class?: ClassValue
    /** Keep the header in view while the rows scroll. */
    sticky?: boolean
  } = $props()

  const context = useDataTable()
  const DraggableHead = getContext<DragHead | undefined>(dragHeadKey)
  const headerGroups = $derived(context.table.getHeaderGroups())

  // With group headers on top, the widths come from the row of real columns.
  const leafHeaders = $derived(
    headerGroups.length > 1 ? (headerGroups.at(-1)?.headers ?? []) : [],
  )

  // A group header has no box of its own: it is as wide as the columns under
  // it, and never sticks, for some of them may be pinned and some not.
  const boxOf = (id: string) => context.layout.columns.get(id)
  const isActive = (id: string) => context.activeCell?.columnIds.has(id)
</script>

{#if headerGroups.length > 0}
  {#if leafHeaders.length > 0}
    <colgroup>
      {#each leafHeaders as header (header.id)}
        <col style:width={boxOf(header.column.id)?.width} />
      {/each}
    </colgroup>
  {/if}
  <TableHeader
    class={cn(
      sticky &&
        "sticky top-0 z-30 bg-background after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:bg-border",
      className,
    )}
  >
    {#each headerGroups as group (group.id)}
      <TableRow>
        {#each group.headers as header (header.id)}
          <!-- A group's header stays above its columns. -->
          {const Head = $derived(
            DraggableHead && !header.subHeaders.length
              ? DraggableHead
              : TableHead,
          )}
          <Head
            colspan={header.colSpan > 1 ? header.colSpan : undefined}
            data-col-id={header.column.id}
            data-active-column={isActive(header.column.id) ? "true" : undefined}
            style={boxOf(header.column.id)?.headerStyle}
            class={cn(
              context.layout.isResizable && "relative truncate",
              isActive(header.column.id) &&
                "bg-primary/15! font-semibold! text-foreground!",
            )}
          >
            {#if !header.isPlaceholder}
              <DataTableColumnHeaderRoot column={header.column}>
                <FlexRender {header} />
              </DataTableColumnHeaderRoot>
              {#if context.layout.isResizable && header.column.getCanResize()}
                <DataTableColumnResizeHandle
                  {header}
                  isFlex={boxOf(header.column.id)?.isFlex}
                />
              {/if}
            {/if}
          </Head>
        {/each}
      </TableRow>
    {/each}
  </TableHeader>
{/if}
