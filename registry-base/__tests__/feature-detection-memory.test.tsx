/**
 * Feature detection remembers what it found for a set of children. Children
 * hold their props, and `<DataGrid grid={grid}>` holds every row in them: the
 * memory must not keep children that are gone.
 */
import v8 from "node:v8"
import vm from "node:vm"
import { expect, test } from "vitest"

import { detectFeaturesFromChildren } from "@/components/niko-table/config/feature-detection"

function Grid(_props: { rows: unknown[] }) {
  return null
}

test("lets go of the rows of children it has seen", async () => {
  v8.setFlagsFromString("--expose-gc")
  const collectGarbage = vm.runInNewContext("gc") as () => void
  const seen = (() => {
    const rows = [{ id: "1" }]
    detectFeaturesFromChildren(<Grid rows={rows} />)
    return new WeakRef(rows)
  })()
  expect(seen.deref()).toBeDefined()
  // A WeakRef that was just read holds on until the task ends.
  await new Promise(resolve => setTimeout(resolve))
  collectGarbage()
  expect(seen.deref()).toBeUndefined()
})
