/**
 * The filter prompt against fake models: which model it picks, the download the
 * user agrees to, and that a change lands on the filters already on. The model
 * adapters are the React tree's code, tested there.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/svelte"
import userEvent from "@testing-library/user-event"
import type { ColumnFiltersState } from "@tanstack/svelte-table"
import { tick } from "svelte"
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import TableFilterPromptInput from "#lib/components/niko-table/filters/table-filter-prompt-input.svelte"
import {
  builtInModel,
  chatApiModel,
  type FilterPromptModel,
} from "#lib/components/niko-table/lib/filter-prompt-models.js"
import { webLlmModel } from "#lib/components/niko-table/lib/filter-prompt-web-llm.js"
import {
  filtersFromTable,
  setTableFilters,
} from "#lib/components/niko-table/hooks/use-filter-rules.svelte.js"
import type {
  DataTableColumns,
  DataTableInstance,
  ExtendedColumnFilter,
} from "#lib/components/niko-table/types.js"
import FilterPrompt from "./fixtures/FilterPrompt.svelte"
import { textOf } from "./helpers"
import { box as state } from "./state.svelte"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type Row = {
  name: string
  brand: string
  price: number
  user?: { city: string }
  day?: Date
}
const data: Row[] = [
  { name: "Shoe", brand: "nike", price: 50 },
  { name: "Boot", brand: "adidas", price: 80 },
  { name: "Phone", brand: "apple", price: 900 },
]
const columns: DataTableColumns<Row> = [
  { accessorKey: "name", header: "Name", meta: { label: "Name" } },
  {
    accessorKey: "brand",
    header: "Brand",
    meta: { label: "Brand", variant: "select" },
  },
  {
    accessorKey: "price",
    header: "Price",
    meta: { label: "Price", variant: "number" },
  },
]

/** Answers with the given lines in turn; `seen` holds what it was asked. */
function fake(
  answers: string[],
  more: Partial<FilterPromptModel> = {},
): FilterPromptModel & { seen: string[] } {
  const seen: string[] = []
  return {
    name: "Fake",
    availability: async () => "ready",
    generate: async messages => {
      seen.push(messages.map(m => m.content).join("\n---\n"))
      return answers[seen.length - 1] ?? "none"
    },
    ...more,
    seen,
  }
}
/** A model that answers when told to: `answers[0]` for the first question. */
function slow() {
  const answers: ((text: string) => void)[] = []
  const signals: AbortSignal[] = []
  const asked: string[] = []
  const model = fake([], {
    generate: (messages, { signal }) => {
      signals.push(signal)
      asked.push(messages.at(-1)!.content)
      return new Promise(resolve => answers.push(resolve))
    },
  })
  return { model, answers, signals, asked }
}

let table: DataTableInstance<Row>
const onTable = (next: DataTableInstance<Row>) => (table = next)

/** Long enough for a promise chain of ours, and for Svelte to draw. */
const settle = () => new Promise(resolve => setTimeout(resolve))
const shown = () => textOf(screen.getByTestId("rows"))
const status = () => textOf(screen.getByRole("status"))
const box = () =>
  screen.getByRole<HTMLInputElement>("textbox", {
    name: "Describe the filters you want",
  })
const button = (name: string) => screen.getByRole("button", { name })
const undo = () => screen.queryByRole("button", { name: "Undo" })
async function ask(text: string) {
  await userEvent.clear(box())
  await userEvent.type(box(), `${text}{Enter}`)
  await settle()
}
async function show(models: FilterPromptModel[], more: object = {}) {
  const result = render(FilterPrompt<Row>, {
    data,
    columns,
    models,
    onTable,
    ...more,
  })
  await settle()
  return result
}

describe("asking", () => {
  it("filters the table, says what changed and clears the box", async () => {
    await show([fake(["price < 100"])])
    await ask("under 100")
    expect(shown()).toBe("Shoe,Boot")
    expect(status()).toBe("Added: Price is less than 100.")
    expect(box().value).toBe("")
  })

  it("works on top of the filters that are on, with every option", async () => {
    const model = fake(["brand in Nike", "brand in Nike | Adidas\nprice > 60"])
    await show([model])
    await ask("nike")
    expect(shown()).toBe("Shoe")
    await ask("also adidas, over 60")
    expect(model.seen[1]).toContain("Filters:\nbrand in Nike\nRequest: also")
    // Adidas is filtered out on screen, and the model still knows it.
    expect(model.seen[1]).toContain("one of Adidas | Apple | Nike")
    expect(shown()).toBe("Boot")
    expect(filtersFromTable(table)).toHaveLength(2)
  })

  it("keeps a text search next to an OR change and its undo", async () => {
    await show([fake(["brand in Nike or price > 500"])])
    table.setGlobalFilter("oo")
    await ask("nike or over 500")
    // Shoe and Phone match the filters, and neither has "oo".
    expect(shown()).toBe("")
    await userEvent.click(undo()!)
    expect(shown()).toBe("Boot")
    expect(document.activeElement).toBe(box())
    expect(undo()).toBeNull()
  })

  it("offers undo until something else changes, not when a menu only rewrites the filter", async () => {
    await show([fake(["brand in Nike"])])
    await ask("nike")
    // As the filter menu writes a list with one choice.
    const [rule] = filtersFromTable(table)
    setTableFilters(table, [
      { ...rule!, variant: "select", operator: "eq", value: "nike" },
    ])
    await tick()
    expect(undo()).not.toBeNull()
    table.setColumnFilters([])
    await tick()
    expect(undo()).toBeNull()
  })

  it("ends undo when a later text search would be lost", async () => {
    await show([fake(["price < 1000"])])
    await ask("under 1000")
    expect(undo()).not.toBeNull()
    table.setGlobalFilter("oo")
    await tick()
    expect(undo()).toBeNull()
  })

  it("keeps undo when the next request changes nothing", async () => {
    await show([fake(["price < 100", "none"])])
    await ask("under 100")
    await ask("hello")
    expect(undo()).not.toBeNull()
  })

  it("changes nothing on an answer that does not fit, and keeps the text", async () => {
    await show([fake(["color in Red"])])
    await ask("red ones")
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(status()).toContain("Could not turn that")
    expect(box().value).toBe("red ones")
  })

  it("reports a model that fails, says what to do, and keeps the text", async () => {
    await show([
      fake([], {
        generate: () => Promise.reject(new TypeError("Failed to fetch")),
      }),
    ])
    await ask("x")
    expect(status()).toBe(
      "Something went wrong: Failed to fetch. Try again in a moment.",
    )
    expect(box().value).toBe("x")
    expect(document.activeElement).toBe(box())
  })

  it("stops while the model is still starting, or never answers", async () => {
    const never = () => new Promise<never>(() => {})
    for (const more of [{ start: never }, { generate: never }]) {
      await show([fake([], more)])
      await ask("cheap")
      expect(status()).toBe("Working out the filters…")
      await userEvent.click(button("Stop"))
      await settle()
      expect(button("Apply filters")).toBeTruthy()
      expect(status()).toBe("")
      cleanup()
    }
  })

  it("does not overwrite a change made while the model was thinking", async () => {
    const { model, answers } = slow()
    await show([model])
    for (const change of [
      () => table.setColumnFilters([{ id: "price", value: [500, 1000] }]),
      () => table.setGlobalFilter("oo"),
    ]) {
      await ask("nike")
      change()
      await tick()
      const before = shown()
      answers.at(-1)!("brand in Adidas or price > 1")
      await settle()
      expect(shown()).toBe(before)
      expect(status()).toContain("changed in the meantime")
    }
  })

  it("sees a slider moved while an OR is on, for undo and for a waiting answer", async () => {
    const { model, answers } = slow()
    await show([model])
    await ask("nike or over 500")
    answers[0]!("brand in Nike or price > 500")
    await settle()
    expect(undo()).not.toBeNull()
    await ask("only adidas")
    table.setColumnFilters([{ id: "price", value: [0, 60] }])
    answers[1]!("clear\nbrand in Adidas")
    await settle()
    expect(status()).toContain("changed in the meantime")
    expect(undo()).toBeNull()
    expect(shown()).toBe("Shoe")
  })

  it("works inside the page's own form without submitting it", async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = await show([fake(["price < 100", "price < 60"])], {
      onSubmit,
    })
    expect(container.querySelectorAll("form")).toHaveLength(1)
    await userEvent.type(box(), "{Enter}cheap{Enter}")
    await waitFor(() => expect(shown()).toBe("Shoe,Boot"))
    await userEvent.type(box(), "cheaper")
    await userEvent.click(button("Apply filters"))
    await waitFor(() => expect(shown()).toBe("Shoe"))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("leaves Enter alone while it picks a word in Japanese or Chinese, or is held down", async () => {
    const model = fake([])
    await show([model])
    await userEvent.type(box(), "x")
    for (const more of [
      { isComposing: true },
      { keyCode: 229 },
      { repeat: true },
    ])
      box().dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...more }),
      )
    await settle()
    expect(model.seen).toEqual([])
  })
})

describe("the last question wins", () => {
  it("drops the first, whose answer comes late", async () => {
    const { model, answers, signals } = slow()
    await show([model])
    await ask("nike")
    await ask("adidas")
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, false])
    expect(status()).toBe("Working out the filters…")
    answers[1]!("brand in Adidas")
    await settle()
    expect(shown()).toBe("Boot")
    answers[0]!("brand in Nike")
    await settle()
    expect(shown()).toBe("Boot")
    expect(status()).toBe("Added: Brand is Adidas.")
    expect(box().value).toBe("")
  })

  it("asks only the last of several sent at once", async () => {
    const { model, answers, asked } = slow()
    await show([model])
    await userEvent.type(box(), "a{Enter}b{Enter}c{Enter}")
    await settle()
    expect(asked.at(-1)).toMatch(/Request: abc$/)
    answers.at(-1)!("price < 60")
    await settle()
    expect(shown()).toBe("Shoe")
    expect(button("Apply filters")).toBeTruthy()
  })

  it("ends with the prompt, and writes nothing after it", async () => {
    const { model, answers, signals } = slow()
    const { rerender } = await show([model])
    await ask("nike")
    await rerender({ isShown: false })
    expect(signals[0]!.aborted).toBe(true)
    answers[0]!("brand in Nike")
    await settle()
    expect(filtersFromTable(table)).toEqual([])
  })

  it("keeps the focus on the button through a question", async () => {
    const { model, answers } = slow()
    await show([model])
    await userEvent.type(box(), "nike")
    button("Apply filters").focus()
    await userEvent.keyboard("{Enter}")
    expect(document.activeElement).toBe(button("Stop"))
    answers[0]!("brand in Nike")
    await settle()
    expect(shown()).toBe("Shoe")
    // The box is empty now, and nothing happens on a press.
    expect(document.activeElement).toBe(button("Apply filters"))
    expect(button("Apply filters").getAttribute("aria-disabled")).toBe("true")
    await userEvent.keyboard("{Enter}")
    expect(status()).toContain("Added")
  })
})

describe("an answer nobody can trust", () => {
  const bad: Record<string, unknown> = {
    "an unknown column": "color in Red",
    "an unknown operator": "price ~ 5",
    "an operator the column lacks": "brand > 5",
    "an unknown value": "brand in Gucci",
    "text for a number": "price < cheap",
    "one good line and a bad one": "brand in Nike\nprice < cheap",
    "a name from the prototype": "__proto__ = 1\nconstructor contains a",
    "code for filters": '[{"id":"price","operator":"lt","value":5}]',
    "broken JSON": '{"filters": [{"id": "pri',
    "no text": undefined,
    "an object": { id: "price" },
    "a very long line of spaces": `price${" ".repeat(9_900)}x`,
    "endless thoughts": "<think>".repeat(100_000),
    "a megabyte of rules": "price < 5\n".repeat(100_000),
  }
  it.each(Object.entries(bad))(
    "changes nothing after %s",
    async (_, answer) => {
      await show([fake([], { generate: async () => answer as string })])
      table.setColumnFilters([{ id: "price", value: [0, 100] }])
      const before = JSON.stringify(table.atoms.columnFilters.get())
      await ask("x")
      expect(status()).toMatch(/Could not turn that|sent no answer/)
      expect(JSON.stringify(table.atoms.columnFilters.get())).toBe(before)
      expect(shown()).toBe("Shoe,Boot")
      expect(box().value).toBe("x")
    },
    5_000,
  )

  it("takes a rule once, however often it comes, and gives each an id", async () => {
    await show([
      fake([
        "brand in Nike | Nike | Adidas\nbrand in Nike | Adidas\nprice > 1 or price > 1 or name contains o\nprice > 1 or name contains o",
      ]),
    ])
    await ask("x")
    expect(shown()).toBe("Shoe,Boot")
    const rules = filtersFromTable(table)
    expect(rules.map(rule => [rule.id, rule.value])).toEqual([
      ["brand", ["nike", "adidas"]],
      ["price", "1"],
      ["brand", ["nike", "adidas"]],
      ["name", "o"],
    ])
    expect(new Set(rules.map(rule => rule.filterId)).size).toBe(4)
  })

  it("reads an answer after a long thought", async () => {
    await show([
      fake([
        `<think>${"hm ".repeat(30_000)}</think>\n\`\`\`\nprice < 60\n\`\`\``,
      ]),
    ])
    await ask("x")
    expect(shown()).toBe("Shoe")
  })

  it.each([
    ["<html>Oops</html>", 200, "AI sent no answer."],
    ["null", 200, "AI sent no answer."],
    ["{}", 200, "AI sent no answer."],
    ["", 401, "AI answered 401."],
    ["", 400, "AI answered 400."],
    ["", 429, "AI answered 429. Try again in a moment."],
    ["", 502, "AI answered 502. Try again in a moment."],
  ])("says what a server's %s with %i means", async (body, code, message) => {
    vi.stubGlobal("fetch", async () => new Response(body, { status: code }))
    await show([chatApiModel({ url: "/api/filter-prompt" })])
    await ask("nike")
    expect(status()).toBe(`Something went wrong: ${message}`)
    expect(box().value).toBe("nike")
    expect(shown()).toBe("Shoe,Boot,Phone")
  })

  it("refuses a text longer than a request can be, and keeps one the user made", async () => {
    const long = "I can not help with that. ".repeat(20)
    await show([fake([`name contains ${long}`, "price < 100"])])
    await ask("x")
    expect(status()).toContain("Could not turn that")
    expect(shown()).toBe("Shoe,Boot,Phone")
    setTableFilters(table, [
      {
        id: "name",
        value: long,
        operator: "not.ilike",
        variant: "text",
        filterId: "a",
        joinOperator: "and",
      },
    ])
    await tick()
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it.each([
    ["price < 100", 210_000, "Added: Price is less than 100."],
    [
      "brand in Brand number 7\nprice < 100\nname contains a, b or c",
      70_000,
      "Added: Brand is Brand number 7",
    ],
    // As the model may write one: no exact match, and still clear.
    ["brand in brand NUMBER 7", 210_000, "Added: Brand is Brand number 7."],
    [
      `- brand in ${Array.from({ length: 60 }, (_, i) => `Brand number ${i}`).join(" | ")}`,
      20_000,
      "Added: Brand",
    ],
  ])(
    "reads a right answer, however many choices: %s, %i",
    async (answer, length, message) => {
      const options = Array.from({ length }, (_, i) => ({
        label: `Brand number ${i}`,
        value: `b${i}`,
      }))
      await show([fake([answer])], {
        columns: [
          columns[0]!,
          {
            accessorKey: "brand",
            meta: { label: "Brand", variant: "select", options },
          } as DataTableColumns<Row>[number],
          columns[2]!,
        ],
      })
      await ask("x")
      await waitFor(() => expect(status()).toContain(message), {
        timeout: 5000,
      })
    },
    20_000,
  )

  it("does not block the page on a long list of wrong choices", async () => {
    let reads = 0
    const options = Array.from({ length: 5000 }, (_, i) => ({
      get label() {
        reads++
        return `Brand number ${i}`
      },
      value: `b${i}`,
    }))
    const wrong = "Brand numbxr 1 | ".repeat(580)
    await show([fake([`brand in ${wrong}x`, "brand in Brand number 7"])], {
      columns: [
        columns[0]!,
        {
          accessorKey: "brand",
          meta: { label: "Brand", variant: "select", options },
        } as DataTableColumns<Row>[number],
      ],
    })
    await ask("x")
    await waitFor(() => expect(status()).toContain("Could not turn that"), {
      timeout: 20_000,
    })
    // Counted, not timed: 9 million without the limit, which takes seconds.
    expect(reads).toBeLessThan(100_000)
    await ask("seven")
    expect(status()).toBe("Added: Brand is Brand number 7.")
  }, 30_000)
})

describe("columns and dates", () => {
  const nested: DataTableColumns<Row> = [
    ...columns,
    {
      accessorKey: "user.city",
      meta: { label: "City", variant: "select" },
    } as DataTableColumns<Row>[number],
    { accessorKey: "day", meta: { label: "Day", variant: "date" } },
  ]
  const today = new Date()
  const daysAgo = (days: number, hour: number) =>
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - days,
      hour,
    )
  const rows: Row[] = [
    { ...data[0]!, user: { city: "oslo" }, day: daysAgo(1, 0) },
    { ...data[1]!, user: { city: "rome" }, day: daysAgo(1, 23) },
    { ...data[2]!, user: { city: "oslo" }, day: daysAgo(0, 0) },
  ]

  it("filters a nested column, with the choices the rows have now", async () => {
    const model = fake(["user_city in Oslo", "City in Lima"])
    const { rerender } = await show([model], { data: rows, columns: nested })
    await ask("in oslo")
    expect(model.seen[0]).toContain("user_city (City): one of Oslo | Rome")
    expect(shown()).toBe("Shoe,Phone")
    await rerender({
      data: [...rows, { ...rows[0]!, name: "Hat", user: { city: "lima" } }],
    })
    await ask("in lima")
    expect(shown()).toBe("Hat")
  })

  describe.each(["Pacific/Auckland", "America/Los_Angeles"])("in %s", zone => {
    const { TZ } = process.env
    beforeAll(() => void (process.env.TZ = zone))
    afterAll(() => {
      if (TZ === undefined) delete process.env.TZ
      else process.env.TZ = TZ
    })

    it("reads a day as the reader's own, from midnight to midnight", async () => {
      const at = (day: number, hour: number) => new Date(2026, 2, day, hour, 59)
      const model = fake(["day = 2026-03-10"])
      await show([model], {
        columns: nested,
        data: [
          { ...data[0]!, name: "before", day: at(9, 23) },
          { ...data[0]!, name: "morning", day: at(10, 0) },
          { ...data[0]!, name: "night", day: at(10, 23) },
          { ...data[0]!, name: "after", day: at(11, 0) },
        ],
      })
      await ask("on march 10")
      expect(shown()).toBe("morning,night")
      expect(status()).toContain("March 10, 2026")
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, "0")
      expect(model.seen[0]).toContain(
        `Today is ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.`,
      )
    })
  })
})

describe("filters you hold yourself", () => {
  it("hands them over, and leaves the table alone", async () => {
    const mine = state<ExtendedColumnFilter<Row>[] | undefined>([])
    await show([fake(["price < 100"])], { mine })
    await ask("cheap")
    expect(mine.value).toMatchObject([
      { id: "price", operator: "lt", value: "100" },
    ])
    expect(status()).toContain("Added: Price")
    expect(shown()).toBe("Shoe,Boot,Phone")
    // Changed in place: undo ends, and comes back with the value.
    const [rule] = mine.value!
    rule!.value = "70"
    await tick()
    expect(undo()).toBeNull()
    rule!.value = "100"
    await tick()
    await userEvent.click(undo()!)
    expect(mine.value).toEqual([])
    await tick()
    expect(undo()).toBeNull()
  })

  it("undoes a change that the page puts into the same array", async () => {
    const { value: list } = state<ExtendedColumnFilter<Row>[]>([])
    const mine = {
      get value() {
        return list
      },
      set value(next) {
        list.splice(0, list.length, ...next)
      },
    }
    await show([fake(["price < 100", "price < 60"])], { mine })
    await ask("cheap")
    await ask("cheaper")
    expect(list).toMatchObject([{ id: "price", value: "60" }])
    await userEvent.click(undo()!)
    expect(list).toMatchObject([{ id: "price", value: "100" }])
  })

  it("can write them to the table itself, as the docs show", async () => {
    const onWrite = vi.fn()
    await show([fake(["price < 100", "clear"])], { onWrite })
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
    await userEvent.click(undo()!)
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(onWrite).toHaveBeenCalledTimes(2)
  })

  type Mine = ExtendedColumnFilter<Row>[]
  /** A page that makes `change` of what it gets, now or `late` ms later. */
  async function showMine(
    answers: string[],
    change: (next: Mine, old: Mine) => Mine,
    late?: number,
  ) {
    const held = state<Mine>([])
    const set = (next: Mine) => (held.value = change(next, held.value))
    await show([fake(answers)], {
      mine: {
        get value() {
          return held.value
        },
        set value(next: Mine) {
          if (late === undefined) set(next)
          else setTimeout(() => set(next), late)
        },
      },
    })
    return held
  }
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
  const withoutPrice = (next: Mine) => next.filter(({ id }) => id !== "price")

  it.each([undefined, 300])(
    "says what the page made of the change, and undoes that (%s ms late)",
    async late => {
      const held = await showMine(
        ["brand in Nike\nprice < 100"],
        withoutPrice,
        late,
      )
      await ask("x")
      await waitFor(() => expect(status()).toBe("Added: Brand is Nike."), {
        timeout: 2000,
      })
      expect(box().value).toBe("")
      await userEvent.click(undo()!)
      await waitFor(() => expect(held.value).toEqual([]))
    },
  )

  const nike: Mine[number] = {
    id: "brand",
    value: "nike",
    operator: "eq",
    variant: "select",
    filterId: "own",
    joinOperator: "and",
  }
  it("does not take the user's own change for the page's answer", async () => {
    const held = await showMine(["price < 100"], (_, old) => old)
    await ask("cheap")
    held.value = [nike]
    await waitFor(
      () => expect(status()).toContain("The page kept its filters"),
      { timeout: 4000 },
    )
    expect(box().value).toBe("cheap")
    expect(undo()).toBeNull()
    expect(held.value).toEqual([nike])
  })

  it("waits for a late page though the user changes something before it", async () => {
    const held = await showMine(["price < 100"], next => next, 600)
    await ask("cheap")
    held.value = [nike]
    await wait(300)
    expect(status()).toBe("Working out the filters…")
    await waitFor(() => expect(status()).toBe("Added: Price is less than 100."))
    expect(held.value.map(({ id }) => id)).toEqual(["price"])
  })

  it("names only its own part when a page keeps the user's change too, and offers no undo of that", async () => {
    const held = await showMine(
      ["price < 100"],
      (next, old) => [...old, ...next],
      300,
    )
    await ask("cheap")
    held.value = [nike]
    await waitFor(() => expect(status()).toBe("Added: Price is less than 100."))
    expect(held.value.map(({ id }) => id)).toEqual(["brand", "price"])
    expect(undo()).toBeNull()
  })

  it("says so when the page refuses the change, and keeps the text", async () => {
    await showMine(["price < 100"], (_, old) => old)
    await ask("cheap")
    await waitFor(
      () =>
        expect(status()).toBe(
          "Something went wrong: The page kept its filters as they were.",
        ),
      { timeout: 4000 },
    )
    expect(box().value).toBe("cheap")
    expect(undo()).toBeNull()
  })

  it.each([
    ["all of it", (next: Mine) => next],
    ["a part", withoutPrice],
  ])("takes %s back when stopped before the page has it", async (_, change) => {
    const held = await showMine(["brand in Nike\nprice < 100"], change, 200)
    await ask("x")
    await userEvent.click(button("Stop"))
    await wait(700)
    expect(held.value).toEqual([])
    expect(status()).toBe("")
  })

  it("keeps what the user sets after Stop, though the page is late", async () => {
    const held = await showMine(["price < 100"], next => next, 200)
    await ask("x")
    await userEvent.click(button("Stop"))
    const own: Mine = [
      {
        id: "name",
        value: "oo",
        operator: "ilike",
        variant: "text",
        filterId: "own",
        joinOperator: "and",
      },
    ]
    held.value = own
    await wait(700)
    expect(held.value).toEqual(own)
  })

  it("filters the table while the page has none of its own", async () => {
    const mine = state<ExtendedColumnFilter<Row>[] | undefined>(undefined)
    await show([fake(["price < 100", "price < 60"])], { mine })
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
    await ask("cheaper")
    expect(shown()).toBe("Shoe")
    expect(mine.value).toBeUndefined()
  })
})

describe("picking a model", () => {
  const downloadable = async () => "downloadable" as const

  it("uses a ready model over one that must download first", async () => {
    await show([
      fake(["price < 1"], { availability: downloadable }),
      fake(["price < 100"]),
    ])
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it("leaves the models after a ready one alone", async () => {
    const availability = vi.fn(downloadable)
    await show([fake([]), fake([], { availability })])
    expect(box().disabled).toBe(false)
    expect(availability).not.toHaveBeenCalled()
  })

  it("passes over a model that cannot even say whether it works", async () => {
    await show([
      fake([], {
        availability: () => {
          throw new Error("no such thing")
        },
      }),
      fake(["price < 100"]),
    ])
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it("downloads only when asked, with progress and cancel", async () => {
    let finish = () => {}
    let report = (_: number) => {}
    const start = vi.fn<NonNullable<FilterPromptModel["start"]>>(
      ({ onProgress, signal }) =>
        new Promise((resolve, reject) => {
          report = onProgress
          finish = () => resolve(() => {})
          signal.addEventListener("abort", () => reject(signal.reason))
        }),
    )
    const { container } = await show([
      fake([], { availability: downloadable, downloadSize: "~2 GB", start }),
    ])
    const news = () => textOf(container.querySelector("[aria-live]")!)
    expect(start).not.toHaveBeenCalled()
    expect(news()).toBe("")
    expect(box().disabled).toBe(true)
    expect(box().placeholder).toBe("Needs an AI model first")
    expect(screen.getByText("Fake • ~2 GB • one-time download")).toBeTruthy()
    expect(screen.getByText(/own model hint/)).toBeTruthy()

    await userEvent.click(button("Download the model"))
    report(0.42)
    await tick()
    expect(screen.getByText("42%")).toBeTruthy()
    expect(news()).toBe("Downloading Fake.")
    expect(
      screen
        .getByRole("progressbar", { name: "Model download progress" })
        .getAttribute("aria-valuenow"),
    ).toBe("42")
    await userEvent.click(button("Cancel"))
    expect(box().disabled).toBe(true)
    expect(news()).toBe("")

    await userEvent.click(button("Download the model"))
    finish()
    await settle()
    expect(start).toHaveBeenCalledTimes(2)
    expect(box().disabled).toBe(false)
    expect(news()).toBe("Fake is ready.")
    expect(screen.queryByText(/own model hint/)).toBeNull()
  })

  it("keeps the keyboard focus through a download, and shows no error on cancel", async () => {
    let finish = () => {}
    await show([
      fake([], {
        availability: downloadable,
        start: ({ signal }) =>
          new Promise((resolve, reject) => {
            finish = () => resolve(() => {})
            signal.addEventListener("abort", () => reject(new Error("closed")))
          }),
      }),
    ])
    const focused = () => document.activeElement?.textContent?.trim()
    button("Download the model").focus()
    await userEvent.keyboard("{Enter}")
    expect(focused()).toBe("Cancel")
    await userEvent.keyboard("{Enter}")
    expect(focused()).toBe("Download the model")
    expect(screen.queryByRole("alert")).toBeNull()
    await userEvent.keyboard("{Enter}")
    finish()
    await settle()
    expect(document.activeElement).toBe(box())
  })

  it("leaves the focus alone when it is elsewhere as a download ends", async () => {
    let finish = () => {}
    await show([
      fake([], {
        availability: downloadable,
        start: () =>
          new Promise(resolve => {
            finish = () => resolve(() => {})
          }),
      }),
    ])
    await userEvent.click(button("Download the model"))
    await userEvent.click(button("elsewhere"))
    finish()
    await settle()
    expect(document.activeElement).toBe(button("elsewhere"))
  })

  it("offers the next model when a download fails", async () => {
    await show([
      fake([], {
        name: "First",
        availability: downloadable,
        start: () => Promise.reject(new Error("no space")),
      }),
      fake([], { name: "Second", availability: downloadable }),
    ])
    await userEvent.click(button("Download the model"))
    expect(textOf(await screen.findByRole("alert"))).toBe(
      "First did not start: no space",
    )
    expect(screen.getByText(/Second •/)).toBeTruthy()
  })

  it("says so when no model works here", async () => {
    await show([builtInModel(), webLlmModel()])
    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.getByText(/cannot run one/)).toBeTruthy()
    expect(screen.getByText(/own model hint/)).toBeTruthy()
  })

  it("drops a failed download's next choice once the models change", async () => {
    let answer = (_: "downloadable") => {}
    let hasFailed = false
    const { rerender } = await show([
      fake([], {
        name: "First",
        availability: downloadable,
        start: async () => {
          hasFailed = true
          throw new Error("no space")
        },
      }),
      fake([], {
        name: "Second",
        availability: async () =>
          hasFailed
            ? new Promise<"downloadable">(resolve => (answer = resolve))
            : "downloadable",
      }),
    ])
    await userEvent.click(button("Download the model"))
    await rerender({ models: [fake(["price < 100"], { name: "Third" })] })
    await settle()
    answer("downloadable")
    await settle()
    expect(
      screen.queryByRole("button", { name: "Download the model" }),
    ).toBeNull()
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot")
  })

  it("does not start over for a new list of the same models", async () => {
    const model = fake([])
    const availability = vi.spyOn(model, "availability")
    const { rerender } = await show([model])
    await rerender({ models: [model] })
    await settle()
    expect(availability).toHaveBeenCalledTimes(1)
  })

  it("lets go of the model when the table leaves", async () => {
    const release = vi.fn()
    await show([fake([], { start: async () => release })])
    await userEvent.click(box())
    await settle()
    expect(release).not.toHaveBeenCalled()
    cleanup()
    expect(release).toHaveBeenCalledTimes(1)
  })
})

describe("a table whose page holds the filters", () => {
  /** `take` decides when the page has the new value. Without it, never. */
  async function showHeld(
    answers: string[],
    take?: (set: () => void) => void,
    start: ColumnFiltersState = [],
    more: object = {},
  ) {
    const held = state<ColumnFiltersState | undefined>(start)
    await show([fake(answers)], {
      held: {
        get: () => held.value,
        set: (value: ColumnFiltersState) => take?.(() => (held.value = value)),
      },
      ...more,
    })
  }
  const refused = () =>
    waitFor(
      () => expect(status()).toContain("does not let its filters change"),
      { timeout: 4000 },
    )

  it("does not claim a change the table refused", async () => {
    await showHeld(["price < 100"])
    await ask("cheap")
    // Typed while it waits: that one stays.
    table.setGlobalFilter("oo")
    await refused()
    expect(shown()).toBe("Boot")
    expect(box().value).toBe("cheap")
  })

  it("does not take the user's own change in the table for its answer", async () => {
    const held = state<ColumnFiltersState>([])
    await show([fake(["price < 100"])], {
      held: {
        get: () => held.value,
        set: (value: ColumnFiltersState) =>
          (held.value = value.filter(({ id }) => id !== "price")),
      },
    })
    await ask("cheap")
    table.setColumnFilters([{ id: "name", value: "oo" }])
    await refused()
    expect(shown()).toBe("Boot")
    expect(box().value).toBe("cheap")
    expect(undo()).toBeNull()
  })

  it("puts the filters back when the table took only half a change", async () => {
    // Only the column filters are held: OR rows go to the global filter.
    await showHeld(["brand in Nike or price > 500", "clear\nprice < 100"])
    await ask("x")
    await waitFor(() => expect(shown()).toBe("Shoe,Phone"))
    await ask("y")
    await refused()
    expect(shown()).toBe("Shoe,Phone")
  })

  it("sees that the old filter stayed when a new OR went in beside it", async () => {
    const value = {
      id: "price",
      operator: "lt",
      value: "60",
      variant: "number",
    }
    await showHeld(["clear\nbrand in Adidas or price > 500"], undefined, [
      { id: "price", value },
    ])
    await ask("x")
    await refused()
    expect(shown()).toBe("Shoe")
  })

  it("waits for a page that passes the change back later", async () => {
    await showHeld(["price < 100"], set => void setTimeout(set, 150))
    await ask("cheap")
    expect(shown()).toBe("Shoe,Boot,Phone")
    await waitFor(() => expect(status()).toContain("Added: Price"))
    expect(shown()).toBe("Shoe,Boot")
  })

  it("takes the change back when stopped before the page has it", async () => {
    await showHeld(["price < 100"], set => void setTimeout(set, 200))
    await ask("cheap")
    await userEvent.click(button("Stop"))
    await screen.findByRole("button", { name: "Apply filters" })
    await new Promise(resolve => setTimeout(resolve, 500))
    expect(shown()).toBe("Shoe,Boot,Phone")
    expect(status()).toBe("")
  })

  it("takes the change back when stopped just as the page has it", async () => {
    let finish = () => {}
    await showHeld(["price < 100"], set => (finish = set))
    await ask("cheap")
    finish()
    const taken = finish
    button("Stop").click()
    await waitFor(() => expect(finish).not.toBe(taken))
    finish()
    await tick()
    expect(shown()).toBe("Shoe,Boot,Phone")
  })

  it.each([
    ["", {}],
    [", with the docs' own filters", { onWrite: () => {} }],
  ])(
    "keeps what the user sets after Stop on a late page%s",
    async (_, more) => {
      // One after the other, as a store that saves first would.
      await showHeld(
        ["price < 100"],
        set => void setTimeout(set, 200),
        [],
        more,
      )
      await ask("cheap")
      await userEvent.click(button("Stop"))
      table.setColumnFilters([{ id: "price", value: [60, 1000] }])
      await new Promise(resolve => setTimeout(resolve, 100))
      table.setColumnFilters([{ id: "price", value: [500, 1000] }])
      await new Promise(resolve => setTimeout(resolve, 1500))
      expect(shown()).toBe("Phone")
      expect(status()).toBe("")
    },
  )

  it("says what a page made of the change in the table's own state", async () => {
    const held = state<ColumnFiltersState>([])
    await show([fake(["brand in Nike\nprice < 100"])], {
      held: {
        get: () => held.value,
        set: (value: ColumnFiltersState) =>
          (held.value = value.filter(({ id }) => id !== "price")),
      },
    })
    await ask("x")
    await waitFor(() => expect(status()).toBe("Added: Brand is Nike."), {
      timeout: 4000,
    })
    await userEvent.click(undo()!)
    expect(shown()).toBe("Shoe,Boot,Phone")
  })

  it("takes an OR back too, which the page has only after the stop", async () => {
    const search = state<unknown>("")
    await show([fake(["brand in Nike or price > 500"])], {
      search: {
        get: () => search.value,
        set: (value: unknown) =>
          void setTimeout(() => (search.value = value), 100),
      },
    })
    await ask("x")
    await userEvent.click(button("Stop"))
    expect(button("Apply filters")).toBeTruthy()
    expect(status()).toBe("")
    await new Promise(resolve => setTimeout(resolve, 400))
    expect(search.value).toBe("")
    expect(shown()).toBe("Shoe,Boot,Phone")
  })
})

it("says so when a piece is outside the prompt", () => {
  expect(() => render(TableFilterPromptInput)).toThrow(/TableFilterPrompt/)
})
