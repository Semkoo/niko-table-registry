import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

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
})
