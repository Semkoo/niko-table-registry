import { render } from "@testing-library/svelte"
import { flushSync, tick } from "svelte"
import { describe, expect, it, vi } from "vitest"
import { isSame } from "#lib/components/niko-table/hooks/use-table-state.svelte.js"
import Bound from "./fixtures/Bound.svelte"
import Held from "./fixtures/Held.svelte"
import Table from "./fixtures/Table.svelte"
import { captured, columns, firstCells, people } from "./helpers"

const base = { data: people(25), columns }
const needs = {
  enableSorting: true,
  enablePagination: true,
  enableFilters: true,
}

describe("state", () => {
  it("keeps its own when nothing is bound", async () => {
    const { container } = render(Table, { root: base, needs })
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it("starts from initialState and config", () => {
    render(Table, {
      root: {
        ...base,
        initialState: {
          sorting: [{ id: "age", desc: true }],
          pagination: { pageIndex: 1, pageSize: 5 },
        },
        config: { initialPageSize: 7 },
      },
      needs,
    })
    expect(captured.table.atoms.sorting.get()).toEqual([
      { id: "age", desc: true },
    ])
    expect(captured.table.atoms.pagination.get()).toEqual({
      pageIndex: 1,
      pageSize: 7,
    })
  })

  it("keeps its own when a spread on the root changes", async () => {
    const { rerender } = render(Table, { root: base, needs })
    captured.table.setSorting([{ id: "name", desc: true }])
    await rerender({ root: { ...base, data: people(3) } })
    expect(captured.table.atoms.sorting.get()).toEqual([
      { id: "name", desc: true },
    ])
  })

  it("follows and updates a bound variable", async () => {
    const { container, component } = render(Bound, {
      start: [{ id: "name", desc: true }],
    })
    expect(firstCells(container)[0]).toBe("Person 24")

    component.page.sorting = []
    await tick()
    expect(firstCells(container)[0]).toBe("Person 00")

    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(component.page.sorting).toEqual([{ id: "name", desc: true }])
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it("fills a bound variable that starts undefined, and follows it after", async () => {
    const { container, component } = render(Bound)
    captured.table.setSorting([{ id: "name", desc: true }])
    await tick()
    expect(component.page.sorting).toEqual([{ id: "name", desc: true }])
    component.page.sorting = [{ id: "name", desc: false }]
    await tick()
    expect(firstCells(container)[0]).toBe("Person 00")
  })

  it("follows a rule added in place to a bound global filter", async () => {
    const rule = (value: string) => ({
      id: "name",
      value,
      operator: "ilike" as const,
      variant: "text" as const,
      filterId: value,
      joinOperator: "or" as const,
    })
    const { container, component } = render(Bound)
    component.page.globalFilter = {
      filters: [rule("01")],
      joinOperator: "or",
    }
    await tick()
    expect(firstCells(container)).toEqual(["Person 01"])
    const bound = component.page.globalFilter as {
      filters: ReturnType<typeof rule>[]
    }
    bound.filters.push(rule("02"))
    await tick()
    expect(firstCells(container)).toEqual(["Person 01", "Person 02"])
  })

  it("follows a bound variable changed in place", async () => {
    const { container, component } = render(Bound)
    component.page.columnVisibility.name = false
    await tick()
    expect(container.querySelectorAll("tbody tr:first-child td")).toHaveLength(
      1,
    )
  })

  describe("a bound variable set to undefined", () => {
    const byName = [{ id: "name", desc: true }]
    const byAge = [{ id: "age", desc: true }]
    const sorting = () => captured.table.atoms.sorting.get()

    it("goes back to initialState after the page's own value", async () => {
      const { component } = render(Bound, { initialState: { sorting: byAge } })
      captured.table.setSorting(byName)
      await tick()
      component.page.sorting = [{ id: "age", desc: false }]
      await tick()
      component.page.sorting = undefined
      await tick()
      expect(sorting()).toEqual(byAge)
    })

    it("also when the page edited the table's value in place", async () => {
      const { component } = render(Bound, { initialState: { sorting: byAge } })
      captured.table.setSorting(byName)
      await tick()
      component.page.sorting![0]!.desc = false
      await tick()
      component.page.sorting = undefined
      await tick()
      expect(sorting()).toEqual(byAge)
    })

    it("and when the page refused what the table set", async () => {
      const { component } = render(Held, {
        decide: () => undefined,
        initialState: { pagination: { pageIndex: 1, pageSize: 5 } },
      })
      captured.table.setPageIndex(2)
      await tick()
      component.clear()
      await tick()
      expect(captured.table.atoms.pagination.get()).toEqual({
        pageIndex: 1,
        pageSize: 5,
      })
    })

    // Svelte shows the root the same thing here as when a spread changes.
    it("keeps the table's value when the table set it last", async () => {
      const { component } = render(Bound, { initialState: { sorting: byAge } })
      captured.table.setSorting(byName)
      await tick()
      component.page.sorting = undefined
      await tick()
      expect(sorting()).toEqual(byName)
    })
  })

  it("a prop that is not bound is only a start: refusing takes a function binding", async () => {
    const pagination = { pageIndex: 0, pageSize: 10 }
    const { container } = render(Table, {
      // A callback that keeps the old value changes nothing.
      root: { ...base, pagination, onPaginationChange: () => {} },
      needs,
    })
    captured.table.setPageIndex(1)
    await tick()
    expect(firstCells(container)[0]).toBe("Person 10")
  })

  it("tells a listener the new value and still works alone", async () => {
    const onSortingChange = vi.fn()
    const { container } = render(Table, {
      root: { ...base, onSortingChange },
      needs,
    })
    captured.table.setSorting(() => [{ id: "name", desc: true }])
    await tick()
    expect(onSortingChange).toHaveBeenCalledTimes(1)
    expect(onSortingChange).toHaveBeenCalledWith([{ id: "name", desc: true }])
    expect(firstCells(container)[0]).toBe("Person 24")
  })

  it("applies two updates in one tick, and shows them at once", () => {
    const { component } = render(Bound)
    captured.table.getColumn("name")!.toggleVisibility(false)
    captured.table.getColumn("age")!.toggleVisibility(false)
    expect(captured.table.getVisibleLeafColumns()).toHaveLength(0)
    flushSync()
    expect(component.page.columnVisibility).toEqual({ name: false, age: false })
    expect(captured.table.getVisibleLeafColumns()).toHaveLength(0)
  })

  it("shows the page's value when the page refuses or changes an update", async () => {
    const { container } = render(Held, {
      decide: next =>
        next.pageIndex === 1 ? { ...next, pageSize: 5 } : undefined,
    })
    captured.table.setPageIndex(2)
    await tick()
    expect(captured.table.atoms.pagination.get().pageIndex).toBe(0)
    expect(firstCells(container)).toHaveLength(10)

    captured.table.setPageIndex(1)
    await tick()
    expect(captured.table.atoms.pagination.get()).toEqual({
      pageIndex: 1,
      pageSize: 5,
    })
    expect(firstCells(container)[0]).toBe("Person 05")
  })
})

describe("isSame", () => {
  it.each([
    ["a missing key and an undefined one", { a: undefined }, { b: 1 }],
    ["other undefined keys", { a: undefined }, { b: undefined }],
    ["two sets", new Set([1]), new Set([2])],
    ["two maps", new Map([["a", 1]]), new Map([["a", 2]])],
    ["a set and an empty object", new Set([1]), {}],
    ["an empty object and a map", {}, new Map([["a", 1]])],
  ])("tells %s apart", (_, a, b) => {
    expect(isSame(a, b)).toBe(false)
  })

  it("compares what sets, maps, dates and lists hold", () => {
    const make = () => ({
      set: new Set(["a"]),
      map: new Map([["a", { b: new Date(1), c: new Date(NaN) }]]),
      list: [1, undefined, { c: undefined }],
    })
    expect(isSame(make(), make())).toBe(true)
  })
})
