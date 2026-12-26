import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { changedParts, partsSince } from "../../../scripts/changed-parts.mjs"

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)

it("runs only the tests of the framework that changed", () => {
  const vue = files.filter(file =>
    /(^|\/)(registry-vue|r-vue|vue)\//.test(file),
  )
  expect(vue.length).toBeGreaterThan(300)
  expect(vue.filter(file => changedParts([file]).react)).toEqual([])

  const react = files.filter(file => file.startsWith("src/registry/bases/"))
  expect(react.length).toBeGreaterThan(300)
  expect(react.filter(file => changedParts([file]).vue)).toEqual([])
})

it("runs the Vue tests when a script they import changes", () => {
  const dir = "scripts/"
  const imported = files
    .filter(file => /^scripts\/test-(vue|install-vue)/.test(file))
    .flatMap(file => [
      ...readFileSync(file, "utf8").matchAll(/from "\.\/([^"]+)"/g),
    ])
    .map(match => dir + match[1])
  expect(imported).toContain("scripts/test-previews.mjs")
  expect(imported.filter(file => !changedParts([file]).vue)).toEqual([])
})

it("counts a new Vue page, with its sidebar and changelog lines, as Vue", () => {
  expect(
    changedParts([
      "src/content/docs/vue/examples/new-table.mdx",
      "src/data/sidebar.ts",
      "src/data/frameworks.ts",
      "src/content/docs/changelog.mdx",
      "CHANGELOG.md",
    ]),
  ).toEqual({ react: false, vue: true })
})

it("runs both for a shared or an unknown file, and none for text", () => {
  for (const file of [
    "package.json",
    "pnpm-lock.yaml",
    "astro.config.mts",
    "src/styles/global.css",
    ".github/workflows/ci.yml",
    "some/new/file.ts",
  ])
    expect(changedParts([file]), file).toEqual({ react: true, vue: true })
  expect(changedParts(["README.md"])).toEqual({ react: false, vue: false })
})

it("runs both when it cannot tell what changed", () => {
  const both = { react: true, vue: true }
  expect(partsSince(undefined)).toEqual(both)
  expect(partsSince("0000000000000000000000000000000000000000")).toEqual(both)
})
