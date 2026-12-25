import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import {
  FILTER_OPERATORS,
  FILTER_VARIANTS,
  JOIN_OPERATORS,
} from "@/components/niko-table/lib/constants"
import { useTableFacetedFilter } from "@/components/niko-table/filters/table-faceted-filter"
import type {
  DataTableColumn,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"

type Row = { brand: string }

function createColumn(filterValue: unknown): DataTableColumn<Row, unknown> {
  return {
    id: "brand",
    getFilterValue: () => filterValue,
    setFilterValue: vi.fn(),
    table: { store: { subscribe: () => ({ unsubscribe: () => {} }) } },
  } as unknown as DataTableColumn<Row, unknown>
}

function makeExtendedFilter(
  operator: (typeof FILTER_OPERATORS)[keyof typeof FILTER_OPERATORS],
  value: string | string[],
): ExtendedColumnFilter<Row> {
  return {
    id: "brand",
    value,
    variant: FILTER_VARIANTS.SELECT,
    operator,
    filterId: "faceted-brand",
    joinOperator: JOIN_OPERATORS.AND,
  }
}

describe("useTableFacetedFilter selected values", () => {
  it("only preselects values for eq/in operators", () => {
    const column = createColumn(
      makeExtendedFilter(FILTER_OPERATORS.NOT_IN, ["apple"]),
    )

    const { result } = renderHook(() => useTableFacetedFilter({ column }))

    expect([...result.current.selectedValues]).toEqual([])
  })

  it("drops empty-string values from selected values", () => {
    const column = createColumn(
      makeExtendedFilter(FILTER_OPERATORS.IN, ["apple", ""]),
    )

    const { result } = renderHook(() => useTableFacetedFilter({ column }))

    expect([...result.current.selectedValues]).toEqual(["apple"])
  })

  it("writes a fresh faceted filter for a non-eq/in filter", () => {
    const setFilterValue = vi.fn()
    const column = createColumn(
      makeExtendedFilter(FILTER_OPERATORS.NOT_IN, ["apple"]),
    )
    column.setFilterValue = setFilterValue

    const { result } = renderHook(() =>
      useTableFacetedFilter({
        column,
        multiple: true,
      }),
    )

    act(() => {
      result.current.onItemSelect({ label: "Samsung", value: "samsung" }, false)
    })

    expect(setFilterValue).toHaveBeenCalledWith(
      expect.objectContaining({
        value: ["samsung"],
        operator: FILTER_OPERATORS.IN,
      }),
    )
  })
})
