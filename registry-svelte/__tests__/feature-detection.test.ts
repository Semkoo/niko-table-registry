import { cleanup, render } from "@testing-library/svelte"
import { describe, expect, it } from "vitest"
import { featuresOfColumns } from "#lib/components/niko-table/config/feature-detection.js"
import ClosedMenu from "./fixtures/ClosedMenu.svelte"
import Later from "./fixtures/Later.svelte"
import Marker from "./fixtures/Marker.svelte"
import Table from "./fixtures/Table.svelte"
import TwoTables from "./fixtures/TwoTables.svelte"
import Wrapped from "./fixtures/Wrapped.svelte"
import { captured, columns, firstCells, people } from "./helpers"

const root = { data: people(25), columns }
const paged = { enablePagination: true }

describe("featuresOfColumns", () => {
  it("reads column filters, groups included", () => {
    expect(featuresOfColumns([{}])).toEqual({})
    expect(
      featuresOfColumns([{ columns: [{ enableColumnFilter: true }] }]),
    ).toEqual({ enableFilters: true })
  })
})

describe("features on the root", () => {
  it("are on in the first render", () => {
    const { container } = render(Table, { root, needs: paged })
    expect(firstCells(container)).toHaveLength(10)
  })

  it("never draw every row first, also without the server's HTML", () => {
    const drawn = new Set<string>()
    const counted = [
      {
        accessorKey: "name" as const,
        cell: ({ row }: { row: { id: string } }) => {
          drawn.add(row.id)
          return row.id
        },
      },
    ]
    render(Table, { root: { ...root, columns: counted }, needs: paged })
    expect(drawn.size).toBe(10)
    // Again, as when a page is opened a second time.
    cleanup()
    drawn.clear()
    render(Table, { root: { ...root, columns: counted }, needs: paged })
    expect(drawn.size).toBe(10)
  })

  it("stay off without a piece", () => {
    const { container } = render(Table, { root })
    expect(firstCells(container)).toHaveLength(25)
    expect(captured.table.getColumn("name")!.getCanSort()).toBe(false)
  })

  it("turn on for a piece that shows up later", async () => {
    const { container, rerender } = render(Later, {
      data: people(25),
      show: false,
    })
    expect(firstCells(container)).toHaveLength(25)
    await rerender({ show: true })
    expect(firstCells(container)).toHaveLength(10)
  })

  it("turn on for a piece inside your own component", () => {
    const { container } = render(Wrapped, { data: people(25) })
    expect(firstCells(container)).toHaveLength(10)
  })

  it("are found by each table for itself", () => {
    const { container } = render(TwoTables, { data: people(25) })
    expect(firstCells(container.querySelector("#paged")!)).toHaveLength(10)
    expect(firstCells(container.querySelector("#all")!)).toHaveLength(25)
  })

  it("follow config first", () => {
    const { container } = render(Table, {
      root: { ...root, config: { enablePagination: false } },
      needs: paged,
    })
    expect(firstCells(container)).toHaveLength(25)
  })

  it("are on for state in use, when the piece is in a closed menu", () => {
    const { container } = render(ClosedMenu)
    expect(firstCells(container)[0]).toBe("Person 02")
  })

  it("do nothing outside a root", () => {
    expect(() => render(Marker, { needs: paged })).not.toThrow()
  })
})
