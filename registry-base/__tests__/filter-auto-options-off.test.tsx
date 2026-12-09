/**
 * With `autoOptions={false}` the menu never shows generated options, so a
 * non-default `mergeStrategy` must not make it scan every row for them.
 * With `autoOptions` on, `augment` still generates them locally.
 */
import { render } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { DataTableFilterMenu } from "@/components/niko-table/components/data-table-filter-menu"
import { DataTableInlineFilter } from "@/components/niko-table/components/data-table-inline-filter"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import * as generatedOptions from "@/components/niko-table/hooks/use-generated-options"
import { FILTER_VARIANTS } from "@/components/niko-table/lib/constants"
import type { DataTableColumnDef } from "@/components/niko-table/types"

vi.mock(
  "@/components/niko-table/hooks/use-generated-options",
  async importOriginal => {
    const actual =
      await importOriginal<
        typeof import("@/components/niko-table/hooks/use-generated-options")
      >()
    return { ...actual, useGeneratedOptions: vi.fn(actual.useGeneratedOptions) }
  },
)

type Row = { id: string; status: string }

const data: Row[] = [
  { id: "1", status: "open" },
  { id: "2", status: "done" },
]

const columns: DataTableColumnDef<Row>[] = [
  {
    accessorKey: "status",
    header: "Status",
    meta: { label: "Status", variant: FILTER_VARIANTS.SELECT },
  },
]

const spy = vi.mocked(generatedOptions.useGeneratedOptions)
const augmentCalls = () =>
  spy.mock.calls.filter(([, config]) => config?.mergeStrategy === "augment")

const pieces = [
  ["DataTableFilterMenu", DataTableFilterMenu],
  ["DataTableInlineFilter", DataTableInlineFilter],
] as const

describe("autoOptions={false} skips local option generation", () => {
  beforeEach(() => {
    spy.mockClear()
  })

  for (const [name, Piece] of pieces) {
    it(`${name}: no row scan with autoOptions off and augment`, () => {
      render(
        <DataTableRoot data={data} columns={columns}>
          <Piece autoOptions={false} mergeStrategy="augment" />
        </DataTableRoot>,
      )
      expect(augmentCalls()).toHaveLength(0)
    })

    it(`${name}: augment still generates with autoOptions on`, () => {
      render(
        <DataTableRoot data={data} columns={columns}>
          <Piece mergeStrategy="augment" />
        </DataTableRoot>,
      )
      expect(augmentCalls().length).toBeGreaterThan(0)
    })
  }
})
