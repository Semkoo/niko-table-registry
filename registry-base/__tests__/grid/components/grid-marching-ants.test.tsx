import { render } from "@testing-library/react"
import { afterEach, expect, test, vi } from "vitest"

import { GridMarchingAnts } from "@/components/niko-table/grid/cells/grid-marching-ants"

const mockReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    query =>
      ({
        matches: reduce && query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  )

afterEach(() => vi.restoreAllMocks())

// #418: SMIL <animate> ignores Tailwind's motion-reduce, so check the media query.
test("the copy outline stays still under prefers-reduced-motion", () => {
  mockReducedMotion(true)
  const { container } = render(<GridMarchingAnts />)
  expect(container.querySelector("rect")).not.toBeNull()
  expect(container.querySelector("animate")).toBeNull()
})

test("the copy outline marches when motion is allowed", () => {
  mockReducedMotion(false)
  const { container } = render(<GridMarchingAnts />)
  expect(container.querySelector("animate")).not.toBeNull()
})
