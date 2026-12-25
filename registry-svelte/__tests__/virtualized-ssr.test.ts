import { hydrate, tick, unmount } from "svelte"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import Virtual from "./fixtures/Virtual.svelte"
import { columns, people } from "./helpers"
import { startServer } from "./server"

// The first render compiles every component the table uses.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

let server: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => {
  server = await startServer()
})
afterAll(() => server.close())

const root = { data: people(1000), columns }

it("the server sends the first rows, with room for the others, and no mismatch", async () => {
  const { html } = await server.hydrated("./fixtures/Virtual.svelte", { root })
  // One in view, for nobody knows the box, and 10 more.
  expect(html.match(/data-row-id=/g)).toHaveLength(11)
  expect(html).toContain("Person 00")
  expect(html).toContain(`height: ${(1000 - 11) * 40}px`)
})

it("the browser keeps the rows the server sent", async () => {
  // jsdom has no layout: a box of 400px, with rows that are not measured.
  const height = vi
    .spyOn(HTMLElement.prototype, "clientHeight", "get")
    .mockReturnValue(400)
  const props = { root, body: { fixedRowHeight: true } }
  const target = document.createElement("div")
  target.innerHTML = await server.html("./fixtures/Virtual.svelte", props)
  document.body.append(target)
  const rows = () => [...target.querySelectorAll("tr[data-row-id]")]
  const sent = rows()
  const app = hydrate(Virtual, { target, props })
  await tick()
  await tick()
  expect(sent).toHaveLength(11)
  // The same elements, or a focused one would lose its focus.
  expect(sent.map((row, i) => rows()[i] === row)).not.toContain(false)
  expect(rows().length).toBeGreaterThan(11)
  await unmount(app)
  target.remove()
  height.mockRestore()
})
