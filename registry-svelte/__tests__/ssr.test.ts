import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { columns, people } from "./helpers"
import { startServer } from "./server"

// The first render compiles every component the table uses.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

let server: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => {
  server = await startServer()
})
afterAll(() => server.close())
afterEach(() => vi.restoreAllMocks())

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

const examples = import.meta.glob(
  "../../src/registry/svelte/examples/niko-table/*.svelte",
)
it.each(Object.keys(examples).map(path => [path.split("/").at(-1), path]))(
  "%s hydrates without a mismatch",
  async (_, path) => {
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
    expect(rowsIn(html)).toBeGreaterThan(0)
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
})
