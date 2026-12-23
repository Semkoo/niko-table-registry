/** The numbers written out in the docs text must match the result cards. */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import { filterPromptAccuracy as accuracy } from "@/data/filter-prompt-accuracy"

const page = readFileSync(
  join(__dirname, "../../content/docs/examples/filter-prompt-table.mdx"),
  "utf8",
)
const [large, chrome, small] = accuracy.models

it("matches the example page", () => {
  expect(page).toContain(
    `On ${accuracy.requests} test requests, the downloaded model got ${large.requests} right and Chrome's built-in model got ${chrome.requests}.`,
  )
  expect(page).toContain(
    `got ${small.requests} of the same ${accuracy.requests} test requests right`,
  )
})
