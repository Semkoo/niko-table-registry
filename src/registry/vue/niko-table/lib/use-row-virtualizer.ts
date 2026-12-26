import {
  computed,
  nextTick,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
} from "vue"
import { useEventListener, useTimeoutFn } from "@vueuse/core"
import {
  defaultRangeExtractor,
  observeElementOffset,
  observeElementRect,
  useVirtualizer,
  type Virtualizer,
} from "@tanstack/vue-virtual"
import { measureRowWithExpansion } from "./measure-row-with-expansion"
import {
  getEdge,
  getJumpThreshold,
  getScrollShift,
  getScrollTopForOffset,
  MAX_SCROLL_HEIGHT,
  toListElement,
  type ScaledScrollMetrics,
} from "./scaled-scroll"
import type { ScrollRowIntoView } from "./use-flash-and-scroll"

type RowVirtualizer = Virtualizer<HTMLElement, HTMLElement>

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
  box: Ref<HTMLElement | null>,
  options: () => RowVirtualizerOptions,
): {
  rows: ComputedRef<RowWindow>
  /** Whether the box has a size. Before, the rows to draw are a guess. */
  isReady: ComputedRef<boolean>
  /** A row's `ref`: its height counts from now on. */
  measureRow: (row: unknown) => void
  scrollToIndex: ScrollRowIntoView
} {
  const shift = shallowRef(0)
  // While each scroll event goes past everything drawn, extra rows would be
  // replaced before anyone sees them.
  const isJumping = shallowRef(false)
  let lastDrawn = -1
  let lastTop = 0
  let lastOffset = 0

  // Vue draws in a microtask, so within the round of the ResizeObserver that told
  // of a new height. Watching a row from there on gives "ResizeObserver loop
  // completed with undelivered notifications", so those wait for the next frame.
  let isDelivering = false
  function noteDelivery() {
    if (isDelivering) return
    isDelivering = true
    requestAnimationFrame(() => (isDelivering = false))
  }

  // Its positions are those in the list: the virtualizer knows of no shift.
  const listElement = computed(
    () =>
      box.value &&
      toListElement(
        box.value,
        () => shift.value,
        () => metricsOf().extra,
      ),
  )

  const virtualizer = useVirtualizer<HTMLElement, HTMLElement>(
    computed(() => {
      const {
        count,
        estimateSize,
        overscan,
        isFixedHeight,
        keep = [],
      } = options()
      return {
        count,
        estimateSize: () => estimateSize,
        overscan: isJumping.value ? 0 : overscan,
        rangeExtractor: range => {
          const indexes = defaultRangeExtractor(range)
          lastDrawn = indexes.at(-1) ?? -1
          return [...new Set([...indexes, ...keep])].sort((a, b) => a - b)
        },
        // Until the box is known, and on the server: the first rows.
        initialRect: { width: 0, height: estimateSize },
        indexAttribute: "data-row-index",
        measureElement: isFixedHeight
          ? undefined
          : (row, entry) => {
              if (entry) noteDelivery()
              return measureRowWithExpansion(row, entry)
            },
        getScrollElement: () => listElement.value,
        // A ResizeObserver takes the element itself only.
        observeElementRect: (instance: RowVirtualizer, notify) =>
          observeElementRect(
            Object.create(instance, {
              scrollElement: { value: box.value },
            }) as RowVirtualizer,
            notify,
          ),
        // The shift first, then the virtualizer, so both show in one draw.
        observeElementOffset: (instance: RowVirtualizer, notify) =>
          observeElementOffset(instance, (_, isScrolling) =>
            notify(followScroll(isScrolling), isScrolling),
          ),
      }
    }),
  )

  const total = computed(() => virtualizer.value.getTotalSize())
  const isScaled = computed(() => total.value > MAX_SCROLL_HEIGHT)

  function metricsOf(): ScaledScrollMetrics {
    return {
      extra: Math.max(0, virtualizer.value.getTotalSize() - MAX_SCROLL_HEIGHT),
      maxScroll: box.value
        ? box.value.scrollHeight - box.value.clientHeight
        : 0,
    }
  }

  /** After a scroll event. Gives the place in the list. */
  function followScroll(isScrolling: boolean) {
    const element = box.value
    if (!element) return 0
    const top = element.scrollTop
    const step = Math.abs(top - lastTop)
    lastTop = top
    if (isScaled.value || shift.value) {
      const metrics = metricsOf()
      const edge = getEdge(metrics.maxScroll)
      if (step > getJumpThreshold(element.clientHeight)) {
        shift.value = getScrollShift(top, metrics)
      } else if (top < edge || top > metrics.maxScroll - edge) {
        alignThumb()
      }
    }
    const offset = element.scrollTop + shift.value
    const { overscan, estimateSize } = options()
    isJumping.value =
      isScrolling &&
      Math.abs(offset - lastOffset) >
        element.clientHeight + overscan * estimateSize
    lastOffset = offset
    return offset
  }

  /** Moves the scrollbar to where `offset` belongs, and not the rows. */
  function anchorAt(offset: number, metrics: ScaledScrollMetrics) {
    const element = box.value
    if (!element) return
    element.scrollTop = getScrollTopForOffset(offset, metrics)
    lastTop = element.scrollTop // the browser may round it
    shift.value = Math.round(offset - lastTop)
  }

  function alignThumb() {
    const metrics = metricsOf()
    const offset = lastTop + shift.value
    // Firefox can land 1px off: trying forever would cancel every wheel step.
    if (Math.abs(getScrollTopForOffset(offset, metrics) - lastTop) > 1)
      anchorAt(offset, metrics)
  }

  /**
   * The virtualizer reads the place from a scroll event, a frame from now. To
   * draw the right rows at once, hand it over.
   */
  function tellVirtualizer() {
    lastOffset = lastTop + shift.value
    virtualizer.value.scrollOffset = lastOffset
  }

  // Writing `scrollTop` cuts a wheel step that is still moving short, so wait
  // for a pause in both, and then for a frame in which nothing moves.
  let frame = 0
  const { start: waitForPause } = useTimeoutFn(
    () => {
      const top = box.value?.scrollTop
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!box.value || box.value.scrollTop !== top || !isScaled.value) return
        lastTop = box.value.scrollTop
        alignThumb()
        tellVirtualizer()
      })
    },
    150,
    { immediate: false },
  )
  useEventListener(
    box,
    ["scroll", "wheel"],
    () => {
      cancelAnimationFrame(frame)
      if (isScaled.value) waitForPause()
    },
    { passive: true },
  )

  // Other rows, or fewer pixels of them: stay at the same place in the list, or
  // at its end.
  watch(
    [() => options().count, total],
    ([count], [lastCount]) => {
      const element = box.value
      if (!element) return
      if (!isScaled.value && !shift.value) {
        // The place moved with the rows, and its scroll event is a frame away:
        // until then, the old place would look like the end of a shorter list.
        if (count !== lastCount && element.scrollTop !== lastTop)
          element.dispatchEvent(new Event("scroll"))
        return
      }
      const metrics = metricsOf()
      const offset = element.scrollTop + shift.value
      const end = metrics.maxScroll + metrics.extra
      if (count === lastCount && offset <= end) return
      anchorAt(Math.min(offset, end), metrics)
      tellVirtualizer()
    },
    { flush: "post" },
  )

  // A new shift moves every row in the box. The browser would scroll to undo it.
  watch(
    () => (isScaled.value ? box.value : null),
    (element, _, onStop) => {
      if (!element) return
      const { overflowAnchor } = element.style
      element.style.overflowAnchor = "none"
      onStop(() => (element.style.overflowAnchor = overflowAnchor))
    },
    { immediate: true },
  )

  let lastRequest = 0
  const scrollToIndex: ScrollRowIntoView = (index, { align = "auto" } = {}) => {
    const request = ++lastRequest
    const element = box.value
    const item = virtualizer.value.measurementsCache[index]
    const metrics = metricsOf()
    const listTop = (element?.scrollTop ?? 0) + shift.value
    const isNear =
      !element ||
      !item ||
      // A list that just got short can still have the shift of the long one.
      (!metrics.extra && !shift.value) ||
      (item.start >= shift.value &&
        item.end - shift.value <= MAX_SCROLL_HEIGHT &&
        Math.abs(item.start - listTop) < getJumpThreshold(element.clientHeight))
    if (isNear) {
      virtualizer.value.scrollToIndex(index, { align })
      return
    }
    // Go there first. The virtualizer does the last pixels, once it is drawn.
    const side =
      align === "auto" ? (item.start > listTop ? "end" : "start") : align
    const { clientHeight } = element
    const target = {
      start: item.start,
      center: item.start + (item.size - clientHeight) / 2,
      end: item.end - clientHeight,
    }[side]
    anchorAt(
      Math.min(Math.max(0, target), metrics.maxScroll + metrics.extra),
      metrics,
    )
    tellVirtualizer()
    void nextTick(() => {
      if (request === lastRequest)
        virtualizer.value.scrollToIndex(index, { align: side })
    })
  }

  const rows = computed((): RowWindow => {
    const height = Math.min(total.value, MAX_SCROLL_HEIGHT)
    const kept = new Set(options().keep)
    // Also one that begins in the box and ends below it: a row that opens at the
    // end does until the shift follows, and must not go away with its focus.
    const inBox = virtualizer.value
      .getVirtualItems()
      .filter(
        ({ index, start }) =>
          kept.has(index) ||
          (start >= shift.value && start - shift.value <= height),
      )
    // A kept row can belong outside the box: it goes to the box's nearest edge.
    let rest = inBox.reduce((sum, { size }) => sum + size, 0)
    let end = 0
    const items = inBox.map(({ index, start, size }) => {
      const top = Math.max(end, Math.min(start - shift.value, height - rest))
      const gap = top - end
      rest -= size
      end = top + size
      return { index, gap }
    })
    return {
      items: items.map((item, i) => (i ? item : { ...item, gap: 0 })),
      before: items[0]?.gap ?? 0,
      after: Math.max(0, height - end),
      lastInView: lastDrawn,
    }
  })

  return {
    rows,
    isReady: computed(
      () => !!box.value && virtualizer.value.getVirtualItems().length > 0,
    ),
    measureRow: row => {
      const element = (row as { $el: HTMLElement } | null)?.$el
      // Vue gives the row before what is open under it is on the page.
      void nextTick(() => {
        const measure = () =>
          virtualizer.value.measureElement(
            element?.isConnected ? element : null,
          )
        if (isDelivering) requestAnimationFrame(measure)
        else measure()
      })
    },
    scrollToIndex,
  }
}
