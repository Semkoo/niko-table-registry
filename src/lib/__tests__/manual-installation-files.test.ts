import { expect, it } from "vitest"

import { getManualInstallationFiles } from "../manual-installation-files"

it("lists component files for users to copy, never our tests", async () => {
  const files = await getManualInstallationFiles()
  expect(files.length).toBeGreaterThan(50)
  expect(files.filter(f => f.id.includes("__tests__"))).toEqual([])
  expect(files.some(f => f.id === "core/data-table-root.tsx")).toBe(true)
})
