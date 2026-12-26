<script lang="ts" generics="TData extends RowData">
  /**
   * The grip on a header's edge. Drag it, move it with the arrow keys (Shift for
   * bigger steps), or fit the column with a double-click or Enter. On a group
   * header it does this to the columns under it.
   */
  import { onDestroy } from "svelte"
  import type { RowData } from "@tanstack/svelte-table"
  import { cn } from "#lib/utils.js"
  import { autosizeColumn, sizeLimits } from "../lib/autosize-column.js"
  import { useDataTable } from "../hooks/use-data-table.svelte.js"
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

  const isGroup = $derived(header.subHeaders.length > 0)
  /** The headers of the real columns under a group. */
  const leaves = $derived(
    header.getLeafHeaders().filter(leaf => !leaf.subHeaders.length),
  )
  const resizable = $derived(leaves.filter(leaf => leaf.column.getCanResize()))

  const limits = $derived.by(() => {
    if (!isGroup) return sizeLimits(header)
    let [min, max] = [0, 0]
    for (const leaf of leaves) {
      const size = leaf.column.getSize()
      const own = resizable.includes(leaf) ? sizeLimits(leaf) : undefined
      min += own?.min ?? size
      max += own?.max ?? size
    }
    return { min, max }
  })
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

  /** Makes a group wider: its columns share that in proportion to their width. */
  function growGroup(handle: Element, offset: number) {
    // From the widths on screen: the column that fills has no size of its own.
    const widths = resizable.map(leaf => {
      const cell = handle
        .closest("thead")
        ?.querySelector(`[data-col-id="${CSS.escape(leaf.column.id)}"]`)
      return cell?.getBoundingClientRect().width || leaf.column.getSize()
    })
    const total = widths.reduce((sum, width) => sum + width, 0)
    table.setColumnSizing(sizes => {
      const next = { ...sizes }
      for (const [i, leaf] of resizable.entries()) {
        const { min, max } = sizeLimits(leaf)
        const width = widths[i]! * (1 + offset / total)
        // Two decimals, as TanStack does: a small step must not round to none.
        next[leaf.column.id] =
          Math.round(Math.min(Math.max(width, min), max) * 100) / 100
      }
      return next
    })
  }

  function fit(handle: Element) {
    for (const leaf of resizable) autosizeColumn(leaf, handle)
  }

  // A column nobody has resized can be wider on screen than its size says, so a
  // screen reader gets the width on screen.
  let focusedWidth = $state<number>()
  const valueNow = $derived.by(() => {
    const sizes = table.atoms.columnSizing?.get()
    const isSized = resizable.every(
      ({ column }) => sizes?.[column.id] !== undefined,
    )
    return Math.round(
      isSized ? header.getSize() : (focusedWidth ?? header.getSize()),
    )
  })

  function startResize(event: MouseEvent | TouchEvent) {
    event.stopPropagation()
    if (!isFlex && !isGroup) header.getResizeHandler()(event)
  }

  let stopFlexResize = () => {}
  onDestroy(() => stopFlexResize())

  /** Our own drag, from the width on screen. TanStack starts from the sizes. */
  function startFlexResize(event: PointerEvent) {
    event.stopPropagation()
    if (!isFlex && !isGroup) return
    event.preventDefault()
    stopFlexResize()
    const columnId = header.column.id
    const startX = event.clientX
    const handle = event.currentTarget as Element
    const startWidth = renderedWidth(handle)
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
        if (isGroup) growGroup(handle, clientX - startX)
        else setSize(() => startWidth + clientX - startX)
        stopFlexResize()
      },
      { signal },
    )
    // The browser took the gesture, to scroll: nothing changes.
    window.addEventListener("pointercancel", () => stopFlexResize(), { signal })
  }

  function handleKeydown(event: KeyboardEvent) {
    const handle = event.currentTarget as Element
    if (event.key === "Enter") fit(handle)
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const length = event.shiftKey ? LARGE_STEP : STEP
      const step = event.key === "ArrowLeft" ? -length : length
      if (isGroup) growGroup(handle, step)
      else
        setSize(
          size =>
            (size ??
              (isFlex ? renderedWidth(handle) : header.column.getSize())) +
            step,
        )
    } else return
    event.preventDefault()
  }
</script>

{#if resizable.length}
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
    ondblclick={event => fit(event.currentTarget)}
    onkeydown={handleKeydown}
  >
    <div
      class={cn(
        "rounded transition-all group-hover/resize:my-0 group-hover/resize:w-0.5 group-hover/resize:bg-primary group-hover/resize:opacity-100 group-focus-visible/resize:my-0 group-focus-visible/resize:w-0.5 group-focus-visible/resize:bg-primary group-focus-visible/resize:opacity-100",
        isResizing ? "w-0.5 bg-primary" : "my-1.5 w-px bg-border opacity-0",
      )}
    ></div>
  </div>
{/if}
