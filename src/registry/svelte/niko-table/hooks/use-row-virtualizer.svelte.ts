import { tick, untrack } from "svelte"
import { on } from "svelte/events"
import { fromStore, get } from "svelte/store"
import {
  createVirtualizer,
  defaultRangeExtractor,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from "@tanstack/svelte-virtual"
import { measureRowWithExpansion } from "../lib/measure-row-with-expansion.js"
import {
  getEdge,
  getJumpThreshold,
  getScrollShift,
  getScrollTopForOffset,
  MAX_SCROLL_HEIGHT,
  toListElement,
  type ScaledScrollMetrics,
} from "../lib/scaled-scroll.js"
import type { ScrollRowIntoView } from "./use-flash-and-scroll.svelte.js"

export interface RowVirtualizerOptions {
  count: number
  /** The height of a row nobody has measured yet. */
  estimateSize: number
  /** Rows drawn past each edge of the view. */
  overscan: number
  /** Every row is exactly `estimateSize` tall: none is measured. */
  isFixedHeight: boolean
  /** The places of rows to draw also when they are out of view. */
  keep?: readonly number[]
  /** A row is being dragged. */
  isDragging?: boolean
}

export interface RowWindow {
  /** The places of the rows to draw, and the height left out before each. */
  items: { index: number; gap: number }[]
  /** The height of the rows above and below them. */
  before: number
  after: number
  /** The place of the last one, not counting a row that is only kept. */
  lastInView: number
}

/** What can have the focus in a row, and does nothing with those keys. */
const WITHOUT_HOME_AND_END =
  "tr, a:not([role]), button:not([role], [aria-haspopup=listbox]), [role=checkbox]"

/** Whether the keys scroll this element, and not one around it. */
const isScroller = (element: Element) =>
  element.scrollHeight > element.clientHeight &&
  /auto|scroll/.test(getComputedStyle(element).overflowY)

/** The header is above the rows in the same box, so they all end lower. */
const headerHeight = (box: HTMLElement | null) =>
  box?.querySelector("thead")?.getBoundingClientRect().height ?? 0

/**
 * Which rows are in view.
 *
 * A browser cannot make an element taller than some 18 to 33 million pixels, so
 * past `MAX_SCROLL_HEIGHT` the list is moved up by `shift` in a shorter box: a
 * row is drawn at `start - shift`. Wheel, keys and touch move the rows pixel
 * for pixel with the shift held still. Dragging the scrollbar takes the shift
 * that goes with its place, and so does the end of every scroll, so the first
 * and the last row can always be reached. For a shorter list the shift is 0.
 */
export function useRowVirtualizer(
  box: () => HTMLElement | null,
  options: () => RowVirtualizerOptions,
): {
  readonly rows: RowWindow
  /** Whether the box has a size. Before, the rows to draw are a guess. */
  readonly isReady: boolean
  /**
   * Attach it to a row (`{@attach}`): its height counts from now on, with what
   * is open under it. Read there what else can change that height.
   */
  measureRow: (row: HTMLElement) => () => void
  scrollToIndex: ScrollRowIntoView
} {
  let shift = $state(0)
  // While each scroll event goes past everything drawn, extra rows would be
  // replaced before anyone sees them.
  let isJumping = $state(false)
  let lastDrawn = -1
  let lastTop = 0
  let lastOffset = 0
  /** Where the virtualizer itself scrolled to since the last scroll event. */
  let ownTop: number | undefined

  // Svelte draws in a microtask, so within the round of the ResizeObserver that told
  // of a new height. Watching a row from there on gives "ResizeObserver loop
  // completed with undelivered notifications", so those wait for the next frame.
  let isDelivering = false
  function noteDelivery() {
    if (isDelivering) return
    isDelivering = true
    requestAnimationFrame(() => (isDelivering = false))
  }

  // Its positions are those in the list: the virtualizer knows of no shift.
  const listElement = $derived.by(() => {
    const element = box()
    return (
      element &&
      toListElement(
        element,
        () => shift,
        () => metricsOf(element).extra,
      )
    )
  })

  const toVirtualizerOptions = () => {
    const {
      count,
      estimateSize,
      overscan,
      isFixedHeight,
      keep = [],
      isDragging,
    } = options()
    const element = listElement
    return {
      count,
      estimateSize: () => estimateSize,
      overscan: isJumping ? 0 : overscan,
      rangeExtractor: (range: Parameters<typeof defaultRangeExtractor>[0]) => {
        const indexes = defaultRangeExtractor(range)
        lastDrawn = indexes.at(-1) ?? -1
        return [...new Set([...indexes, ...keep])].sort((a, b) => a - b)
      },
      measureElement: isFixedHeight
        ? undefined
        : (row: Element, entry?: ResizeObserverEntry) => {
            if (entry) noteDelivery()
            return measureRowWithExpansion(row, entry)
          },
      // A drag moves rows, and the first one drawn is 1px shorter: heights that
      // change within that same round. Not without a drag: a frame late, rows
      // jump on the way up.
      useAnimationFrameWithResizeObserver: isDragging,
      scrollPaddingEnd: headerHeight(box()),
      getScrollElement: () => element,
    }
  }

  const store = createVirtualizer<HTMLElement, HTMLElement>({
    ...untrack(toVirtualizerOptions),
    // Not yet, also when it is there already: it would be read right here,
    // before there is a `virtualizer`. The effect below gives it.
    getScrollElement: () => null,
    // Until the box is known, and on the server: the first rows.
    initialRect: { width: 0, height: untrack(options).estimateSize },
    indexAttribute: "data-row-index",
    // A ResizeObserver takes the element itself only.
    observeElementRect: (instance, notify) =>
      observeElementRect(
        Object.create(instance, {
          scrollElement: { value: box() },
        }) as typeof instance,
        notify,
      ),
    scrollToFn: (...args) => {
      elementScroll(...args)
      ownTop = box()?.scrollTop
    },
    // The shift first, then the virtualizer, so both show in one draw.
    observeElementOffset: (instance, notify) =>
      observeElementOffset(instance, (_, isScrolling) =>
        notify(followScroll(isScrolling), isScrolling),
      ),
  })
  // Always the same object: `current` is for what has to follow its changes.
  const virtualizer = get(store)
  // A row that is not as tall as thought moves the ones below it, and the
  // virtualizer then scrolls along. Not on the way down, or past all that is
  // drawn: nobody sees those pixels there, and any write stops the scroll that
  // Safari does itself for the End key. And not when the page has scrolled and
  // its event is still to come: that would go back to the old place.
  Object.defineProperty(
    virtualizer,
    "shouldAdjustScrollPositionOnItemSizeChange",
    {
      get: () => {
        const top = box()?.scrollTop
        const hasMoved = top !== lastTop && top !== ownTop
        return hasMoved ||
          isJumping ||
          virtualizer.scrollDirection === "forward"
          ? () => false
          : undefined
      },
    },
  )
  const current = fromStore(store)

  $effect.pre(() => {
    const next = toVirtualizerOptions()
    untrack(() => virtualizer.setOptions(next))
  })

  // Another estimate counts for every row nobody has measured.
  const estimate = $derived(options().estimateSize)
  let lastEstimate = untrack(() => estimate)
  $effect(() => {
    if (estimate === lastEstimate) return
    lastEstimate = estimate
    untrack(() =>
      virtualizer.measure({ keepMeasured: !options().isFixedHeight }),
    )
  })

  const resize = (row: HTMLElement) =>
    virtualizer.resizeItem(
      virtualizer.indexFromElement(row),
      measureRowWithExpansion(row),
    )

  const total = $derived(current.current.getTotalSize())
  const isScaled = $derived(total > MAX_SCROLL_HEIGHT)

  function metricsOf(element: HTMLElement): ScaledScrollMetrics {
    return {
      extra: Math.max(0, virtualizer.getTotalSize() - MAX_SCROLL_HEIGHT),
      maxScroll: element.scrollHeight - element.clientHeight,
    }
  }

  /** After a scroll event. Gives the place in the list. */
  function followScroll(isScrolling: boolean) {
    const element = box()
    if (!element) return 0
    const top = element.scrollTop
    const step = Math.abs(top - lastTop)
    lastTop = top
    ownTop = undefined
    if (isScaled || shift) {
      const metrics = metricsOf(element)
      const edge = getEdge(metrics.maxScroll)
      if (step > getJumpThreshold(element.clientHeight)) {
        shift = getScrollShift(top, metrics)
      } else if (top < edge || top > metrics.maxScroll - edge) {
        alignThumb(element)
      }
    }
    const offset = element.scrollTop + shift
    const { overscan, estimateSize } = options()
    isJumping =
      isScrolling &&
      Math.abs(offset - lastOffset) >
        element.clientHeight + overscan * estimateSize
    lastOffset = offset
    return offset
  }

  /** Moves the scrollbar to where `offset` belongs, and not the rows. */
  function anchorAt(
    element: HTMLElement,
    offset: number,
    metrics: ScaledScrollMetrics,
  ) {
    element.scrollTop = getScrollTopForOffset(offset, metrics)
    lastTop = element.scrollTop // the browser may round it
    shift = Math.round(offset - lastTop)
  }

  function alignThumb(element: HTMLElement) {
    const metrics = metricsOf(element)
    const offset = lastTop + shift
    // Firefox can land 1px off: trying forever would cancel every wheel step.
    if (Math.abs(getScrollTopForOffset(offset, metrics) - lastTop) > 1)
      anchorAt(element, offset, metrics)
  }

  /**
   * The virtualizer reads the place from a scroll event, a frame from now. To
   * draw the right rows at once, hand it over.
   */
  function tellVirtualizer() {
    lastOffset = lastTop + shift
    virtualizer.scrollOffset = lastOffset
  }

  // Writing `scrollTop` cuts a wheel step that is still moving short, so wait
  // for a pause in both, and then for a frame in which nothing moves.
  $effect(() => {
    const element = isScaled ? box() : null
    if (!element) return
    let timer = 0
    let frame = 0
    const cancel = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
    const waitForPause = () => {
      cancel()
      timer = window.setTimeout(() => {
        const top = element.scrollTop
        frame = requestAnimationFrame(() => {
          if (element.scrollTop !== top) return
          lastTop = top
          alignThumb(element)
          tellVirtualizer()
        })
      }, 150)
    }
    const stops = [
      on(element, "scroll", waitForPause, { passive: true }),
      on(element, "wheel", waitForPause, { passive: true }),
      cancel,
    ]
    // A new shift moves every row in the box. The browser would scroll to undo
    // it.
    const { overflowAnchor } = element.style
    element.style.overflowAnchor = "none"
    return () => {
      stops.forEach(stop => stop())
      element.style.overflowAnchor = overflowAnchor
    }
  })

  // Other rows, or fewer pixels of them: stay at the same place in the list, or
  // at its end.
  const count = $derived(options().count)
  let lastCount = untrack(() => count)
  $effect(() => {
    void [count, total]
    untrack(() => {
      const isSameCount = count === lastCount
      lastCount = count
      const element = box()
      if (!element) return
      if (!isScaled && !shift) {
        // The place moved with the rows, and its scroll event is a frame away:
        // until then, the old place would look like the end of a shorter list.
        if (!isSameCount && element.scrollTop !== lastTop)
          element.dispatchEvent(new Event("scroll"))
        return
      }
      const metrics = metricsOf(element)
      const offset = element.scrollTop + shift
      const end = metrics.maxScroll + metrics.extra
      // Near the end, a row that opened would stick out of the box.
      const isAtEnd =
        element.scrollTop > metrics.maxScroll - getEdge(metrics.maxScroll)
      const isAligned = !isAtEnd || shift === metrics.extra
      if (isSameCount && offset <= end && isAligned) return
      anchorAt(element, Math.min(offset, end), metrics)
      tellVirtualizer()
    })
  })

  let lastRequest = 0
  const scrollToIndex: ScrollRowIntoView = (index, { align = "auto" } = {}) => {
    const request = ++lastRequest
    const element = box()
    const item = virtualizer.measurementsCache[index]
    if (!element) return
    // It can be taller than when the options were read.
    virtualizer.options.scrollPaddingEnd = headerHeight(element)
    const metrics = metricsOf(element)
    const { clientHeight } = element
    const listTop = element.scrollTop + shift
    const isNear =
      !item ||
      // A list that just got short can still have the shift of the long one.
      (!metrics.extra && !shift) ||
      (item.start >= shift &&
        item.end - shift <= MAX_SCROLL_HEIGHT &&
        Math.abs(item.start - listTop) < getJumpThreshold(clientHeight))
    if (isNear) {
      virtualizer.scrollToIndex(index, { align })
      return
    }
    // Go there first. The virtualizer does the last pixels, once it is drawn.
    const side =
      align === "auto" ? (item.start > listTop ? "end" : "start") : align
    const target = {
      start: item.start,
      center: item.start + (item.size - clientHeight) / 2,
      end: item.end + headerHeight(element) - clientHeight,
    }[side]
    anchorAt(
      element,
      Math.min(Math.max(0, target), metrics.maxScroll + metrics.extra),
      metrics,
    )
    tellVirtualizer()
    void tick().then(() => {
      if (request === lastRequest)
        virtualizer.scrollToIndex(index, { align: side })
    })
  }

  // The browser scrolls to the end it knew when the key went down, short of rows
  // that turn out taller. And Safari stops at the first write on its way.
  $effect(() => {
    const element = box()
    if (!element) return
    return on(element, "keydown", event => {
      const { key, target, defaultPrevented } = event
      const hasModifier =
        event.shiftKey || event.altKey || event.ctrlKey || event.metaKey
      const isFree =
        target === element || (target as Element).matches(WITHOUT_HOME_AND_END)
      if (!["Home", "End"].includes(key) || defaultPrevented || hasModifier)
        return
      const { count } = options()
      if (!isFree || !count) return
      // All rows are in view, or a box in a row scrolls: the browser does it.
      if (element.scrollHeight <= element.clientHeight) return
      let at = target as Element | null
      for (; at && at !== element; at = at.parentElement)
        if (isScroller(at)) return
      event.preventDefault()
      if (key === "Home") scrollToIndex(0, { align: "start" })
      else scrollToIndex(count - 1, { align: "end" })
    })
  })

  const rows = $derived.by((): RowWindow => {
    const height = Math.min(total, MAX_SCROLL_HEIGHT)
    const kept = new Set(options().keep)
    // Also one that begins in the box and ends below it: a row that opens at the
    // end does until the shift follows, and must not go away with its focus.
    const drawn = current.current
      .getVirtualItems()
      .filter(
        ({ index, start }) =>
          kept.has(index) || (start >= shift && start - shift <= height),
      )
    // A kept row can belong outside the box: it goes to the box's nearest edge.
    let rest = drawn.reduce((sum, { size }) => sum + size, 0)
    let end = 0
    const items = drawn.map(({ index, start, size }) => {
      const top = Math.max(end, Math.min(start - shift, height - rest))
      const gap = top - end
      rest -= size
      end = top + size
      return { index, gap }
    })
    const before = items[0]?.gap ?? 0
    return {
      items: items.map((item, i) => (i ? item : { ...item, gap: 0 })),
      before,
      after: Math.max(0, height - end),
      lastInView: lastDrawn,
    }
  })
  const isReady = $derived(
    !!box() && current.current.getVirtualItems().length > 0,
  )

  return {
    get rows() {
      return rows
    },
    get isReady() {
      return isReady
    },
    measureRow: row => {
      // The virtualizer watches the row, not what is open under it. And while
      // people scroll, `measureElement` waits for a change it would not hear of.
      const open = row.nextElementSibling
      const observer = open?.matches("[data-slot=datatable-expanded-row]")
        ? new ResizeObserver(() => {
            noteDelivery()
            resize(row)
          })
        : undefined
      const measure = () => {
        virtualizer.measureElement(row)
        if (open) observer?.observe(open)
      }
      let frame = 0
      if (isDelivering) frame = requestAnimationFrame(measure)
      else measure()
      return () => {
        cancelAnimationFrame(frame)
        observer?.disconnect()
        if (observer && row.isConnected) resize(row)
        virtualizer.measureElement(null)
      }
    },
    scrollToIndex,
  }
}
