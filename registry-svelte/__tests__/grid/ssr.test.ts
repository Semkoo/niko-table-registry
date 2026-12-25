/** The server draws the rows, and the browser takes them over as they are. */
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { startServer } from "../server"

// The first render compiles every component the grid uses.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

let server: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => {
  server = await startServer()
})
afterAll(() => server.close())

it.each([
  ["grid-basic", "Draft proposal"],
  ["grid-cell-types-state", "$120.00"],
  ["grid-dynamic-columns-state", "Clipboard"],
  ["grid-portaled-cell", "Backlog"],
  ["grid-save-state", "bailey@acme.io"],
  ["grid-validation-state", "2 rows need"],
  ["grid-all-features", "falcons"],
])("%s", async (name, text) => {
  const { html, after } = await server.hydrated(
    `../../src/registry/svelte/examples/niko-table/${name}.svelte`,
  )
  for (const each of [html, after])
    expect(each.replace(/\s+/g, " ").toLowerCase()).toContain(
      text.toLowerCase(),
    )
})
