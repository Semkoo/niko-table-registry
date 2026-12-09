/**
 * The drag-and-drop bodies keep the plain body's features:
 * - a pinned column sticks in header and body together (#400);
 * - `flashRows` / `flashCells` pulse the cells, and `scrollRowIntoView`
 *   reaches the row (#410).
 */
import { act, render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTable } from "@/components/niko-table/core/data-table"
import {
  DataTableDndColumnBody,
  DataTableDndHeader,
} from "@/components/niko-table/core/data-table-column-dnd-structure"
import {
  useDataTable,
  type FlashCells,
  type FlashRows,
  type ScrollRowIntoView,
} from "@/components/niko-table/core/data-table-context"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableDndBody } from "@/components/niko-table/core/data-table-row-dnd-structure"
import { DataTableHeader } from "@/components/niko-table/core/data-table-structure"
import {
  DataTableVirtualizedDndColumnBody,
  DataTableVirtualizedDndHeader,
} from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import { DataTableVirtualizedHeader } from "@/components/niko-table/core/data-table-virtualized-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; name: string; city: string }

const data: Row[] = Array.from({ length: 5 }, (_, i) => ({
  id: `r${i}`,
  name: `Name ${i}`,
  city: `City ${i}`,
}))

const columns: DataTableColumnDef<Row>[] = [
  { id: "name", accessorKey: "name", header: "Name", size: 120 },
  { id: "city", accessorKey: "city", header: "City", size: 120 },
]
const columnOrder = ["name", "city"]

type Api = {
  flashRows: FlashRows
  flashCells: FlashCells
  scrollRowIntoView: ScrollRowIntoView
}
const api: { current: Api | null } = { current: null }
function GrabApi() {
  const { flashRows, flashCells, scrollRowIntoView } = useDataTable()
  api.current = { flashRows, flashCells, scrollRowIntoView }
  return null
}

type Variant = "row" | "column" | "virtualized-row" | "virtualized-column"

function Harness({ variant }: { variant: Variant }) {
  const body =
    variant === "row" ? (
      <>
        <DataTableHeader />
        <DataTableDndBody />
      </>
    ) : variant === "column" ? (
      <>
        <DataTableDndHeader />
        <DataTableDndColumnBody />
      </>
    ) : variant === "virtualized-row" ? (
      <>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedDndBody />
      </>
    ) : (
      <>
        <DataTableVirtualizedDndHeader />
        <DataTableVirtualizedDndColumnBody />
      </>
    )
  const table = (
    <DataTable height={variant.startsWith("virtualized") ? 600 : undefined}>
      {body}
    </DataTable>
  )
  return (
    <DataTableRoot
      data={data}
      columns={columns}
      getRowId={r => r.id}
      state={{ columnOrder, columnPinning: { start: ["name"], end: [] } }}
    >
      <GrabApi />
      {variant === "row" || variant === "virtualized-row" ? (
        <DataTableRowDndProvider data={data} onReorder={() => {}}>
          {table}
        </DataTableRowDndProvider>
      ) : (
        <DataTableColumnDndProvider
          columnOrder={columnOrder}
          onColumnOrderChange={() => {}}
        >
          {table}
        </DataTableColumnDndProvider>
      )}
    </DataTableRoot>
  )
}

const variants: Variant[] = [
  "row",
  "column",
  "virtualized-row",
  "virtualized-column",
]

/** The cell of a column in row `rowId` (`td`), found by its text. */
function cell(container: HTMLElement, rowId: string, text: string) {
  const row = container.querySelector(`tr[data-row-id="${rowId}"]`)
  const td = Array.from(row?.querySelectorAll("td") ?? []).find(
    el => el.textContent === text,
  )
  if (!td) throw new Error(`no cell "${text}" in row ${rowId}`)
  return td
}

function headerCell(container: HTMLElement, text: string) {
  const th = Array.from(container.querySelectorAll("th")).find(el =>
    el.textContent?.includes(text),
  )
  if (!th) throw new Error(`no header "${text}"`)
  return th
}

describe.each(variants)("%s DnD body", variant => {
  it("sticks the pinned column in header and body", () => {
    const { container } = render(<Harness variant={variant} />)
    expect(headerCell(container, "Name").style.position).toBe("sticky")
    expect(cell(container, "r0", "Name 0").style.position).toBe("sticky")
    expect(cell(container, "r0", "City 0").style.position).not.toBe("sticky")
  })

  it("flashes a row and a cell", () => {
    vi.useFakeTimers()
    try {
      const { container } = render(<Harness variant={variant} />)
      act(() => api.current!.flashRows(["r1"], { scrollIntoView: false }))
      expect(cell(container, "r1", "Name 1").dataset.flash).toBe("true")
      expect(cell(container, "r1", "City 1").dataset.flash).toBe("true")
      expect(cell(container, "r2", "Name 2").dataset.flash).toBeUndefined()

      act(() =>
        api.current!.flashCells([{ rowId: "r3", columnId: "city" }], {
          scrollIntoView: false,
        }),
      )
      expect(cell(container, "r3", "City 3").dataset.flash).toBe("true")
      expect(cell(container, "r3", "Name 3").dataset.flash).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe.each(["row", "column"] as const)(
  "%s DnD body scrollRowIntoView",
  variant => {
    it("scrolls the row at that display index", () => {
      const spy = vi.spyOn(Element.prototype, "scrollIntoView")
      try {
        render(<Harness variant={variant} />)
        act(() => api.current!.scrollRowIntoView(2))
        expect(spy).toHaveBeenCalledTimes(1)
        const target = spy.mock.contexts[0] as HTMLElement
        expect(target.getAttribute("data-row-id")).toBe("r2")
      } finally {
        spy.mockRestore()
      }
    })
  },
)
