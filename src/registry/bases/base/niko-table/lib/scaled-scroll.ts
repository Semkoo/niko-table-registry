import React from "react"
import { flushSync } from "react-dom"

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
/**
 * A wheel or touch input (or a fling's last scroll event) this recent makes a
 * large step part of the fling, not a jump: on a busy page the browser keeps
 * scrolling and sends one scroll event for many frames of a fling (seen:
 * 3,000-7,000px), and re-anchoring that as a jump moved the list thousands
 * of rows. A touch fling keeps going long after the finger lifts, so each of
 * its scroll events extends the window.
 */
const FLING_INPUT_MS = 1000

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

/** The slice of a TanStack virtualizer this hook reads. */
interface ScaledVirtualizer {
  getTotalSize: () => number
  measurementsCache: ReadonlyArray<{ start: number; end: number; size: number }>
  scrollToIndex: (index: number, options: { align: Align }) => void
  /** The scroll position the virtualizer last read from a scroll event. */
  scrollOffset: number | null
}

/**
 * Scaled virtual scrolling for lists taller than `MAX_SCROLL_HEIGHT`.
 *
 * The content is rendered `MAX_SCROLL_HEIGHT` tall and the list is moved up
 * by `shift` (pass `scrollMargin: -shift` to the virtualizer), so the
 * virtualizer keeps working in real DOM pixels. Wheel, keys and drags move
 * 1:1 with `shift` held still; a jump (scrollbar drag) re-anchors `shift` to
 * the thumb position, and the shift is re-synced when scrolling stops or near
 * either end so the first and last rows are always reachable.
 *
 * When `enabled` is false, `shift` is 0 and nothing is attached.
 */
export function useScaledScroll(
  scrollElement: HTMLElement | null,
  enabled: boolean,
  rowCount: number,
) {
  const [shiftState, setShiftState] = React.useState(0)
  const shift = enabled ? shiftState : 0
  const shiftRef = React.useRef(shift)
  shiftRef.current = shift
  const virtualizerRef = React.useRef<ScaledVirtualizer | null>(null)
  // Last scrollTop seen or written; a write of ours must not read as a jump.
  const prevTopRef = React.useRef(0)
  const pendingRef = React.useRef<{ index: number; align: Align } | null>(null)

  const getMetrics = React.useCallback((): ScaledScrollMetrics | null => {
    const virtualizer = virtualizerRef.current
    if (!scrollElement || !virtualizer) return null
    return {
      extra: Math.max(0, virtualizer.getTotalSize() - MAX_SCROLL_HEIGHT),
      maxScroll: scrollElement.scrollHeight - scrollElement.clientHeight,
    }
  }, [scrollElement])

  // Move the real scrollTop so `offset` stays where it is on screen, and take
  // the shift that keeps it there.
  const anchorAt = React.useCallback(
    (offset: number, metrics: ScaledScrollMetrics, sync: boolean) => {
      if (!scrollElement) return
      const before = scrollElement.scrollTop
      // Keep the sub-pixel part (a trackpad scrolls in fractions of a CSS
      // pixel on a HiDPI screen): rounding it moved the text by a device
      // pixel when the shift re-synced.
      scrollElement.scrollTop =
        getScrollTopForOffset(offset, metrics) + (offset - Math.floor(offset))
      const top = scrollElement.scrollTop // the browser may round it
      prevTopRef.current = top
      // The virtualizer reads scrollTop only from the scroll event, which
      // comes a frame later. Rendered now with the new shift and the old
      // scrollTop, the rows are placed for one and picked for the other:
      // after a long wheel the gap passed the overscan and the body painted
      // blank for a frame. Move its offset with ours.
      const virtualizer = virtualizerRef.current
      if (virtualizer?.scrollOffset != null)
        virtualizer.scrollOffset += top - before
      const next = Math.round(offset - top)
      if (next === shiftRef.current) return false
      shiftRef.current = next
      if (sync) flushSync(() => setShiftState(next))
      else setShiftState(next)
      return true
    },
    [scrollElement],
  )

  // Data changed (or scaling just turned on): place the shift for the
  // current thumb position.
  React.useLayoutEffect(() => {
    if (!enabled || !scrollElement) return
    const metrics = getMetrics()
    if (!metrics) return
    setShiftState(getScrollShift(scrollElement.scrollTop, metrics))
  }, [enabled, scrollElement, rowCount, getMetrics])

  // The list got shorter with the same row count (a row collapsed): at the
  // bottom the old shift would leave blank space under the last row. Only
  // an overshoot is corrected, so a scroll in progress is never touched.
  React.useLayoutEffect(() => {
    if (!enabled || !scrollElement) return
    const metrics = getMetrics()
    if (!metrics) return
    const maxOffset = metrics.maxScroll + metrics.extra
    if (scrollElement.scrollTop + shiftRef.current > maxOffset)
      anchorAt(maxOffset, metrics, false)
  })

  React.useEffect(() => {
    if (!enabled || !scrollElement) return
    prevTopRef.current = scrollElement.scrollTop
    // A shift change moves every row inside the scroller. Browser scroll
    // anchoring would "correct" scrollTop for that and undo wheel steps.
    const prevAnchor = scrollElement.style.overflowAnchor
    scrollElement.style.overflowAnchor = "none"

    // Compare thumb positions, not shifts: a shift rounds to whole pixels of
    // list offset, which can be many pixels of shift per pixel of thumb.
    const resyncIfDrifted = (top: number, metrics: ScaledScrollMetrics) => {
      const offset = top + shiftRef.current
      // Firefox can land a written scrollTop 1px off: retrying that forever
      // would cancel every wheel step in between.
      if (Math.abs(getScrollTopForOffset(offset, metrics) - top) <= 1) return
      anchorAt(offset, metrics, true)
    }

    // Last wheel / touch input, and whether a pointer is down (a scrollbar
    // drag): a large step right after wheel or touch input is a fling.
    let lastInputAt = -Infinity // last wheel / touch, or scroll in a fling
    let pointerDown = false
    const onInput = () => {
      lastInputAt = performance.now()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") pointerDown = true
    }
    const onPointerUp = () => {
      pointerDown = false
    }

    const onScroll = () => {
      const top = scrollElement.scrollTop
      const delta = top - prevTopRef.current
      prevTopRef.current = top
      const metrics = getMetrics()
      if (!metrics) return
      const fling =
        !pointerDown && performance.now() - lastInputAt < FLING_INPUT_MS
      if (fling) onInput()
      // A large step that lands on either end is a jump even mid-fling: an
      // app writing the top or bottom wants the first or last row.
      const atEnd = top <= 0 || top >= metrics.maxScroll - 1
      if (
        (!fling || atEnd) &&
        Math.abs(delta) > getJumpThreshold(scrollElement.clientHeight)
      ) {
        const next = getScrollShift(top, metrics)
        if (next !== shiftRef.current) {
          shiftRef.current = next
          flushSync(() => setShiftState(next))
        }
        return
      }
      // 1:1 step. Near either end the shift must be the canonical one, or
      // the first / last rows would be out of reach.
      const edge = getEdge(metrics.maxScroll)
      if (top < edge || top > metrics.maxScroll - edge) {
        resyncIfDrifted(top, metrics)
      }
    }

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
        if (metrics) resyncIfDrifted(top, metrics)
      })
    }
    const armIdle = () => {
      cancelAnimationFrame(idleFrame)
      clearTimeout(idleTimer)
      idleTimer = setTimeout(onIdle, 150)
    }
    const onScrollWithIdle = () => {
      onScroll()
      armIdle()
    }

    scrollElement.addEventListener("scroll", onScrollWithIdle, {
      passive: true,
    })
    const onWheel = () => {
      onInput()
      armIdle()
    }
    scrollElement.addEventListener("wheel", onWheel, { passive: true })
    scrollElement.addEventListener("touchstart", onInput, { passive: true })
    scrollElement.addEventListener("touchmove", onInput, { passive: true })
    scrollElement.addEventListener("touchend", onInput, { passive: true })
    scrollElement.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", onPointerUp)
    return () => {
      scrollElement.style.overflowAnchor = prevAnchor
      clearTimeout(idleTimer)
      cancelAnimationFrame(idleFrame)
      scrollElement.removeEventListener("scroll", onScrollWithIdle)
      scrollElement.removeEventListener("wheel", onWheel)
      scrollElement.removeEventListener("touchstart", onInput)
      scrollElement.removeEventListener("touchmove", onInput)
      scrollElement.removeEventListener("touchend", onInput)
      scrollElement.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
    }
  }, [enabled, scrollElement, getMetrics, anchorAt])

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
      const top = scrollElement.scrollTop
      const clientHeight = scrollElement.clientHeight
      const renderedHeight = Math.min(
        virtualizer.getTotalSize(),
        MAX_SCROLL_HEIGHT,
      )
      const near =
        item.start >= 0 &&
        item.end <= renderedHeight &&
        Math.abs(item.start - top) < getJumpThreshold(clientHeight)
      if (near) {
        virtualizer.scrollToIndex(index, { align })
        return
      }
      // Far row: pick the list offset that shows it, re-anchor there.
      const offset = item.start + shiftRef.current
      const listTop = top + shiftRef.current
      const resolved: Exclude<Align, "auto"> =
        align === "auto" ? (offset > listTop ? "end" : "start") : align
      const target =
        resolved === "start"
          ? offset
          : resolved === "end"
            ? offset + item.size - clientHeight
            : offset + (item.size - clientHeight) / 2
      const clamped = Math.min(
        Math.max(0, target),
        metrics.maxScroll + metrics.extra,
      )
      pendingRef.current = { index, align: resolved }
      if (!anchorAt(clamped, metrics, false)) {
        pendingRef.current = null
        virtualizer.scrollToIndex(index, { align: resolved })
      }
    },
    [enabled, getMetrics, scrollElement, anchorAt],
  )

  return { shift, virtualizerRef, scrollToIndex }
}
