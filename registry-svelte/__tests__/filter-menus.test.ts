/**
 * The filter menu and the inline filter: rules to add, change, remove and
 * reset. What a rule does to the table is in filter-rules.test.ts, a drag in
 * the browser test.
 */
import { render, screen, waitFor, within } from "@testing-library/svelte"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { tick, type ComponentProps } from "svelte"
import { beforeEach, describe, expect, it, vi } from "vitest"
import * as builder from "#lib/components/niko-table/lib/build-faceted-options.js"
import { filtersFromTable } from "#lib/components/niko-table/hooks/use-filter-rules.svelte.js"
import {
  reorderRules,
  withNewRule,
} from "#lib/components/niko-table/hooks/use-rule-editor.svelte.js"
import type {
  DataTableColumns,
  DataTableInstance,
  ExtendedColumnFilter,
} from "#lib/components/niko-table/types.js"
import FilterMenus, { type Row } from "./fixtures/FilterMenus.svelte"
import {
  expectFocusOnPress,
  expectNamedList,
  firstCells,
  scrollsOnOpen,
  textOf,
} from "./helpers"
import { rawBox } from "./state.svelte"

vi.mock(
  "#lib/components/niko-table/lib/build-faceted-options.js",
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

type Rule = ExtendedColumnFilter<Row>
type Props = ComponentProps<typeof FilterMenus>
const day = (date: number) => new Date(2026, 6, date).getTime()
const row = (
  name: string,
  city: string,
  size: string,
  age: number,
  active: boolean,
  date: number,
): Row => ({ name, city, size, age, active, day: day(date) })
const data = [
  row("Alice", "Oslo", "s", 30, true, 1),
  row("Bob", "Rome", "m", 25, false, 9),
  row("Cara", "Oslo", "s", 41, true, 15),
  row("Eve", "Rome", "l", 52, false, 20),
]
const ALL = "Alice,Bob,Cara,Eve"
const sizes = [
  { label: "Small", value: "s" },
  { label: "Large", value: "l" },
  { label: "Huge", value: "xl" },
]
const allColumns: DataTableColumns<Row> = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  { accessorKey: "city", meta: { label: "City", variant: "select" } },
  {
    accessorKey: "size",
    meta: { label: "Size", variant: "multiSelect", options: sizes },
  },
  {
    accessorKey: "age",
    meta: { label: "Age", variant: "number", placeholder: "How old?" },
  },
  { accessorKey: "active", meta: { label: "Active", variant: "boolean" } },
  { accessorKey: "day", meta: { label: "Day", variant: "date" } },
]

let table: DataTableInstance<Row>
function setup(
  piece: Props["piece"],
  {
    editor,
    filters: start,
    ...root
  }: Partial<Props["root"]> & {
    editor?: Props["editor"]
    filters?: Rule[]
  } = {},
) {
  const filters = rawBox<Rule[] | undefined>(start)
  const isShown = rawBox(true)
  const { container } = render(FilterMenus, {
    root: { data, columns: allColumns, ...root },
    piece,
    editor,
    onTable: from => (table = from),
    get isShown() {
      return isShown.value
    },
    get filters() {
      return filters.value
    },
    set filters(value) {
      filters.value = value
    },
  })
  return {
    user: userEvent.setup(),
    filters,
    isShown,
    shown: () => firstCells(container).join(),
  }
}
const button = (name: string | RegExp) => screen.getByRole("button", { name })
const combobox = (name: string) => screen.getByRole("combobox", { name })
const items = () => screen.queryAllByRole("listitem")
const options = () => screen.queryAllByRole("option").map(textOf)
const stored = () =>
  (table.atoms.columnFilters?.get() as { id: string; value: unknown }[]) ?? []
const rule = (id: string, value: unknown, more = {}) => ({
  id,
  value,
  operator: "eq",
  variant: "text",
  filterId: `${id}-${String(value)}`,
  joinOperator: "and",
  ...more,
})
// Bits UI gives a popover its place among the open ones again on the frame
// after it opens. A person is slower than that, a test is not, and then Escape
// closes the menu before the calendar in it.
const settled = () =>
  waitFor(() =>
    expect(document.querySelector("[data-starting-style]")).toBeNull(),
  )
const openMenu = async (user: UserEvent) => {
  await user.click(button(/^Filter(\s*\d+)?$/))
  await settled()
}
const openAdd = (user: UserEvent) =>
  user.click(button("Open filter command menu"))
async function pick(user: UserEvent, select: HTMLElement, option: string) {
  select.focus()
  await user.keyboard("{Enter}")
  await user.click(await screen.findByRole("option", { name: option }))
}
const chooseField = async (user: UserEvent, from: string, to: string) => {
  await user.click(button(from))
  await user.click(await screen.findByRole("option", { name: to }))
}

describe.each(["menu", "inline"] as const)("%s", piece => {
  const open = async (user: UserEvent) => {
    if (piece === "menu") await openMenu(user)
  }

  it.each([
    ["select", "size", "in"],
    ["select", "size", "not.in"],
    ["select", "size", "eq"],
    ["multiSelect", "size", "eq"],
    ["text", "name", "in"],
  ])("draws a %s rule on %s with one pick twice (%s)", async (...args) => {
    const [variant, id, operator] = args
    const { user } = setup(piece, {
      filters: [rule(id, ["s", "s"], { variant, operator })] as Rule[],
    })
    await open(user)
    expect(items()).toHaveLength(1)
  })

  it("draws rules with repeats in them, as a URL can hold", async () => {
    const { user } = setup(piece, {
      filters: [
        rule("size", ["s", "s"], {
          variant: "multiSelect",
          operator: "in",
          filterId: "x",
        }),
        rule("name", "a", { filterId: "x", operator: "ilike" }),
      ] as Rule[],
    })
    await open(user)
    expect(items()).toHaveLength(2)
    const field = screen.getByDisplayValue("a")
    await user.type(field, "li")
    expect(document.activeElement).toBe(field)
    expect(screen.getByDisplayValue("ali")).toBe(field)
  })

  it.each([
    ["", "Select a value..."],
    ["true", "True"],
    ["false", "False"],
  ])("a yes/no rule with value %j reads %j", async (value, label) => {
    const { user, shown } = setup(piece, {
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
    const select = screen.getByRole("combobox", {
      name: "Active boolean filter",
    })
    expect(textOf(select)).toBe(label)
    await pick(user, select, "True")
    expect(textOf(select)).toBe("True")
    expect(shown()).toBe("Alice,Cara")
  })

  it("does not walk the rows for options it never shows", async () => {
    const { user } = setup(piece, {
      editor: { autoOptions: false, mergeStrategy: "augment" },
      initialState: {
        columnFilters: [
          { id: "city", value: rule("city", "Oslo", { variant: "select" }) },
        ],
      },
    })
    await open(user)
    const value = button("City filter value")
    expect(value.textContent).toContain("Oslo")
    await user.click(value)
    await screen.findByPlaceholderText("Search City options")
    expect(options()).toEqual([])
    expect(walks).not.toHaveBeenCalled()
  })

  it("follows a filter set elsewhere, and its clear", async () => {
    const { user, shown } = setup(piece)
    table
      .getColumn("city")
      ?.setFilterValue(
        rule("city", ["Rome"], { variant: "multiSelect", operator: "in" }),
      )
    await tick()
    await open(user)
    await waitFor(() => expect(items()).toHaveLength(1))
    expect(shown()).toBe("Bob,Eve")
    table.resetColumnFilters()
    await waitFor(() => expect(items()).toHaveLength(0))
    expect(shown()).toBe(ALL)
  })

  it("shows a range set elsewhere with its two ends", async () => {
    const { user, shown } = setup(piece)
    const set = (...value: string[]) =>
      table
        .getColumn("age")
        ?.setFilterValue({ id: "age", operator: "between", value })
    set("25", "35")
    await tick()
    await open(user)
    const end = (name: string) =>
      screen.getByLabelText<HTMLInputElement>(`Age ${name} value`)
    const ends = () => [end("minimum").value, end("maximum").value]
    expect(ends()).toEqual(["25", "35"])
    expect(shown()).toBe("Alice,Bob")
    // Below what the rows have: it stays in the field, and out of the filter.
    await user.tripleClick(end("minimum"))
    await user.keyboard("30")
    expect(shown()).toBe("Alice")
    await user.tripleClick(end("maximum"))
    await user.keyboard("99")
    expect(end("maximum").value).toBe("99")
    expect(shown()).toBe("Alice")
    await user.clear(end("minimum"))
    await user.type(end("minimum"), "25.5")
    expect(end("minimum").value).toBe("25.5")
    set("40", "52")
    await waitFor(() => expect(ends()).toEqual(["40", "52"]))
  })

  it("keeps a date filter with choices, which no rule can say", async () => {
    setup(piece, {
      initialState: {
        columnFilters: [{ id: "day", value: ["tba", "empty"] }],
      },
    })
    await tick()
    expect(stored()).toEqual([{ id: "day", value: ["tba", "empty"] }])
  })

  it("binds the rules with bind:filters", async () => {
    const { user, filters, shown } = setup(piece)
    filters.value = [rule("name", "Bob") as unknown as Rule]
    await tick()
    expect(shown()).toBe("Bob")
    await open(user)
    await user.click(button("Remove Name filter"))
    expect(filters.value).toEqual([])
    expect(shown()).toBe(ALL)
  })

  it("filters by a column with a nested key", async () => {
    const { user, filters, shown } = setup(piece, {
      data: data.map(item => ({ ...item, home: { city: item.city } })),
      columns: [
        { accessorKey: "name", enableColumnFilter: false },
        { accessorKey: "home.city", meta: { label: "Home" } },
      ],
    })
    await open(user)
    if (piece === "menu") {
      await user.click(button("Add filter"))
      await user.type(screen.getByLabelText("Home filter value"), "rom")
    } else {
      await openAdd(user)
      await user.click(await screen.findByRole("option", { name: "Home" }))
      await user.type(await screen.findByRole("textbox"), "rom{Enter}")
    }
    expect(filters.value).toMatchObject([{ id: "home_city", value: "rom" }])
    expect(shown()).toBe("Bob,Eve")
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
    const add = button(/^(Add filter|Open filter command menu)$/)
    await waitFor(() => expect(document.activeElement).toBe(add))
    await user.keyboard("{Shift>}F{/Shift}")
    expect(items()).toHaveLength(1)
    expect(
      within(items()[0]!).getByRole("button", { name: "City" }),
    ).toBeTruthy()
  })

  it("does not make the page jump, and takes the focus on press", async () => {
    const { user } = setup(piece, {
      filters: [rule("city", "Oslo", { variant: "select" })] as Rule[],
    })
    const trigger = () =>
      button(piece === "menu" ? /^Filter \d/ : "Open filter command menu")
    await expectFocusOnPress(trigger())
    expect(await scrollsOnOpen(() => user.click(trigger()))).toBe(false)
    if (piece === "inline") await user.keyboard("{Escape}")
    for (const name of ["City", "City filter value"]) {
      await expectFocusOnPress(button(name))
      expect(await scrollsOnOpen(() => user.click(button(name)))).toBe(false)
      await user.keyboard("{Escape}")
    }
  })
})

describe("filter menu", () => {
  it("adds, changes and resets rules", async () => {
    const { user, shown } = setup("menu")
    await openMenu(user)
    expect(screen.getByRole("dialog", { name: "No filters applied" }))
    await user.click(button("Add filter"))
    expect(items()).toHaveLength(1)
    expect(shown()).toBe(ALL)
    await user.type(screen.getByLabelText("Name filter value"), "ali")
    expect(shown()).toBe("Alice")

    // Another column starts the rule over.
    await user.click(button("Name"))
    expectNamedList(
      await screen.findByPlaceholderText("Search fields..."),
      "Search fields...",
    )
    await user.click(screen.getByRole("option", { name: "Age" }))
    expect(shown()).toBe(ALL)
    const age =
      await screen.findByLabelText<HTMLInputElement>("Age filter value")
    expect(age.placeholder).toBe("How old?")
    await user.type(age, "30")
    expect(shown()).toBe("Alice")
    expect(age.value).toBe("30")
    expect(document.activeElement).toBe(age)

    // Two rules on one column are kept as OR rules: Reset clears those too.
    await user.click(button("Add filter"))
    await user.type(screen.getByLabelText("Name filter value"), "eve")
    expect(shown()).toBe("")
    await pick(user, combobox("Select join operator"), "or")
    expect(shown()).toBe("Alice,Eve")
    await user.click(button("Reset filters"))
    expect(items()).toHaveLength(0)
    expect(shown()).toBe(ALL)
  })

  it("changes the operator, and drops a value it cannot use", async () => {
    const { user, shown } = setup("menu")
    await openMenu(user)
    await user.click(button("Add filter"))
    await pick(user, combobox("Select operator"), "Is empty")
    expect(screen.getByLabelText("Name filter is empty")).toBeTruthy()
    expect(shown()).toBe("")
    await pick(user, combobox("Select operator"), "Is not empty")
    expect(shown()).toBe(ALL)
  })

  it("picks one option, and several for a multi-select", async () => {
    const { user, shown } = setup("menu", {
      editor: { mergeStrategy: "augment" },
    })
    await openMenu(user)
    await user.click(button("Add filter"))
    await chooseField(user, "Name", "City")
    await user.click(button("City filter value"))
    expectNamedList(
      await screen.findByPlaceholderText("Search City options"),
      "Search City options",
    )
    await user.click(screen.getByRole("option", { name: /Rome/ }))
    expect(shown()).toBe("Bob,Eve")
    await waitFor(() =>
      expect(screen.queryByPlaceholderText("Search City options")).toBeNull(),
    )

    await user.click(button("Add filter"))
    await chooseField(user, "Name", "Size")
    await user.click(button("Size filter values"))
    // Only sizes in Rome, with counts and your labels.
    await screen.findByPlaceholderText("Search Size options")
    await waitFor(() => expect(options()).toEqual(["Large 1"]))
    await user.click(screen.getByRole("option", { name: /Large/ }))
    expect(shown()).toBe("Eve")
    // It stays open, for the next one.
    expect(screen.getByPlaceholderText("Search Size options")).toBeTruthy()
  })

  it("limits and excludes columns for options", async () => {
    const { user } = setup("menu", {
      editor: { limitPerColumn: 1, excludeColumns: ["size"] },
      initialState: {
        columnFilters: [
          { id: "city", value: rule("city", "Oslo", { variant: "select" }) },
        ],
      },
    })
    await openMenu(user)
    await user.click(button("City filter value"))
    await waitFor(() => expect(options()).toHaveLength(1))
  })

  it("picks a day, and two days for a range", async () => {
    const { user, shown } = setup("menu", {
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
        const found = document.querySelector(
          `[role=button][data-value="${date}"]:not([data-outside-month])`,
        )
        expect(found).not.toBeNull()
        return found!
      })
    await user.click(await at("2026-07-15"))
    expect(shown()).toBe("Cara")
    await user.keyboard("{Escape}")
    await pick(user, combobox("Select operator"), "Is between")
    await user.click(button("Day date filter"))
    // Nothing is picked now, so it opens on this month.
    expect(button("Day date filter").textContent).toContain("Pick a date")
    const today = new Date()
    const month = [today.getFullYear(), today.getMonth()] as const
    const days = [9, 16].map(date => new Date(...month, date))
    for (const date of days) {
      const text = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-")
      await user.click(await at(text))
    }
    expect(stored()[0]).toMatchObject({
      value: { operator: "between", value: days.map(date => String(+date)) },
    })
    expect(items()).toHaveLength(1)
  })

  it("removes one rule, not its twin, after a remove and an add", async () => {
    const { user } = setup("menu")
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
    const { user } = setup("menu")
    table.getColumn("age")?.setFilterValue([20, 35, "x"])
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

  it("leaves a value it cannot show to the app that gives the rules", async () => {
    const { user, filters } = setup("menu", {
      filters: [rule("name", "Alice")] as Rule[],
    })
    const age = { id: "age", value: [20, 35, "x"] }
    table.getColumn("age")?.setFilterValue(age.value)
    await openMenu(user)
    await user.click(button("Reset filters"))
    expect(filters.value).toEqual([])
    expect(stored()).toEqual([age])
  })

  it("takes a header's pick into every OR group", async () => {
    const { user, shown } = setup("menu", {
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
    expect(filtersFromTable(table).map(f => [f.joinOperator, f.id])).toEqual([
      ["and", "name"],
      ["and", "city"],
      ["or", "name"],
      ["and", "city"],
    ])
  })

  it("says why when no column can be filtered", async () => {
    const { user } = setup("menu", {
      columns: [{ accessorKey: "name", enableColumnFilter: false }],
    })
    await openMenu(user)
    expect(button("Add filter")).toHaveProperty("disabled", true)
    expect(screen.getByText(/No columns can be filtered/)).toBeTruthy()
  })
})

describe("inline filter", () => {
  const choose = async (user: UserEvent, name: string) => {
    await openAdd(user)
    await user.click(await screen.findByRole("option", { name }))
  }

  it("adds a text rule with Enter, next to a search", async () => {
    const { user, shown } = setup("inline")
    table.setGlobalFilter("a")
    await choose(user, "Name")
    const field = await screen.findByRole("textbox", { name: "Name" })
    await waitFor(() => expect(document.activeElement).toBe(field))
    expect(screen.getByText("Type to add filter...")).toBeTruthy()
    await user.keyboard("ar{Enter}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(shown()).toBe("Cara")
    expect(table.atoms.globalFilter?.get()).toBe("a")
  })

  it("keeps the spaces around a typed text", async () => {
    const { user, filters } = setup("inline", { filters: [] })
    await choose(user, "Name")
    await screen.findByRole("textbox", { name: "Name" })
    await user.keyboard("  {Enter}")
    expect(filters.value).toEqual([])
    await user.keyboard("{Backspace}ar {Enter}")
    expect(filters.value).toMatchObject([{ id: "name", value: " ar " }])
  })

  it("adds an option, a yes or no, and a day", async () => {
    const { user, shown } = setup("inline")
    await choose(user, "City")
    await user.click(await screen.findByRole("option", { name: /Rome/ }))
    expect(shown()).toBe("Bob,Eve")
    await choose(user, "Active")
    await user.click(await screen.findByRole("option", { name: "False" }))
    expect(shown()).toBe("Bob,Eve")
    await choose(user, "Size")
    await user.click(await screen.findByRole("option", { name: "Large" }))
    expect(shown()).toBe("Eve")
    expect(stored().at(-1)).toMatchObject({ value: { value: ["l"] } })
    await user.click(button("Clear all filters"))
    expect(shown()).toBe(ALL)
    await choose(user, "Day")
    const month = await screen.findByRole("combobox", { name: "Month" })
    await waitFor(() => expect(document.activeElement).toBe(month))
    await user.click(document.querySelector("[role=button][data-value]")!)
    expect(items()).toHaveLength(1)
  })

  it("goes back to the columns with Backspace in an empty field", async () => {
    const { user } = setup("inline")
    await choose(user, "Name")
    await screen.findByRole("textbox", { name: "Name" })
    await user.keyboard("ab{Backspace}")
    expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy()
    await user.keyboard("{Backspace}{Backspace}")
    const search = await screen.findByPlaceholderText("Search fields...")
    await waitFor(() => expect(document.activeElement).toBe(search))
  })

  it("starts at the columns again each time it opens", async () => {
    const { user } = setup("inline")
    await choose(user, "Name")
    await user.keyboard("{Escape}")
    await user.keyboard("f")
    expect(await screen.findByRole("option", { name: "Name" })).toBeTruthy()
  })

  it("Backspace on Add filter removes the last rule", async () => {
    const { user } = setup("inline", {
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

  it("shows what was added when it comes back, and your own pieces", async () => {
    const { user, isShown } = setup("inline")
    expect(
      within(screen.getByRole("toolbar")).getByRole("button", { name: "Mine" }),
    ).toBeTruthy()
    await choose(user, "Name")
    await user.keyboard("ali{Enter}")
    isShown.value = false
    await tick()
    expect(items()).toHaveLength(0)
    isShown.value = true
    await tick()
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
    setup("menu")
    const column = table.getColumn("name")!
    const [first, second, third] = withNewRule(
      withNewRule(withNewRule<Row>([], column), column),
      column,
    )
    const next = withNewRule([second!, third!], column)
    expect(new Set(next.map(r => r.filterId)).size).toBe(3)
    expect(first).toMatchObject({ operator: "ilike", value: "" })
  })
})
