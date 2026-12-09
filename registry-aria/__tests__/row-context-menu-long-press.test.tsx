/**
 * React Aria tree: the virtualized body hands a row's <tr> to another row as
 * it scrolls or as live data moves rows. A long press started on one row must
 * not open the menu for the row that took its <tr>, nor on a stand-in.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { DataTableRowContextMenu } from "@/components/niko-table/components/data-table-row-context-menu"
import {
  RowMenuItem,
  useDataTableRow,
} from "@/components/niko-table/components/data-table-row-menu"

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

type Row = { label: string }

function ActOn() {
  const row = useDataTableRow<Row>()
  return <RowMenuItem>Act on {row.label}</RowMenuItem>
}

function Menu({ row, disabled }: { row: Row; disabled?: boolean }) {
  return (
    <table>
      <tbody>
        <DataTableRowContextMenu
          row={row}
          disabled={disabled}
          trigger={
            <tr data-testid="row">
              <td>{row.label}</td>
            </tr>
          }
        >
          <ActOn />
        </DataTableRowContextMenu>
      </tbody>
    </table>
  )
}

const longPress = () =>
  fireEvent.touchStart(screen.getByTestId("row"), {
    touches: [{ clientX: 5, clientY: 5 }],
  })

it("opens on a long press of the same row", () => {
  const row = { label: "Row 3" }
  render(<Menu row={row} />)
  longPress()
  act(() => vi.advanceTimersByTime(600))
  expect(screen.queryByText("Act on Row 3")).not.toBeNull()
})

it("cancels a pending long press when the <tr> takes another row", () => {
  const view = render(<Menu row={{ label: "Row 3" }} />)
  longPress()
  view.rerender(<Menu row={{ label: "Row 4" }} />)
  act(() => vi.advanceTimersByTime(600))
  expect(screen.queryByText(/^Act on/)).toBeNull()
})

it("opens nothing on a stand-in", () => {
  render(<Menu row={{ label: "Row 3" }} disabled />)
  longPress()
  fireEvent.contextMenu(screen.getByTestId("row"))
  act(() => vi.advanceTimersByTime(600))
  expect(screen.queryByText(/^Act on/)).toBeNull()
})
