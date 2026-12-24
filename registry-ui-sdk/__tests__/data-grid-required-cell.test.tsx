/**
 * A required cell is announced as required, and a date cell's calendar does
 * not offer the days `isDateDisabled` rules out (#519). Run on each base.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import * as React from "react"
import { afterEach, expect, test } from "vitest"

import { DataTable } from "@/components/niko-table/core/data-table"
import { DataTableRoot } from "@/components/niko-table/core/data-table-root"
import { DataTableBody } from "@/components/niko-table/core/data-table-structure"
import type { DataTableColumnDef } from "@/components/niko-table/types"
import type { CellEditorProps } from "@/components/niko-table/grid/cells/cell-props"
import { GridCheckboxCell } from "@/components/niko-table/grid/cells/grid-checkbox-cell"
import { GridComboboxCell } from "@/components/niko-table/grid/cells/grid-combobox-cell"
import { GridDateCell } from "@/components/niko-table/grid/cells/grid-date-cell"
import { GridTextCell } from "@/components/niko-table/grid/cells/grid-text-cell"
import { DataGrid } from "@/components/niko-table/grid/core/data-grid"
import { DataGridCell } from "@/components/niko-table/grid/core/data-grid-context"
import { useDataGrid } from "@/components/niko-table/grid/hooks/use-data-grid"
import type { GridRow } from "@/components/niko-table/grid/types/grid-cell"

afterEach(cleanup)

const COLUMN_IDS = ["a"] as const
const resolve = (raw: string) => ({ raw, value: raw, status: "valid" as const })

function Grid({
  raw,
  required,
  children,
}: {
  raw: string
  required?: boolean
  children: (props: CellEditorProps) => React.ReactNode
}) {
  const [initialRows] = React.useState<GridRow[]>([
    { id: "r0", a: { raw, value: raw, status: "valid" } },
  ])
  const grid = useDataGrid<GridRow>({
    columnIds: COLUMN_IDS,
    createEmptyRow: id => ({ id }),
    initialRows,
  })
  const columns = React.useMemo<DataTableColumnDef<GridRow>[]>(
    () => [
      {
        id: "a",
        accessorFn: () => raw,
        header: "a",
        cell: ctx => (
          <DataGridCell row={ctx.row.original} columnId="a" required={required}>
            {children}
          </DataGridCell>
        ),
      },
    ],
    [raw, required, children],
  )
  return (
    <DataTableRoot data={grid.rows} columns={columns} getRowId={row => row.id}>
      <DataGrid grid={grid}>
        <DataTable>
          <DataTableBody />
        </DataTable>
      </DataGrid>
    </DataTableRoot>
  )
}

const cell = () => document.querySelector('[data-cell="r0:a"]') as HTMLElement
function edit() {
  act(() => {
    fireEvent.mouseDown(cell(), { button: 0 })
    fireEvent.mouseUp(window)
  })
  act(() => {
    fireEvent.doubleClick(cell())
  })
}

const text = (p: CellEditorProps) => <GridTextCell {...p} resolve={resolve} />
const combobox = (p: CellEditorProps) => (
  <GridComboboxCell
    {...p}
    placeholder="Pick one"
    options={[{ label: "One", value: "one" }]}
  />
)
const checkbox = (p: CellEditorProps) => <GridCheckboxCell {...p} />
const date = (p: CellEditorProps) => <GridDateCell {...p} />

test("a required text cell says so", () => {
  render(
    <Grid raw="x" required>
      {text}
    </Grid>,
  )
  edit()
  expect(cell().querySelector("input")!.getAttribute("aria-required")).toBe(
    "true",
  )
})

test("a text cell is not required by default", () => {
  render(<Grid raw="x">{text}</Grid>)
  edit()
  expect(cell().querySelector("input")!.hasAttribute("aria-required")).toBe(
    false,
  )
})

test("a required checkbox says so", () => {
  render(
    <Grid raw="true" required>
      {checkbox}
    </Grid>,
  )
  const box = screen.getByRole("checkbox")
  expect(
    box.getAttribute("aria-required") === "true" ||
      (box as HTMLInputElement).required,
  ).toBe(true)
})

test.each([
  ["combobox", combobox, "one"],
  ["date", date, "2026-07-10"],
])("a required %s cell says so", (_name, children, raw) => {
  render(
    <Grid raw={raw} required>
      {children}
    </Grid>,
  )
  edit()
  expect(cell().textContent).toContain("Required")
})

test("a date cell does not offer the days that are ruled out", async () => {
  const seen: Date[] = []
  const windowed = (p: CellEditorProps) => (
    <GridDateCell
      {...p}
      isDateDisabled={day => {
        seen.push(day)
        return day.getDate() === 20
      }}
    />
  )
  function Test() {
    const [children] = React.useState(() => windowed)
    return <Grid raw="2026-07-10">{children}</Grid>
  }
  render(<Test />)
  edit()

  // Each calendar marks a ruled-out day its own way, on the day or its cell.
  const isOff = (label: string) => {
    const cell = [
      ...document.querySelectorAll<HTMLElement>("[role=grid] td"),
    ].find(td => td.textContent?.trim() === label)!
    const off = ":disabled, [aria-disabled=true], [data-disabled=true]"
    return cell.matches(off) || cell.querySelector(off) !== null
  }
  await screen.findAllByText("20")
  expect(seen[0]).toBeInstanceOf(Date)
  expect(isOff("20")).toBe(true)
  expect(isOff("21")).toBe(false)
})
