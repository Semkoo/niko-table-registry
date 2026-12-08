import { render } from "@testing-library/react"
import { beforeEach, expect, test, vi } from "vitest"

import { DataGridStatusBar } from "@/components/niko-table/grid/components/grid-status-bar"
import { useDataGridInternals } from "@/components/niko-table/grid/core/data-grid-features"

vi.mock("@/components/niko-table/grid/core/data-grid-features", () => ({
  useDataGridInternals: vi.fn(),
}))

const mockUseDataGridInternals = vi.mocked(useDataGridInternals)

function mockInternals(rawValues: string[]) {
  const columnIds = rawValues.map((_, index) => `col-${index}`)
  const row = Object.fromEntries(
    rawValues.map((raw, index) => [
      columnIds[index],
      { raw, value: raw, status: "valid" as const },
    ]),
  )

  mockUseDataGridInternals.mockReturnValue({
    selectionBounds: {
      minRow: 0,
      maxRow: 0,
      minColIndex: 0,
      maxColIndex: columnIds.length - 1,
    },
    orderedRows: [{ id: "row-1", original: row }],
    columnIds,
  } as unknown as ReturnType<typeof useDataGridInternals>)
}

beforeEach(() => {
  vi.clearAllMocks()
})

test("ignores non-plain numeric strings in sum/avg/min/max", () => {
  mockInternals(["0x1F", "1e3", "1,2,3", "2,000"])
  const { container } = render(<DataGridStatusBar minCells={1} />)
  const text = container.textContent ?? ""

  expect(text).toContain("Count 4")
  expect(text).toContain("Sum 2,000")
  expect(text).toContain("Avg 2,000")
  expect(text).toContain("Min 2,000")
  expect(text).toContain("Max 2,000")
})

test("counts plain signed and grouped decimal values", () => {
  mockInternals(["-1,234.5", "200", " 30.5 ", ".5", "5.", "-.5"])
  const { container } = render(<DataGridStatusBar minCells={1} />)
  const text = container.textContent ?? ""

  expect(text).toContain("Count 6")
  expect(text).toContain("Sum -999")
  expect(text).toContain("Avg -166.5")
  expect(text).toContain("Min -1,234.5")
  expect(text).toContain("Max 200")
})
