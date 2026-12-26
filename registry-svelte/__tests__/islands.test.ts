/**
 * Several previews on one docs page: Astro renders each by itself, and each
 * becomes interactive by itself.
 */
import { createRequire } from "node:module"
import { hydrate, unmount, type Component } from "svelte"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import Basic from "../../src/registry/svelte/examples/niko-table/basic.svelte"
import Simple from "../../src/registry/svelte/examples/niko-table/simple.svelte"
import { startServer } from "./server"

type Renderer = {
  renderToStaticMarkup: (
    this: { result: object },
    component: Component,
    props: object,
    slots: object,
  ) => Promise<{ html: string }>
}
const EXAMPLES = "../../src/registry/svelte/examples/niko-table"
// The file itself, so that Vite gives it and the examples the same Svelte.
const { resolve } = createRequire(
  createRequire(import.meta.url).resolve("@astrojs/svelte"),
)
const RENDERER = resolve("@astrojs/svelte-renderer/server.js")

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })
let server: Awaited<ReturnType<typeof startServer>>
beforeAll(async () => {
  server = await startServer()
})
afterAll(() => server.close())

const rowsIn = (el: Element) => el.querySelectorAll("[data-row-id]").length

it("keeps the ids and the features of each apart", async () => {
  const [renderer, basic, simple] = await Promise.all(
    [RENDERER, `${EXAMPLES}/basic.svelte`, `${EXAMPLES}/simple.svelte`].map(
      path => server.component(path),
    ),
  )
  const { renderToStaticMarkup } = renderer as unknown as Renderer
  const astro = { result: {} }
  for (const example of [simple, basic, basic]) {
    const { html } = await renderToStaticMarkup.call(astro, example!, {}, {})
    const island = document.createElement("div")
    island.innerHTML = html
    document.body.append(island)
  }
  const islands = [...document.body.children]
  const uids = islands.map(el =>
    el.querySelector("[data-niko-table]")!.getAttribute("data-niko-table"),
  )
  expect(new Set(uids).size).toBe(3)
  expect(islands.map(rowsIn)).toEqual([3, 10, 10])

  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const apps = [Simple, Basic, Basic].map((Example, i) =>
    hydrate(Example, { target: islands[i]! }),
  )
  expect(warn.mock.calls).toEqual([])
  expect(islands.map(rowsIn)).toEqual([3, 10, 10])
  const ids = [...document.querySelectorAll("[id]")].map(el => el.id)
  expect(ids.length).toBeGreaterThan(20)
  expect(new Set(ids).size).toBe(ids.length)
  await Promise.all(apps.map(app => unmount(app)))
  document.body.replaceChildren()
})
