<script lang="ts">
  /** Where the edge of the column being dragged will go. */
  import { toStyle } from "../lib/styles.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"

  const context = useDataTable()

  const drag = $derived.by(() => {
    if (context.flexResize) return context.flexResize
    const resizing = context.table.atoms.columnResizing?.get()
    return resizing?.isResizingColumn
      ? {
          columnId: resizing.isResizingColumn,
          offset: resizing.deltaOffset ?? 0,
        }
      : undefined
  })

  const style = $derived.by(() => {
    const box = context.scrollContainer
    if (!drag || !box) return undefined
    const id = CSS.escape(drag.columnId)
    const header = box.querySelector(`thead [data-col-id="${id}"]`)
    if (!header) return undefined
    const left =
      header.getBoundingClientRect().right -
      box.getBoundingClientRect().left +
      box.scrollLeft +
      drag.offset
    return toStyle({ left: `${left}px`, height: `${box.scrollHeight}px` })
  })
</script>

{#if style}
  <div
    aria-hidden="true"
    data-slot="column-resize-preview"
    class="pointer-events-none absolute top-0 z-40 w-px bg-primary"
    {style}
  ></div>
{/if}
