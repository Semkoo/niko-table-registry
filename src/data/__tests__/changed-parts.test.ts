import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { changedParts, partsSince } from "../../../scripts/changed-parts.mjs"

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)

const none = { react: false, vue: false, svelte: false }
const all = { react: true, vue: true, svelte: true }

it.each([
  ["react", /^src\/registry\/bases\//, 300],
  ["vue", /(^|\/)(registry-vue|r-vue|vue)\//, 300],
  ["svelte", /(^|\/)(registry-svelte|r-svelte|svelte)\//, 200],
])("runs only %s's tests for its own files", (name, pattern, count) => {
  const own = files.filter(file => pattern.test(file))
  expect(own.length).toBeGreaterThan(count)
  for (const file of own)
    expect(changedParts([file]), file).toEqual({ ...none, [name]: true })
})

it("knows each framework's own scripts and settings", () => {
  for (const [name, own] of [
    ["react", ["registry.json", "tsconfig.radix.json"]],
    ["vue", ["registry.vue.json", "scripts/vite-vue-tree.mjs"]],
    [
      "svelte",
      [
        "registry.svelte.json",
        "tsconfig.svelte.json",
        "scripts/build-svelte-registry.mjs",
        "scripts/test-install-svelte.mjs",
        "scripts/test-svelte-blocks.mjs",
        "scripts/test-svelte-previews.mjs",
        "scripts/vite-svelte-tree.mjs",
        "src/components/markdown/svelte-preview/svelte-preview.astro",
        "src/components/blocks/svelte-block-view.astro",
        "src/data/svelte-blocks.ts",
        "src/pages/svelte/blocks.astro",
        "src/pages/view/svelte/[block].astro",
      ],
    ],
  ] as const)
    for (const file of own)
      expect(changedParts([file]), file).toEqual({ ...none, [name]: true })
})

it.each(["vue", "svelte"] as const)(
  "runs the %s tests when a script they import changes",
  name => {
    const imported = files
      .filter(file => new RegExp(`^scripts/test-(install-)?${name}`).test(file))
      .flatMap(file => [
        ...readFileSync(file, "utf8").matchAll(/from "\.\/([^"]+)"/g),
      ])
      .map(match => `scripts/${match[1]}`)
    expect(imported).toContain("scripts/test-previews.mjs")
    expect(imported.filter(file => !changedParts([file])[name])).toEqual([])
  },
)

it.each(["vue", "svelte"])(
  "counts a new %s page, with its sidebar and changelog lines, as its own",
  name => {
    expect(
      changedParts([
        `src/content/docs/${name}/examples/new-table.mdx`,
        "src/data/sidebar.ts",
        "src/data/frameworks.ts",
        "src/content/docs/changelog.mdx",
        "CHANGELOG.md",
      ]),
    ).toEqual({ ...none, [name]: true })
  },
)

it("runs two for a change to two of them", () => {
  expect(changedParts(["registry.vue.json", "registry.svelte.json"])).toEqual({
    react: false,
    vue: true,
    svelte: true,
  })
  expect(changedParts(["registry.json", "registry.svelte.json"])).toEqual({
    react: true,
    vue: false,
    svelte: true,
  })
})

it("runs all for a shared or an unknown file, and none for text", () => {
  for (const file of [
    "package.json",
    "pnpm-lock.yaml",
    "astro.config.mts",
    "src/styles/global.css",
    ".github/workflows/ci.yml",
    // Svelte's preview tests import these.
    "scripts/test-previews.mjs",
    "scripts/test-a11y.mjs",
    "scripts/test-vue-previews.mjs",
    "scripts/test-vue-blocks.mjs",
    "src/data/framework-switch.ts",
    "some/new/file.ts",
  ])
    expect(changedParts([file]), file).toEqual(all)
  expect(changedParts(["README.md"])).toEqual(none)
})

it("runs all when it cannot tell what changed", () => {
  expect(partsSince(undefined)).toEqual(all)
  expect(partsSince("0000000000000000000000000000000000000000")).toEqual(all)
})

it("prints a line for each, for CI to read", () => {
  const out = execFileSync("node", ["scripts/changed-parts.mjs"], {
    encoding: "utf8",
  })
  expect(out).toBe("react=true\nvue=true\nsvelte=true\n")
})
