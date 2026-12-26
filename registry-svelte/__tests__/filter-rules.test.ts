/** The rules behind the filter menu, against a real table. */
import { render, screen } from "@testing-library/svelte"
import { flushSync, type ComponentProps } from "svelte"
import { describe, expect, it, vi } from "vitest"
import { setTableFilters } from "#lib/components/niko-table/hooks/use-filter-rules.svelte.js"
import type {
  DataTableColumns,
  ExtendedColumnFilter,
} from "#lib/components/niko-table/types.js"
import FilterRules from "./fixtures/FilterRules.svelte"
import { captured, textOf, type Person } from "./helpers"
import { box, rawBox } from "./state.svelte"

const data: Person[] = [
  { id: "1", name: "Alice", age: 30 },
  { id: "2", name: "Bob", age: 25 },
  { id: "3", name: "Cara", age: 0 },
  { id: "4", name: "Eve", age: 41 },
]
const columns: DataTableColumns<Person> = [
  { accessorKey: "name", header: "Name", meta: { variant: "text" } },
  { accessorKey: "age", header: "Age", meta: { variant: "number" } },
]
type Rule = ExtendedColumnFilter<Person>
type Root = ComponentProps<typeof FilterRules>["root"]
const rule = (
  id: "name" | "age",
  value: string | string[],
  extra: Partial<Rule> = {},
) =>
  ({
    id,
    value,
    variant: id === "name" ? "text" : "number",
    operator: id === "name" ? "ilike" : "eq",
    filterId: `${id}-${String(value)}`,
    joinOperator: "and",
    ...extra,
  }) as Rule

let rules: { current: Rule[] }
function mount(
  root: Partial<Root> = {},
  filters?: { value: Rule[] | undefined },
) {
  const props = {
    root: { data, columns, ...root },
    onRules: (next: typeof rules) => (rules = next),
  }
  return filters
    ? render(FilterRules, {
        ...props,
        get filters() {
          return filters.value
        },
        set filters(value) {
          filters.value = value
        },
      })
    : render(FilterRules, props)
}
const names = () => {
  flushSync()
  return textOf(screen.getByRole("status"))
}

describe("filter rules", () => {
  it("filter the table, but not before they have a value", () => {
    mount()
    rules.current = [rule("name", "")]
    expect(names()).toBe("Alice,Bob,Cara,Eve")
    rules.current = [rule("name", "a")]
    // At once: no frame with the old rows.
    expect(captured.table.getRowModel().rows).toHaveLength(2)
    expect(names()).toBe("Alice,Cara")
  })

  it("mix AND and OR, with AND first, and keep the search", () => {
    mount()
    captured.table.setGlobalFilter("e")
    rules.current = [
      rule("name", "bob"),
      rule("name", "a", { joinOperator: "or" }),
      rule("age", "30"),
    ]
    expect(names()).toBe("Alice")
    rules.current = []
    expect(names()).toBe("Alice,Eve")
    expect(captured.table.atoms.globalFilter.get()).toBe("e")
  })

  it("follow a filter set elsewhere, and keep the unfinished ones", () => {
    mount()
    rules.current = [rule("name", "")]
    captured.table.getColumn("age")!.setFilterValue([20, 35])
    expect(names()).toBe("Alice,Bob")
    expect(rules.current.map(r => [r.id, r.operator, r.value])).toEqual([
      ["age", "between", ["20", "35"]],
      ["name", "ilike", ""],
    ])
    captured.table.resetColumnFilters(true)
    names()
    expect(rules.current.map(r => r.id)).toEqual(["name"])
  })

  it("put a header pick into every OR group, and take it out again", () => {
    mount()
    rules.current = [
      rule("name", "a"),
      rule("name", "b", { joinOperator: "or" }),
    ]
    captured.table.getColumn("age")!.setFilterValue([20, 35])
    expect(names()).toBe("Alice,Bob")
    captured.table.getColumn("age")!.setFilterValue([0, 28])
    expect(names()).toBe("Bob,Cara")
  })

  it("keep a filter that is no rule", () => {
    mount()
    captured.table.setColumnFilters([{ id: "name", value: ["x", "y", "z"] }])
    names()
    rules.current = [rule("age", "30")]
    expect(captured.table.atoms.columnFilters.get()).toContainEqual({
      id: "name",
      value: ["x", "y", "z"],
    })
  })

  it.each([
    ["$state", box],
    ["$state.raw", rawBox],
  ])("are bound both ways, from the start, with %s", (_, make) => {
    const filters = make<Rule[] | undefined>([rule("name", "bob")])
    mount({}, filters)
    expect(names()).toBe("Bob")
    filters.value = [rule("name", "eve")]
    expect(names()).toBe("Eve")
    setTableFilters(captured.table, [rule("age", "25")])
    expect(names()).toBe("Bob")
    expect(filters.value.map(r => r.id)).toEqual(["age"])
    rules.current = []
    expect(names()).toBe("Alice,Bob,Cara,Eve")
    expect(filters.value).toEqual([])
  })

  it("follow a bound rule that is changed in place", () => {
    const filters = box<Rule[] | undefined>([rule("name", "bob")])
    mount({}, filters)
    names()
    filters.value![0]!.value = "eve"
    expect(names()).toBe("Eve")
  })

  it("the page has the last word on its rules", () => {
    const locked = [rule("name", "bob")]
    const set = vi.fn()
    mount(
      {},
      {
        get value() {
          return locked
        },
        set value(next) {
          set(next)
        },
      },
    )
    rules.current = []
    expect(set).toHaveBeenCalledWith([])
    expect(names()).toBe("Bob")
    captured.table.resetColumnFilters(true)
    expect(names()).toBe("Bob")
    expect(rules.current).toHaveLength(1)
  })

  it("start from the table's own filters", () => {
    mount({ initialState: { columnFilters: [{ id: "age", value: [40, 50] }] } })
    expect(names()).toBe("Eve")
    expect(rules.current).toMatchObject([{ id: "age", operator: "between" }])
  })

  it("do not write when nothing changed", () => {
    const onColumnFiltersChange = vi.fn()
    const filters = rawBox<Rule[] | undefined>([rule("name", "bob")])
    mount({ onColumnFiltersChange }, filters)
    names()
    onColumnFiltersChange.mockClear()
    // The same rules in a new array, as an inline `filters={[…]}` gives.
    filters.value = [rule("name", "bob")]
    names()
    expect(onColumnFiltersChange).not.toHaveBeenCalled()
  })

  it("have an id of their own, the same one on each read", () => {
    const twice = [
      rule("name", "bob", { filterId: "x" }),
      rule("name", "eve", { filterId: "x", joinOperator: "or" }),
      rule("age", "25", { filterId: "x~" }),
    ]
    const filters = rawBox<Rule[] | undefined>(twice)
    mount({}, filters)
    const ids = () => rules.current.map(r => r.filterId)
    const first = ids()
    expect(new Set(first).size).toBe(3)
    expect(first[0]).toBe("x")
    names()
    filters.value = twice.map(r => ({ ...r }))
    names()
    expect(ids()).toEqual(first)
    // An edit keeps them too.
    rules.current = rules.current.map(r => ({ ...r, operator: "eq" }))
    names()
    expect(ids()).toEqual(first)
  })

  it("hold a pick once, but a range from 5 to 5 stays", () => {
    const filters = rawBox<Rule[] | undefined>([
      rule("name", ["Bob", "Bob", "Eve"], {
        variant: "multiSelect",
        operator: "in",
      }),
      rule("age", ["25", "25"], { operator: "between" }),
    ])
    mount({}, filters)
    expect(rules.current.map(r => r.value)).toEqual([
      ["Bob", "Eve"],
      ["25", "25"],
    ])
    expect(names()).toBe("Bob")
  })
})
