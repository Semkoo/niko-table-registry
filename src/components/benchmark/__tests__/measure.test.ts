import { describe, expect, it } from "vitest"
import {
  frameStats,
  grade,
  median,
  toBars,
} from "@/components/benchmark/measure"

const HZ60 = 1000 / 60

describe("frameStats", () => {
  it("counts a steady 60 Hz run as 60 fps with nothing dropped", () => {
    const stats = frameStats(Array(60).fill(HZ60), HZ60)
    expect(Math.round(stats.fps)).toBe(60)
    expect(stats.dropped).toBe(0)
  })

  it("counts every frame a long one took the place of", () => {
    // 100ms is six frames at 60 Hz: one drawn, five missed.
    const stats = frameStats([...Array(5).fill(HZ60), 100], HZ60)
    expect(stats.dropped).toBeCloseTo(5 / 11)
    expect(stats.slowest).toBe(100)
  })

  it("judges a frame by the screen's own speed", () => {
    expect(frameStats([HZ60, HZ60], HZ60).dropped).toBe(0)
    expect(frameStats([HZ60, HZ60], 1000 / 120).dropped).toBe(0.5)
  })
})

describe("grade", () => {
  it("grades scrolling by dropped frames", () => {
    expect([0.05, 0.25, 0.26].map(share => grade(share, null))).toEqual([
      "good",
      "fair",
      "poor",
    ])
  })

  it("grades actions by their response, not by frames", () => {
    expect([200, 500, 501].map(ms => grade(1, ms))).toEqual([
      "good",
      "fair",
      "poor",
    ])
  })
})

describe("toBars", () => {
  it("keeps the slowest frame of every slice", () => {
    expect(toBars([1, 9, 2, 3, 4, 8], 3)).toEqual([9, 3, 8])
  })

  it("shows short runs frame by frame", () => {
    expect(toBars([1, 2], 48)).toEqual([1, 2])
  })
})

it("median of an even count is the middle two's mean", () => {
  expect(median([4, 1, 3, 2])).toBe(2.5)
})
