/**
 * The server's HTML of a fixture. Vitest compiles components for the browser, so
 * a Vite server compiles them a second time, as an app's own server does.
 */
import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import { resolve } from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { hydrate, unmount, type Component } from "svelte"
import { createServer } from "vite"
import { expect, vi } from "vitest"
import { svelteAliases } from "../aliases"

const fixtures = import.meta.glob<Component<Record<string, unknown>>>(
  [
    "./fixtures/*.svelte",
    "../../src/registry/svelte/examples/niko-table/*.svelte",
    "../../src/registry/svelte/blocks/*/*.svelte",
  ],
  { import: "default" },
)

/** What jsdom has and a server has not. */
const IN_BROWSER = [
  "window",
  "document",
  "requestAnimationFrame",
  "cancelAnimationFrame",
]

export async function startServer({ async = false } = {}) {
  // Its own cache: test files run at the same time, and servers that share one
  // rename each other's files.
  const cacheDir = resolve(
    import.meta.dirname,
    `../../node_modules/.vite/ssr-test-${randomUUID()}`,
  )
  const vite = await createServer({
    configFile: false,
    cacheDir,
    root: resolve(import.meta.dirname, "../.."),
    logLevel: "error",
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    appType: "custom",
    plugins: [
      svelte({
        configFile: false,
        // As Vitest compiles for the browser: with hot reload, both sides write
        // other comments in the HTML.
        compilerOptions: { hmr: false, experimental: { async } },
      }),
    ],
    resolve: { alias: svelteAliases },
  })

  /** `path` is a key of `fixtures`. */
  async function html(path: string, props: Record<string, unknown> = {}) {
    const [{ render }, module] = await Promise.all([
      vite.ssrLoadModule("svelte/server"),
      vite.ssrLoadModule(resolve(import.meta.dirname, path)),
    ])
    // Put back by hand: `unstubAllGlobals` would take a test's own stubs too.
    const browser = IN_BROWSER.map(
      name =>
        [name, Object.getOwnPropertyDescriptor(globalThis, name)!] as const,
    )
    for (const [name] of browser)
      Object.defineProperty(globalThis, name, {
        value: undefined,
        configurable: true,
      })
    try {
      const { body } = await render(module.default, { props })
      return body as string
    } finally {
      for (const [name, had] of browser)
        Object.defineProperty(globalThis, name, had)
    }
  }

  return {
    html,
    component: async (path: string) =>
      (await vite.ssrLoadModule(resolve(import.meta.dirname, path)))
        .default as Component,
    async close() {
      await vite.close()
      await rm(cacheDir, { recursive: true, force: true })
    },
    /**
     * The HTML, after checking that the browser agrees with it and keeps its
     * elements. `focus` picks what has the focus when the browser takes over.
     */
    async hydrated(
      path: string,
      props: Record<string, unknown> = {},
      focus?: string,
      /** Some of it is known only after the rows, and drawn again. */
      redraws = false,
    ) {
      const body = await html(path, props)
      const target = document.createElement("div")
      target.innerHTML = body
      document.body.append(target)
      const rows = () => [...target.querySelectorAll("tr")]
      const before = rows()
      const elements = [...target.querySelectorAll("*")]
      if (focus) target.querySelector<HTMLElement>(focus)!.focus()
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const app = hydrate(await fixtures[path]!(), { target, props })
      // After whatever the pieces themselves wait for.
      await new Promise(done => setTimeout(done))
      const said = [...warn.mock.calls, ...error.mock.calls]
      const kept = before.filter(row => target.contains(row))
      const lost = elements.filter(element => !target.contains(element))
      const after = target.innerHTML
      const focused = document.activeElement
      await unmount(app)
      target.remove()
      vi.restoreAllMocks()
      expect(said).toEqual([])
      expect(kept, "the server's own rows").toHaveLength(before.length)
      if (!redraws)
        expect(
          lost.map(element => element.outerHTML.slice(0, 200)),
          "the server's own elements",
        ).toEqual([])
      return { html: body, after, focused }
    },
  }
}
