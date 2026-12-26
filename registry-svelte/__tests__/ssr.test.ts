import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { columns, fakeLayout, people } from "./helpers"
import { startServer } from "./server"

// The first render compiles every component the table uses.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

let server: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => {
  server = await startServer()
})
afterAll(() => server.close())
beforeEach(fakeLayout)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const rowsIn = (html: string) => html.match(/data-row-id=/g)?.length ?? 0

it("server output already has the first page, and hydrates without a mismatch", async () => {
  const { html, after } = await server.hydrated("./fixtures/Table.svelte", {
    root: { data: people(25), columns },
    needs: { enablePagination: true },
  })
  expect(rowsIn(html)).toBe(10)
  expect(rowsIn(after)).toBe(10)
})

it("finds a pagination bar inside a component of the page's own", async () => {
  const { html, after } = await server.hydrated("./fixtures/Wrapped.svelte", {
    data: people(2000),
  })
  expect(rowsIn(html)).toBe(10)
  expect(html).toContain("1-10 of 2000 items")
  expect(rowsIn(after)).toBe(10)
})

it("two tables on a page each have their own features", async () => {
  const { html, after } = await server.hydrated("./fixtures/TwoTables.svelte", {
    data: people(25),
  })
  for (const text of [html, after]) {
    const [paged, all] = text.split('id="all"')
    expect(rowsIn(paged!)).toBe(10)
    expect(rowsIn(all!)).toBe(25)
  }
})

it("sorts by state for a piece in a closed menu", async () => {
  const { html } = await server.hydrated("./fixtures/ClosedMenu.svelte")
  expect(html.indexOf("Person 02")).toBeLessThan(html.indexOf("Person 00"))
})

// Cells of your own are known only after the rows, and drawn again.
const OWN_CELLS = ["snippet", "component"]

it.each([
  ["row", "Expand the EU group"],
  ["snippet", "EU 3 false"],
  ["component", "EU/3/false"],
  ["cells", "Expand group"],
])("server output has group rows drawn by a %s", async (draw, wanted) => {
  const { html, after } = await server.hydrated(
    "./fixtures/Groups.svelte",
    { draw },
    undefined,
    OWN_CELLS.includes(draw),
  )
  for (const text of [html, after]) {
    expect(rowsIn(text)).toBe(2)
    expect(text.replace(/<!--.*?-->/g, "").replace(/\s+/g, " ")).toContain(
      wanted,
    )
  }
})

it.each(["row", "snippet"])(
  "a button in a group row drawn by a %s keeps the focus",
  async draw => {
    const { focused } = await server.hydrated(
      "./fixtures/Groups.svelte",
      { draw },
      "button",
      OWN_CELLS.includes(draw),
    )
    expect(focused?.tagName).toBe("BUTTON")
    expect(focused?.closest("tr")?.dataset.rowId).toBe("region:EU")
  },
)

it.each([
  ["tree", 3, 0],
  ["expansion", 2, 2],
])("keeps the server's rows in a %s", async (kind, rows, details) => {
  const { html } = await server.hydrated("./fixtures/RowKinds.svelte", { kind })
  expect(rowsIn(html)).toBe(rows)
  expect(html.match(/datatable-expanded-row/g) ?? []).toHaveLength(details)
})

it("server output has the content of open rows", async () => {
  const { html, after } = await server.hydrated("./fixtures/Openable.svelte", {
    initialState: { expanded: { p1: true } },
  })
  for (const text of [html, after])
    expect(text.match(/datatable-expanded-row/g)).toHaveLength(1)
})

it("server output has pinned columns", async () => {
  const { html } = await server.hydrated("./fixtures/Table.svelte", {
    root: {
      data: people(3),
      columns: [{ accessorKey: "name" }, { accessorKey: "age", size: 80 }],
      initialState: { columnPinning: { start: [], end: ["age"] } },
    },
  })
  expect(html).toContain("position:sticky")
  expect(html).toContain("width:80px")
})

it("server output knows no saved widths, and the browser puts them in", async () => {
  localStorage.setItem("ssr", JSON.stringify({ age: 200 }))
  const { html, after } = await server.hydrated(
    "./fixtures/SavedSizes.svelte",
    {
      storageKey: "ssr",
      withAutoFit: true,
    },
  )
  localStorage.clear()
  const ages = (text: string) =>
    [...text.matchAll(/<td[^>]*data-col-id="age"[^>]*>/g)].map(
      ([td]) => /(?<![-\w])width: ?(\w+)/.exec(td)?.[1],
    )
  expect(ages(html)).toEqual(["80px", "80px", "80px"])
  expect(ages(after)).toEqual(["200px", "200px", "200px"])
})

it.each(["buttons", "actions"])(
  "server output has the header %s that pin and group",
  async draw => {
    const { html } = await server.hydrated("./fixtures/HeaderMenus.svelte", {
      draw,
      data: people(2),
      columns,
    })
    expect(html).toContain(
      draw === "buttons" ? "Group column" : "Column Actions",
    )
  },
)

it.each([
  ["plain", {}, "Person 00", 0],
  ["grouped", { grouping: ["name"] }, "Person 00", 0],
  ["open", { expanded: { p0: true, p3: true } }, "About Person 03", 2],
])(
  "a virtual body with %s rows: the server sends the first, and the browser keeps them",
  async (kind, initialState, wanted, open) => {
    const { html, after } = await server.hydrated("./fixtures/Virtual.svelte", {
      root: { data: people(1000), columns, initialState },
      isGrouped: kind === "grouped",
    })
    // One in view, for nobody knows the box, and 10 more.
    expect(rowsIn(html)).toBe(11)
    expect(html.match(/data-row-type="grouped"/g) ?? []).toHaveLength(
      kind === "grouped" ? 11 : 0,
    )
    expect(html).toContain(wanted)
    expect(html.match(/datatable-expanded-row/g) ?? []).toHaveLength(open)
    // Room for the others.
    expect(html).toContain(`height: ${(1000 - 11) * 40}px`)
    expect(rowsIn(after)).toBeGreaterThan(11)
  },
)

const examples = import.meta.glob(
  "../../src/registry/svelte/examples/niko-table/*.svelte",
)
it.each(Object.keys(examples).map(path => [path.split("/").at(-1), path]))(
  "%s hydrates without a mismatch",
  async (_, path) => {
    // The browser's own AI: without one, the filter prompt takes its box away.
    vi.stubGlobal("LanguageModel", { availability: async () => "available" })
    expect((await server.hydrated(path!)).html).toContain("<table")
  },
)

describe("a piece that uses Svelte's experimental await", () => {
  let asyncServer: typeof server
  beforeAll(async () => {
    asyncServer = await startServer({ async: true })
  })
  afterAll(() => asyncServer.close())

  it("does not break the page, and the message names config", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const Child = await asyncServer.component(
      "./fixtures/async/AwaitsChild.svelte",
    )
    const html = await asyncServer.html("./fixtures/Awaits.svelte", { Child })
    expect(html).toContain("waited")
    // The pagination bar comes after the await: the server never saw it.
    expect(rowsIn(html)).toBe(25)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0])).toMatch(/DataTableRoot.*`config`/s)

    // One message, not one for every visitor.
    const withConfig = await asyncServer.html("./fixtures/Awaits.svelte", {
      Child,
      config: { enablePagination: true },
    })
    expect(rowsIn(withConfig)).toBe(10)
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it("each table gets its message, once", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const Child = await asyncServer.component(
      "./fixtures/async/AwaitsChild.svelte",
    )
    const other = { Child, columns: [{ accessorKey: "age" }] }
    await asyncServer.html("./fixtures/Awaits.svelte", other)
    await asyncServer.html("./fixtures/Awaits.svelte", other)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0])).toContain("(columns: age)")
  })
})

it("logs a piece that fails only while features are looked for", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const html = await server.html("./fixtures/FailsFirst.svelte")
  expect(rowsIn(html)).toBe(3)
  expect(warn).toHaveBeenCalledTimes(1)
  expect(warn.mock.calls[0]![0]).toMatch(/DataTableRoot.*features/s)
  expect(String(warn.mock.calls[0]![1])).toContain("not ready")
})

it("draws the rows of a search the page starts with, in a box above the table", async () => {
  const { html, after } = await server.hydrated(
    "./fixtures/SearchAbove.svelte",
    {},
  )
  expect(html).toContain("Clear search")
  expect(rowsIn(html)).toBe(1)
  expect(rowsIn(after)).toBe(1)
})

it("server output has the filter prompt, off until a model is known, and asks none", async () => {
  const availability = vi.fn(async () => "ready" as const)
  const { html, after } = await server.hydrated(
    "./fixtures/FilterPrompt.svelte",
    {
      data: people(2),
      columns,
      models: [{ name: "Fake", availability, generate: vi.fn() }],
    },
  )
  // Once, by the browser. The server ran the same code before it.
  expect(availability).toHaveBeenCalledTimes(1)
  const input = (text: string) =>
    /<input[^>]*Describe the filters[^>]*>/.exec(text)![0]
  expect(input(html)).toMatch(/ disabled/)
  expect(input(after)).not.toMatch(/ disabled=/)

  // And with both real models.
  const example = await server.html(
    "../../src/registry/svelte/examples/niko-table/filter-prompt.svelte",
  )
  expect(input(example)).toMatch(/ disabled/)
  expect(example).not.toContain("Download the model")
  expect(rowsIn(example)).toBe(10)
})

it.each(["menu", "inline"])(
  "filters by the rules the page starts with, in the %s filter",
  async piece => {
    const { html, after } = await server.hydrated(
      "./fixtures/FilterMenus.svelte",
      {
        root: {
          data: people(12),
          columns: [{ accessorKey: "name" }, { id: "city" }],
        },
        piece,
        filters: [
          {
            id: "name",
            value: "Person 1",
            operator: "ilike",
            variant: "text",
            filterId: "one",
            joinOperator: "and",
          },
        ],
      },
    )
    expect(rowsIn(html)).toBe(2)
    expect(rowsIn(after)).toBe(2)
  },
)

it.each([
  ["rows", {}],
  ["rows of a long table", { isLong: true, start: people(300) }],
])("server output has %s to drag, with their handles", async (_, props) => {
  const { html, focused } = await server.hydrated(
    "./fixtures/RowDrag.svelte",
    props,
    "[aria-label='Drag to reorder']",
  )
  expect(html).toContain("Person 00")
  expect(html.match(/Drag to reorder/g)).toHaveLength(rowsIn(html))
  // The same button, not one drawn again in its place.
  expect(focused?.closest("tr")?.dataset.rowId).toBe("p0")
})

it("server output has headers to drag, by keyboard too", async () => {
  const { html, focused } = await server.hydrated(
    "./fixtures/ColumnDrag.svelte",
    { start: ["b", "a"] },
    "th[tabindex]",
  )
  expect(html.match(/<th[^>]*aria-roledescription/g)).toHaveLength(4)
  expect(focused?.getAttribute("data-col-id")).toBe("b")
})
