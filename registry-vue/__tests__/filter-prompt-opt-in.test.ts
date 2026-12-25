/** The AI filter prompt is an add-on: nobody gets it, or its AI package, without asking for it. */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { expect, it } from "vitest"
import { buildItems } from "../../scripts/build-vue-registry.mjs"

const root = resolve(import.meta.dirname, "../..")
const items = buildItems()
const ADD_ON = "data-table-filter-prompt"

it("is in no other item: not its files, not its package", () => {
  const others = items.filter(item => !item.name.startsWith(ADD_ON))
  expect(others.length).toBeGreaterThan(0)
  expect(
    others
      .filter(item => /filter-?prompt|web-llm/i.test(JSON.stringify(item)))
      .map(item => item.name),
  ).toEqual([])
})

it("brings the AI package only with the model that downloads", () => {
  const withPackage = items.filter(item =>
    item.dependencies.some(name => name.includes("web-llm")),
  )
  expect(withPackage.map(item => item.name)).toEqual([`${ADD_ON}-web-llm`])
})

it("is not in the install commands of the installation page", () => {
  const page = readFileSync(
    resolve(root, "src/content/docs/vue/getting-started/installation.mdx"),
    "utf8",
  )
  expect(page).not.toContain(ADD_ON)
})
