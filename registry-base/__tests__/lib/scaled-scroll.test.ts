import * as React from "react"
import { act, render, renderHook } from "@testing-library/react"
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

const OPTIONS = {
  enabled: true,
  rowCount: 1_000_000,
  overscan: 10,
  estimateSize: ROW,
}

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
      isScrolling: false,
    }
    top = metrics.maxScroll // at the bottom
    const { result, rerender } = renderHook(() => {
      const scaled = useScaledScroll(el, OPTIONS)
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
        isScrolling: false,
      }
      /** Every render: the shift, and the offset the rows are picked for. */
      const renders: { shift: number; offset: number; overscan: number }[] = []
      const hook = renderHook(
        (options: typeof OPTIONS) => {
          const scaled = useScaledScroll(el, options)
          scaled.virtualizerRef.current = virtualizer
          renders.push({
            shift: scaled.shift,
            offset: virtualizer.scrollOffset ?? 0,
            overscan: scaled.overscan,
          })
          // As TanStack's virtualizer does: it listens on the element it is
          // given, reads the position from it and renders.
          const [, rerender] = React.useReducer((n: number) => n + 1, 0)
          const box = scaled.options.getScrollElement()
          React.useLayoutEffect(() => {
            const onScroll = () => {
              if (box?.scrollTop === virtualizer.scrollOffset) return
              virtualizer.scrollOffset = box?.scrollTop ?? 0
              virtualizer.isScrolling = true
              rerender()
            }
            box?.addEventListener("scroll", onScroll)
            return () => box?.removeEventListener("scroll", onScroll)
          }, [box])
          return scaled
        },
        { initialProps: OPTIONS },
      )
      const scrollBy = (px: number) => {
        top += px
        el.dispatchEvent(new Event("scroll"))
      }
      act(() => scrollBy(120)) // a wheel step: 1:1, so the thumb is now off its mapping
      /** The browser moves scrollTop but sends no scroll event (busy page). */
      const moveSilently = (px: number) => {
        top += px
      }
      return { el, writes, moveSilently, virtualizer, hook, scrollBy, renders }
    }

    it("lines the thumb up once nothing moves", () => {
      const { writes } = setup()
      act(() => vi.advanceTimersByTime(150 + 50))
      expect(writes).toHaveLength(1)
    })

    it("renders the new shift with the scrollTop it wrote, in one go", () => {
      const { writes, virtualizer, hook } = setup()
      const offsetBefore = virtualizer.scrollOffset!
      act(() => vi.advanceTimersByTime(150 + 50))
      expect(writes).toHaveLength(1)
      // The virtualizer already has the written position (no scroll event
      // yet), and it is still the same list offset.
      expect(virtualizer.scrollOffset).toBe(
        writes[0] + hook.result.current.shift,
      )
      expect(
        Math.abs(virtualizer.scrollOffset! - offsetBefore),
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
      const offsetBefore = virtualizer.scrollOffset!
      act(() => vi.advanceTimersByTime(150 + 50))
      expect(virtualizer.scrollOffset).toBe(
        el.scrollTop + hook.result.current.shift,
      )
      expect(Math.abs(virtualizer.scrollOffset! - offsetBefore)).toBeLessThan(
        OPTIONS.overscan * ROW,
      )
    })

    it("an app's scrollTop write then a far row scroll: the offset is where the browser is", () => {
      const { el, virtualizer, hook } = setup()
      const cache: { start: number; end: number; size: number }[] = []
      const index = 900_000
      const start = index * ROW
      cache[index] = { start, end: start + ROW, size: ROW }
      virtualizer.measurementsCache = cache
      act(() => {
        // One synchronous update, no scroll event in between.
        el.scrollTop = Math.round(metrics.maxScroll * 0.6)
        hook.result.current.scrollToIndex(index, "start")
      })
      expect(virtualizer.scrollOffset).toBe(
        el.scrollTop + hook.result.current.shift,
      )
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

    it("a scrollbar jump renders once, with the rows of the new place", () => {
      const { el, hook, scrollBy, renders } = setup()
      renders.length = 0
      act(() => scrollBy(3_000_000))
      expect(renders).toHaveLength(1)
      const { shift, offset } = renders[0]!
      expect(shift).toBe(getScrollShift(el.scrollTop, metrics))
      expect(offset).toBe(el.scrollTop + shift)
      expect(hook.result.current.shift).toBe(shift)
    })

    it("drops the extra rows while jumping, and gives them back after", () => {
      const { hook, scrollBy, virtualizer } = setup()
      expect(hook.result.current.overscan).toBe(10)
      act(() => scrollBy(3_000_000))
      expect(hook.result.current.overscan).toBe(0)
      // It slows down to steps smaller than the view.
      act(() => scrollBy(120))
      expect(hook.result.current.overscan).toBe(10)
      // Or it stops: the virtualizer renders again with `isScrolling` off.
      act(() => scrollBy(3_000_000))
      virtualizer.isScrolling = false
      hook.rerender(OPTIONS)
      expect(hook.result.current.overscan).toBe(10)
    })

    it("the virtualizer's own scroll writes take list offsets", () => {
      const { el, hook } = setup()
      const scrollTo = vi.fn()
      el.scrollTo = scrollTo
      const box = hook.result.current.options.getScrollElement()!
      box.scrollTo({ top: 20_000_000, behavior: "auto" })
      expect(scrollTo).toHaveBeenCalledWith({
        top: 20_000_000 - hook.result.current.shift,
        behavior: "auto",
      })
      expect(box.scrollHeight).toBe(MAX_SCROLL_HEIGHT + metrics.extra)
    })

    it("a list that gets short enough goes on from its scrollTop", () => {
      const { el, hook, virtualizer } = setup()
      hook.rerender({ ...OPTIONS, enabled: false, rowCount: 300_000 })
      expect(hook.result.current.shift).toBe(0)
      expect(virtualizer.scrollOffset).toBe(el.scrollTop)
      expect(hook.result.current.options.getScrollElement()).toBe(el)
    })

    it("a render React throws away leaves the list on screen as it is", async () => {
      const { el, virtualizer } = setup()
      type Props = { enabled: boolean }
      let shift = 0
      const List = ({ enabled }: Props) => {
        const scaled = useScaledScroll(el, { ...OPTIONS, enabled })
        scaled.virtualizerRef.current = virtualizer
        if (!enabled) React.use(new Promise(() => {})) // never commits
        shift = scaled.shift
        return null
      }
      const list = (props: Props) =>
        React.createElement(
          React.Suspense,
          { fallback: null },
          React.createElement(List, props),
        )
      const { rerender } = render(list({ enabled: true }))
      const offset = virtualizer.scrollOffset
      expect(offset).toBe(el.scrollTop + shift)
      expect(shift).toBeGreaterThan(0)
      await act(async () =>
        React.startTransition(() => rerender(list({ enabled: false }))),
      )
      expect(virtualizer.scrollOffset).toBe(offset)
    })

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

  it("drops the extra rows in a short list too, with no shift", () => {
    const el = document.createElement("div")
    let top = 0
    Object.defineProperty(el, "clientHeight", { value: VIEWPORT })
    Object.defineProperty(el, "scrollTop", { get: () => top })
    const { result, rerender } = renderHook(() => {
      const scroll = useScaledScroll(el, {
        ...OPTIONS,
        enabled: false,
        rowCount: 100_000,
      })
      scroll.virtualizerRef.current = {
        getTotalSize: () => 100_000 * ROW,
        measurementsCache: [],
        scrollToIndex: () => {},
        scrollOffset: top,
        isScrolling: true,
      }
      return scroll
    })
    // As far as the view and the extra rows reach: they are still of use.
    for (const [px, overscan] of [
      [VIEWPORT + 10 * ROW, 10],
      [VIEWPORT + 10 * ROW + 1, 0],
      [33, 10],
    ]) {
      top += px!
      el.dispatchEvent(new Event("scroll"))
      rerender()
      expect(result.current.overscan).toBe(overscan)
    }
    expect(result.current.shift).toBe(0)
  })
})
