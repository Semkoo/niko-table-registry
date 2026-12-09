import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  MAX_SCROLL_HEIGHT,
  SCALED_SCROLL_EDGE,
  getScrollShift,
  getScrollTopForOffset,
  useScaledScroll,
} from "@/components/niko-table/lib/scaled-scroll"

const ROW = 37
const VIEWPORT = 600

// 1M rows at 37px under a capped spacer.
const listHeight = 1_000_000 * ROW
const metrics = {
  extra: listHeight - MAX_SCROLL_HEIGHT,
  maxScroll: MAX_SCROLL_HEIGHT - VIEWPORT,
}
const maxOffset = metrics.maxScroll + metrics.extra

describe("scaled scroll mapping", () => {
  it("does nothing below the cap", () => {
    const small = { extra: 0, maxScroll: 500_000 * ROW - VIEWPORT }
    expect(getScrollShift(123_456, small)).toBe(0)
    expect(getScrollTopForOffset(123_456, small)).toBe(123_456)
  })

  it("maps the top and bottom exactly, so the first and last rows are reachable", () => {
    expect(getScrollShift(0, metrics)).toBe(0)
    expect(getScrollTopForOffset(0, metrics)).toBe(0)
    expect(getScrollShift(metrics.maxScroll, metrics)).toBe(metrics.extra)
    expect(getScrollTopForOffset(maxOffset, metrics)).toBe(metrics.maxScroll)
    // The last row ends exactly at the bottom of the capped content.
    const lastRowEnd = listHeight - getScrollShift(metrics.maxScroll, metrics)
    expect(lastRowEnd).toBe(MAX_SCROLL_HEIGHT)
  })

  it("keeps 1:1 scrolling inside the edge zones", () => {
    expect(getScrollShift(SCALED_SCROLL_EDGE - 1, metrics)).toBe(0)
    const bottom = metrics.maxScroll - SCALED_SCROLL_EDGE + 1
    expect(getScrollShift(bottom, metrics)).toBe(metrics.extra)
  })

  it("round-trips scrollTop -> list offset -> scrollTop", () => {
    for (const top of [
      0,
      1,
      SCALED_SCROLL_EDGE,
      SCALED_SCROLL_EDGE + 1,
      3_333_333,
      metrics.maxScroll / 2,
      metrics.maxScroll - SCALED_SCROLL_EDGE,
      metrics.maxScroll - 1,
      metrics.maxScroll,
    ]) {
      const t = Math.round(top)
      const offset = t + getScrollShift(t, metrics)
      expect(
        Math.abs(getScrollTopForOffset(offset, metrics) - t),
      ).toBeLessThanOrEqual(1)
    }
  })

  it("is monotonic and never leaves the scroll range", () => {
    let prev = -1
    for (let offset = 0; offset <= maxOffset; offset += maxOffset / 997) {
      const top = getScrollTopForOffset(offset, metrics)
      expect(top).toBeGreaterThanOrEqual(prev)
      expect(top).toBeGreaterThanOrEqual(0)
      expect(top).toBeLessThanOrEqual(metrics.maxScroll)
      prev = top
    }
    expect(getScrollTopForOffset(maxOffset + 10_000, metrics)).toBe(
      metrics.maxScroll,
    )
  })

  it("keeps overscan rows on screen: shift stays 0 until scrollTop is past the edge", () => {
    // Rows above the viewport need room above it, so a non-zero shift only
    // happens once scrollTop is past the edge zone.
    for (let top = 0; top < metrics.maxScroll; top += 9_973) {
      if (getScrollShift(top, metrics) > 0) {
        expect(top).toBeGreaterThan(SCALED_SCROLL_EDGE)
      }
    }
  })

  it("covers the threshold edge: one row over the cap scales by that row", () => {
    const justOver = {
      extra: ROW,
      maxScroll: MAX_SCROLL_HEIGHT - VIEWPORT,
    }
    expect(getScrollShift(justOver.maxScroll, justOver)).toBe(ROW)
    expect(getScrollTopForOffset(justOver.maxScroll + ROW, justOver)).toBe(
      justOver.maxScroll,
    )
  })
})

describe("useScaledScroll", () => {
  it("a row collapsing at the bottom leaves no blank space", () => {
    const el = document.createElement("div")
    let top = 0
    Object.defineProperty(el, "clientHeight", { value: VIEWPORT })
    Object.defineProperty(el, "scrollHeight", { value: MAX_SCROLL_HEIGHT })
    Object.defineProperty(el, "scrollTop", {
      get: () => top,
      set: (v: number) => {
        top = Math.min(MAX_SCROLL_HEIGHT - VIEWPORT, Math.max(0, v))
      },
    })
    let total = listHeight
    const virtualizer = {
      getTotalSize: () => total,
      measurementsCache: [],
      scrollToIndex: () => {},
      scrollOffset: null as number | null,
    }
    top = metrics.maxScroll // at the bottom
    const { result, rerender } = renderHook(() => {
      const scaled = useScaledScroll(el, true, 1_000_000)
      scaled.virtualizerRef.current = virtualizer
      return scaled
    })
    rerender()
    expect(result.current.shift).toBe(metrics.extra)

    // An expanded row collapses: 1,000px shorter, same row count.
    total = listHeight - 1000
    act(() => rerender())
    expect(top + result.current.shift).toBe(
      metrics.maxScroll + metrics.extra - 1000,
    )
  })

  describe("re-sync after scrolling stops", () => {
    afterEach(() => vi.useRealTimers())

    /** A scaled list mid-way, after a 1:1 wheel step left the thumb drifted. */
    function setup() {
      vi.useFakeTimers()
      const el = document.createElement("div")
      let top = Math.round(metrics.maxScroll * 0.4)
      const writes: number[] = []
      Object.defineProperty(el, "clientHeight", { value: VIEWPORT })
      Object.defineProperty(el, "scrollHeight", { value: MAX_SCROLL_HEIGHT })
      Object.defineProperty(el, "scrollTop", {
        get: () => top,
        set: (v: number) => {
          writes.push(v)
          top = v
        },
      })
      const virtualizer = {
        getTotalSize: () => listHeight,
        measurementsCache: [] as ReadonlyArray<{
          start: number
          end: number
          size: number
        }>,
        scrollToIndex: () => {},
        scrollOffset: top as number | null,
      }
      const hook = renderHook(() => {
        const scaled = useScaledScroll(el, true, 1_000_000)
        scaled.virtualizerRef.current = virtualizer
        return scaled
      })
      const scrollBy = (px: number) => {
        top += px
        virtualizer.scrollOffset = top // as the virtualizer's own listener does
        el.dispatchEvent(new Event("scroll"))
      }
      scrollBy(120) // a wheel step: 1:1, so the thumb is now off its mapping
      /** The browser moves scrollTop but sends no scroll event (busy page). */
      const moveSilently = (px: number) => {
        top += px
      }
      return { el, writes, moveSilently, virtualizer, hook, scrollBy }
    }

    it("lines the thumb up once nothing moves", () => {
      const { writes } = setup()
      act(() => vi.advanceTimersByTime(150 + 50))
      expect(writes).toHaveLength(1)
    })

    it("renders the new shift with the scrollTop it wrote, in one go", () => {
      const { writes, virtualizer, hook } = setup()
      const offsetBefore = hook.result.current.shift + virtualizer.scrollOffset!
      act(() => vi.advanceTimersByTime(150 + 50))
      expect(writes).toHaveLength(1)
      // The virtualizer already reads the written scrollTop (no scroll event
      // yet), so shift + its offset still point at the same list offset.
      expect(virtualizer.scrollOffset).toBe(writes[0])
      expect(
        Math.abs(
          hook.result.current.shift + virtualizer.scrollOffset! - offsetBefore,
        ),
      ).toBeLessThanOrEqual(1)
    })

    it("the re-sync after a long wheel fling keeps the rows in the overscan", () => {
      // niko-table.com, 500K rows: thousands of rows wheeled, then a stop.
      // The re-sync moves scrollTop by ~19% of the drift (here ~18,000px);
      // with the old offset the rows were drawn that far off: a blank body.
      const { el, virtualizer, hook, scrollBy } = setup()
      for (let i = 0; i < 120; i++) {
        el.dispatchEvent(new Event("wheel"))
        act(() => scrollBy(800))
      }
      const offsetBefore = hook.result.current.shift + virtualizer.scrollOffset!
      act(() => vi.advanceTimersByTime(150 + 50))
      const drawnAt = hook.result.current.shift + virtualizer.scrollOffset!
      expect(Math.abs(drawnAt - offsetBefore)).toBeLessThan(20 * ROW) // overscan
    })

    it("an app's scrollTop write then a far row scroll: the offset is where the browser is", () => {
      const { el, virtualizer, hook } = setup()
      const cache: { start: number; end: number; size: number }[] = []
      const index = 900_000
      const start = index * ROW - hook.result.current.shift
      cache[index] = { start, end: start + ROW, size: ROW }
      virtualizer.measurementsCache = cache
      act(() => {
        // One synchronous update, no scroll event in between.
        el.scrollTop = Math.round(metrics.maxScroll * 0.6)
        hook.result.current.scrollToIndex(index, "start")
      })
      expect(virtualizer.scrollOffset).toBe(el.scrollTop)
    })

    it.each([
      ["right after wheel input", true],
      ["with no recent input", false],
    ])(
      "an interior scrollTop write %s is a jump to that thumb position",
      (_, wheel) => {
        const { el, hook, scrollBy } = setup()
        if (wheel) el.dispatchEvent(new Event("wheel"))
        const to = Math.round(metrics.maxScroll * 0.6)
        act(() => scrollBy(to - el.scrollTop))
        expect(hook.result.current.shift).toBe(getScrollShift(to, metrics))
      },
    )

    it("a late scrollend during the next wheel step does not write", () => {
      // Browsers with `scrollend`: the one for the list's own write can
      // arrive while the next step animates (WebKit on Linux, #338).
      Object.defineProperty(window, "onscrollend", {
        value: null,
        configurable: true,
      })
      try {
        const { el, writes, moveSilently } = setup()
        act(() => vi.advanceTimersByTime(100))
        el.dispatchEvent(new Event("wheel")) // the next step starts
        moveSilently(40)
        el.dispatchEvent(new Event("scrollend"))
        act(() => vi.advanceTimersByTime(40)) // the next frame
        expect(writes).toHaveLength(0)
      } finally {
        Reflect.deleteProperty(window, "onscrollend")
      }
    })

    it("does not write while a step is still moving without scroll events", () => {
      const { writes, moveSilently } = setup()
      // The next step animates frame by frame; its events are held up.
      for (let t = 0; t < 300; t += 10) {
        act(() => vi.advanceTimersByTime(10))
        moveSilently(4)
      }
      expect(writes).toHaveLength(0)
    })
  })
})
