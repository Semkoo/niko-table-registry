<script lang="ts" generics="TData extends RowData">
  /**
   * The grip on a header's edge. Drag it, move it with the arrow keys (Shift for
   * bigger steps), or fit the column with a double-click or Enter.
   */
  import { onDestroy } from "svelte"
  import type { RowData } from "@tanstack/svelte-table"
  import { cn } from "#lib/utils.js"
  import { autosizeColumn, sizeLimits } from "../lib/autosize-column.js"
  import { useDataTable } from "../lib/use-data-table.svelte.js"
  import type { DataTableHeader } from "../types.js"

  let {
    header,
    isFlex = false,
  }: {
    header: DataTableHeader<TData>
    /**
     * This column takes the width the others leave. The table has no size for it
     * to drag, so it starts from the width on screen; once dragged it keeps its
     * own width, and the next column fills.
     */
    isFlex?: boolean
  } = $props()

  const STEP = 8
  const LARGE_STEP = 40

  const context = useDataTable<TData>()
  const { table } = context

  const limits = $derived(sizeLimits(header))
  const isResizing = $derived(
    header.column.getIsResizing() ||
      context.flexResize?.columnId === header.column.id,
  )

  const setSize = (next: (size: number | undefined) => number) =>
    table.setColumnSizing(sizes => {
      const { id } = header.column
      const { min, max } = limits
      return { ...sizes, [id]: Math.min(Math.max(next(sizes[id]), min), max) }
    })

  const renderedWidth = (handle: Element) =>
    handle.closest("[data-col-id]")?.getBoundingClientRect().width ?? 0

  // A column nobody has resized can be wider on screen than its size says, so a
  // screen reader gets the width on screen.
  let focusedWidth = $state<number>()
  const valueNow = $derived.by(() => {
    const { column } = header
    const isSized = table.atoms.columnSizing?.get()[column.id] !== undefined
    return Math.round(
      isSized ? column.getSize() : (focusedWidth ?? column.getSize()),
    )
  })

  function startResize(event: MouseEvent | TouchEvent) {
    event.stopPropagation()
    if (!isFlex) header.getResizeHandler()(event)
  }

  let stopFlexResize = () => {}
  onDestroy(() => stopFlexResize())

  function startFlexResize(event: PointerEvent) {
    event.stopPropagation()
    if (!isFlex) return
    event.preventDefault()
    stopFlexResize()
    const columnId = header.column.id
    const startX = event.clientX
    const startWidth = renderedWidth(event.currentTarget as Element)
    const listeners = new AbortController()
    const { signal } = listeners

    stopFlexResize = () => {
      listeners.abort()
      context.flexResize = undefined
      stopFlexResize = () => {}
    }
    context.flexResize = { columnId, offset: 0 }
    window.addEventListener(
      "pointermove",
      ({ clientX }) => {
        context.flexResize = { columnId, offset: clientX - startX }
      },
      { signal },
    )
    window.addEventListener(
      "pointerup",
      ({ clientX }) => {
        setSize(() => startWidth + clientX - startX)
        stopFlexResize()
      },
      { signal },
    )
    // The browser took the gesture, to scroll: nothing changes.
    window.addEventListener("pointercancel", () => stopFlexResize(), { signal })
  }

  function handleKeydown(event: KeyboardEvent) {
    const handle = event.currentTarget as Element
    if (event.key === "Enter") autosizeColumn(header, handle)
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const step = event.shiftKey ? LARGE_STEP : STEP
      setSize(
        size =>
          (size ?? (isFlex ? renderedWidth(handle) : header.column.getSize())) +
          (event.key === "ArrowLeft" ? -step : step),
      )
    } else return
    event.preventDefault()
  }
</script>

<!-- `capture`: a header that can be dragged to reorder must not start with it.
     Svelte hears the others at the top of the page, after that header. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<div
  data-slot="column-resize-handle"
  role="separator"
  aria-orientation="vertical"
  aria-label="Resize column (arrow keys, or double-click to fit)"
  aria-valuenow={valueNow}
  aria-valuemin={limits.min}
  aria-valuemax={Math.max(limits.max, valueNow)}
  tabindex="0"
  class="group/resize absolute top-0 right-0 z-10 flex h-full w-2 cursor-col-resize touch-none justify-end outline-none select-none"
  onfocus={event => (focusedWidth = renderedWidth(event.currentTarget))}
  onblur={() => (focusedWidth = undefined)}
  onmousedowncapture={startResize}
  ontouchstartcapture={startResize}
  onpointerdowncapture={startFlexResize}
  onclickcapture={event => event.stopPropagation()}
  ondblclick={event => autosizeColumn(header, event.currentTarget)}
  onkeydown={handleKeydown}
>
  <div
    class={cn(
      "rounded transition-all group-hover/resize:my-0 group-hover/resize:w-0.5 group-hover/resize:bg-primary group-hover/resize:opacity-100 group-focus-visible/resize:my-0 group-focus-visible/resize:w-0.5 group-focus-visible/resize:bg-primary group-focus-visible/resize:opacity-100",
      isResizing ? "w-0.5 bg-primary" : "my-1.5 w-px bg-border opacity-0",
    )}
  ></div>
</div>
