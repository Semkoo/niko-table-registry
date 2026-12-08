/**
 * Callers pass `state={{ sorting }}` inline, a new object every render. An
 * unrelated parent re-render (a dialog opening) must not hand table
 * consumers a new context value, or every memoized row re-renders.
 */
import * as React from "react"
import { act, render, screen } from "@testing-library/react"
import { expect, test } from "vitest"

import type { SortingState } from "@tanstack/react-table"
import { useDataTable } from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string }
const data: Row[] = [{ id: "1", name: "A" }]
const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name" },
]

let consumerRenders = 0
const Consumer = React.memo(function Consumer() {
  useDataTable<Row>()
  consumerRenders++
  return null
})

function Parent() {
  const [sorting] = React.useState<SortingState>([])
  const [, setOpen] = React.useState(false)
  return (
    <>
      <button onClick={() => setOpen(o => !o)}>unrelated</button>
      <DataTableRoot
        data={data}
        columns={columns}
        getRowId={r => r.id}
        state={{ sorting }}
      >
        <Consumer />
      </DataTableRoot>
    </>
  )
}

test("an unrelated parent render doesn't re-render table consumers", () => {
  render(<Parent />)
  const before = consumerRenders
  act(() => screen.getByText("unrelated").click())
  act(() => screen.getByText("unrelated").click())
  expect(consumerRenders).toBe(before)
})
