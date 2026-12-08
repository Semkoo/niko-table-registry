import { describe, expect, it } from "vitest"

import { getSliderRange } from "@/components/niko-table/lib/slider-range"

describe("getSliderRange", () => {
  it("widens bounds from the data to whole steps, so the top is reachable", () => {
    // 35..2499 steps by 50; the top stop from 35 would be 2485.
    expect(getSliderRange({ min: 35, max: 2499, fromData: true })).toEqual({
      min: 0,
      max: 2500,
      step: 50,
    })
  })

  it("keeps bounds set by hand", () => {
    expect(getSliderRange({ min: 35, max: 2499, fromData: false })).toEqual({
      min: 35,
      max: 2499,
      step: 50,
    })
  })

  it("uses a given step and rounds away float noise", () => {
    expect(
      getSliderRange({ min: 0.35, max: 0.92, step: 0.1, fromData: true }),
    ).toEqual({ min: 0.3, max: 1, step: 0.1 })
  })

  it("leaves data already on the grid alone", () => {
    expect(getSliderRange({ min: 0, max: 18, fromData: true })).toEqual({
      min: 0,
      max: 18,
      step: 1,
    })
  })

  it("keeps bounds that sit on a step despite float noise", () => {
    // 0.3 / 0.1 and 1.1 / 0.1 are a hair off 3 and 11.
    expect(
      getSliderRange({ min: 0.3, max: 0.6, step: 0.1, fromData: true }),
    ).toEqual({ min: 0.3, max: 0.6, step: 0.1 })
    expect(
      getSliderRange({ min: 0.2, max: 1.1, step: 0.1, fromData: true }),
    ).toEqual({ min: 0.2, max: 1.1, step: 0.1 })
  })
})
