/**
 * The React and the Vue Drizzle guides teach the same server code, so a fix in
 * one goes to the other. Vue's is tested in registry-vue/__tests__/bad-requests.
 */
import { readFileSync } from "node:fs"
import { expect, it } from "vitest"

const file = (page: string, name: string) => {
  const guide = readFileSync(`src/content/docs/${page}.mdx`, "utf8")
  const start = guide.indexOf(`title="${name}"`)
  expect(start, `${page} has ${name}`).toBeGreaterThan(-1)
  return guide.slice(guide.indexOf("\n", start), guide.indexOf("\n```", start))
}

it("has the same filter code in both guides", () => {
  expect(file("examples/drizzle-orm", "server/build-where.ts")).toBe(
    file("vue/examples/drizzle-orm", "server/products/build-where.ts"),
  )
})
