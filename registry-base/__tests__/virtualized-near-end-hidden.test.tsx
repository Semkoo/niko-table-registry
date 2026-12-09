import * as React from "react"
import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import {
  DataTableVirtualizedBody,
  DataTableVirtualizedFlexHeader,
  DataTableVirtualizedHeader,
} from "@/components/niko-table/core/data-table-virtualized-structure"
import { DataTableVirtualizedDndBody } from "@/components/niko-table/core/data-table-virtualized-row-dnd-structure"
import {
  DataTableVirtualizedDndColumnBody,
  DataTableVirtualizedDndHeader,
} from "@/components/niko-table/core/data-table-virtualized-column-dnd-structure"
import { DataTableRowDndProvider } from "@/components/niko-table/components/data-table-row-dnd"
import { DataTableColumnDndProvider } from "@/components/niko-table/components/data-table-column-dnd"
import type { DataTableColumnDef } from "@/components/niko-table/types"

type Row = { id: string; label: string }

const columns: DataTableColumnDef<Row>[] = [
  { accessorKey: "label", header: "Label" },
]
// Few enough rows that the first rows laid out before measuring reach the end.
const rows: Row[] = Array.from({ length: 10 }, (_, i) => ({
  id: `row-${i}`,
  label: `Row ${i}`,
}))

// A scroll box in a hidden tab measures 0px until the tab is shown.
let hidden = true
const observers = new Set<() => void>()
const HEIGHTS = ["offsetHeight", "clientHeight"] as const
const heightDescriptors = HEIGHTS.map(name =>
  Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
)
const ResizeObserverBefore = globalThis.ResizeObserver

beforeEach(() => {
  hidden = true
  for (const name of HEIGHTS)
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        return hidden && this.dataset.slot === "table-container" ? 0 : 600
      },
    })
  globalThis.ResizeObserver = class {
    private notify: () => void
    constructor(callback: ResizeObserverCallback) {
      this.notify = () => callback([], this as unknown as ResizeObserver)
    }
    observe() {
      observers.add(this.notify)
    }
    unobserve() {}
    disconnect() {
      observers.delete(this.notify)
    }
  }
})

afterEach(() => {
  HEIGHTS.forEach((name, i) => {
    const descriptor = heightDescriptors[i]
    if (descriptor)
      Object.defineProperty(HTMLElement.prototype, name, descriptor)
  })
  globalThis.ResizeObserver = ResizeObserverBefore
  observers.clear()
})

function show() {
  hidden = false
  act(() => {
    for (const notify of observers) notify()
  })
}

function PlainTable({ onNearEnd }: { onNearEnd: () => void }) {
  return (
    <DataTableRoot data={rows} columns={columns}>
      <DataTable height={600}>
        <DataTableVirtualizedHeader />
        <DataTableVirtualizedBody
          estimateSize={40}
          fixedRowHeight
          onNearEnd={onNearEnd}
        />
      </DataTable>
    </DataTableRoot>
  )
}

function RowDndTable({ onNearEnd }: { onNearEnd: () => void }) {
  const [data, setData] = React.useState(rows)
  return (
    <DataTableRoot data={data} columns={columns}>
      <DataTableRowDndProvider data={data} onReorder={setData}>
        <DataTable height={600}>
          <DataTableVirtualizedFlexHeader />
          <DataTableVirtualizedDndBody
            estimateSize={40}
            onNearEnd={onNearEnd}
          />
        </DataTable>
      </DataTableRowDndProvider>
    </DataTableRoot>
  )
}

function ColumnDndTable({ onNearEnd }: { onNearEnd: () => void }) {
  const [columnOrder, setColumnOrder] = React.useState(["label"])
  return (
    <DataTableRoot
      data={rows}
      columns={columns}
      state={{ columnOrder }}
      onColumnOrderChange={setColumnOrder}
    >
      <DataTableColumnDndProvider
        columnOrder={columnOrder}
        onColumnOrderChange={setColumnOrder}
      >
        <DataTable height={600}>
          <DataTableVirtualizedDndHeader />
          <DataTableVirtualizedDndColumnBody
            estimateSize={40}
            onNearEnd={onNearEnd}
          />
        </DataTable>
      </DataTableColumnDndProvider>
    </DataTableRoot>
  )
}

describe.each([
  ["DataTableVirtualizedBody", PlainTable],
  ["DataTableVirtualizedDndBody", RowDndTable],
  ["DataTableVirtualizedDndColumnBody", ColumnDndTable],
])("%s onNearEnd in a hidden box", (_, Table) => {
  it("waits until the box is shown, then fires once", () => {
    const onNearEnd = vi.fn()
    render(<Table onNearEnd={onNearEnd} />)
    expect(onNearEnd).not.toHaveBeenCalled()

    show()
    expect(onNearEnd).toHaveBeenCalledTimes(1)
  })
})
