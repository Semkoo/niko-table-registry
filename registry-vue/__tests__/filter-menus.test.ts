/**
 * The filter menu and the inline filter: rules to add, change, remove and
 * reset. What a rule does to the table is in filter-rules.test.ts, a drag in
 * the browser test.
 */
import { h, nextTick, ref } from "vue"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/vue"
import userEvent from "@testing-library/user-event"
import DataTableColumnFacetedFilterMenu from "@/components/niko-table/components/DataTableColumnFacetedFilterMenu.vue"
import DataTableColumnHeader from "@/components/niko-table/components/DataTableColumnHeader.vue"
import DataTableFilterMenu from "@/components/niko-table/components/DataTableFilterMenu.vue"
import DataTableInlineFilter from "@/components/niko-table/components/DataTableInlineFilter.vue"
import * as builder from "@/components/niko-table/lib/build-faceted-options"
import { filtersFromTable } from "@/components/niko-table/lib/use-filter-rules"
import {
  reorderRules,
  withNewRule,
} from "@/components/niko-table/lib/use-rule-editor"
import type {
  DataTableColumn,
  ExtendedColumnFilter,
} from "@/components/niko-table/types"
import { captured, expectNamedList, firstCells, mountTemplate } from "./helpers"

vi.mock(
  "@/components/niko-table/lib/build-faceted-options",
  async importOriginal => {
    const actual = await importOriginal<typeof builder>()
    return {
      ...actual,
      buildFacetedOptions: vi.fn(actual.buildFacetedOptions),
    }
  },
)
const walks = vi.mocked(builder.buildFacetedOptions)
beforeEach(() => {
  walks.mockClear()
})

type Row = {
  name: string
  city: string
  size: string
  age: number
  active: boolean
  day: number
}
type Rule = ExtendedColumnFilter<Row>
const day = (date: number) => new Date(2026, 6, date).getTime()
const data: Row[] = [
  {
    name: "Alice",
    city: "Oslo",
    size: "s",
    age: 30,
    active: true,
    day: day(1),
  },
  { name: "Bob", city: "Rome", size: "m", age: 25, active: false, day: day(9) },
  {
    name: "Cara",
    city: "Oslo",
    size: "s",
    age: 41,
    active: true,
    day: day(15),
  },
  {
    name: "Eve",
    city: "Rome",
    size: "l",
    age: 52,
    active: false,
    day: day(20),
  },
]
const ALL = "Alice,Bob,Cara,Eve"
const sizes = [
  { label: "Small", value: "s" },
  { label: "Large", value: "l" },
  { label: "Huge", value: "xl" },
]
const allColumns = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  {
    accessorKey: "city",
    header: () =>
      h(DataTableColumnHeader, null, {
        default: () => h(DataTableColumnFacetedFilterMenu, { multiple: true }),
      }),
    meta: { label: "City", variant: "select" },
  },
  {
    accessorKey: "size",
    meta: { label: "Size", variant: "multiSelect", options: sizes },
  },
  { accessorKey: "age", meta: { label: "Age", variant: "number" } },
  { accessorKey: "active", meta: { label: "Active", variant: "boolean" } },
  { accessorKey: "day", meta: { label: "Day", variant: "date" } },
]

const MENU = "DataTableFilterMenu"
const INLINE = "DataTableInlineFilter"

function setup(
  piece: string,
  { attrs = "", initialState = {}, columns = allColumns as unknown[] } = {},
) {
  const filters = ref<Rule[]>([])
  const isShown = ref(true)
  const view = mountTemplate(
    `<DataTableRoot :data="data" :columns="columns" :initial-state="initialState">
       <Capture /><${piece} v-if="isShown" ${attrs} />
       <DataTable><DataTableHeader /><DataTableBody /></DataTable>
     </DataTableRoot>`,
    () => ({ data, columns, initialState, filters, isShown }),
    { DataTableFilterMenu, DataTableInlineFilter },
  )
  return {
    ...view,
    user: userEvent.setup(),
    filters,
    isShown,
    shown: () => firstCells(view.container).join(),
  }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const items = () => screen.queryAllByRole("listitem")
const table = () => captured.table
const stored = () =>
  (table().atoms.columnFilters?.get() as { id: string; value: unknown }[]) ?? []
const rule = (id: string, value: unknown, more = {}) => ({
  id,
  value,
  operator: "eq",
  variant: "text",
  filterId: `${id}-${String(value)}`,
  joinOperator: "and",
  ...more,
})
const openMenu = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(button(/^Filter(\s*\d+)?$/))
const openAdd = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(button("Open filter command menu"))
/** Pick an option of a shadcn-vue Select by keyboard: jsdom has no layout. */
async function pick(
  user: ReturnType<typeof userEvent.setup>,
  select: HTMLElement,
  option: string,
) {
  select.focus()
  await user.keyboard("{Enter}")
  ;(await screen.findByRole("option", { name: option })).focus()
  await user.keyboard("{Enter}")
}

describe.each([MENU, INLINE])("%s", piece => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    if (piece === MENU) await openMenu(user)
  }

  it.each([
    ["", "Select a value..."],
    ["true", "True"],
    ["false", "False"],
  ])("a yes/no rule with value %j reads %j", async (value, label) => {
    const { user } = setup(piece, {
      initialState: {
        columnFilters: [
          {
            id: "active",
            value: rule("active", value, { variant: "boolean" }),
          },
        ],
      },
    })
    await open(user)
    expect(
      screen.getByRole("combobox", { name: "Active boolean filter" })
        .textContent,
    ).toContain(label)
  })

  it("does not walk the rows for options it never shows", async () => {
    const { user } = setup(piece, {
      attrs: ':auto-options="false" merge-strategy="augment"',
      initialState: {
        columnFilters: [
          { id: "city", value: rule("city", "Oslo", { variant: "select" }) },
        ],
      },
    })
    await open(user)
    const value = screen.getByRole("button", { name: "City filter value" })
    expect(value.textContent).toContain("Oslo")
    await user.click(value)
    await screen.findByRole("combobox", { name: "Search City options" })
    expect(screen.queryAllByRole("option")).toEqual([])
    expect(walks).not.toHaveBeenCalled()
  })

  it("follows a filter set elsewhere, and its clear", async () => {
    const { user, shown } = setup(piece)
    table()
      .getColumn("city")
      ?.setFilterValue(
        rule("city", ["Rome"], { variant: "multiSelect", operator: "in" }),
      )
    await nextTick()
    await open(user)
    await waitFor(() => expect(items()).toHaveLength(1))
    expect(shown()).toBe("Bob,Eve")
    table().resetColumnFilters()
    await waitFor(() => expect(items()).toHaveLength(0))
    expect(shown()).toBe(ALL)
  })

  it("shows a range set elsewhere with its two ends", async () => {
    const { user, shown } = setup(piece)
    table()
      .getColumn("age")
      ?.setFilterValue({
        id: "age",
        operator: "between",
        value: ["25", "35"],
      })
    await nextTick()
    await open(user)
    const end = (name: string) =>
      screen.getByLabelText<HTMLInputElement>(`Age ${name} value`)
    expect([end("minimum").value, end("maximum").value]).toEqual(["25", "35"])
    expect(shown()).toBe("Alice,Bob")
    // Below what the rows have: it stays in the field, and out of the filter.
    await user.tripleClick(end("minimum"))
    await user.keyboard("30")
    expect(shown()).toBe("Alice")
    await user.tripleClick(end("maximum"))
    await user.keyboard("99")
    expect(end("maximum").value).toBe("99")
    expect(shown()).toBe("Alice")
  })

  it("keeps a date filter with choices, which no rule can say", async () => {
    setup(piece, {
      initialState: {
        columnFilters: [{ id: "day", value: ["tba", "empty"] }],
      },
    })
    await nextTick()
    expect(stored()).toEqual([{ id: "day", value: ["tba", "empty"] }])
  })

  it("binds the rules with v-model:filters", async () => {
    const { user, filters, shown } = setup(piece, {
      attrs: 'v-model:filters="filters"',
    })
    filters.value = [rule("name", "Bob") as unknown as Rule]
    await nextTick()
    expect(shown()).toBe("Bob")
    await open(user)
    await user.click(button("Remove Name filter"))
    expect(filters.value).toEqual([])
    expect(shown()).toBe(ALL)
  })

  it("Shift+F and Delete on a rule remove it, and a field keeps its keys", async () => {
    const { user } = setup(piece, {
      initialState: {
        columnFilters: ["name", "city", "size"].map(id => ({
          id,
          value: rule(id, "s"),
        })),
      },
    })
    await open(user)
    expect(items()).toHaveLength(3)
    // On the last rule's own button, so not while someone types.
    const field = within(items()[0]!).getByRole("textbox")
    await user.click(field)
    await user.keyboard("{Backspace}F")
    expect(items()).toHaveLength(3)
    within(items()[0]!).getByRole("button", { name: "Name" }).focus()
    await user.keyboard("{Delete}")
    expect(items()).toHaveLength(2)
    await user.keyboard("{Shift>}F{/Shift}")
    expect(items()).toHaveLength(1)
    expect(
      within(items()[0]!).getByRole("button", { name: "City" }),
    ).toBeTruthy()
  })
})

describe("filter menu", () => {
  it("adds, changes and resets rules", async () => {
    const { user, shown } = setup(MENU)
    await openMenu(user)
    expect(screen.getByText("No filters applied")).toBeTruthy()
    await user.click(button("Add filter"))
    expect(items()).toHaveLength(1)
    expect(shown()).toBe(ALL)
    await user.type(screen.getByLabelText("Name filter value"), "ali")
    expect(shown()).toBe("Alice")

    // Another column starts the rule over.
    await user.click(button("Name"))
    expectNamedList(await screen.findByRole("combobox", { name: /fields/ }))
    await user.click(screen.getByRole("option", { name: "Age" }))
    expect(shown()).toBe(ALL)
    await user.type(await screen.findByLabelText("Age filter value"), "30")
    expect(shown()).toBe("Alice")
    expect(
      screen.getByLabelText<HTMLInputElement>("Age filter value").value,
    ).toBe("30")

    // Two rules on one column are kept as OR rules: Reset clears those too.
    await user.click(button("Add filter"))
    await user.type(screen.getByLabelText("Name filter value"), "eve")
    expect(shown()).toBe("")
    await pick(user, screen.getByLabelText("Select join operator"), "or")
    expect(shown()).toBe("Alice,Eve")
    await user.click(button("Reset filters"))
    expect(items()).toHaveLength(0)
    expect(shown()).toBe(ALL)
  })

  it("changes the operator, and drops a value it cannot use", async () => {
    const { user, shown } = setup(MENU)
    await openMenu(user)
    await user.click(button("Add filter"))
    await pick(user, screen.getByLabelText("Select operator"), "Is empty")
    expect(screen.getByLabelText("Name filter is empty")).toBeTruthy()
    expect(shown()).toBe("")
    await pick(user, screen.getByLabelText("Select operator"), "Is not empty")
    expect(shown()).toBe(ALL)
  })

  it("picks one option, and several for a multi-select", async () => {
    const { user, shown } = setup(MENU, { attrs: 'merge-strategy="augment"' })
    await openMenu(user)
    await user.click(button("Add filter"))
    await user.click(button("Name"))
    await user.click(await screen.findByRole("option", { name: "City" }))
    await user.click(button("City filter value"))
    expectNamedList(
      await screen.findByRole("combobox", { name: "Search City options" }),
    )
    await user.click(screen.getByRole("option", { name: /Rome/ }))
    expect(shown()).toBe("Bob,Eve")

    await user.click(button("Add filter"))
    await user.click(button("Name"))
    await user.click(await screen.findByRole("option", { name: "Size" }))
    await user.click(button("Size filter values"))
    // Only sizes in Rome, with counts and your labels.
    await screen.findByRole("combobox", { name: "Search Size options" })
    expect(
      screen.getAllByRole("option").map(o => o.textContent?.trim()),
    ).toEqual(["Large1"])
    await user.click(screen.getByRole("option", { name: /Large/ }))
    expect(shown()).toBe("Eve")
  })

  it("limits, includes and excludes columns for options", async () => {
    const { user } = setup(MENU, {
      attrs: ':limit-per-column="1" :exclude-columns="[\'size\']"',
      initialState: {
        columnFilters: [
          { id: "city", value: rule("city", "", { variant: "select" }) },
        ],
      },
    })
    await openMenu(user)
    if (items().length === 0) {
      await user.click(button("Add filter"))
      await user.click(button("Name"))
      await user.click(await screen.findByRole("option", { name: "City" }))
    }
    await user.click(button("City filter value"))
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1))
  })

  it("picks a day, and two days for a range", async () => {
    const { user, shown } = setup(MENU, {
      initialState: {
        columnFilters: [
          {
            id: "day",
            value: rule("day", String(day(9)), { variant: "date" }),
          },
        ],
      },
    })
    await openMenu(user)
    expect(button("Day date filter").textContent).toContain("July 9, 2026")
    await user.click(button("Day date filter"))
    const at = (date: string) =>
      waitFor(() => {
        const found = document.querySelector(`[data-value="2026-07-${date}"]`)
        expect(found).not.toBeNull()
        return found!
      })
    await user.click(await at("15"))
    expect(shown()).toBe("Cara")
    await user.keyboard("{Escape}")
    await pick(user, screen.getByLabelText("Select operator"), "Is between")
    await user.click(button("Day date filter"))
    // Nothing is picked now, so it opens on this month.
    expect(button("Day date filter").textContent).toContain("Pick a date")
    const today = new Date()
    const days = [9, 16].map(date =>
      new Date(today.getFullYear(), today.getMonth(), date).getTime(),
    )
    for (const date of ["9", "16"]) {
      await user.click(
        within(screen.getByRole("group", { name: "Day" })).getByText(date),
      )
    }
    expect(stored()[0]).toMatchObject({
      value: { operator: "between", value: days.map(String) },
    })
  })

  it("removes one rule, not its twin, after a remove and an add", async () => {
    const { user } = setup(MENU)
    await openMenu(user)
    const add = () => user.click(button("Add filter"))
    const removeAt = (index: number) =>
      user.click(
        within(items()[index]!).getByRole("button", { name: /^Remove/ }),
      )
    await add()
    await add()
    await add()
    await removeAt(0)
    await waitFor(() =>
      expect(document.activeElement).toBe(button("Add filter")),
    )
    await add()
    await removeAt(2)
    expect(items()).toHaveLength(2)
  })

  it("keeps a value it cannot show, until Reset", async () => {
    const { user } = setup(MENU)
    table().getColumn("age")?.setFilterValue([20, 35, "x"])
    await openMenu(user)
    await user.click(button("Add filter"))
    await user.type(screen.getByLabelText("Name filter value"), "ali")
    expect(stored().map(f => f.id)).toEqual(["name", "age"])
    await user.click(button("Remove Name filter"))
    expect(stored()).toEqual([{ id: "age", value: [20, 35, "x"] }])
    await user.click(button("Add filter"))
    await user.click(button("Reset filters"))
    expect(stored()).toEqual([])
  })

  it("leaves a filter it cannot show to the app that binds the rules", async () => {
    const { user, filters } = setup(MENU, {
      attrs: 'v-model:filters="filters"',
    })
    filters.value = [rule("name", "Alice") as unknown as Rule]
    await nextTick()
    const age = { id: "age", value: [20, 35, "x"] }
    table().getColumn("age")?.setFilterValue(age.value)
    await openMenu(user)
    await user.click(button("Reset filters"))
    expect(filters.value).toEqual([])
    expect(stored()).toEqual([age])
  })

  it("takes a header's pick into every OR group", async () => {
    const { user, shown } = setup(MENU, {
      initialState: {
        globalFilter: {
          filters: [
            rule("name", "Alice"),
            rule("name", "Bob", { joinOperator: "or" }),
          ],
          joinOperator: "mixed",
        },
      },
    })
    expect(shown()).toBe("Alice,Bob")
    await user.click(button("Filter column"))
    await user.click(await screen.findByRole("option", { name: /Oslo/ }))
    expect(shown()).toBe("Alice")
    expect(filtersFromTable(table()).map(f => [f.joinOperator, f.id])).toEqual([
      ["and", "name"],
      ["and", "city"],
      ["or", "name"],
      ["and", "city"],
    ])
  })

  it("says why when no column can be filtered", async () => {
    const { user } = setup(MENU, {
      columns: [{ accessorKey: "name", enableColumnFilter: false }],
    })
    await openMenu(user)
    expect(button("Add filter")).toHaveProperty("disabled", true)
    expect(screen.getByText(/No columns can be filtered/)).toBeTruthy()
  })
})

describe("inline filter", () => {
  const chooseField = async (
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ) => {
    await openAdd(user)
    await user.click(await screen.findByRole("option", { name }))
  }

  it("adds a text rule with Enter, next to a search", async () => {
    const { user, shown } = setup(INLINE)
    table().setGlobalFilter("a")
    await chooseField(user, "Name")
    const field = await screen.findByRole("textbox", { name: "Name" })
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText("Type to add filter...")).toBeTruthy()
    await user.keyboard("ar{Enter}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(shown()).toBe("Cara")
    expect(table().atoms.globalFilter?.get()).toBe("a")
  })

  it("adds an option, a yes or no, and a day", async () => {
    const { user, shown } = setup(INLINE)
    await chooseField(user, "City")
    await user.click(await screen.findByRole("option", { name: /Rome/ }))
    expect(shown()).toBe("Bob,Eve")
    await chooseField(user, "Active")
    await user.click(await screen.findByRole("option", { name: "False" }))
    expect(shown()).toBe("Bob,Eve")
    await chooseField(user, "Size")
    await user.click(await screen.findByRole("option", { name: "Large" }))
    expect(shown()).toBe("Eve")
    expect(stored().at(-1)).toMatchObject({ value: { value: ["l"] } })
    await user.click(button("Clear all filters"))
    expect(shown()).toBe(ALL)
    await chooseField(user, "Day")
    const month = await screen.findByRole("combobox", { name: "Month" })
    await waitFor(() => expect(document.activeElement).toBe(month))
    await user.click(
      document.querySelector("[data-reka-calendar-cell-trigger]")!,
    )
    expect(items()).toHaveLength(1)
  })

  it("goes back to the columns with Backspace in an empty field", async () => {
    const { user } = setup(INLINE)
    await chooseField(user, "Name")
    await screen.findByRole("textbox", { name: "Name" })
    await user.keyboard("ab{Backspace}")
    expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy()
    await user.keyboard("{Backspace}{Backspace}")
    const search = await screen.findByRole("combobox", { name: /fields/ })
    await waitFor(() => expect(document.activeElement).toBe(search))
  })

  it("starts at the columns again each time it opens", async () => {
    const { user } = setup(INLINE)
    await chooseField(user, "Name")
    await user.keyboard("{Escape}")
    await user.keyboard("f")
    expect(await screen.findByRole("option", { name: "Name" })).toBeTruthy()
  })

  it("Backspace on Add filter removes the last rule", async () => {
    const { user } = setup(INLINE, {
      initialState: {
        columnFilters: [
          { id: "name", value: rule("name", "a") },
          { id: "city", value: rule("city", "o") },
        ],
      },
    })
    expect(screen.getByRole("toolbar", { name: "Filters" })).toBeTruthy()
    button("Open filter command menu").focus()
    await user.keyboard("{Backspace}")
    expect(items()).toHaveLength(1)
  })

  it("shows what was added when it comes back", async () => {
    const { user, isShown } = setup(INLINE)
    await chooseField(user, "Name")
    await user.keyboard("ali{Enter}")
    isShown.value = false
    await nextTick()
    expect(items()).toHaveLength(0)
    isShown.value = true
    await nextTick()
    expect(items()).toHaveLength(1)
  })
})

describe("rules", () => {
  const list = (joins: string) =>
    [...joins].map(
      (join, i) =>
        rule("name", String(i), {
          joinOperator: join === "|" ? "or" : "and",
        }) as unknown as Rule,
    )
  const joins = (rules: Rule[]) =>
    rules.map(r => (r.joinOperator === "or" ? "|" : "&")).join("")
  const move = (rules: Rule[], order: number[]) =>
    reorderRules(
      rules,
      order.map(i => rules[i]!),
    )

  it.each([
    ["&|&", [1, 0, 2], "&||"],
    ["&&|", [2, 0, 1], "&|&"],
    ["&&&", [2, 1, 0], "&&&"],
    ["&||", [0, 1, 2], "&||"],
  ])("%s in order %j joins as %s", (before, order, after) => {
    expect(joins(move(list(before), order))).toBe(after)
  })

  it("a new rule has an id of its own", () => {
    setup(MENU)
    const column = table().getColumn("name") as unknown as DataTableColumn<Row>
    const [first, second, third] = withNewRule(
      withNewRule(withNewRule<Row>([], column), column),
      column,
    )
    const next = withNewRule([second!, third!], column)
    expect(new Set(next.map(r => r.filterId)).size).toBe(3)
    expect(first).toMatchObject({ operator: "ilike", value: "" })
  })
})
