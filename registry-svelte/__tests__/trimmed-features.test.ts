/** Users delete feature groups from `data-table-features.ts`. */
import { render } from "@testing-library/svelte"
import { expect, it, vi } from "vitest"
import type * as Features from "#lib/components/niko-table/lib/data-table-features.js"
import BodyRows from "./fixtures/BodyRows.svelte"
import Table from "./fixtures/Table.svelte"
import { captured, columns, firstCells, people } from "./helpers"

vi.mock(
  "../../src/registry/svelte/niko-table/lib/data-table-features.ts",
  async load => {
    const actual = await load<typeof Features>()
    const { tableFeatures } = await import("@tanstack/svelte-table")
    return { ...actual, features: tableFeatures({ ...actual.coreFeatures }) }
  },
)

it("the root, header and bodies work with only the core group", () => {
  const { container } = render(Table, { root: { data: people(3), columns } })
  expect(captured.table.atoms).not.toHaveProperty("sorting")
  expect(firstCells(container)).toHaveLength(3)
  expect(container.querySelectorAll("th")).toHaveLength(2)
})

it("so does the empty message", () => {
  const { getByText } = render(BodyRows, { root: { data: [], columns } })
  expect(getByText("Nothing yet")).toBeTruthy()
})
