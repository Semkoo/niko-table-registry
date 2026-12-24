/** The AI filter prompt is experimental: nobody gets it, or its AI package, without asking for it. */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import registry from "../../../registry.json"
import { getRegisteredComponents } from "@/components/niko-table/config/feature-detection"

const read = (path: string) =>
  readFileSync(join(__dirname, "../../..", path), "utf8")

it("is not installed by any other item", () => {
  const others = registry.items.filter(
    item => !item.name.startsWith("data-table-filter-prompt"),
  )
  expect(others.length).toBeGreaterThan(0)
  expect(
    others
      .filter(item => /filter-prompt|web-llm/.test(JSON.stringify(item)))
      .map(item => item.name),
  ).toEqual([])
})

it("is not in the install-everything commands", () => {
  expect(read("src/content/docs/getting-started/installation.mdx")).not.toMatch(
    /data-table-filter-prompt/,
  )
})

it("turns filtering on by itself, without core knowing it", async () => {
  expect(getRegisteredComponents()).not.toHaveProperty("DataTableFilterPrompt")
  await import("@/components/niko-table/components/data-table-filter-prompt")
  expect(getRegisteredComponents()).toMatchObject({
    DataTableFilterPrompt: { enableFilters: true },
    TableFilterPrompt: { enableFilters: true },
  })
})
