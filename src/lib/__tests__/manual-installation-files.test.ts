// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"

import { BASES, type Base } from "@/components/markdown/base-switch/bases"
import {
  getManualInstallationFiles,
  type ManualInstallationFile,
} from "../manual-installation-files"

const files = {} as Record<Base, ManualInstallationFile[]>

beforeAll(async () => {
  for (const { value } of BASES)
    files[value] = await getManualInstallationFiles(value)
}, 60_000)

const adapterIds = (base: Base) =>
  files[base].map(f => f.id).filter(id => id.startsWith("adapters/"))

const importedAdapterIds = (base: Base) =>
  [
    ...new Set(
      files[base].flatMap(f =>
        [
          ...f.content.matchAll(
            /["']@\/components\/niko-table\/adapters\/([a-z-]+)["']/g,
          ),
        ].map(m => `adapters/${m[1]}.tsx`),
      ),
    ),
  ].sort()

it("lists component files for users to copy, never our tests", () => {
  for (const { value } of BASES) {
    expect(files[value].length).toBeGreaterThan(50)
    expect(files[value].filter(f => f.id.includes("__tests__"))).toEqual([])
    expect(files[value].some(f => f.id === "core/data-table-root.tsx")).toBe(
      true,
    )
  }
})

it.each(["base", "radix"] as const)("%s has no adapter folder", base => {
  expect(adapterIds(base)).toEqual([])
  expect(
    files[base].filter(f => f.content.includes("niko-table/adapters")),
  ).toEqual([])
})

it("never lists the panel markers, which every base drops or swaps", () => {
  for (const { value } of BASES) {
    expect(files[value].some(f => f.id === "lib/panels.tsx")).toBe(false)
    expect(
      files[value].filter(f => f.content.includes("niko-table/lib/panels")),
    ).toEqual([])
  }
})

// Their own folder: all of it (blocks import some the components do not), no
// pass-through, and nothing a file imports left out.
it.each(["aria", "ui-sdk"] as const)("%s lists its adapters", base => {
  expect(adapterIds(base).sort()).toEqual(
    readdirSync(`registry-${base}/niko-table/adapters`)
      .map(file => `adapters/${file}`)
      .sort(),
  )
  expect(importedAdapterIds(base).length).toBeGreaterThan(0)
  expect(adapterIds(base)).toEqual(
    expect.arrayContaining(importedAdapterIds(base)),
  )
})

it("serves each base's own adapter code", () => {
  const popover = files.aria.find(f => f.id === "adapters/popover.tsx")
  expect(popover?.content).toBe(
    readFileSync("registry-aria/niko-table/adapters/popover.tsx", "utf8"),
  )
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
      files[base].map(f => [`src/components/niko-table/${f.id}`, f.content]),
    )
    const wrong = (json("registry").items as { name: string }[]).flatMap(
      ({ name }) =>
        (json(name).files as { path: string; content: string }[])
          .filter(f => f.path.startsWith("src/components/niko-table/"))
          .filter(f => served.get(f.path) !== f.content)
          .map(f => `${name}: ${f.path}`),
    )
    expect(wrong).toEqual([])
  })
})
