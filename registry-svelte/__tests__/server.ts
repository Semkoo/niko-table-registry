/**
 * The server's HTML of a fixture. Vitest compiles components for the browser, so
 * a Vite server compiles them a second time, as an app's own server does.
 */
import { resolve } from "node:path"
import { svelte } from "@sveltejs/vite-plugin-svelte"
import { hydrate, tick, unmount, type Component } from "svelte"
import { createServer } from "vite"
import { expect, vi } from "vitest"
import { svelteAliases } from "../aliases"

const fixtures = import.meta.glob<Component<Record<string, unknown>>>(
  [
    "./fixtures/*.svelte",
    "../../src/registry/svelte/examples/niko-table/*.svelte",
  ],
  { import: "default" },
)

export async function startServer({ async = false } = {}) {
  const vite = await createServer({
    configFile: false,
    root: resolve(import.meta.dirname, "../.."),
    logLevel: "error",
    // Its own: two servers that bundle Svelte into one folder break each other.
    cacheDir: `node_modules/.vite/svelte-server-${process.env.VITEST_POOL_ID}${async}`,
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
    const { body } = await render(module.default, { props })
    return body as string
  }

  return {
    html,
    component: async (path: string) =>
      (await vite.ssrLoadModule(resolve(import.meta.dirname, path)))
        .default as Component,
    close: () => vite.close(),
    /** The HTML, after checking that the browser agrees with it. */
    async hydrated(path: string, props: Record<string, unknown> = {}) {
      const body = await html(path, props)
      const target = document.createElement("div")
      target.innerHTML = body
      document.body.append(target)
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const app = hydrate(await fixtures[path]!(), { target, props })
      await tick()
      expect(warn.mock.calls).toEqual([])
      expect(error.mock.calls).toEqual([])
      const after = target.innerHTML
      await unmount(app)
      target.remove()
      vi.restoreAllMocks()
      return { html: body, after }
    },
  }
}
