// @vitest-environment node
import { readFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"

import { BASES, type Base } from "@/components/markdown/base-switch/bases"
import {
  getManualInstallationFiles,
  highlightFile,
  type ManualInstallationFile,
} from "../manual-installation-files"

const files = {} as Record<Base, ManualInstallationFile[]>

beforeAll(async () => {
  for (const { value } of BASES)
    files[value] = await getManualInstallationFiles(value)
}, 60_000)

it("lists component files for users to copy, never our tests", () => {
  for (const { value } of BASES) {
    expect(files[value].length).toBeGreaterThan(50)
    expect(files[value].filter(f => f.id.includes("__tests__"))).toEqual([])
    expect(files[value].some(f => f.id === "core/data-table-root.tsx")).toBe(
      true,
    )
  }
})

it("has no adapter folder on any base", () => {
  for (const { value } of BASES) {
    expect(files[value].filter(f => f.id.startsWith("adapters/"))).toEqual([])
    expect(
      files[value].filter(f => f.content.includes("niko-table/adapters")),
    ).toEqual([])
  }
})

it("never lists or imports a panels file", () => {
  for (const { value } of BASES) {
    expect(files[value].some(f => f.id === "lib/panels.tsx")).toBe(false)
    expect(
      files[value].filter(f => f.content.includes("niko-table/lib/panels")),
    ).toEqual([])
  }
})

// The cards on component pages list the built item's files.
describe.each([
  ["base", "r"],
  ["radix", "r-radix"],
  ["aria", "r-aria"],
  ["ui-sdk", "r-ui-sdk"],
] as const)("%s", (base, out) => {
  it("serves every built registry file with the code the CLI installs", () => {
    const json = (name: string) =>
      JSON.parse(readFileSync(`public/${out}/${name}.json`, "utf8"))
    const served = new Map(
      files[base].map(f => [
        `src/registry/bases/base/niko-table/${f.id}`,
        f.content,
      ]),
    )
    const wrong = (json("registry").items as { name: string }[]).flatMap(
      ({ name }) =>
        (json(name).files as { path: string; content: string }[])
          .filter(f => f.path.startsWith("src/registry/bases/base/niko-table/"))
          .filter(f => served.get(f.path) !== f.content)
          .map(f => `${name}: ${f.path}`),
    )
    expect(wrong).toEqual([])
  })
})

it.each([
  ["vue", "lib/use-data-table.ts"],
  ["svelte", "hooks/use-data-table.svelte.ts"],
] as const)(
  "lists the %s files, highlighted",
  async (framework, helper) => {
    const files = await getManualInstallationFiles(framework)
    const root = files.find(
      ({ id }) => id === `core/DataTableRoot.${framework}`,
    )
    expect(root?.path).toBe(
      `components/niko-table/core/DataTableRoot.${framework}`,
    )
    expect(files.some(({ id }) => id === helper)).toBe(true)
    expect(files.some(({ id }) => id.endsWith(".tsx"))).toBe(false)
    expect(await highlightFile(root!)).toContain("dark-only")
  },
  60_000,
)
