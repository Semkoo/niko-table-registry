"use no memo"

import React from "react"
import { flushSync } from "react-dom"
import {
  observeElementRect,
  type Virtualizer,
  type VirtualizerOptions,
} from "@tanstack/react-virtual"

/**
 * Tallest scroll content we ever render. Chrome caps an element at about
 * 33.5M px and Firefox at about 17.9M px; past that the spacer is clamped and
 * the last rows can't be scrolled to. Below this height nothing is scaled.
 */
export const MAX_SCROLL_HEIGHT = 15_000_000

/** Scroll distance at each end that maps 1:1, so the first and last rows sit exactly where they would without scaling. */
export const SCALED_SCROLL_EDGE = 100_000

/** A scroll step larger than this many viewports is a jump (scrollbar drag, programmatic scroll), not a wheel step. */
const JUMP_VIEWPORTS = 2
/** Floor for the jump threshold, so a small viewport still scrolls 1:1 under a fast wheel. */
const MIN_JUMP_PX = 2000

export interface ScaledScrollMetrics {
  /** How much taller the list is than the rendered content (list height - MAX_SCROLL_HEIGHT). */
  extra: number
  /** The scroll element's real max scrollTop. */
  maxScroll: number
}

function getEdge(maxScroll: number) {
  return Math.min(SCALED_SCROLL_EDGE, maxScroll / 4)
}

/**
 * The canonical shift for a real scrollTop: how far the list is moved up
 * (list offset = scrollTop + shift). 0 near the top, `extra` near the bottom,
 * linear in between, so the scrollbar thumb still tells where you are.
 */
export function getScrollShift(
  scrollTop: number,
  { extra, maxScroll }: ScaledScrollMetrics,
) {
  if (extra <= 0 || maxScroll <= 0) return 0
  const edge = getEdge(maxScroll)
  const t = (scrollTop - edge) / (maxScroll - 2 * edge)
  return Math.round(extra * Math.min(1, Math.max(0, t)))
}

/** Inverse of `scrollTop + getScrollShift(scrollTop)`: the real scrollTop that shows a list offset. */
export function getScrollTopForOffset(
  offset: number,
  metrics: ScaledScrollMetrics,
) {
  const { extra, maxScroll } = metrics
  if (extra <= 0 || maxScroll <= 0) return offset
  const edge = getEdge(maxScroll)
  let top: number
  if (offset <= edge) top = offset
  else if (offset >= maxScroll - edge + extra) top = offset - extra
  else {
    const k = extra / (maxScroll - 2 * edge)
    top = (offset + k * edge) / (1 + k)
  }
  return Math.round(Math.min(maxScroll, Math.max(0, top)))
}

function getJumpThreshold(clientHeight: number) {
  return Math.max(JUMP_VIEWPORTS * clientHeight, MIN_JUMP_PX)
}

type Align = "start" | "center" | "end" | "auto"

/** The slice of a TanStack virtualizer this hook uses. */
interface ScaledVirtualizer {
  getTotalSize: () => number
  measurementsCache: ReadonlyArray<{ start: number; end: number; size: number }>
  scrollToIndex: (index: number, options: { align: Align }) => void
  /** The list offset the virtualizer last read from a scroll event. */
  scrollOffset: number | null
  isScrolling: boolean
}

type ScrollOptions = Pick<
  VirtualizerOptions<HTMLElement, HTMLTableRowElement>,
  "getScrollElement"
> &
  Partial<
    Pick<
      VirtualizerOptions<HTMLElement, HTMLTableRowElement>,
      "observeElementRect"
    >
  >

/**
 * The scroll box with its positions as list offsets, for the virtualizer to
 * read and write while the list is scaled. Its own positions stop at
 * `MAX_SCROLL_HEIGHT`. Passing the shift as the virtualizer's `scrollMargin`
 * instead makes it lay out every row again each time the shift moves.
 */
function toListElement(
  element: HTMLElement,
  getShift: () => number,
  getExtra: () => number,
) {
  // Around an empty object: a proxy may not change a property that is fixed on
  // its own target, and tests fix an element's sizes.
  return new Proxy({} as HTMLElement, {
    get(_target, key) {
      if (key === "scrollTop") return element.scrollTop + getShift()
      if (key === "scrollHeight") return element.scrollHeight + getExtra()
      if (key === "scrollTo")
        return ({ top = 0, ...options }: ScrollToOptions) =>
          element.scrollTo({ ...options, top: top - getShift() })
      const value: unknown = Reflect.get(element, key, element)
      return typeof value === "function" ? value.bind(element) : value
    },
    has: (_target, key) => key in element,
  })
}

/**
 * What the virtualized bodies add to their virtualizer's scrolling: spread
 * `options` into it, and pass it `overscan`.
 *
 * **Scaled scrolling**, for lists taller than `MAX_SCROLL_HEIGHT`. The content
 * is rendered `MAX_SCROLL_HEIGHT` tall and the list is moved up by `shift`:
 * a row is drawn at `start - shift`. Wheel, keys and drags move 1:1 with
 * `shift` held still; a jump (scrollbar drag) re-anchors `shift` to the thumb
 * position, and the shift is re-synced when scrolling stops or near either end
 * so the first and last rows are always reachable. When `enabled` is false,
 * `shift` is 0 and the virtualizer gets the scroll box itself.
 *
 * **Overscan.** `overscan` rows past each edge, but none while each scroll
 * event moves further than the view and those rows together: they would be
 * replaced before they could be seen. They are back when scrolling slows down
 * or stops (the virtualizer renders again when it does).
 */
export function useScaledScroll(
  scrollElement: HTMLElement | null,
  {
    enabled,
    rowCount,
    overscan,
    estimateSize,
  }: {
    enabled: boolean
    rowCount: number
    overscan: number
    estimateSize: number
  },
) {
  const [, rerender] = React.useReducer((n: number) => n + 1, 0)
  const virtualizerRef = React.useRef<ScaledVirtualizer | null>(null)
  // A ref, not state: a jump sets it right before the virtualizer's own scroll
  // listener renders, so that one render picks and places the rows.
  const shiftRef = React.useRef(0)
  const shift = enabled ? shiftRef.current : 0
  // No longer scaled: list offsets are plain scrollTops again. On commit, as
  // React may throw a render away; before the virtualizer's own layout effect,
  // which scrolls the new element to its offset.
  React.useLayoutEffect(() => {
    if (enabled || shiftRef.current === 0) return
    const virtualizer = virtualizerRef.current
    if (virtualizer?.scrollOffset) virtualizer.scrollOffset -= shiftRef.current
    shiftRef.current = 0
    rerender()
  }, [enabled])
  const renderedShiftRef = React.useRef(shift)
  React.useLayoutEffect(() => {
    renderedShiftRef.current = shift
  })
  // Last scrollTop seen or written; a write of ours must not read as a jump.
  const prevTopRef = React.useRef(0)
  const pendingRef = React.useRef<{ index: number; align: Align } | null>(null)
  // The list offset at the last scroll event, or the one we took since.
  const prevOffsetRef = React.useRef(0)
  const jumpingRef = React.useRef(false)
  const jumpDistanceRef = React.useRef(0)
  jumpDistanceRef.current = overscan * estimateSize

  const getMetrics = React.useCallback((): ScaledScrollMetrics | null => {
    const virtualizer = virtualizerRef.current
    if (!scrollElement || !virtualizer) return null
    return {
      extra: Math.max(0, virtualizer.getTotalSize() - MAX_SCROLL_HEIGHT),
      maxScroll: scrollElement.scrollHeight - scrollElement.clientHeight,
    }
  }, [scrollElement])

  const options = React.useMemo<ScrollOptions>(() => {
    if (!enabled || !scrollElement)
      return { getScrollElement: () => scrollElement }
    const listElement = toListElement(
      scrollElement,
      () => shiftRef.current,
      () => getMetrics()?.extra ?? 0,
    )
    return {
      getScrollElement: () => listElement,
      // A ResizeObserver takes only the element itself.
      observeElementRect: (instance, cb) =>
        observeElementRect(
          Object.create(instance, {
            scrollElement: { value: scrollElement },
          }) as Virtualizer<HTMLElement, HTMLTableRowElement>,
          cb,
        ),
    }
  }, [enabled, scrollElement, getMetrics])

  // Move the real scrollTop so `offset` stays where it is on screen, and take
  // the shift that keeps it there.
  const anchorAt = React.useCallback(
    (offset: number, metrics: ScaledScrollMetrics) => {
      if (!scrollElement) return
      scrollElement.scrollTop = getScrollTopForOffset(offset, metrics)
      const top = scrollElement.scrollTop // the browser may round it
      prevTopRef.current = top
      shiftRef.current = Math.round(offset - top)
    },
    [scrollElement],
  )

  // The virtualizer reads the position only from a scroll event, a frame
  // later. Rendering a new shift with its old offset placed the rows for one
  // and picked them for the other: after a long scroll the body painted blank
  // for a frame. Outside a scroll event, give it the position we just took.
  const tellVirtualizer = React.useCallback(() => {
    if (!scrollElement) return
    prevOffsetRef.current = scrollElement.scrollTop + shiftRef.current
    if (virtualizerRef.current)
      virtualizerRef.current.scrollOffset = prevOffsetRef.current
  }, [scrollElement])

  // Data changed (or scaling just turned on): place the shift for the
  // current thumb position.
  React.useLayoutEffect(() => {
    if (!enabled || !scrollElement) return
    const metrics = getMetrics()
    if (!metrics) return
    const next = getScrollShift(scrollElement.scrollTop, metrics)
    if (next === shiftRef.current) return
    shiftRef.current = next
    tellVirtualizer()
    rerender()
  }, [enabled, scrollElement, rowCount, getMetrics, tellVirtualizer])

  // The list got shorter with the same row count (a row collapsed): at the
  // bottom the old shift would leave blank space under the last row. Only
  // an overshoot is corrected, so a scroll in progress is never touched.
  React.useLayoutEffect(() => {
    if (!enabled || !scrollElement) return
    const metrics = getMetrics()
    if (!metrics) return
    const maxOffset = metrics.maxScroll + metrics.extra
    if (scrollElement.scrollTop + shiftRef.current > maxOffset) {
      anchorAt(maxOffset, metrics)
      tellVirtualizer()
      rerender()
    }
  })

  React.useEffect(() => {
    if (!scrollElement) return
    prevTopRef.current = scrollElement.scrollTop
    prevOffsetRef.current = scrollElement.scrollTop + shiftRef.current

    // Compare thumb positions, not shifts: a shift rounds to whole pixels of
    // list offset, which can be many pixels of shift per pixel of thumb.
    const hasDrifted = (top: number, metrics: ScaledScrollMetrics) =>
      // Firefox can land a written scrollTop 1px off: retrying that forever
      // would cancel every wheel step in between.
      Math.abs(getScrollTopForOffset(top + shiftRef.current, metrics) - top) > 1

    const moveShift = () => {
      const top = scrollElement.scrollTop
      const delta = top - prevTopRef.current
      prevTopRef.current = top
      const metrics = getMetrics()
      if (!metrics) return
      if (Math.abs(delta) > getJumpThreshold(scrollElement.clientHeight)) {
        shiftRef.current = getScrollShift(top, metrics)
        return
      }
      // 1:1 step. Near either end the shift must be the canonical one, or
      // the first / last rows would be out of reach.
      const edge = getEdge(metrics.maxScroll)
      if (
        (top < edge || top > metrics.maxScroll - edge) &&
        hasDrifted(top, metrics)
      )
        anchorAt(top + shiftRef.current, metrics)
    }

    // Runs before the virtualizer's own scroll listener (`capture`), which
    // then reads the new position and renders once.
    const beforeVirtualizer = () => {
      if (enabled) moveShift()
      const offset = scrollElement.scrollTop + shiftRef.current
      jumpingRef.current =
        Math.abs(offset - prevOffsetRef.current) >
        scrollElement.clientHeight + jumpDistanceRef.current
      prevOffsetRef.current = offset
    }
    scrollElement.addEventListener("scroll", beforeVirtualizer, {
      passive: true,
      capture: true,
    })
    const removeFirst = () =>
      scrollElement.removeEventListener("scroll", beforeVirtualizer, {
        capture: true,
      })
    if (!enabled) return removeFirst

    // A shift change moves every row inside the scroller. Browser scroll
    // anchoring would "correct" scrollTop for that and undo wheel steps.
    const prevAnchor = scrollElement.style.overflowAnchor
    scrollElement.style.overflowAnchor = "none"

    // When scrolling stops, line the thumb up with the content again.
    // Writing scrollTop cancels a smooth wheel scroll still in flight, and the
    // rest of that wheel step is lost. Firefox and WebKit can start a step's
    // scroll before the page sees a scroll event, so a wheel event restarts
    // the wait too: only a pause in both resyncs.
    // `scrollend` is not used: the one for our own write can arrive while the
    // next wheel step is already animating, and a write then cuts that step
    // short (seen in WebKit on Linux, #338).
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let idleFrame = 0
    const onIdle = () => {
      // Wait one frame and write only if nothing moved. On a busy page a
      // wheel step can still be animating with no scroll events for over
      // 150ms; writing scrollTop then cancels the rest of that step.
      const top = scrollElement.scrollTop
      cancelAnimationFrame(idleFrame)
      idleFrame = requestAnimationFrame(() => {
        if (scrollElement.scrollTop !== top) return
        const metrics = getMetrics()
        if (!metrics || !hasDrifted(top, metrics)) return
        anchorAt(top + shiftRef.current, metrics)
        tellVirtualizer()
        flushSync(rerender)
      })
    }
    const armIdle = () => {
      cancelAnimationFrame(idleFrame)
      clearTimeout(idleTimer)
      idleTimer = setTimeout(onIdle, 150)
    }
    const afterVirtualizer = () => {
      // The same rows, moved: the virtualizer had nothing to render.
      if (shiftRef.current !== renderedShiftRef.current) {
        tellVirtualizer()
        flushSync(rerender)
      }
      armIdle()
    }

    scrollElement.addEventListener("scroll", afterVirtualizer, {
      passive: true,
    })
    scrollElement.addEventListener("wheel", armIdle, { passive: true })
    return () => {
      removeFirst()
      scrollElement.style.overflowAnchor = prevAnchor
      clearTimeout(idleTimer)
      cancelAnimationFrame(idleFrame)
      scrollElement.removeEventListener("scroll", afterVirtualizer)
      scrollElement.removeEventListener("wheel", armIdle)
    }
  }, [enabled, scrollElement, getMetrics, anchorAt, tellVirtualizer])

  // A far row scroll waits for the new shift to render, then lands exactly.
  React.useLayoutEffect(() => {
    const pending = pendingRef.current
    if (!pending) return
    pendingRef.current = null
    virtualizerRef.current?.scrollToIndex(pending.index, {
      align: pending.align,
    })
  }, [shift])

  const scrollToIndex = React.useCallback(
    (index: number, align: Align = "auto") => {
      // A new request supersedes a far-row request still waiting for its shift.
      pendingRef.current = null
      const virtualizer = virtualizerRef.current
      if (!virtualizer) return
      const metrics = enabled ? getMetrics() : null
      const item = virtualizer.measurementsCache[index]
      if (!metrics || !scrollElement || !item) {
        virtualizer.scrollToIndex(index, { align })
        return
      }
      const prevShift = shiftRef.current
      const listTop = scrollElement.scrollTop + prevShift
      const clientHeight = scrollElement.clientHeight
      const renderedHeight = Math.min(
        virtualizer.getTotalSize(),
        MAX_SCROLL_HEIGHT,
      )
      const near =
        item.start >= prevShift &&
        item.end - prevShift <= renderedHeight &&
        Math.abs(item.start - listTop) < getJumpThreshold(clientHeight)
      if (near) {
        virtualizer.scrollToIndex(index, { align })
        return
      }
      // Far row: pick the list offset that shows it, re-anchor there.
      const resolved: Exclude<Align, "auto"> =
        align === "auto" ? (item.start > listTop ? "end" : "start") : align
      const target =
        resolved === "start"
          ? item.start
          : resolved === "end"
            ? item.end - clientHeight
            : item.start + (item.size - clientHeight) / 2
      const clamped = Math.min(
        Math.max(0, target),
        metrics.maxScroll + metrics.extra,
      )
      anchorAt(clamped, metrics)
      tellVirtualizer()
      if (shiftRef.current === prevShift) {
        virtualizer.scrollToIndex(index, { align: resolved })
        return
      }
      pendingRef.current = { index, align: resolved }
      rerender()
    },
    [enabled, getMetrics, scrollElement, anchorAt, tellVirtualizer],
  )

  return {
    shift,
    options,
    overscan:
      jumpingRef.current && virtualizerRef.current?.isScrolling ? 0 : overscan,
    virtualizerRef,
    scrollToIndex,
  }
}
